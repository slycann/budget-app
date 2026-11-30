// categorize: picks a category with Claude for an entry that no household rule or built-in keyword
// recognized, fills it in, and saves a short phrase from the note as an "ai" rule so the same kind
// of purchase is recognized instantly (and for free) next time.
//
// Called by the app right after it saves such an entry: POST { entry_id }, with the signed-in
// person's session. Everything runs as that person, so row-level security applies: they can only
// categorize entries in their own budget. Needs the ANTHROPIC_API_KEY secret.
//
// Deploy: supabase functions deploy categorize   (keep JWT verification on)

import Anthropic from 'npm:@anthropic-ai/sdk@1.15.0';
import { zodOutputFormat } from 'npm:@anthropic-ai/sdk@1.15.0/helpers/zod';
import { withSupabase } from 'npm:@supabase/server@1.9.2';
import { z } from 'npm:zod@4.6.7';
import { learnedKeyword, systemPrompt, userMessage } from './logic.ts';

const MODEL = 'claude-haiku-5-5';

const anthropic = new Anthropic(); // reads ANTHROPIC_API_KEY

function reply(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return reply({ error: 'Use POST' }, 405);
    if (!Deno.env.get('ANTHROPIC_API_KEY')) {
      return reply({ error: 'The ANTHROPIC_API_KEY secret is not set for this function.' }, 503);
    }

    const body = await req.json().catch(() => null);
    const entryId = typeof body?.entry_id === 'string' ? body.entry_id : null;
    if (!entryId) return reply({ error: 'entry_id is required' }, 400);

    const db = ctx.supabase; // scoped to the caller

    const { data: entry, error: entryError } = await db
      .from('entries')
      .select('id, household_id, note, category_id')
      .eq('id', entryId)
      .maybeSingle();
    if (entryError) return reply({ error: entryError.message }, 500);
    if (!entry) return reply({ error: 'Entry not found' }, 404);
    if (entry.category_id) return reply({ entry: null, rule: null, skipped: 'already_categorized' });

    const { data: categories, error: categoriesError } = await db
      .from('categories')
      .select('id, name')
      .eq('household_id', entry.household_id)
      .eq('archived', false);
    if (categoriesError) return reply({ error: categoriesError.message }, 500);
    if (!categories?.length) return reply({ entry: null, rule: null, skipped: 'no_categories' });

    // Counts this call against the household's daily limit.
    const { data: allowed, error: limitError } = await db.rpc('claim_ai_call', { p_household: entry.household_id });
    if (limitError) return reply({ error: limitError.message }, 500);
    if (!allowed) return reply({ error: 'Daily limit for automatic categories reached' }, 429);

    const names = categories.map((c) => c.name) as [string, ...string[]];
    const Answer = z.object({ category: z.enum(names), keyword: z.string() });

    let answer: z.infer<typeof Answer>;
    try {
      const response = await anthropic.messages.parse({
        model: MODEL,
        max_tokens: 1024,
        thinking: { type: 'disabled' },
        output_config: { effort: 'low', format: zodOutputFormat(Answer) },
        system: systemPrompt(names),
        messages: [{ role: 'user', content: userMessage(entry.note) }],
      });
      // A refusal or an unreadable answer leaves the entry uncategorized for someone to pick.
      if (response.stop_reason === 'refusal' || !response.parsed_output) {
        return reply({ entry: null, rule: null, skipped: 'no_answer' });
      }
      answer = response.parsed_output;
    } catch (error) {
      console.error('Claude request failed:', error instanceof Error ? error.message : error);
      return reply({ error: 'The request to Claude failed' }, 502);
    }

    const category = categories.find((c) => c.name === answer.category);
    if (!category) return reply({ entry: null, rule: null, skipped: 'no_answer' });

    // Only fill it in if nobody picked a category in the meantime.
    const { data: updated, error: updateError } = await db
      .from('entries')
      .update({ category_id: category.id, category_source: 'ai' })
      .eq('id', entry.id)
      .is('category_id', null)
      .select()
      .maybeSingle();
    if (updateError) return reply({ error: updateError.message }, 500);

    // Remember the phrase, unless the household already has a rule for it (theirs win).
    let rule = null;
    const keyword = learnedKeyword(entry.note, answer.keyword, category.name);
    if (keyword) {
      const { data: inserted } = await db
        .from('category_rules')
        .upsert(
          { household_id: entry.household_id, keyword, category_id: category.id, source: 'ai' },
          { onConflict: 'household_id,keyword', ignoreDuplicates: true },
        )
        .select()
        .maybeSingle();
      rule = inserted ?? null;
    }

    return reply({ entry: updated ?? null, rule });
  }),
};

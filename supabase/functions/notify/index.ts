// notify: sends phone notifications when someone adds a purchase or planned cost.
//
//   GET   the public key a device needs to turn notifications on. The first call also creates the key
//         pair and records this function's address, so there is nothing to set up by hand.
//   POST  sends everything waiting in push_queue. The database calls this after an entry is saved
//         (see the push_notifications migration). It reads nothing from the request.
//
// Deploy: supabase functions deploy notify --no-verify-jwt
// (The database calls it without a sign-in. Neither call gives away or changes anyone's data.)

import { withSupabase } from 'npm:@supabase/server@1.9.2';
import { generateRequestDetails, generateVAPIDKeys } from 'npm:web-push@4.0.0';
import { isGone, pushContent, type PushMessage } from './logic.ts';

const ONE_DAY = 24 * 60 * 60; // how long a push service keeps trying a phone that's off

// Push services want a way to identify the sender; the project's own address does that.
const projectUrl = Deno.env.get('SUPABASE_URL') ?? '';

function reply(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

interface Config {
  public_key: string;
  private_key: string;
}

export default {
  fetch: withSupabase({ auth: 'none' }, async (req, ctx) => {
    const db = ctx.supabaseAdmin;
    const readConfig = () => db.from('push_config').select('public_key, private_key').maybeSingle<Config>();

    if (req.method === 'GET') {
      let { data: config, error } = await readConfig();
      if (!config && !error) {
        const keys = generateVAPIDKeys();
        // If two first calls race, the first one's keys win and both return those.
        const created = await db.from('push_config').upsert(
          { id: true, function_url: `${projectUrl}/functions/v1/notify`, public_key: keys.publicKey, private_key: keys.privateKey },
          { onConflict: 'id', ignoreDuplicates: true },
        );
        if (created.error) console.error('Could not save new push keys:', created.error.message);
        ({ data: config, error } = await readConfig());
      }
      if (error || !config) {
        console.error('Could not read the push keys:', error?.message);
        return reply({ error: 'Notifications are not available right now' }, 500);
      }
      return reply({ public_key: config.public_key });
    }

    if (req.method !== 'POST') return reply({ error: 'Use GET or POST' }, 405);

    const { data: config } = await readConfig();
    if (!config) return reply({ sent: 0 });
    const { data: messages, error } = await db.rpc('take_push_messages');
    if (error) {
      console.error('Could not read the queue:', error.message);
      return reply({ error: 'Could not read the queue' }, 500);
    }

    const results = await Promise.all(
      ((messages ?? []) as PushMessage[]).map(async (message) => {
        try {
          const request = generateRequestDetails(
            { endpoint: message.endpoint, keys: { p256dh: message.p256dh, auth: message.auth } },
            JSON.stringify(pushContent(message)),
            {
              vapidDetails: { subject: projectUrl, publicKey: config.public_key, privateKey: config.private_key },
              TTL: ONE_DAY,
              urgency: 'high',
            },
          );
          const headers = new Headers();
          for (const [name, value] of Object.entries(request.headers)) {
            if (name !== 'Content-Length') headers.set(name, String(value)); // fetch sets this itself
          }
          const response = await fetch(request.endpoint, {
            method: 'POST',
            headers,
            body: new Uint8Array(request.body),
            redirect: 'error',
          });
          if (response.ok) return true;
          // Never log the endpoint: it's the device's private address.
          const host = new URL(message.endpoint).host;
          console.warn(`${host} answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
          if (isGone(response.status)) await db.from('push_subscriptions').delete().eq('endpoint', message.endpoint);
        } catch (e) {
          console.error('Could not send:', e instanceof Error ? e.message : e);
        }
        return false;
      }),
    );
    return reply({ sent: results.filter(Boolean).length });
  }),
};

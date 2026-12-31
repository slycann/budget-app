import { useState } from 'react';
import { inviteMessage, inviteUrl } from '../lib/invites';
import { supabase } from '../lib/supabase';
import type { Household, Member } from '../lib/types';
import { inputClass, primaryButton, secondaryButton } from '../lib/ui';
import { MemberBadge } from './MemberBadge';
import { Sheet } from './Sheet';

interface Props {
  household: Household;
  members: Member[];
  userId: string;
  onClose: () => void;
}

/** Who's in the budget, and (for the owner) a way to invite someone new. */
export function MembersSheet({ household, members, userId, onClose }: Props) {
  const isOwner = members.some((m) => m.user_id === userId && m.role === 'owner');
  const owner = members.find((m) => m.role === 'owner');

  return (
    <Sheet title="Members" onClose={onClose}>
      <ul className="flex flex-col gap-2">
        {members.map((m) => (
          <li key={m.user_id} className="flex items-center gap-3">
            <MemberBadge name={m.display_name} />
            <span className="flex-1">
              {m.display_name}
              {m.user_id === userId && <span className="text-stone-500"> (you)</span>}
            </span>
            {m.role === 'owner' && <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Owner</span>}
          </li>
        ))}
      </ul>

      {isOwner ? (
        <InviteSection household={household} />
      ) : (
        <p className="text-sm text-stone-500">
          To add someone, ask {owner?.display_name ?? 'the owner'} to send them an invite link.
        </p>
      )}

      <button type="button" onClick={onClose} className={secondaryButton}>
        Done
      </button>
    </Sheet>
  );
}

function InviteSection({ household }: { household: Household }) {
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<'message' | 'link' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canShare = typeof navigator.share === 'function';

  async function create() {
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc('create_invite', { p_household: household.id });
    setBusy(false);
    if (error) setError(error.message);
    else setLink(inviteUrl(window.location.origin, import.meta.env.BASE_URL, data as string));
  }

  const message = link && inviteMessage(household.name, link);

  async function copy(what: 'message' | 'link', text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError('Copying failed. Select the message and copy it yourself.');
    }
  }

  async function share(text: string) {
    try {
      // Text only: with a separate url, some apps send the link and drop the steps.
      await navigator.share({ text });
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  }

  return (
    <section className="flex flex-col gap-2 border-t border-stone-100 pt-4">
      <h3 className="font-medium">Invite someone</h3>
      {link && message ? (
        <>
          <p className="text-sm text-stone-600">
            Send this to the person you want to add. It walks them through setting up. The link is for one person.
          </p>
          <textarea
            readOnly
            rows={9}
            value={message}
            onFocus={(e) => e.target.select()}
            className={`${inputClass} resize-none`}
            aria-label="Invite message"
          />
          <div className="flex gap-2">
            {canShare && (
              <button type="button" onClick={() => void share(message)} className={primaryButton}>
                Send…
              </button>
            )}
            <button type="button" onClick={() => void copy('message', message)} className={canShare ? secondaryButton : primaryButton}>
              {copied === 'message' ? 'Copied' : 'Copy message'}
            </button>
          </div>
          <div className="flex gap-4 text-sm text-stone-500">
            <button type="button" onClick={() => void copy('link', link)} className="hover:text-stone-800">
              {copied === 'link' ? 'Copied' : 'Copy only the link'}
            </button>
            <button type="button" onClick={() => void create()} disabled={busy} className="hover:text-stone-800">
              Make a new link
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-stone-600">Get a message to send, with a link that lets one person join this budget.</p>
          <button type="button" onClick={() => void create()} disabled={busy} className={`${primaryButton} self-start`}>
            {busy ? 'Creating…' : 'Create invite'}
          </button>
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}

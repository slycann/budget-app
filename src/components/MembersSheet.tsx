import { useState } from 'react';
import { inviteUrl } from '../lib/invites';
import { supabase } from '../lib/supabase';
import type { Household, Member } from '../lib/types';
import { inputClass, primaryButton, secondaryButton } from '../lib/ui';
import { MemberBadge } from './MemberBadge';
import { Sheet } from './Sheet';
import { SignInSettings } from './SignInSettings';

interface Props {
  household: Household;
  members: Member[];
  userId: string;
  onClose: () => void;
}

/** Who's in the budget, (for the owner) a way to invite someone new, and your own PIN and Face ID. */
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
        <InviteSection householdId={household.id} />
      ) : (
        <p className="text-sm text-stone-500">
          To add someone, ask {owner?.display_name ?? 'the owner'} to send them an invite link.
        </p>
      )}

      <SignInSettings />

      <button type="button" onClick={onClose} className={secondaryButton}>
        Done
      </button>
    </Sheet>
  );
}

function InviteSection({ householdId }: { householdId: string }) {
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canShare = typeof navigator.share === 'function';

  async function create() {
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc('create_invite', { p_household: householdId });
    setBusy(false);
    if (error) setError(error.message);
    else setLink(inviteUrl(window.location.origin, import.meta.env.BASE_URL, data as string));
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copying failed. Select the link and copy it yourself.');
    }
  }

  async function share() {
    if (!link) return;
    try {
      await navigator.share({ title: 'Join our budget', url: link });
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  }

  return (
    <section className="flex flex-col gap-2 border-t border-stone-100 pt-4">
      <h3 className="font-medium">Invite someone</h3>
      {link ? (
        <>
          <p className="text-sm text-stone-600">Send this link to the person you want to add. It works once and expires in 7 days.</p>
          <input readOnly value={link} onFocus={(e) => e.target.select()} className={`${inputClass} text-sm`} aria-label="Invite link" />
          <div className="flex gap-2">
            <button type="button" onClick={() => void copy()} className={primaryButton}>
              {copied ? 'Copied' : 'Copy link'}
            </button>
            {canShare && (
              <button type="button" onClick={() => void share()} className={secondaryButton}>
                Share…
              </button>
            )}
            <button type="button" onClick={() => void create()} disabled={busy} className="ml-auto text-sm text-stone-500 hover:text-stone-800">
              New link
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-stone-600">Create a link that lets one person join this budget.</p>
          <button type="button" onClick={() => void create()} disabled={busy} className={`${primaryButton} self-start`}>
            {busy ? 'Creating…' : 'Create invite link'}
          </button>
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}

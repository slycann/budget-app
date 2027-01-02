// What a notification says. No Deno or npm imports, so the app's tests can run it.

/** A row from take_push_messages(). entry_id is null for a test notification. */
export interface PushMessage {
  endpoint: string;
  p256dh: string;
  auth: string;
  entry_id: string | null;
  added_by: string | null;
  amount_cents: number | null;
  note: string | null;
  status: string | null;
}

/** What public/push-sw.js shows. Two notifications with the same tag replace each other. */
export interface PushContent {
  title: string;
  body: string;
  tag: string;
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** "Ellen added $12.50" with the note underneath, in the same words as the message inside the app. */
export function pushContent(message: PushMessage): PushContent {
  if (!message.entry_id || message.amount_cents === null) {
    return { title: 'Notifications are working', body: 'You’ll get one like this when someone else adds an expense.', tag: 'test' };
  }
  const who = message.added_by?.trim() || 'Someone';
  const amount = money.format(Math.abs(message.amount_cents) / 100);
  const what =
    message.status === 'planned' ? `planned ${amount}` : message.amount_cents < 0 ? `added a ${amount} refund` : `added ${amount}`;
  return { title: `${who} ${what}`, body: message.note ?? '', tag: message.entry_id };
}

/** The push service says this device is gone: the app was removed, or notifications were turned off. */
export const isGone = (httpStatus: number) => httpStatus === 404 || httpStatus === 410;

import { card } from '../lib/ui';

/** Shown until .env.local has the Supabase project URL and publishable key. */
export default function NotConfigured() {
  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center p-6">
      <div className={`${card} p-6`}>
        <h1 className="text-lg font-semibold">Connect Supabase</h1>
        <p className="mt-2 text-sm text-stone-600">The app needs a Supabase project before it can run.</p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-stone-700">
          <li>
            Copy <code className="rounded bg-stone-100 px-1">.env.example</code> to{' '}
            <code className="rounded bg-stone-100 px-1">.env.local</code>.
          </li>
          <li>
            Fill in the project URL and publishable key from the Supabase dashboard (Project Settings → API Keys).
          </li>
          <li>Restart the dev server.</li>
        </ol>
      </div>
    </div>
  );
}

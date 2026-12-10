import type { ReactNode } from 'react';
import { secondaryButton } from '../lib/ui';
import { VersionTag } from './VersionTag';

/** The narrow centered column the sign-in, lock and PIN screens share. */
export function AuthLayout({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center p-6">
      <h1 className="mb-1 text-2xl font-semibold">{title}</h1>
      {subtitle && <p className="mb-6 text-stone-500">{subtitle}</p>}
      <div className="flex flex-col gap-4">{children}</div>
      <div className="mt-10">
        <VersionTag />
      </div>
    </div>
  );
}

/** Face ID on iPhones; the same button brings up Touch ID on Macs or a passkey prompt elsewhere. */
export function FaceIdButton({ onClick, disabled, label = 'Use Face ID' }: { onClick: () => void; disabled?: boolean; label?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${secondaryButton} gap-2`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
        <path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 15.5a3.5 3.5 0 0 0 5 0" />
      </svg>
      {label}
    </button>
  );
}

/** A small text button, for the "Forgot your PIN?" style links under a form. */
export function TextButton({ onClick, children, disabled }: { onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="self-center text-sm text-emerald-700 hover:underline disabled:opacity-50">
      {children}
    </button>
  );
}

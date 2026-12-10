import type { ReactNode } from 'react';
import { secondaryButton } from '../lib/ui';

interface Props {
  title?: string;
  children?: ReactNode;
  action?: { label: string; onClick: () => void };
}

export function FullScreenMessage({ title, children, action }: Props) {
  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <div className="max-w-sm text-center">
        {title && <h1 className="mb-2 text-lg font-semibold">{title}</h1>}
        {children && <div className="text-stone-500">{children}</div>}
        {action && (
          <button type="button" onClick={action.onClick} className={`${secondaryButton} mt-4`}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}

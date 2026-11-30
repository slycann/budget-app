import { useId } from 'react';
import { cleanPin, PIN_LENGTH } from '../lib/pin';
import { cls, inputClass } from '../lib/ui';

interface Props {
  label: string;
  value: string;
  onChange: (pin: string) => void;
  /** Called once all six digits are in, so there's no button to press. */
  onComplete?: (pin: string) => void;
  /** 'current-password' when signing in, 'new-password' when choosing one. */
  autoComplete: 'current-password' | 'new-password';
  autoFocus?: boolean;
  disabled?: boolean;
  hideLabel?: boolean;
}

/** A 6-digit PIN box: number keypad on phones, digits hidden as dots. */
export function PinField({ label, value, onChange, onComplete, autoComplete, autoFocus, disabled, hideLabel }: Props) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={cls('text-sm font-medium text-stone-700', hideLabel && 'sr-only')}>
        {label}
      </label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={PIN_LENGTH}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        disabled={disabled}
        placeholder={'•'.repeat(PIN_LENGTH)}
        value={value}
        onChange={(e) => {
          const pin = cleanPin(e.target.value);
          onChange(pin);
          if (pin.length === PIN_LENGTH) onComplete?.(pin);
        }}
        className={cls(inputClass, 'text-center text-2xl tracking-[0.5em] tabular-nums placeholder:tracking-[0.5em]')}
      />
    </div>
  );
}

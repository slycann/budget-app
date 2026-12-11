import type { ComponentProps } from 'react';
import { centsToInput, formatCentsEntry, parseMoney } from '../lib/money';

interface Props extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'inputMode'> {
  /** Text as shown, e.g. "23.67"; parseMoney turns it into cents. */
  value: string;
  onChange: (value: string) => void;
}

/**
 * An amount field that places the decimal point for you (lib/money.ts → formatCentsEntry):
 * type 2367 for $23.67. Phones show the plain number pad, with no decimal key needed.
 */
export function MoneyInput({ value, onChange, ...rest }: Props) {
  return (
    <input
      {...rest}
      inputMode="numeric"
      autoComplete="off"
      value={formatCentsEntry(value)}
      onChange={(e) => onChange(formatCentsEntry(e.target.value))}
      onPaste={(e) => {
        // A pasted amount means what it says: "$5" is five dollars, not five cents.
        const cents = parseMoney(e.clipboardData.getData('text'));
        if (cents === null) return;
        e.preventDefault();
        onChange(formatCentsEntry(centsToInput(cents)));
      }}
    />
  );
}

import type { Action } from '@input-actions/core';
import type { DateRangeFieldProps } from '../prepare';
import DateField from './DateField';

/**
 * Renders two `DateField`s side-by-side plus an optional range-level
 * message. No range logic here — the range-vs-individual error reasoning
 * was handled in `prepareDateRange` and arrived in props as data.
 */
interface Props extends DateRangeFieldProps {
  execute: (actions: Action[], event?: React.SyntheticEvent) => void;
}

export default function DateRangeField({ from, to, message, error, execute }: Props) {
  return (
    <div className="field range">
      <div className="range-row">
        <DateField {...from} execute={execute} />
        <DateField {...to} execute={execute} />
      </div>
      {message && (
        <p className={error ? 'message error' : 'message help'}>{message}</p>
      )}
    </div>
  );
}

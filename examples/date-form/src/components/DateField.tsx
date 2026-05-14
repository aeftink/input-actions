import type { Action } from '@input-actions/core';
import type { DateFieldProps } from '../prepare';

/**
 * Pure visual component. Receives every piece of behavior as data via
 * props — including the action arrays to dispatch on input/blur — and a
 * single generic `execute(actions, event?)` function for actually
 * dispatching them. Knows nothing about validation rules, error states,
 * or when to dispatch what.
 *
 * Reusable by definition: any consumer can wire this up by passing
 * different action arrays.
 */
interface Props extends DateFieldProps {
  execute: (actions: Action[], event?: React.SyntheticEvent) => void;
}

export default function DateField({
  label,
  value,
  placeholder,
  message,
  error,
  inputActions,
  blurActions,
  execute,
}: Props) {
  return (
    <div className="field">
      <label>
        <span className="field-label">{label}</span>
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          className={error ? 'input error' : 'input'}
          onInput={(e) => execute(inputActions, e)}
          onBlur={() => execute(blurActions)}
        />
      </label>
      {message && (
        <p className={error ? 'message error' : 'message help'}>{message}</p>
      )}
    </div>
  );
}

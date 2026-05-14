import type { Action } from '@input-actions/core';
import type { SubmitButtonProps } from '../prepare';

interface Props extends SubmitButtonProps {
  execute: (actions: Action[], event?: React.SyntheticEvent) => void;
}

export default function SubmitButton({ text, enabled, clickActions, execute }: Props) {
  return (
    <button
      type="button"
      disabled={!enabled}
      className="submit"
      onClick={() => execute(clickActions)}
    >
      {text}
    </button>
  );
}

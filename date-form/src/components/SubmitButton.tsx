import type { Action } from '@input-actions/core';
import type { SubmitButtonProps } from '../prepare';

interface Props extends SubmitButtonProps {
  actions: (input: Action | Action[]) => (event?: React.SyntheticEvent) => void;
}

export default function SubmitButton({ text, enabled, clickActions, actions }: Props) {
  return (
    <button
      type="button"
      disabled={!enabled}
      className="submit"
      onClick={actions(clickActions)}
    >
      {text}
    </button>
  );
}

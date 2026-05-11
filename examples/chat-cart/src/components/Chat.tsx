import { useStateMachine, useStore } from 'input-actions';
import type { AppState } from '../store';
import MessageComposer from './MessageComposer';

export default function Chat() {
  const state = useStore<AppState>();
  const machine = useStateMachine('chat');

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>Chat</h2>
        <span className={`badge badge-${machine.currentMode}`}>
          {machine.currentMode}
        </span>
      </header>

      <ul className="messages">
        {state.messages.length === 0 && (
          <li className="empty">No messages yet — say hi.</li>
        )}
        {state.messages.map((m) => (
          <li key={m.id} className="message">
            <time>{new Date(m.sentAt).toLocaleTimeString()}</time>
            <span>{m.text}</span>
          </li>
        ))}
      </ul>

      <MessageComposer />
    </section>
  );
}

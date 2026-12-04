import { useStateMachine, useStore } from '@input-actions/core';
import type { AppState, Message } from '../store';
import MessageComposer from './MessageComposer';

export default function Chat() {
  // Narrow subscription: re-render only when messages or the chat machine
  // mode changes — not when, say, the cart updates on the other panel.
  const messages = useStore<AppState, Message[]>((s) => s.messages);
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
        {messages.length === 0 && (
          <li className="empty">No messages yet — say hi.</li>
        )}
        {messages.map((m) => (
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

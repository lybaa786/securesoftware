import { useEffect, useState, useRef, useCallback } from 'react';

export default function Chat({ user, partnerId, listingId, onBack }) {
  const [threads, setThreads] = useState([]);
  const [activePartner, setActivePartner] = useState(partnerId || null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const t = await fetch('/api/messages/threads', { credentials: 'same-origin' });
      if (t.ok) setThreads((await t.json()).threads);
      if (!activePartner) { setMessages([]); return; }
      const c = await fetch(`/api/messages/${activePartner}`, { credentials: 'same-origin' });
      if (c.ok) setMessages((await c.json()).messages);
    } catch {
      // network hiccup - next poll retries automatically
    }
  }, [activePartner]);

  useEffect(() => {
    setActivePartner(partnerId || null);
  }, [partnerId]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000); // polling = feels live, no page refresh
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(e) {
    e.preventDefault();
    if (!draft.trim() || !activePartner) return;
    setError('');
    try {
      const csrf = await (await fetch('/api/auth/csrf', { credentials: 'same-origin' })).json();
      const response = await fetch('/api/messages', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.csrfToken },
        body: JSON.stringify({
          recipientId: activePartner,
          listingId: listingId || undefined,
          body: draft.trim()
        })
      });
      if (!response.ok) { setError('Message could not be sent.'); return; }
      setDraft('');
      load();
    } catch {
      setError('Message could not be sent.');
    }
  }

  const activeThread = threads.find(t => t.partner_id === activePartner);

  return (
    <main className="chat-page">
      <h1>Messages</h1>
      {error && <p role="alert">{error}</p>}
      <div className="chat-layout">
        <aside className="chat-threads">
          <button type="button" className="nav-link" onClick={onBack}>
            Back to Marketplace
          </button>
          {threads.length === 0 && (
            <p>No conversations yet. Open a listing and use Message Seller.</p>
          )}
          {threads.map(t => (
            <button
              key={t.partner_id}
              type="button"
              className={t.partner_id === activePartner ? 'thread active' : 'thread'}
              onClick={() => setActivePartner(t.partner_id)}
            >
              <strong>{t.name}</strong>
              <span>{t.last_message}</span>
              {t.unread > 0 && <em>{t.unread} new</em>}
            </button>
          ))}
        </aside>
        <section className="chat-window">
          {activePartner ? (
            <>
              <h2>{activeThread ? activeThread.name : 'Conversation'}</h2>
              <div className="chat-messages">
                                {messages.map(m => (
                  <p key={m.id} className={m.sender_id === user.id ? 'mine' : 'theirs'}>
                    <strong>{m.sender_id === user.id ? 'You' : (activeThread ? activeThread.name : 'Seller')}</strong>{' '}
                    <span>{m.body}</span>
                  </p>
                ))}
                
                <div ref={bottomRef} />
              </div>
              <form onSubmit={send}>
                <input
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  placeholder="Type a message..."
                  maxLength={2000}
                />
                <button type="submit">Send</button>
              </form>
            </>
          ) : (
            <p>Select a conversation on the left, or message a seller from a listing.</p>
          )}
        </section>
      </div>
    </main>
  );
}

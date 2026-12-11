
import { useCallback, useEffect, useState } from 'react';
import './Chat.css';

export default function Chat({ currentUser, initialConversationId }) {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(
    initialConversationId || null
  );
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadConversations = useCallback(async () => {
    try {
      const response = await fetch('/api/chat/conversations', {
        credentials: 'same-origin'
      });

      if (!response.ok) {
        throw new Error('Unable to load conversations');
      }

      const data = await response.json();
      setConversations(data.conversations || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async () => {
    if (!selectedId) {
      setMessages([]);
      return;
    }

    try {
      const response = await fetch(
        `/api/chat/conversations/${selectedId}/messages`,
        { credentials: 'same-origin' }
      );

      if (!response.ok) {
        throw new Error('Unable to load messages');
      }

      const data = await response.json();
      setMessages(data.messages || []);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [selectedId]);

  useEffect(() => {
    loadConversations();

    const timer = setInterval(loadConversations, 10000);

    return () => clearInterval(timer);
  }, [loadConversations]);

  useEffect(() => {
    loadMessages();

    if (!selectedId) return undefined;

    const timer = setInterval(loadMessages, 3000);

    return () => clearInterval(timer);
  }, [loadMessages, selectedId]);

  async function handleSend(event) {
    event.preventDefault();

    const trimmed = messageText.trim();

    if (!selectedId || !trimmed || sending) return;

    if (trimmed.length > 2000) {
      setError('Message must be 2000 characters or fewer.');
      return;
    }

    setSending(true);
    setError('');

    try {
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      });

      if (!csrfResponse.ok) {
        throw new Error('Unable to verify your session');
      }

      const csrfData = await csrfResponse.json();

      const response = await fetch(
        `/api/chat/conversations/${selectedId}/messages`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': csrfData.csrfToken
          },
          body: JSON.stringify({ message: trimmed })
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Unable to send message');
      }

      setMessageText('');
      await loadMessages();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  const selectedConversation = conversations.find(
    (conversation) => Number(conversation.id) === Number(selectedId)
  );

  return (
    <section className="chat-page">
      <h2>My Messages</h2>
      <p>Chat securely with students about marketplace listings.</p>

      {error && <p className="chat-error" role="alert">{error}</p>}

      <div className="chat-layout">
        <aside className="chat-sidebar">
          <h3>Conversations</h3>

          {loading && <p>Loading conversations...</p>}

          {!loading && conversations.length === 0 && (
            <p>No conversations yet. Visit the marketplace to message a seller.</p>
          )}

          {conversations.map((conversation) => (
            <button
              type="button"
              key={conversation.id}
              className={
                Number(selectedId) === Number(conversation.id)
                  ? 'chat-conversation active'
                  : 'chat-conversation'
              }
              onClick={() => setSelectedId(conversation.id)}
            >
              <strong>{conversation.product_title}</strong>
              <span>Conversation #{conversation.id}</span>
            </button>
          ))}
        </aside>

        <div className="chat-main">
          {!selectedId ? (
            <p>Select a conversation to start chatting.</p>
          ) : (
            <>
              <div className="chat-header">
                <h3>
                  {selectedConversation?.product_title || 'Conversation'}
                </h3>
              </div>

              <div className="chat-messages" aria-live="polite">
                {messages.length === 0 && (
                  <p>No messages yet. Say hello!</p>
                )}

                {messages.map((message) => {
                  const mine =
                    Number(message.sender_id) === Number(currentUser?.id);

                  return (
                    <div
                      key={message.id}
                      className={
                        mine
                          ? 'chat-message mine'
                          : 'chat-message theirs'
                      }
                    >
                      <span className="chat-message-sender">
                        {mine ? 'You' : 'Other student'}
                      </span>

                      <p>{message.message_text}</p>

                      <small>
                        {new Date(message.created_at).toLocaleString()}
                      </small>
                    </div>
                  );
                })}
              </div>

              <form className="chat-compose" onSubmit={handleSend}>
                <label htmlFor="chat-message-input">
                  Your message
                </label>

                <textarea
                  id="chat-message-input"
                  value={messageText}
                  onChange={(event) => setMessageText(event.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="Write a message..."
                  disabled={sending}
                  required
                />

                <button type="submit" disabled={sending || !messageText.trim()}>
                  {sending ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

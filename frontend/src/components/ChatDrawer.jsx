import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../App';
import { X, Send, MessageSquare, ShieldAlert } from 'lucide-react';

export default function ChatDrawer({ isOpen, onClose, assignmentId, assignmentTitle }) {
  const { user, socket, addToast } = useAuth();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const roomName = assignmentId ? `chat_assign_${assignmentId}` : 'chat_general';

  // Fetch Message History
  useEffect(() => {
    if (!isOpen) return;

    const fetchHistory = async () => {
      setLoading(true);
      try {
        const url = assignmentId 
          ? `http://localhost:5000/api/chat/${assignmentId}`
          : 'http://localhost:5000/api/chat';

        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });
        if (response.ok) {
          const data = await response.json();
          setMessages(data);
        }
      } catch (err) {
        console.error('Error fetching chat history:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [isOpen, assignmentId]);

  // Handle Socket Room Connection
  useEffect(() => {
    if (!isOpen || !socket) return;

    // Join room
    socket.emit('join_room', roomName);

    // Listen for live messages
    socket.on('chat_message_received', (message) => {
      // Append message if it belongs to current active channel
      const msgAssignId = message.assignmentId ? Number(message.assignmentId) : null;
      const activeAssignId = assignmentId ? Number(assignmentId) : null;
      
      if (msgAssignId === activeAssignId) {
        setMessages((prev) => [...prev, message]);
      }
    });

    return () => {
      socket.emit('leave_room', roomName);
      socket.off('chat_message_received');
    };
  }, [isOpen, socket, roomName, assignmentId]);

  // Scroll to bottom helper
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  // Send Message handler
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const currentMsgText = newMessage;
    setNewMessage(''); // optimistic clear

    try {
      const url = assignmentId 
        ? `http://localhost:5000/api/chat/${assignmentId}`
        : 'http://localhost:5000/api/chat';

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ message: currentMsgText })
      });

      if (!response.ok) {
        const err = await response.json();
        addToast('Message fail', err.error, 'danger');
        setNewMessage(currentMsgText); // Restore on failure
      }
    } catch (err) {
      console.error(err);
      setNewMessage(currentMsgText);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop overlay */}
      <div 
        onClick={onClose}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.3)',
          backdropFilter: 'blur(2px)',
          zIndex: 190
        }}
      />

      {/* Slide-out Panel */}
      <div style={{
        position: 'fixed',
        top: 0,
        right: 0,
        width: '100%',
        maxWidth: '420px',
        height: '100vh',
        background: '#ffffff',
        boxShadow: '-8px 0 30px rgba(0, 0, 0, 0.1)',
        zIndex: 200,
        display: 'flex',
        flexDirection: 'column',
        borderLeft: '1px solid var(--border-color)'
      }}>
        {/* Drawer Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg-main)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ color: 'var(--primary)', display: 'flex' }}>
              <MessageSquare size={20} />
            </div>
            <div>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'Outfit' }}>
                {assignmentTitle ? 'Project Discussion' : 'General Classroom'}
              </h4>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '280px' }}>
                {assignmentTitle || 'Discussion board for verified classmates'}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-dim)', display: 'flex', padding: '6px', borderRadius: '50%', transition: 'background 0.2s' }}
            onMouseOver={(e) => e.currentTarget.style.background = '#e2e8f0'}
            onMouseOut={(e) => e.currentTarget.style.background = 'none'}
          >
            <X size={18} />
          </button>
        </div>

        {/* Message Feed list */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          background: '#f8fafc'
        }}>
          {loading ? (
            <div style={{ display: 'flex', flex: 1, justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: '8px' }}>
              <div style={{ width: '24px', height: '24px', border: '2px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'float 1s linear infinite' }}></div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Loading discussion...</span>
            </div>
          ) : messages.length === 0 ? (
            <div style={{ display: 'flex', flex: 1, justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: '10px', textAlign: 'center', padding: '0 20px', color: 'var(--text-dim)' }}>
              <MessageSquare size={36} strokeWidth={1.5} />
              <div>
                <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>No messages yet</p>
                <p style={{ fontSize: '0.75rem', marginTop: '2px' }}>Start the conversation by typing your project ideas below!</p>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = msg.senderId === user.id;
              const isInstructor = msg.sender?.role === 'admin';

              return (
                <div 
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '85%',
                    alignSelf: isMe ? 'flex-end' : 'flex-start'
                  }}
                >
                  {/* Sender details */}
                  {!isMe && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', paddingLeft: '4px' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>{msg.sender?.name}</span>
                      {isInstructor && (
                        <span style={{ fontSize: '0.6rem', background: 'var(--primary-glow)', color: 'var(--primary)', padding: '1px 5px', borderRadius: '3px', fontWeight: 800, textTransform: 'uppercase' }}>
                          Instructor
                        </span>
                      )}
                    </div>
                  )}

                  {/* Message bubble */}
                  <div style={{
                    padding: '12px 16px',
                    borderRadius: '16px',
                    borderTopRightRadius: isMe ? '2px' : '16px',
                    borderTopLeftRadius: isMe ? '16px' : '2px',
                    background: isMe ? 'var(--primary)' : '#ffffff',
                    color: isMe ? '#ffffff' : 'var(--text-primary)',
                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                    border: isMe ? 'none' : '1px solid var(--border-color)',
                    fontSize: '0.85rem',
                    lineHeight: '1.45',
                    wordBreak: 'break-word',
                    whiteSpace: 'pre-wrap'
                  }}>
                    {msg.message}
                  </div>

                  {/* Time label */}
                  <span style={{ 
                    fontSize: '0.65rem', 
                    color: 'var(--text-dim)', 
                    marginTop: '4px',
                    padding: '0 4px'
                  }}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input box form */}
        <form 
          onSubmit={handleSendMessage}
          style={{
            padding: '16px 20px',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            gap: '10px',
            alignItems: 'center',
            background: '#ffffff'
          }}
        >
          <input
            type="text"
            required
            placeholder="Type your question or updates..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            className="form-input"
            style={{ 
              flex: 1, 
              padding: '10px 14px', 
              fontSize: '0.85rem',
              borderRadius: '8px'
            }}
          />
          <button 
            type="submit"
            className="btn btn-primary"
            style={{ 
              padding: '10px', 
              borderRadius: '8px',
              width: '38px',
              height: '38px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </>
  );
}

import React, { useState } from 'react';
import { useAuth } from '../App';
import { BookOpen, User, Mail, Lock, Clipboard, LogIn } from 'lucide-react';

export default function LoginRegister() {
  const { login } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState('student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    const url = isLogin 
      ? 'http://localhost:5000/api/auth/login' 
      : 'http://localhost:5000/api/auth/register';

    const payload = isLogin 
      ? { email, password } 
      : { name, email, password, role, rollNumber: role === 'student' ? rollNumber : null };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong.');
      }

      if (isLogin) {
        login(data.token, data.user);
      } else {
        setMessage(data.message);
        setIsLogin(true);
        setPassword('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '90vh',
      padding: '40px 0'
    }}>
      <div className="glass-card animate-float" style={{
        width: '100%',
        maxHeight: 'none',
        maxWidth: '460px',
        padding: '40px',
        textAlign: 'center',
        background: '#ffffff',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-premium)'
      }}>
        {/* Logo Icon */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{
            display: 'inline-flex',
            padding: '16px',
            background: 'var(--primary-glow)',
            borderRadius: '16px',
            marginBottom: '16px',
            color: 'var(--primary)'
          }}>
            <BookOpen size={36} />
          </div>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '6px', color: 'var(--text-primary)' }}>
            <span>Sign In to </span>
            <span style={{ color: 'var(--primary)' }}>AssignHub</span>
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Verification-gated assignment tracker
          </p>
        </div>

        {/* Auth Switcher */}
        <div className="auth-switch">
          <button 
            type="button"
            className={`auth-switch-btn ${isLogin ? 'active' : ''}`}
            onClick={() => { setIsLogin(true); setError(''); setMessage(''); }}
          >
            Sign In
          </button>
          <button 
            type="button"
            className={`auth-switch-btn ${!isLogin ? 'active' : ''}`}
            onClick={() => { setIsLogin(false); setError(''); setMessage(''); }}
          >
            Sign Up
          </button>
        </div>

        {/* Feedback badges */}
        {error && (
          <div className="badge-pill badge-danger" style={{ display: 'flex', width: '100%', padding: '10px 14px', borderRadius: '8px', marginBottom: '20px', textTransform: 'none', letterSpacing: 'normal', fontSize: '0.8rem', fontWeight: 600 }}>
            {error}
          </div>
        )}
        {message && (
          <div className="badge-pill badge-approved" style={{ display: 'flex', width: '100%', padding: '10px 14px', borderRadius: '8px', marginBottom: '20px', textTransform: 'none', letterSpacing: 'normal', fontSize: '0.8rem', fontWeight: 600 }}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <>
              {/* Register Role Toggle */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
                <button
                  type="button"
                  onClick={() => setRole('student')}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid',
                    borderColor: role === 'student' ? 'var(--primary)' : 'var(--border-color)',
                    background: role === 'student' ? 'var(--primary-glow)' : '#f8fafc',
                    color: role === 'student' ? 'var(--primary)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 700
                  }}
                >
                  As Student
                </button>
                <button
                  type="button"
                  onClick={() => setRole('admin')}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid',
                    borderColor: role === 'admin' ? 'var(--primary)' : 'var(--border-color)',
                    background: role === 'admin' ? 'var(--primary-glow)' : '#f8fafc',
                    color: role === 'admin' ? 'var(--primary)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 700
                  }}
                >
                  As Instructor
                </button>
              </div>

              <div className="form-group">
                <label className="form-label">Full Name</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '16px', top: '15px' }} />
                  <input
                    type="text"
                    required
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: '44px' }}
                  />
                </div>
              </div>

              {role === 'student' && (
                <div className="form-group">
                  <label className="form-label">Roll / Student Number</label>
                  <div style={{ position: 'relative' }}>
                    <Clipboard size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '16px', top: '15px' }} />
                    <input
                      type="text"
                      required
                      placeholder="e.g. CS-2026-084"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      className="form-input"
                      style={{ paddingLeft: '44px' }}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '16px', top: '15px' }} />
              <input
                type="email"
                required
                placeholder="you@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '44px' }}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '32px' }}>
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '16px', top: '15px' }} />
              <input
                type="password"
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '44px' }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary"
            style={{ width: '100%', height: '48px', fontSize: '0.95rem' }}
          >
            {submitting ? (
              <div style={{ width: '20px', height: '20px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'float 1s linear infinite' }}></div>
            ) : (
              <>
                <LogIn size={16} />
                <span>{isLogin ? 'Log In' : 'Sign Up'}</span>
              </>
            )}
          </button>
        </form>

        {!isLogin && role === 'student' && (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '16px', lineHeight: '1.4' }}>
            * Note: To restrict attendance, student logins are locked until an administrator manually verifies and approves your roll number.
          </p>
        )}
      </div>
    </div>
  );
}

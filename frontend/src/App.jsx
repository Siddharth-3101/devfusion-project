import React, { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, NavLink, useLocation } from 'react-router-dom';
import io from 'socket.io-client';
import { 
  Bell, LogOut, Award, Flame, User as UserIcon, BookOpen, 
  BarChart2, ShieldCheck, Send, FileText, Users, Trophy, MessageSquare
} from 'lucide-react';
import LoginRegister from './pages/LoginRegister';
import AdminDashboard from './pages/AdminDashboard';
import StudentDashboard from './pages/StudentDashboard';
import ChatDrawer from './components/ChatDrawer';

// Create Global Auth Context
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export default function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);

  // Chat Drawer State
  const [chatAssignId, setChatAssignId] = useState(null);
  const [chatAssignTitle, setChatAssignTitle] = useState('');
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);

  // Authenticate user on mount
  useEffect(() => {
    const fetchUser = async () => {
      const savedToken = localStorage.getItem('token');
      if (savedToken) {
        try {
          const response = await fetch('http://localhost:5000/api/auth/me', {
            headers: {
              'Authorization': `Bearer ${savedToken}`
            }
          });
          if (response.ok) {
            const data = await response.json();
            setUser(data);
          } else {
            logout();
          }
        } catch (error) {
          console.error('Auth verification error:', error);
        }
      }
      setLoading(false);
    };

    fetchUser();
  }, [token]);

  // Request Notification Permissions
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Set up WebSockets when authenticated
  useEffect(() => {
    if (user && user.isApproved) {
      const newSocket = io('http://localhost:5000');
      setSocket(newSocket);

      newSocket.emit('register_user', user.id);

      // Listen for notifications
      newSocket.on('new_notification', (notification) => {
        addToast(notification.title, notification.message, notification.type);
        setNotifications(prev => [notification, ...prev]);
        triggerBrowserPush(notification.title, notification.message);
      });

      // Listen for assignments
      newSocket.on('assignment_added', (assignment) => {
        if (user.role === 'student') {
          addToast('📚 New Assignment!', `"${assignment.title}" has been posted.`, 'assignment');
          triggerBrowserPush('📚 New Assignment Posted', assignment.title);
        }
      });

      // Listen for live submissions (Admin side)
      newSocket.on('new_submission_received', (data) => {
        if (user.role === 'admin') {
          addToast('📝 Submission Received!', `${data.studentName} submitted "${data.assignmentTitle}"`, 'general');
        }
      });

      // Fetch initial notifications
      fetch('http://localhost:5000/api/notifications', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      })
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) setNotifications(data);
        })
        .catch(console.error);

      return () => {
        newSocket.disconnect();
      };
    }
  }, [user]);

  const addToast = (title, message, type) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 5000);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const triggerBrowserPush = (title, body) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/favicon.svg'
      });
    }
  };

  const login = (newToken, newUser) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
    if (socket) {
      socket.disconnect();
    }
  };

  const markNotificationsAsRead = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/notifications/mark-read', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column', gap: '20px', background: '#f8fafc' }}>
        <div style={{ width: '40px', height: '40px', border: '3px solid #e2e8f0', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'float 1s linear infinite' }}></div>
        <p style={{ color: 'var(--text-muted)', fontFamily: 'Outfit', fontWeight: 600 }}>Loading AssignHub...</p>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ 
      user, token, login, logout, addToast, socket, notifications, unreadCount, markNotificationsAsRead,
      openChat: (id, title) => {
        setChatAssignId(id);
        setChatAssignTitle(title);
        setChatDrawerOpen(true);
      }
    }}>
      <Router>
        <div className="app-container">
          {/* 1. LEFT SIDEBAR PANEL */}
          {user && (
            <aside className="app-sidebar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingBottom: '24px', borderBottom: '1px solid var(--border-color)', marginBottom: '16px' }}>
                <div style={{ padding: '8px', background: 'var(--primary)', borderRadius: '8px', color: '#fff', display: 'flex' }}>
                  <BookOpen size={22} />
                </div>
                <div>
                  <span style={{ fontSize: '1.25rem', fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-primary)' }}>
                    AssignHub
                  </span>
                  <div style={{ fontSize: '0.65rem', background: user.role === 'admin' ? 'var(--primary-glow)' : '#f1f5f9', color: user.role === 'admin' ? 'var(--primary)' : 'var(--text-muted)', padding: '1px 6px', borderRadius: '4px', textTransform: 'uppercase', fontWeight: 700, display: 'inline-block', marginTop: '2px' }}>
                    {user.role === 'admin' ? 'Instructor' : 'Student'}
                  </div>
                </div>
              </div>

              {/* Sidebar items based on auth role */}
              <nav className="sidebar-menu">
                {user.role === 'admin' ? (
                  <>
                    <NavLink to="/admin/overview" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                      <BarChart2 size={18} />
                      <span>Overview</span>
                    </NavLink>
                    <NavLink to="/admin/approvals" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                      <ShieldCheck size={18} />
                      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                        <span>Approvals</span>
                        {unreadCount > 0 && <span style={{ background: 'var(--primary)', color: '#fff', fontSize: '0.7rem', padding: '1px 6px', borderRadius: '10px' }} />}
                      </div>
                    </NavLink>
                    <NavLink to="/admin/assignments" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                      <Send size={18} />
                      <span>Assignments</span>
                    </NavLink>
                    <NavLink to="/admin/submissions" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                      <FileText size={18} />
                      <span>Submissions</span>
                    </NavLink>
                    <NavLink to="/admin/students" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                      <Users size={18} />
                      <span>Student DB</span>
                    </NavLink>
                  </>
                ) : (
                  <>
                    <NavLink to="/student/assignments" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                      <BookOpen size={18} />
                      <span>Assignments</span>
                    </NavLink>
                    <NavLink to="/student/badges" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                      <Award size={18} />
                      <span>Badges</span>
                    </NavLink>
                    <NavLink to="/student/leaderboard" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
                      <Trophy size={18} />
                      <span>Leaderboard</span>
                    </NavLink>
                  </>
                )}
                <button 
                  type="button"
                  onClick={() => {
                    setChatAssignId(null);
                    setChatAssignTitle('');
                    setChatDrawerOpen(true);
                  }}
                  className="sidebar-link"
                  style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left', marginTop: '12px' }}
                >
                  <MessageSquare size={18} />
                  <span>Class Chat</span>
                </button>
              </nav>

              {/* User bottom metadata and logout in sidebar */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 8px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: user.role === 'admin' ? 'var(--primary)' : 'var(--text-muted)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.9rem' }}>
                    {user.name.charAt(0)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
                  </div>
                </div>
                <button 
                  onClick={logout} 
                  className="btn btn-secondary"
                  style={{ width: '100%', padding: '10px', fontSize: '0.85rem', color: 'var(--primary)', borderColor: 'var(--primary-glow)', background: 'var(--primary-glow)' }}
                  onMouseOver={(e) => { e.currentTarget.style.background = 'rgba(220, 38, 38, 0.2)' }}
                  onMouseOut={(e) => { e.currentTarget.style.background = 'var(--primary-glow)' }}
                >
                  <LogOut size={16} />
                  <span>Log Out</span>
                </button>
              </div>
            </aside>
          )}

          {/* 2. RIGHT APP CONTAINER */}
          <div className="app-main-content">
            {/* Header top bar */}
            {user && (
              <header className="app-header">
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontFamily: 'Outfit', fontWeight: 700, color: 'var(--text-primary)' }}>
                    <HeaderTitle />
                  </h2>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                  {user.role === 'student' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', paddingRight: '16px', borderRight: '1px solid var(--border-color)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--warning)', fontWeight: 700 }} title="Consecutive Streak">
                        <Flame size={18} fill="currentColor" />
                        <span>{user.currentStreak} 🔥</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--primary)', fontWeight: 700 }} title="XP Points">
                        <Award size={18} />
                        <span>{user.xpPoints} XP</span>
                      </div>
                    </div>
                  )}

                  {/* Notification Bell Dropdown */}
                  <div style={{ position: 'relative' }}>
                    <button 
                      onClick={() => {
                        setShowNotificationsDropdown(!showNotificationsDropdown);
                        if (!showNotificationsDropdown && unreadCount > 0) {
                          markNotificationsAsRead();
                        }
                      }} 
                      className="btn btn-secondary"
                      style={{ border: '1px solid var(--border-color)', display: 'flex', padding: '10px', borderRadius: '50%' }}
                    >
                      <Bell size={18} color="var(--text-muted)" />
                      {unreadCount > 0 && (
                        <span style={{ position: 'absolute', top: '-2px', right: '-2px', background: 'var(--primary)', color: '#fff', fontSize: '0.65rem', width: '18px', height: '18px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                          {unreadCount}
                        </span>
                      )}
                    </button>

                    {showNotificationsDropdown && (
                      <div style={{
                        position: 'absolute',
                        right: 0,
                        top: '45px',
                        width: '320px',
                        background: '#ffffff',
                        border: '1px solid var(--border-color)',
                        borderRadius: '12px',
                        boxShadow: 'var(--shadow-premium)',
                        padding: '12px',
                        zIndex: 1000,
                        maxHeight: '400px',
                        overflowY: 'auto'
                      }}>
                        <h4 style={{ fontSize: '0.9rem', marginBottom: '8px', paddingBottom: '8px', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>Recent Notifications</h4>
                        {notifications.length === 0 ? (
                          <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', textAlign: 'center', padding: '20px 0' }}>No notifications yet</p>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {notifications.map(n => (
                              <div key={n.id} style={{
                                padding: '10px',
                                borderRadius: '8px',
                                background: n.isRead ? 'rgba(0,0,0,0.01)' : 'var(--primary-glow)',
                                borderLeft: n.isRead ? '2px solid transparent' : '2px solid var(--primary)',
                                fontSize: '0.8rem'
                              }}>
                                <div style={{ fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '2px' }}>{n.title}</div>
                                <div style={{ color: 'var(--text-muted)' }}>{n.message}</div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                                  {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </header>
            )}

            {/* Toast HUD alerts */}
            <div className="toast-container">
              {toasts.map(toast => (
                <div key={toast.id} className="toast">
                  <div className="toast-header">
                    <span className="toast-title">{toast.title}</span>
                    <button className="toast-close" onClick={() => removeToast(toast.id)}>&times;</button>
                  </div>
                  <div className="toast-body">{toast.message}</div>
                </div>
              ))}
            </div>

            {/* Content body containing dashboard panels */}
            <main className={user ? 'content-body' : ''}>
              <Routes>
                <Route path="/login" element={
                  user ? (
                    user.role === 'admin' ? <Navigate to="/admin/overview" /> : <Navigate to="/student/assignments" />
                  ) : (
                    <LoginRegister />
                  )
                } />
                
                <Route path="/admin/*" element={
                  user && user.role === 'admin' ? (
                    <AdminDashboard />
                  ) : (
                    <Navigate to="/login" />
                  )
                } />

                <Route path="/student/*" element={
                  user && user.role === 'student' ? (
                    <StudentDashboard />
                  ) : (
                    <Navigate to="/login" />
                  )
                } />

                <Route path="*" element={
                  user ? (
                    user.role === 'admin' ? <Navigate to="/admin/overview" /> : <Navigate to="/student/assignments" />
                  ) : (
                    <Navigate to="/login" />
                  )
                } />
              </Routes>
            </main>
          </div>
        </div>
        <ChatDrawer 
          isOpen={chatDrawerOpen} 
          onClose={() => setChatDrawerOpen(false)} 
          assignmentId={chatAssignId} 
          assignmentTitle={chatAssignTitle} 
        />
      </Router>
    </AuthContext.Provider>
  );
}

// Subcomponent to dynamic print page titles in Header Topbar
function HeaderTitle() {
  const location = useLocation();
  const path = location.pathname;

  if (path.includes('/admin/overview')) return 'Instructor Dashboard Overview';
  if (path.includes('/admin/approvals')) return 'Student Verification Gateway';
  if (path.includes('/admin/assignments')) return 'Assignment Manager';
  if (path.includes('/admin/submissions')) return 'Submissions Registry';
  if (path.includes('/admin/students')) return 'Approved Student database';
  
  if (path.includes('/student/assignments')) return 'Assignments Board';
  if (path.includes('/student/badges')) return 'Achievements Inventory';
  if (path.includes('/student/leaderboard')) return 'Course Leaderboard rankings';

  return 'Dashboard';
}

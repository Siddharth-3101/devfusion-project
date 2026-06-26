import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../App';
import { 
  Award, Flame, Calendar, Link as LinkIcon, Download, 
  Upload, CheckCircle2, AlertTriangle, Clock, ShieldCheck, Trophy, Sparkles, MessageSquare
} from 'lucide-react';

export default function StudentDashboard() {
  const { addToast } = useAuth();

  // Gamification Data
  const [gamification, setGamification] = useState({
    xpPoints: 0,
    currentLevel: 1,
    xpInCurrentLevel: 0,
    xpNeededForNextLevel: 500,
    currentStreak: 0,
    badges: [],
    submissionCount: 0,
    onTimeSubmissions: 0
  });

  // Assignments State
  const [assignments, setAssignments] = useState([]);
  
  // Leaderboard State
  const [leaderboard, setLeaderboard] = useState([]);

  // Submit Modal State
  const [submittingAssignId, setSubmittingAssignId] = useState(null);
  const [textContent, setTextContent] = useState('');
  const [file, setFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Rewards Popup State
  const [rewardsUnlocked, setRewardsUnlocked] = useState(null);

  // Fetch student data
  const fetchData = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const gamRes = await fetch('http://localhost:5000/api/student/gamification', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (gamRes.ok) setGamification(await gamRes.json());

      const assignRes = await fetch('http://localhost:5000/api/student/assignments', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (assignRes.ok) setAssignments(await assignRes.json());

      const leadRes = await fetch('http://localhost:5000/api/student/leaderboard', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (leadRes.ok) setLeaderboard(await leadRes.json());
    } catch (e) {
      console.error('Error fetching student data:', e);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  // Submit handler
  const handleSubmitSolution = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append('textContent', textContent);
    if (file) {
      formData.append('submissionFile', file);
    }

    try {
      const response = await fetch(`http://localhost:5000/api/student/submit/${submittingAssignId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        setRewardsUnlocked(data.rewards);
        addToast('Solution Submitted! 🎉', `You earned +${data.rewards.xpEarned} XP!`, 'success');
        
        setSubmittingAssignId(null);
        setTextContent('');
        setFile(null);
        fetchData();
      } else {
        addToast('Submission Failed', data.error, 'danger');
      }
    } catch (err) {
      console.error(err);
      addToast('Error', 'Connection failed.', 'danger');
    } finally {
      setIsSubmitting(false);
    }
  };

  const levelProgressPercent = Math.min(100, Math.round((gamification.xpInCurrentLevel / gamification.xpNeededForNextLevel) * 100));

  return (
    <div>
      {/* 1. GAMIFICATION PROFILE BANNER - Light white & red theme */}
      <div className="glass-card" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '24px',
        background: 'linear-gradient(135deg, #ffffff 0%, rgba(220, 38, 38, 0.02) 100%)',
        border: '1px solid var(--border-color)',
        borderRadius: '20px',
        padding: '28px',
        marginBottom: '32px'
      }}>
        {/* User Level and XP progress bar */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '14px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '56px',
              height: '56px',
              borderRadius: '12px',
              background: 'var(--primary)',
              color: '#fff',
              fontSize: '1.6rem',
              fontWeight: 800,
              boxShadow: '0 4px 10px rgba(220, 38, 38, 0.2)'
            }}>
              {gamification.currentLevel}
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', color: 'var(--text-primary)' }}>Level {gamification.currentLevel}</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{gamification.xpPoints} Total XP points</p>
            </div>
          </div>
          
          {/* Level gauge bar */}
          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
              <span>Progress to Level {gamification.currentLevel + 1}</span>
              <span style={{ fontWeight: 600 }}>{gamification.xpInCurrentLevel} / {gamification.xpNeededForNextLevel} XP</span>
            </div>
            <div style={{ width: '100%', height: '8px', background: 'var(--bg-input)', borderRadius: '999px', overflow: 'hidden' }}>
              <div style={{ width: `${levelProgressPercent}%`, height: '100%', background: 'var(--primary)', borderRadius: '999px', transition: 'width 0.4s ease-out' }}></div>
            </div>
          </div>
        </div>

        {/* Streak Stats card */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', background: '#ffffff', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '16px' }}>
          <div style={{
            display: 'inline-flex',
            padding: '10px',
            background: 'rgba(249, 115, 22, 0.08)',
            color: 'var(--warning)',
            borderRadius: '12px',
            animation: gamification.currentStreak > 0 ? 'float 3s ease-in-out infinite' : 'none'
          }}>
            <Flame size={28} fill={gamification.currentStreak > 0 ? 'currentColor' : 'none'} />
          </div>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--warning)' }}>{gamification.currentStreak} Days</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Consecutive Streak</div>
          </div>
        </div>

        {/* Submissions Stats summary */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', background: '#ffffff', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '16px' }}>
          <div style={{
            display: 'inline-flex',
            padding: '10px',
            background: 'rgba(16, 185, 129, 0.08)',
            color: 'var(--success)',
            borderRadius: '12px'
          }}>
            <ShieldCheck size={28} />
          </div>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--success)' }}>
              {gamification.submissionCount}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Completed Tasks ({gamification.onTimeSubmissions} on-time)
            </div>
          </div>
        </div>
      </div>

      {/* Nested Routing Components */}
      <Routes>
        <Route path="assignments" element={
          <AssignmentsTab 
            assignments={assignments} 
            setSubmittingAssignId={setSubmittingAssignId} 
          />
        } />
        
        <Route path="badges" element={
          <BadgesTab gamification={gamification} />
        } />
        
        <Route path="leaderboard" element={
          <LeaderboardTab leaderboard={leaderboard} />
        } />

        <Route path="*" element={<Navigate to="assignments" />} />
      </Routes>

      {/* Solution Submit Modal Popup */}
      {submittingAssignId && (
        <div className="reward-modal-backdrop">
          <div className="reward-modal" style={{ width: '90%', maxWidth: '480px' }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '8px', color: 'var(--text-primary)' }}>Submit Solution</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '20px' }}>Submit written answers or upload files. XP is awarded instantly.</p>
            
            <form onSubmit={handleSubmitSolution}>
              <div className="form-group">
                <label className="form-label">Written Answer</label>
                <textarea
                  rows={5}
                  placeholder="Type or copy paste your text details here..."
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  className="form-input"
                  style={{ resize: 'vertical', fontSize: '0.85rem' }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Attachment File</label>
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files[0])}
                  className="form-input"
                  style={{ padding: '8px' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setSubmittingAssignId(null);
                    setTextContent('');
                    setFile(null);
                  }}
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  {isSubmitting ? 'Submitting...' : 'Upload & Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rewards celebrations overlay */}
      {rewardsUnlocked && (
        <div className="reward-modal-backdrop" style={{ pointerEvents: 'auto' }}>
          {/* Confetti waterfall */}
          <div className="confetti-canvas-overlay">
            {Array.from({ length: 40 }).map((_, i) => {
              const delay = (Math.random() * 2).toFixed(2);
              const left = (Math.random() * 100).toFixed(0);
              const color = ['#dc2626', '#991b1b', '#f97316', '#fbbf24', '#10b981'][Math.floor(Math.random() * 5)];
              return (
                <div 
                  key={i} 
                  className="confetti-piece"
                  style={{
                    left: `${left}%`,
                    animationDelay: `${delay}s`,
                    backgroundColor: color,
                    transform: `rotate(${Math.random() * 360}deg)`
                  }}
                />
              );
            })}
          </div>

          <div className="reward-modal">
            <div className="reward-icon-container">🎉</div>
            <h2 className="text-gradient-red" style={{ fontSize: '1.6rem', marginBottom: '4px' }}>Assignment Submitted!</h2>
            <p style={{ fontSize: '0.85rem' }}>Your task solution was received by the instructor.</p>
            
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', margin: '20px 0' }}>
              <div style={{ background: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '10px 16px', minWidth: '90px' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--success)' }}>+{rewardsUnlocked.xpEarned}</div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)', fontWeight: 600 }}>XP Points</div>
              </div>
              <div style={{ background: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '10px 16px', minWidth: '90px' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--warning)' }}>🔥 {rewardsUnlocked.currentStreak}</div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)', fontWeight: 600 }}>Streak Days</div>
              </div>
            </div>

            {/* New Badges */}
            {rewardsUnlocked.badgesUnlocked.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '0.8rem', color: 'var(--primary)', textTransform: 'uppercase', marginBottom: '8px', fontWeight: 700 }}>Badge Achievements Unlocked!</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {rewardsUnlocked.badgesUnlocked.map((b, i) => (
                    <div key={i} className="reward-badge-item">
                      <div className="reward-badge-icon">{b.badgeIcon}</div>
                      <div className="reward-badge-details">
                        <h4>{b.badgeName}</h4>
                        <p>{b.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => setRewardsUnlocked(null)}
              className="btn btn-primary"
              style={{ padding: '10px 24px', width: '100%', marginTop: '10px' }}
            >
              <Sparkles size={16} />
              <span>Great!</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// SUB-TAB COMPONENTS
// ==========================================

function AssignmentsTab({ assignments, setSubmittingAssignId }) {
  const { openChat } = useAuth();
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '20px' }}>
        {assignments.map(a => {
          const sub = a.submission;
          const isOverdue = new Date() > new Date(a.deadline) && !sub;

          return (
            <div key={a.id} className="glass-card interactive" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '24px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px', gap: '10px' }}>
                  <h4 style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>{a.title}</h4>
                  {sub ? (
                    <span className={`badge-pill ${sub.isLate ? 'badge-pending' : 'badge-approved'}`} style={{ fontSize: '0.6rem' }}>
                      {sub.isLate ? 'Late Submited' : 'Completed'}
                    </span>
                  ) : isOverdue ? (
                    <span className="badge-pill badge-danger" style={{ fontSize: '0.6rem' }}>
                      Overdue
                    </span>
                  ) : (
                    <span className="badge-pill badge-pending" style={{ fontSize: '0.6rem', color: 'var(--primary)', background: 'var(--primary-glow)', borderColor: 'rgba(220,38,38,0.2)' }}>
                      Assigned
                    </span>
                  )}
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: 1.4 }}>
                  {a.description}
                </p>
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--text-dim)', marginBottom: '14px' }}>
                  <Clock size={12} />
                  <span>Deadline: {new Date(a.deadline).toLocaleString()}</span>
                </div>

                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', gap: '4px' }}>
                  <button 
                    onClick={() => openChat(a.id, a.title)}
                    type="button"
                    className="btn btn-secondary" 
                    style={{ padding: '6px 10px', fontSize: '0.7rem', color: 'var(--primary)', borderColor: 'var(--primary-glow)', background: 'var(--primary-glow)' }}
                  >
                    <MessageSquare size={12} />
                    <span>Discuss</span>
                  </button>
                  {a.filePath && (
                    <a href={`http://localhost:5000${a.filePath}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: '0.7rem' }}>
                      <Download size={12} />
                      <span>File</span>
                    </a>
                  )}
                  {a.linkUrl && (
                    <a href={a.linkUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: '0.7rem' }}>
                      <LinkIcon size={12} />
                      <span>Link</span>
                    </a>
                  )}
                </div>

                  {sub ? (
                    <div style={{ textAlign: 'right', fontSize: '0.75rem' }}>
                      {sub.status === 'graded' ? (
                        <div>Grade: <span style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '0.85rem' }}>{sub.grade}</span></div>
                      ) : (
                        <div style={{ color: 'var(--text-dim)' }}>Pending Grade</div>
                      )}
                      <div style={{ color: 'var(--success)', fontWeight: 'bold', fontSize: '0.7rem', marginTop: '2px' }}>+{sub.xpEarned} XP</div>
                    </div>
                  ) : isOverdue ? (
                    <div style={{ color: 'var(--danger)', fontSize: '0.75rem', fontWeight: 700 }}>Late (0 XP)</div>
                  ) : (
                    <button
                      onClick={() => setSubmittingAssignId(a.id)}
                      className="btn btn-primary"
                      style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                    >
                      <Upload size={12} />
                      <span>Submit</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BadgesTab({ gamification }) {
  const allPossibleBadges = [
    { name: 'First Submission', icon: '🏆', desc: 'Completed your very first assignment submission!' },
    { name: '7-Day Streak', icon: '🔥', desc: 'Maintained an active streak of 7 consecutive days!' },
    { name: 'Perfect Attendance', icon: '⚡', desc: 'Submitted every single assignment on time!' },
    { name: 'Early Bird', icon: '⏰', desc: 'Submitted 3 or more assignments at least 24 hours before the deadline!' }
  ];

  return (
    <div className="glass-card">
      <h3 style={{ fontSize: '1.25rem', marginBottom: '8px', color: 'var(--text-primary)' }}>Unlocked Achievements</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '24px' }}>Complete assignments early and maintain active streaks to earn badges and XP boosts.</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px' }}>
        {allPossibleBadges.map((badge, idx) => {
          const unlockedBadge = gamification.badges.find(
            b => b.badgeName.toLowerCase() === badge.name.toLowerCase()
          );
          const isUnlocked = !!unlockedBadge;

          return (
            <div 
              key={idx} 
              className="glass-card" 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '16px', 
                opacity: isUnlocked ? 1 : 0.45, 
                border: isUnlocked ? '1px solid rgba(220, 38, 38, 0.2)' : '1px solid var(--border-color)',
                background: isUnlocked ? 'radial-gradient(circle at top, rgba(220, 38, 38, 0.02) 0%, #ffffff 80%)' : '#fafafa'
              }}
            >
              <div style={{ 
                fontSize: '2.2rem'
              }}>
                {badge.icon}
              </div>
              <div>
                <h4 style={{ fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: '2px' }}>
                  {badge.name}
                </h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                  {badge.desc}
                </p>
                {isUnlocked && (
                  <span style={{ fontSize: '0.65rem', color: 'var(--primary)', fontWeight: 'bold', display: 'block', marginTop: '4px' }}>
                    Earned: {new Date(unlockedBadge.awardedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LeaderboardTab({ leaderboard }) {
  const { user } = useAuth();
  return (
    <div className="glass-card">
      <h3 style={{ fontSize: '1.25rem', marginBottom: '8px', color: 'var(--text-primary)' }}>Student Standings</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '20px' }}>Rankings based on total XP points accumulated during the course.</p>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '600px' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              <th style={{ padding: '12px' }}>Standing</th>
              <th style={{ padding: '12px' }}>Student</th>
              <th style={{ padding: '12px' }}>Roll Number</th>
              <th style={{ padding: '12px' }}>Streak</th>
              <th style={{ padding: '12px' }}>Badges Count</th>
              <th style={{ padding: '12px' }}>Total XP</th>
            </tr>
          </thead>
          <tbody>
            {leaderboard.map((student) => {
              const isCurrentUser = student.rollNumber === user.rollNumber;
              return (
                <tr 
                  key={student.id} 
                  style={{ 
                    borderBottom: '1px solid var(--border-color)', 
                    fontSize: '0.85rem',
                    background: isCurrentUser ? 'var(--primary-glow)' : 'none',
                    borderLeft: isCurrentUser ? '3px solid var(--primary)' : 'none',
                    fontWeight: isCurrentUser ? 'bold' : 'normal'
                  }}
                >
                  <td style={{ padding: '14px 12px' }}>
                    <span className={`rank-badge rank-${student.rank <= 3 ? student.rank : 'other'}`}>
                      {student.rank}
                    </span>
                  </td>
                  <td style={{ padding: '14px 12px', color: 'var(--text-primary)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>{student.name}</span>
                      {isCurrentUser && <span style={{ fontSize: '0.6rem', background: 'var(--primary)', color: '#fff', padding: '1px 5px', borderRadius: '3px', fontWeight: 'bold' }}>YOU</span>}
                    </div>
                  </td>
                  <td style={{ padding: '14px 12px', color: 'var(--text-muted)' }}>{student.rollNumber}</td>
                  <td style={{ padding: '14px 12px', color: 'var(--warning)', fontWeight: 600 }}>🔥 {student.currentStreak} day</td>
                  <td style={{ padding: '14px 12px', color: 'var(--primary)', fontWeight: 600 }}>{student.badgeCount} achievements</td>
                  <td style={{ padding: '14px 12px', color: 'var(--primary)', fontWeight: 'bold' }}>{student.xpPoints} XP</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

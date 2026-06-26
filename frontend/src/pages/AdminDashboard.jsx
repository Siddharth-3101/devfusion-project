import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../App';
import { 
  Users, CheckCircle, XCircle, FileText, Send, Calendar, 
  Link as LinkIcon, Download, Check, AlertCircle, BarChart2, Star, Award, Trophy, MessageSquare
} from 'lucide-react';



export default function AdminDashboard() {
  const { addToast } = useAuth();
  
  // Stats State
  const [stats, setStats] = useState({
    activeStudents: 0,
    pendingApprovals: 0,
    totalAssignments: 0,
    totalSubmissions: 0,
    totalLateSubmissions: 0,
    completionPercentage: 0,
    latePercentage: 0,
    topStudents: []
  });

  // Data States
  const [pendingStudents, setPendingStudents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [studentsList, setStudentsList] = useState([]);

  // Assignment Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [deadline, setDeadline] = useState('');
  const [file, setFile] = useState(null);
  const [creatingAssignment, setCreatingAssignment] = useState(false);

  // Grading State
  const [gradingSubId, setGradingSubId] = useState(null);
  const [selectedGrade, setSelectedGrade] = useState('A+');
  const [submittingGrade, setSubmittingGrade] = useState(false);

  // Fetch data
  const fetchData = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const statsRes = await fetch('http://localhost:5000/api/admin/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (statsRes.ok) setStats(await statsRes.json());

      const approvalsRes = await fetch('http://localhost:5000/api/admin/pending-students', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (approvalsRes.ok) setPendingStudents(await approvalsRes.json());

      const assignmentsRes = await fetch('http://localhost:5000/api/admin/assignments', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (assignmentsRes.ok) setAssignments(await assignmentsRes.json());

      const submissionsRes = await fetch('http://localhost:5000/api/admin/submissions', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (submissionsRes.ok) setSubmissions(await submissionsRes.json());

      const studentsRes = await fetch('http://localhost:5000/api/admin/students', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (studentsRes.ok) setStudentsList(await studentsRes.json());
    } catch (e) {
      console.error('Error fetching admin data:', e);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 8000);
    return () => clearInterval(interval);
  }, []);

  // Approve student handler
  const handleApprove = async (id, name) => {
    try {
      const response = await fetch(`http://localhost:5000/api/admin/approve-student/${id}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (response.ok) {
        addToast('Student Approved!', `'${name}' verified. Access granted.`, 'success');
        fetchData();
      } else {
        const err = await response.json();
        addToast('Error', err.error, 'danger');
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Reject/Delete student handler
  const handleReject = async (id, name) => {
    if (!window.confirm(`Are you sure you want to reject the registration request for '${name}'?`)) return;
    try {
      const response = await fetch(`http://localhost:5000/api/admin/reject-student/${id}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (response.ok) {
        addToast('Request Rejected', `'${name}' profile has been deleted.`, 'general');
        fetchData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Create Assignment handler
  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    setCreatingAssignment(true);

    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('linkUrl', linkUrl);
    formData.append('deadline', deadline);
    if (file) {
      formData.append('assignmentFile', file);
    }

    try {
      const response = await fetch('http://localhost:5000/api/admin/assignments', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      if (response.ok) {
        addToast('Published!', `Assignment "${title}" posted successfully.`, 'success');
        setTitle('');
        setDescription('');
        setLinkUrl('');
        setDeadline('');
        setFile(null);
        const fileInput = document.getElementById('assignmentFile');
        if (fileInput) fileInput.value = '';
        
        fetchData();
      } else {
        const err = await response.json();
        addToast('Upload Failed', err.error, 'danger');
      }
    } catch (err) {
      console.error(err);
      addToast('Error', 'Server error.', 'danger');
    } finally {
      setCreatingAssignment(false);
    }
  };

  // Grade Submission handler
  const handleGradeSubmission = async (e) => {
    e.preventDefault();
    setSubmittingGrade(true);

    try {
      const response = await fetch(`http://localhost:5000/api/admin/grade-submission/${gradingSubId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ grade: selectedGrade })
      });

      if (response.ok) {
        addToast('Graded successfully!', `Solution graded with ${selectedGrade}.`, 'success');
        setGradingSubId(null);
        fetchData();
      } else {
        const err = await response.json();
        addToast('Error', err.error, 'danger');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingGrade(false);
    }
  };

  return (
    <div>
      <Routes>
        <Route path="overview" element={
          <OverviewTab stats={stats} submissions={submissions} />
        } />
        
        <Route path="approvals" element={
          <ApprovalsTab 
            pendingStudents={pendingStudents} 
            handleApprove={handleApprove} 
            handleReject={handleReject} 
          />
        } />
        
        <Route path="assignments" element={
          <AssignmentsTab 
            assignments={assignments}
            title={title} setTitle={setTitle}
            description={description} setDescription={setDescription}
            linkUrl={linkUrl} setLinkUrl={setLinkUrl}
            deadline={deadline} setDeadline={setDeadline}
            setFile={setFile}
            creatingAssignment={creatingAssignment}
            handleCreateAssignment={handleCreateAssignment}
          />
        } />
        
        <Route path="submissions" element={
          <SubmissionsTab 
            submissions={submissions}
            gradingSubId={gradingSubId}
            setGradingSubId={setGradingSubId}
            selectedGrade={selectedGrade}
            setSelectedGrade={setSelectedGrade}
            handleGradeSubmission={handleGradeSubmission}
            submittingGrade={submittingGrade}
          />
        } />
        
        <Route path="students" element={
          <StudentsTab studentsList={studentsList} />
        } />

        <Route path="*" element={<Navigate to="overview" />} />
      </Routes>
    </div>
  );
}

// ==========================================
// SUB-ROUTE TAB COMPONENTS
// ==========================================

function OverviewTab({ stats, submissions }) {
  return (
    <div>
      {/* Overview Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px', marginBottom: '32px' }}>
        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '20px', background: '#fff', borderLeft: '4px solid var(--primary)' }}>
          <div style={{ padding: '12px', background: 'var(--primary-glow)', borderRadius: '12px', color: 'var(--primary)' }}>
            <Users size={22} />
          </div>
          <div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.activeStudents}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Active Students</div>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '20px', background: '#fff', borderLeft: stats.pendingApprovals > 0 ? '4px solid var(--primary)' : '4px solid #cbd5e1' }}>
          <div style={{ padding: '12px', background: stats.pendingApprovals > 0 ? 'rgba(220, 38, 38, 0.08)' : '#f1f5f9', borderRadius: '12px', color: stats.pendingApprovals > 0 ? 'var(--primary)' : 'var(--text-dim)' }}>
            <AlertCircle size={22} />
          </div>
          <div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.pendingApprovals}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Awaiting Approval</div>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '20px', background: '#fff', borderLeft: '4px solid var(--primary)' }}>
          <div style={{ padding: '12px', background: 'var(--primary-glow)', borderRadius: '12px', color: 'var(--primary)' }}>
            <FileText size={22} />
          </div>
          <div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.totalAssignments}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Assignments</div>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '20px', background: '#fff', borderLeft: '4px solid var(--success)' }}>
          <div style={{ padding: '12px', background: 'rgba(16, 185, 129, 0.08)', borderRadius: '12px', color: 'var(--success)' }}>
            <BarChart2 size={22} />
          </div>
          <div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.completionPercentage}%</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Completion Rate</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '24px', alignItems: 'start' }}>
        {/* Recent Submissions */}
        <div className="glass-card" style={{ minHeight: '340px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
            <FileText size={18} color="var(--primary)" />
            <span>Recent Solutions Submitted</span>
          </h3>
          {submissions.length === 0 ? (
            <p style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '60px 0', fontSize: '0.9rem' }}>No student solutions submitted yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {submissions.slice(0, 5).map(sub => (
                <div key={sub.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px', background: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: '10px' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{sub.studentName}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Task: "{sub.assignmentTitle}"
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span className={`badge-pill ${sub.isLate ? 'badge-pending' : 'badge-approved'}`} style={{ fontSize: '0.65rem' }}>
                      {sub.isLate ? 'Late' : 'On Time'}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                      {new Date(sub.submittedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top XP Standings */}
        <div className="glass-card" style={{ minHeight: '340px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
            <Trophy size={18} color="var(--primary)" />
            <span>XP Leaderboard Leaders</span>
          </h3>
          {stats.topStudents.length === 0 ? (
            <p style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '60px 0', fontSize: '0.9rem' }}>No student records found.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {stats.topStudents.map((s, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: '#ffffff', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span className={`rank-badge rank-${idx + 1 <= 3 ? idx + 1 : 'other'}`} style={{ width: '24px', height: '24px', fontSize: '0.75rem' }}>
                      {idx + 1}
                    </span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)' }}>{s.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Roll: {s.rollNumber}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: 'var(--primary)', fontWeight: 'bold', fontSize: '0.85rem' }}>{s.xpPoints} XP</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--warning)', fontWeight: 600 }}>🔥 {s.currentStreak} streak</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ApprovalsTab({ pendingStudents, handleApprove, handleReject }) {
  return (
    <div className="glass-card">
      <h3 style={{ fontSize: '1.25rem', marginBottom: '8px', color: 'var(--text-primary)' }}>Pending Access Approvals</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '24px' }}>Verify name and student registration details before granting login access.</p>
      {pendingStudents.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <CheckCircle size={44} color="var(--success)" style={{ marginBottom: '16px' }} />
          <p style={{ color: 'var(--text-muted)', fontWeight: 600 }}>All registrations verified! No pending requests.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
          {pendingStudents.map(student => (
            <div key={student.id} className="glass-card" style={{ background: '#f8fafc', padding: '20px', border: '1px solid var(--border-color)' }}>
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: '6px' }}>{student.name}</h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Email: {student.email}</p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Roll No: <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>{student.rollNumber}</span></p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  onClick={() => handleApprove(student.id, student.name)} 
                  className="btn btn-success" 
                  style={{ flex: 1, padding: '8px 10px', fontSize: '0.75rem' }}
                >
                  <Check size={14} />
                  <span>Approve</span>
                </button>
                <button 
                  onClick={() => handleReject(student.id, student.name)} 
                  className="btn btn-danger" 
                  style={{ flex: 1, padding: '8px 10px', fontSize: '0.75rem', background: '#ef4444' }}
                >
                  <XCircle size={14} />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AssignmentsTab({ 
  assignments, title, setTitle, description, setDescription, 
  linkUrl, setLinkUrl, deadline, setDeadline, setFile, 
  creatingAssignment, handleCreateAssignment 
}) {
  const { openChat } = useAuth();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '24px', alignItems: 'start' }}>
      {/* Create form */}
      <div className="glass-card">
        <h3 style={{ fontSize: '1.15rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
          <Send size={18} color="var(--primary)" />
          <span>Publish Assignment</span>
        </h3>
        <form onSubmit={handleCreateAssignment}>
          <div className="form-group">
            <label className="form-label">Task Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Midterm Lab submission"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Instructions</label>
            <textarea
              required
              rows={4}
              placeholder="Detail instructions for student solutions..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="form-input"
              style={{ resize: 'vertical' }}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Web Resource URL (Optional)</label>
            <div style={{ position: 'relative' }}>
              <LinkIcon size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '16px', top: '15px' }} />
              <input
                type="url"
                placeholder="https://gdrive.com/..."
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '44px' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Attachment File (Optional)</label>
            <input
              id="assignmentFile"
              type="file"
              onChange={(e) => setFile(e.target.files[0])}
              className="form-input"
              style={{ padding: '8px' }}
            />
          </div>

          <div className="form-group" style={{ marginBottom: '24px' }}>
            <label className="form-label">Due Deadline</label>
            <div style={{ position: 'relative' }}>
              <Calendar size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '16px', top: '15px' }} />
              <input
                type="datetime-local"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '44px' }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creatingAssignment}
            className="btn btn-primary"
            style={{ width: '100%' }}
          >
            {creatingAssignment ? 'Uploading...' : 'Publish Task'}
          </button>
        </form>
      </div>

      {/* Assignment Registry */}
      <div className="glass-card">
        <h3 style={{ fontSize: '1.15rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Published Task Registry</h3>
        {assignments.length === 0 ? (
          <p style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '60px 0', fontSize: '0.9rem' }}>No assignments published yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {assignments.map(a => (
              <div key={a.id} className="glass-card" style={{ background: '#f8fafc', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                  <h4 style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>{a.title}</h4>
                  <span className="badge-pill badge-pending" style={{ fontSize: '0.6rem' }}>
                    Due: {new Date(a.deadline).toLocaleString()}
                  </span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px', whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>
                  {a.description.length > 200 ? `${a.description.substring(0, 200)}...` : a.description}
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', borderTop: '1px solid var(--border-color)', paddingTop: '10px' }}>
                  <div style={{ display: 'flex', gap: '16px', color: 'var(--text-muted)', fontWeight: 600 }}>
                    <div>Submissions: <span style={{ color: 'var(--primary)' }}>{a.totalSubmissions}</span></div>
                    <div>Awaiting: <span>{a.pendingSubmissions}</span></div>
                    {a.lateSubmissions > 0 && <div style={{ color: 'var(--primary)' }}>Late: {a.lateSubmissions}</div>}
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button 
                      onClick={() => openChat(a.id, a.title)}
                      type="button"
                      className="btn btn-secondary" 
                      style={{ padding: '4px 8px', fontSize: '0.7rem', color: 'var(--primary)', borderColor: 'var(--primary-glow)', background: 'var(--primary-glow)' }}
                    >
                      <MessageSquare size={12} />
                      <span>Discuss</span>
                    </button>
                    {a.filePath && (
                      <a href={`http://localhost:5000${a.filePath}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.7rem' }}>
                        <Download size={12} />
                        <span>File</span>
                      </a>
                    )}
                    {a.linkUrl && (
                      <a href={a.linkUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.7rem' }}>
                        <LinkIcon size={12} />
                        <span>Link</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SubmissionsTab({ 
  submissions, gradingSubId, setGradingSubId, selectedGrade, 
  setSelectedGrade, handleGradeSubmission, submittingGrade 
}) {
  return (
    <div className="glass-card">
      <h3 style={{ fontSize: '1.25rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Live Submissions Logger</h3>
      {submissions.length === 0 ? (
        <p style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '60px 0', fontSize: '0.9rem' }}>No student solutions submitted yet.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '850px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                <th style={{ padding: '12px' }}>Student</th>
                <th style={{ padding: '12px' }}>Roll No</th>
                <th style={{ padding: '12px' }}>Assignment</th>
                <th style={{ padding: '12px' }}>Submitted At</th>
                <th style={{ padding: '12px' }}>Lateness</th>
                <th style={{ padding: '12px' }}>Content</th>
                <th style={{ padding: '12px' }}>Grade</th>
                <th style={{ padding: '12px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map(sub => (
                <tr key={sub.id} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                  <td style={{ padding: '14px 12px', fontWeight: 'bold', color: 'var(--text-primary)' }}>{sub.studentName}</td>
                  <td style={{ padding: '14px 12px' }}>{sub.studentRoll}</td>
                  <td style={{ padding: '14px 12px' }}>{sub.assignmentTitle}</td>
                  <td style={{ padding: '14px 12px' }}>{new Date(sub.submittedAt).toLocaleString()}</td>
                  <td style={{ padding: '14px 12px' }}>
                    <span className={`badge-pill ${sub.isLate ? 'badge-pending' : 'badge-approved'}`} style={{ fontSize: '0.6rem' }}>
                      {sub.isLate ? 'LATE' : 'ON TIME'}
                    </span>
                  </td>
                  <td style={{ padding: '14px 12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {sub.textContent && (
                        <details style={{ cursor: 'pointer' }}>
                          <summary style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 'bold' }}>View Text</summary>
                          <p style={{ padding: '10px', background: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.75rem', whiteSpace: 'pre-wrap', marginTop: '4px', maxWidth: '240px', color: 'var(--text-muted)' }}>
                            {sub.textContent}
                          </p>
                        </details>
                      )}
                      {sub.filePath && (
                        <a
                          href={`http://localhost:5000${sub.filePath}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', color: 'var(--success)', textDecoration: 'none', fontWeight: 'bold' }}
                        >
                          <Download size={12} />
                          <span>Attachment</span>
                        </a>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '14px 12px' }}>
                    {sub.status === 'graded' ? (
                      <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--primary)', background: 'var(--primary-glow)', padding: '2px 8px', borderRadius: '4px' }}>
                        {sub.grade}
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Pending</span>
                    )}
                  </td>
                  <td style={{ padding: '14px 12px' }}>
                    <button
                      className={`btn ${sub.status === 'graded' ? 'btn-secondary' : 'btn-primary'}`}
                      style={{ padding: '6px 12px', fontSize: '0.7rem', fontWeight: 700 }}
                      onClick={() => {
                        setGradingSubId(sub.id);
                        setSelectedGrade(sub.grade || 'A+');
                      }}
                    >
                      {sub.status === 'graded' ? 'Regrade' : 'Grade'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Grading Dialog modal overlay */}
      {gradingSubId && (
        <div className="reward-modal-backdrop">
          <div className="reward-modal" style={{ width: '380px', padding: '28px' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '8px', color: 'var(--text-primary)' }}>Grade Solution</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '20px' }}>Apply a grade feedback. Student will earn bonus XP.</p>
            <form onSubmit={handleGradeSubmission}>
              <div className="form-group">
                <label className="form-label">Select Grade</label>
                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  className="form-input"
                  style={{ background: '#ffffff', cursor: 'pointer' }}
                >
                  <option value="A+">A+ (Exceptional, +50 XP)</option>
                  <option value="A">A (Excellent, +50 XP)</option>
                  <option value="B+">B+ (Good, +30 XP)</option>
                  <option value="B">B (Satisfactory, +30 XP)</option>
                  <option value="C">C (Pass, +10 XP)</option>
                  <option value="D">D (Needs Work, +10 XP)</option>
                  <option value="F">F (Fail, 0 XP)</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setGradingSubId(null)} style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" disabled={submittingGrade} className="btn btn-primary" style={{ flex: 1 }}>
                  {submittingGrade ? 'Saving...' : 'Apply'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StudentsTab({ studentsList }) {
  return (
    <div className="glass-card">
      <h3 style={{ fontSize: '1.25rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Approved Student Database</h3>
      {studentsList.length === 0 ? (
        <p style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '60px 0', fontSize: '0.9rem' }}>No students registered yet.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '850px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                <th style={{ padding: '12px' }}>Name</th>
                <th style={{ padding: '12px' }}>Roll Number</th>
                <th style={{ padding: '12px' }}>Email</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Submissions</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Late Solutions</th>
                <th style={{ padding: '12px' }}>Streak</th>
                <th style={{ padding: '12px' }}>Badges</th>
                <th style={{ padding: '12px' }}>Total XP</th>
              </tr>
            </thead>
            <tbody>
              {studentsList.map(st => (
                <tr key={st.id} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                  <td style={{ padding: '14px 12px', fontWeight: 'bold', color: 'var(--text-primary)' }}>{st.name}</td>
                  <td style={{ padding: '14px 12px' }}>
                    <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>{st.rollNumber}</span>
                  </td>
                  <td style={{ padding: '14px 12px', color: 'var(--text-muted)' }}>{st.email}</td>
                  <td style={{ padding: '14px 12px', textAlign: 'center' }}>{st.totalSubmissions}</td>
                  <td style={{ padding: '14px 12px', textAlign: 'center', color: st.lateSubmissions > 0 ? 'var(--primary)' : 'var(--text-muted)' }}>{st.lateSubmissions}</td>
                  <td style={{ padding: '14px 12px', color: 'var(--warning)', fontWeight: 600 }}>🔥 {st.currentStreak} days</td>
                  <td style={{ padding: '14px 12px' }}>
                    {st.badges.length === 0 ? (
                      <span style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}>None</span>
                    ) : (
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                        {st.badges.map((b, i) => (
                          <span key={i} className="badge-pill" style={{ background: '#f1f5f9', border: '1px solid var(--border-color)', fontSize: '0.65rem', padding: '2px 6px' }}>
                            {b}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '14px 12px' }}>
                    <span style={{ color: 'var(--success)', fontWeight: 'bold', fontSize: '0.9rem' }}>{st.xpPoints} XP</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

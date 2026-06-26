const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { Op } = require('sequelize');

// Load configurations
const sequelize = require('./config/database');
const { User, Assignment, Submission, Badge, Notification, ChatMessage } = require('./models');
const { authenticate, isAdmin, JWT_SECRET } = require('./middleware/auth');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Port configuration
const PORT = process.env.PORT || 5000;

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Programmatically create uploads directory structure
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const ASSIGNMENTS_DIR = path.join(UPLOADS_DIR, 'assignments');
const SUBMISSIONS_DIR = path.join(UPLOADS_DIR, 'submissions');

[UPLOADS_DIR, ASSIGNMENTS_DIR, SUBMISSIONS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`Created directory: ${dir}`);
  }
});

// Serve files statically
app.use('/uploads', express.static(UPLOADS_DIR));

// Configure Multer for File Uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'assignmentFile') {
      cb(null, ASSIGNMENTS_DIR);
    } else {
      cb(null, SUBMISSIONS_DIR);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.zip', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Format not supported! Upload PDF, DOC, images, ZIP, or text files.'));
    }
  }
});

// Real-time notification sockets map (userId -> socketId)
const userSockets = new Map();

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on('register_user', (userId) => {
    userSockets.set(Number(userId), socket.id);
    console.log(`User ${userId} registered to socket ${socket.id}`);
  });

  socket.on('join_room', (roomName) => {
    socket.join(roomName);
    console.log(`Socket ${socket.id} joined room ${roomName}`);
  });

  socket.on('leave_room', (roomName) => {
    socket.leave(roomName);
    console.log(`Socket ${socket.id} left room ${roomName}`);
  });

  socket.on('disconnect', () => {
    for (const [userId, socketId] of userSockets.entries()) {
      if (socketId === socket.id) {
        userSockets.delete(userId);
        console.log(`User ${userId} socket disconnected`);
        break;
      }
    }
  });
});

// Real-time push notification helper
async function createAndSendNotification(userId, title, message, type) {
  try {
    const notification = await Notification.create({
      userId,
      title,
      message,
      type,
      isRead: false
    });

    const socketId = userSockets.get(Number(userId));
    if (socketId) {
      io.to(socketId).emit('new_notification', notification);
    }
    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
  }
}

// Gamification Calculation Engine
async function processGamificationReward(user, assignment, submission) {
  const rewards = {
    xpEarned: 100, // Base XP
    badgesUnlocked: [],
    streakUpdated: false
  };

  // 1. Calculate Lateness
  const submissionTime = new Date(submission.submittedAt);
  const deadlineTime = new Date(assignment.deadline);
  const isLate = submissionTime > deadlineTime;
  submission.isLate = isLate;

  if (isLate) {
    rewards.xpEarned = 50; // Late submissions receive half base XP
  } else {
    // 2. Early Bird check: submitted > 24 hours before deadline
    const hoursRemaining = (deadlineTime - submissionTime) / (1000 * 60 * 60);
    if (hoursRemaining >= 24) {
      rewards.xpEarned += 50; // +50 XP Early Bird Bonus
    }
  }

  // 3. Streak Logic
  const todayStr = new Date().toISOString().split('T')[0];
  if (user.lastLoginDate) {
    const lastLogin = new Date(user.lastLoginDate);
    const today = new Date(todayStr);
    const diffTime = Math.abs(today - lastLogin);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      user.currentStreak += 1;
      rewards.streakUpdated = true;
    } else if (diffDays > 1) {
      user.currentStreak = 1; // reset streak
      rewards.streakUpdated = true;
    }
  } else {
    user.currentStreak = 1;
    rewards.streakUpdated = true;
  }
  user.lastLoginDate = todayStr;

  // Streak bonus XP
  if (user.currentStreak > 1) {
    const streakBonus = Math.min(user.currentStreak * 10, 50);
    rewards.xpEarned += streakBonus;
  }

  // Save changes to submission
  submission.xpEarned = rewards.xpEarned;
  await submission.save();

  // Add XP to user
  user.xpPoints += rewards.xpEarned;
  await user.save();

  // 4. Badge Awarding Logic

  // 🏆 FIRST SUBMISSION BADGE
  const submissionCount = await Submission.count({ where: { studentId: user.id } });
  if (submissionCount === 1) {
    const badgeName = 'First Submission';
    const badgeExists = await Badge.findOne({ where: { studentId: user.id, badgeName } });
    if (!badgeExists) {
      const badge = await Badge.create({
        studentId: user.id,
        badgeName,
        badgeIcon: '🏆',
        description: 'Completed your very first assignment submission!'
      });
      rewards.badgesUnlocked.push(badge);
      await createAndSendNotification(
        user.id,
        '🏆 Badge Unlocked: First Submission!',
        'You earned a new badge for submitting your first assignment!',
        'badge'
      );
    }
  }

  // 🔥 7-DAY STREAK BADGE
  if (user.currentStreak >= 7) {
    const badgeName = '7-Day Streak';
    const badgeExists = await Badge.findOne({ where: { studentId: user.id, badgeName } });
    if (!badgeExists) {
      const badge = await Badge.create({
        studentId: user.id,
        badgeName,
        badgeIcon: '🔥',
        description: 'Maintained a active streak of 7 consecutive days!'
      });
      rewards.badgesUnlocked.push(badge);
      user.xpPoints += 150; // Bonus XP for streak achievement
      await user.save();
      await createAndSendNotification(
        user.id,
        '🔥 Badge Unlocked: 7-Day Streak!',
        'Superb consistency! You earned the 7-day streak badge +150 XP!',
        'badge'
      );
    }
  }

  // ⚡ PERFECT ATTENDANCE BADGE
  const totalAssignments = await Assignment.count();
  const studentSubmissions = await Submission.count({
    where: { studentId: user.id, isLate: false }
  });
  if (totalAssignments > 0 && studentSubmissions === totalAssignments) {
    const badgeName = 'Perfect Attendance';
    const badgeExists = await Badge.findOne({ where: { studentId: user.id, badgeName } });
    if (!badgeExists) {
      const badge = await Badge.create({
        studentId: user.id,
        badgeName,
        badgeIcon: '⚡',
        description: 'Submitted every single assignment on time!'
      });
      rewards.badgesUnlocked.push(badge);
      user.xpPoints += 200; // Bonus XP for perfect attendance
      await user.save();
      await createAndSendNotification(
        user.id,
        '⚡ Badge Unlocked: Perfect Attendance!',
        'Perfect score! You submitted all assignments on time. Earned +200 XP!',
        'badge'
      );
    }
  }

  // ⏰ EARLY BIRD BADGE
  const earlySubmissions = await Submission.findAll({
    where: { studentId: user.id },
    include: [{ model: Assignment, as: 'assignment' }]
  });
  let earlyCount = 0;
  for (const sub of earlySubmissions) {
    if (sub.assignment) {
      const subTime = new Date(sub.submittedAt);
      const deadTime = new Date(sub.assignment.deadline);
      const diffHours = (deadTime - subTime) / (1000 * 60 * 60);
      if (diffHours >= 24) earlyCount++;
    }
  }
  if (earlyCount >= 3) {
    const badgeName = 'Early Bird';
    const badgeExists = await Badge.findOne({ where: { studentId: user.id, badgeName } });
    if (!badgeExists) {
      const badge = await Badge.create({
        studentId: user.id,
        badgeName,
        badgeIcon: '⏰',
        description: 'Submitted 3 or more assignments at least 24 hours before the deadline!'
      });
      rewards.badgesUnlocked.push(badge);
      user.xpPoints += 100;
      await user.save();
      await createAndSendNotification(
        user.id,
        '⏰ Badge Unlocked: Early Bird!',
        'You are ahead of the schedule! Early Bird badge unlocked +100 XP!',
        'badge'
      );
    }
  }

  return rewards;
}

// ==========================================
// API ROUTES
// ==========================================

// 1. AUTHENTICATION & APPROVAL ROUTES

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, rollNumber, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userRole = role === 'admin' ? 'admin' : 'student';
    // Admin users are approved instantly. Student users must wait for admin approval.
    const isApproved = userRole === 'admin';

    const user = await User.create({
      name,
      email,
      rollNumber: userRole === 'student' ? rollNumber : null,
      password: hashedPassword,
      role: userRole,
      isApproved,
      xpPoints: 0,
      currentStreak: 0
    });

    const userResponse = {
      id: user.id,
      name: user.name,
      email: user.email,
      rollNumber: user.rollNumber,
      role: user.role,
      isApproved: user.isApproved
    };

    res.status(201).json({
      message: userRole === 'admin'
        ? 'Admin account registered successfully.'
        : 'Student registered successfully. Awaiting admin approval.',
      user: userResponse
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Role-based access approval gating
    if (user.role === 'student' && !user.isApproved) {
      return res.status(403).json({
        error: 'Your account is pending admin approval. You will receive access once approved.'
      });
    }

    // Generate JWT token
    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, {
      expiresIn: '7d'
    });

    res.json({
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        rollNumber: user.rollNumber,
        role: user.role,
        isApproved: user.isApproved,
        xpPoints: user.xpPoints,
        currentStreak: user.currentStreak
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({
    id: req.user.id,
    name: req.user.name,
    email: req.user.email,
    rollNumber: req.user.rollNumber,
    role: req.user.role,
    isApproved: req.user.isApproved,
    xpPoints: req.user.xpPoints,
    currentStreak: req.user.currentStreak
  });
});

// 2. ADMIN OPERATIONS

// GET /api/admin/pending-students (Awaiting Approvals List)
app.get('/api/admin/pending-students', authenticate, isAdmin, async (req, res) => {
  try {
    const pendingStudents = await User.findAll({
      where: {
        role: 'student',
        isApproved: false
      },
      attributes: ['id', 'name', 'email', 'rollNumber', 'createdAt'],
      order: [['createdAt', 'ASC']]
    });
    res.json(pendingStudents);
  } catch (error) {
    console.error('Error fetching pending students:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/admin/approve-student/:id
app.post('/api/admin/approve-student/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const student = await User.findByPk(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ error: 'Student not found.' });
    }

    student.isApproved = true;
    await student.save();

    // Create Notification and trigger websocket/browser alert
    await createAndSendNotification(
      student.id,
      'Access Approved! 🎉',
      'Your AssignHub account has been approved by the Administrator. You can now access all assignments!',
      'approval'
    );

    res.json({ message: `Student '${student.name}' approved successfully.` });
  } catch (error) {
    console.error('Error approving student:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/admin/reject-student/:id
app.post('/api/admin/reject-student/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const student = await User.findByPk(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ error: 'Student not found.' });
    }

    // Delete student account entirely
    await student.destroy();
    res.json({ message: `Registration request for '${student.name}' rejected and profile deleted.` });
  } catch (error) {
    console.error('Error rejecting student:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/admin/students (List of approved students & activity stats)
app.get('/api/admin/students', authenticate, isAdmin, async (req, res) => {
  try {
    const students = await User.findAll({
      where: {
        role: 'student',
        isApproved: true
      },
      attributes: ['id', 'name', 'email', 'rollNumber', 'xpPoints', 'currentStreak', 'lastLoginDate'],
      include: [
        { model: Submission, as: 'submissions', attributes: ['id', 'isLate'] },
        { model: Badge, as: 'badges', attributes: ['badgeName', 'badgeIcon'] }
      ],
      order: [['xpPoints', 'DESC']]
    });

    const formattedStudents = students.map(student => {
      const submissions = student.submissions || [];
      const badges = student.badges || [];
      return {
        id: student.id,
        name: student.name,
        email: student.email,
        rollNumber: student.rollNumber,
        xpPoints: student.xpPoints,
        currentStreak: student.currentStreak,
        lastLoginDate: student.lastLoginDate,
        totalSubmissions: submissions.length,
        lateSubmissions: submissions.filter(s => s.isLate).length,
        badges: badges.map(b => `${b.badgeIcon} ${b.badgeName}`)
      };
    });

    res.json(formattedStudents);
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/admin/assignments (Upload a new assignment)
app.post('/api/admin/assignments', authenticate, isAdmin, upload.single('assignmentFile'), async (req, res) => {
  try {
    const { title, description, linkUrl, deadline } = req.body;

    if (!title || !description || !deadline) {
      return res.status(400).json({ error: 'Title, description, and deadline are required.' });
    }

    const filePath = req.file ? `/uploads/assignments/${req.file.filename}` : null;

    const assignment = await Assignment.create({
      title,
      description,
      filePath,
      linkUrl: linkUrl || null,
      deadline: new Date(deadline)
    });

    // Notify all approved students of the new assignment in real-time
    const approvedStudents = await User.findAll({
      where: { role: 'student', isApproved: true }
    });

    for (const student of approvedStudents) {
      await createAndSendNotification(
        student.id,
        '📚 New Assignment Uploaded!',
        `Admin uploaded a new assignment: "${title}". Submit before ${new Date(deadline).toLocaleString()}!`,
        'assignment'
      );
    }

    // Broadcast to all sockets that a new assignment is available
    io.emit('assignment_added', { id: assignment.id, title: assignment.title });

    res.status(201).json({
      message: 'Assignment created successfully and students notified.',
      assignment
    });
  } catch (error) {
    console.error('Error creating assignment:', error);
    res.status(500).json({ error: req.file ? 'Internal Server Error' : error.message });
  }
});

// GET /api/admin/assignments (Retrieve all assignments & submission summaries)
app.get('/api/admin/assignments', authenticate, isAdmin, async (req, res) => {
  try {
    const assignments = await Assignment.findAll({
      include: [
        {
          model: Submission,
          as: 'submissions',
          attributes: ['id', 'studentId', 'isLate']
        }
      ],
      order: [['deadline', 'ASC']]
    });

    const totalStudents = await User.count({ where: { role: 'student', isApproved: true } });

    const formattedAssignments = assignments.map(a => {
      const subCount = a.submissions ? a.submissions.length : 0;
      const lateCount = a.submissions ? a.submissions.filter(s => s.isLate).length : 0;
      return {
        id: a.id,
        title: a.title,
        description: a.description,
        filePath: a.filePath,
        linkUrl: a.linkUrl,
        deadline: a.deadline,
        totalSubmissions: subCount,
        pendingSubmissions: Math.max(0, totalStudents - subCount),
        lateSubmissions: lateCount
      };
    });

    res.json(formattedAssignments);
  } catch (error) {
    console.error('Error fetching assignments:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/admin/submissions (Real-time Submission Tracker)
app.get('/api/admin/submissions', authenticate, isAdmin, async (req, res) => {
  try {
    const submissions = await Submission.findAll({
      include: [
        {
          model: User,
          as: 'student',
          attributes: ['name', 'rollNumber', 'email']
        },
        {
          model: Assignment,
          as: 'assignment',
          attributes: ['title', 'deadline']
        }
      ],
      order: [['submittedAt', 'DESC']]
    });

    const formatted = submissions.map(sub => ({
      id: sub.id,
      studentName: sub.student ? sub.student.name : 'Unknown Student',
      studentRoll: sub.student ? sub.student.rollNumber : 'N/A',
      studentEmail: sub.student ? sub.student.email : 'N/A',
      assignmentTitle: sub.assignment ? sub.assignment.title : 'Deleted Assignment',
      filePath: sub.filePath,
      textContent: sub.textContent,
      submittedAt: sub.submittedAt,
      isLate: sub.isLate,
      xpEarned: sub.xpEarned,
      status: sub.status,
      grade: sub.grade,
      deadline: sub.assignment ? sub.assignment.deadline : null
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Error fetching submissions:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/admin/grade-submission/:id
app.post('/api/admin/grade-submission/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const { grade } = req.body;
    if (!grade) {
      return res.status(400).json({ error: 'Grade is required.' });
    }

    const submission = await Submission.findByPk(req.params.id, {
      include: [{ model: User, as: 'student' }, { model: Assignment, as: 'assignment' }]
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submission not found.' });
    }

    const wasGraded = submission.status === 'graded';
    submission.grade = grade;
    submission.status = 'graded';
    await submission.save();

    // Award bonus XP for grading if first time graded
    let bonusXp = 0;
    if (!wasGraded && submission.student) {
      if (['A+', 'A', '10', '9'].includes(grade)) {
        bonusXp = 50;
      } else if (['B+', 'B', '8', '7'].includes(grade)) {
        bonusXp = 30;
      } else {
        bonusXp = 10;
      }
      submission.student.xpPoints += bonusXp;
      await submission.student.save();

      await createAndSendNotification(
        submission.studentId,
        '📝 Assignment Graded!',
        `Your submission for "${submission.assignment.title}" was graded: "${grade}". Bonus XP awarded: +${bonusXp} XP!`,
        'grade'
      );
    }

    res.json({
      message: 'Submission graded successfully.',
      submission: {
        id: submission.id,
        grade: submission.grade,
        status: submission.status,
        bonusXp
      }
    });
  } catch (error) {
    console.error('Error grading submission:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/admin/stats (Completion, late sub, activity summaries)
app.get('/api/admin/stats', authenticate, isAdmin, async (req, res) => {
  try {
    const activeStudents = await User.count({ where: { role: 'student', isApproved: true } });
    const pendingApprovals = await User.count({ where: { role: 'student', isApproved: false } });
    const totalAssignments = await Assignment.count();

    const totalSubmissions = await Submission.count();
    const totalLateSubmissions = await Submission.count({ where: { isLate: true } });

    // Calculate completion rate
    // Expected submissions = approved students * total assignments
    const expectedSubmissions = activeStudents * totalAssignments;
    let completionPercentage = 0;
    if (expectedSubmissions > 0) {
      completionPercentage = Math.round((totalSubmissions / expectedSubmissions) * 100);
    } else if (totalAssignments > 0 && activeStudents === 0) {
      completionPercentage = 0;
    } else if (totalAssignments === 0 && activeStudents > 0) {
      completionPercentage = 100; // All assignable tasks completed (none exist)
    }

    const latePercentage = totalSubmissions > 0
      ? Math.round((totalLateSubmissions / totalSubmissions) * 100)
      : 0;

    // Fetch top 5 students by XP
    const topStudents = await User.findAll({
      where: { role: 'student', isApproved: true },
      order: [['xpPoints', 'DESC']],
      limit: 5,
      attributes: ['name', 'rollNumber', 'xpPoints', 'currentStreak']
    });

    res.json({
      activeStudents,
      pendingApprovals,
      totalAssignments,
      totalSubmissions,
      totalLateSubmissions,
      completionPercentage: Math.min(100, completionPercentage),
      latePercentage,
      topStudents
    });
  } catch (error) {
    console.error('Error fetching admin dashboard stats:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 3. STUDENT OPERATIONS

// GET /api/student/assignments (Assignments list with user's submission state)
app.get('/api/student/assignments', authenticate, async (req, res) => {
  try {
    const assignments = await Assignment.findAll({
      order: [['deadline', 'ASC']]
    });

    const studentSubmissions = await Submission.findAll({
      where: { studentId: req.user.id }
    });

    // Match assignments with student's submissions
    const result = assignments.map(a => {
      const submission = studentSubmissions.find(s => s.assignmentId === a.id);
      return {
        id: a.id,
        title: a.title,
        description: a.description,
        filePath: a.filePath,
        linkUrl: a.linkUrl,
        deadline: a.deadline,
        submission: submission ? {
          id: submission.id,
          submittedAt: submission.submittedAt,
          isLate: submission.isLate,
          xpEarned: submission.xpEarned,
          status: submission.status,
          grade: submission.grade,
          filePath: submission.filePath,
          textContent: submission.textContent
        } : null
      };
    });

    res.json(result);
  } catch (error) {
    console.error('Error fetching student assignments:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/student/submit/:id (Submit assignment, file or text)
app.post('/api/student/submit/:id', authenticate, upload.single('submissionFile'), async (req, res) => {
  try {
    const assignmentId = req.params.id;
    const { textContent } = req.body;

    const assignment = await Assignment.findByPk(assignmentId);
    if (!assignment) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }

    // Check if student already submitted this assignment
    const existingSubmission = await Submission.findOne({
      where: { studentId: req.user.id, assignmentId }
    });

    if (existingSubmission) {
      return res.status(400).json({ error: 'You have already submitted this assignment.' });
    }

    const filePath = req.file ? `/uploads/submissions/${req.file.filename}` : null;

    if (!filePath && (!textContent || textContent.trim() === '')) {
      return res.status(400).json({ error: 'Submission must contain a file upload or text content.' });
    }

    const submission = await Submission.create({
      studentId: req.user.id,
      assignmentId,
      filePath,
      textContent: textContent || null,
      submittedAt: new Date(),
      status: 'pending'
    });

    // Run gamification calculations
    const studentUser = req.user;
    const gamificationRewards = await processGamificationReward(studentUser, assignment, submission);

    // Broadcast submission update to admin in real-time
    io.emit('new_submission_received', {
      id: submission.id,
      studentName: studentUser.name,
      assignmentTitle: assignment.title
    });

    res.status(201).json({
      message: 'Assignment submitted successfully!',
      submission,
      rewards: {
        xpEarned: submission.xpEarned,
        totalXp: studentUser.xpPoints,
        currentStreak: studentUser.currentStreak,
        badgesUnlocked: gamificationRewards.badgesUnlocked
      }
    });
  } catch (error) {
    console.error('Error submitting assignment:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// GET /api/student/gamification (Get student gamification details)
app.get('/api/student/gamification', authenticate, async (req, res) => {
  try {
    const user = req.user;
    const badges = await Badge.findAll({
      where: { studentId: user.id },
      attributes: ['badgeName', 'badgeIcon', 'description', 'awardedAt'],
      order: [['awardedAt', 'DESC']]
    });

    const submissionCount = await Submission.count({
      where: { studentId: user.id }
    });

    const lateSubmissionCount = await Submission.count({
      where: { studentId: user.id, isLate: true }
    });

    // Level formula: level = floor(XP / 500) + 1
    const currentLevel = Math.floor(user.xpPoints / 500) + 1;
    const xpNeededForNextLevel = 500;
    const xpInCurrentLevel = user.xpPoints % 500;

    res.json({
      xpPoints: user.xpPoints,
      currentLevel,
      xpInCurrentLevel,
      xpNeededForNextLevel,
      currentStreak: user.currentStreak,
      badges,
      submissionCount,
      onTimeSubmissions: submissionCount - lateSubmissionCount
    });
  } catch (error) {
    console.error('Error fetching gamification details:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/student/leaderboard (Get global rankings)
app.get('/api/student/leaderboard', authenticate, async (req, res) => {
  try {
    const leaderboard = await User.findAll({
      where: {
        role: 'student',
        isApproved: true
      },
      attributes: ['id', 'name', 'rollNumber', 'xpPoints', 'currentStreak'],
      include: [
        { model: Badge, as: 'badges', attributes: ['badgeIcon'] }
      ],
      order: [['xpPoints', 'DESC']]
    });

    const formatted = leaderboard.map((u, index) => ({
      rank: index + 1,
      id: u.id,
      name: u.name,
      rollNumber: u.rollNumber || 'N/A',
      xpPoints: u.xpPoints,
      currentStreak: u.currentStreak,
      badgeCount: u.badges ? u.badges.length : 0
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 4. NOTIFICATION OPERATIONS

// GET /api/notifications
app.get('/api/notifications', authenticate, async (req, res) => {
  try {
    const notifications = await Notification.findAll({
      where: { userId: req.user.id },
      order: [['createdAt', 'DESC']],
      limit: 20
    });
    res.json(notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/notifications/mark-read
app.post('/api/notifications/mark-read', authenticate, async (req, res) => {
  try {
    await Notification.update(
      { isRead: true },
      { where: { userId: req.user.id, isRead: false } }
    );
    res.json({ message: 'Notifications marked as read.' });
  } catch (error) {
    console.error('Error marking notifications as read:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// ==========================================
// CHAT CHANNELS REST API ROUTES
// ==========================================

// GET /api/chat/:assignmentId?
app.get('/api/chat/:assignmentId?', authenticate, async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const whereClause = assignmentId ? { assignmentId } : { assignmentId: null };

    const messages = await ChatMessage.findAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'role', 'email']
        }
      ],
      order: [['createdAt', 'ASC']],
      limit: 50
    });

    res.json(messages);
  } catch (error) {
    console.error('Error fetching chat messages:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/chat/:assignmentId?
app.post('/api/chat/:assignmentId?', authenticate, async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const { message } = req.body;

    if (!message || message.trim() === '') {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const chatMessage = await ChatMessage.create({
      message: message.trim(),
      senderId: req.user.id,
      assignmentId: assignmentId ? Number(assignmentId) : null
    });

    const fullMessage = await ChatMessage.findByPk(chatMessage.id, {
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'role', 'email']
        }
      ]
    });

    // Broadcast via Socket.io to the channel room
    const roomName = assignmentId ? `chat_assign_${assignmentId}` : 'chat_general';
    io.to(roomName).emit('chat_message_received', fullMessage);

    res.status(201).json(fullMessage);
  } catch (error) {
    console.error('Error creating chat message:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// ==========================================
// DB SYNC & SERVER LAUNCH
// ==========================================

sequelize.sync({ force: false }) // force: false keeps data persistent across restarts
  .then(() => {
    console.log('Database synced successfully.');
    server.listen(PORT, () => {
      console.log(`AssignHub Backend running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('Unable to connect/sync database:', err);
  });

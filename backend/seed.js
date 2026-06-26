const bcrypt = require('bcryptjs');
const sequelize = require('./config/database');
const { User, Assignment, Submission, Badge, Notification, ChatMessage } = require('./models');

async function seed() {
  try {
    console.log('Syncing database...');
    await sequelize.sync({ force: true }); // Reset DB for seeding
    console.log('Database synced.');

    // 1. Create Hashed Password
    const hashedPassword = await bcrypt.hash('password123', 10);

    // 2. Create Admin Account
    console.log('Creating Admin Account...');
    const admin = await User.create({
      name: 'Dr. Elizabeth Vance',
      email: 'admin@assignhub.com',
      password: hashedPassword,
      role: 'admin',
      isApproved: true,
      xpPoints: 0,
      currentStreak: 0
    });

    // 3. Create Approved Students
    console.log('Creating Siddharth (Approved Student)...');
    const student1 = await User.create({
      name: 'Siddharth',
      email: 'siddharth@gmail.com',
      rollNumber: 'CS-2026-310',
      password: hashedPassword,
      role: 'student',
      isApproved: true,
      xpPoints: 340,
      currentStreak: 3,
      lastLoginDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0] // yesterday
    });

    console.log('Creating Sankari (Approved Student)...');
    const student2 = await User.create({
      name: 'Sankari',
      email: 'sankari@gmail.com',
      rollNumber: 'CS-2026-311',
      password: hashedPassword,
      role: 'student',
      isApproved: true,
      xpPoints: 210,
      currentStreak: 2,
      lastLoginDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0] // yesterday
    });

    // 4. Create Sanjay (Pending Student to test Verification Gateway)
    console.log('Creating Sanjay (Pending Student)...');
    const student3 = await User.create({
      name: 'Sanjay',
      email: 'sanjay@gmail.com',
      rollNumber: 'CS-2026-312',
      password: hashedPassword,
      role: 'student',
      isApproved: false,
      xpPoints: 0,
      currentStreak: 0
    });

    // 5. Create Assignments
    console.log('Creating Assignments...');
    const assignment1 = await Assignment.create({
      title: 'Quantum Harmonics Project',
      description: 'Write a comprehensive report analyzing the harmonic waves of anomalous materials under resonance conditions. Cite the Black Mesa resonance protocols.',
      linkUrl: 'https://en.wikipedia.org/wiki/Quantum_mechanics',
      deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // 3 days from now
    });

    const assignment2 = await Assignment.create({
      title: 'Resonance Cascade Simulation Report',
      description: 'Analyze the calibration logs from Sector C Test Chamber and detail the containment procedures in the event of an anti-mass spectrometer failure.',
      deadline: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) // 1 day ago (overdue)
    });

    // 6. Create Test Submission
    console.log('Creating Test Submission...');
    const submission1 = await Submission.create({
      studentId: student1.id,
      assignmentId: assignment2.id,
      textContent: 'Calibrations completed. Resonance cascade probability noted as 0.007%. Spectrometer stable under 105% capacity.',
      submittedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // submitted 2 days ago (on time!)
      isLate: false,
      xpEarned: 150, // Base 100 + 50 Early Bird Bonus
      status: 'graded',
      grade: 'A+'
    });

    // 7. Create Badge for Student 1
    console.log('Awarding Initial Badges...');
    await Badge.create({
      studentId: student1.id,
      badgeName: 'First Submission',
      badgeIcon: '🏆',
      description: 'Completed your very first assignment submission!'
    });

    await Badge.create({
      studentId: student1.id,
      badgeName: 'Early Bird',
      badgeIcon: '⏰',
      description: 'Submitted 3 or more assignments at least 24 hours before the deadline!'
    });

    // 8. Create Welcome Notifications
    console.log('Sending Notifications...');
    await Notification.create({
      userId: student1.id,
      title: 'Welcome to AssignHub! 🎉',
      message: 'Your account has been fully setup. Submit assignments to earn XP and climb the leaderboard!',
      type: 'general',
      isRead: false
    });

    // 9. Seed Chat Messages
    console.log('Planting Chat Messages...');
    // General Chat
    await ChatMessage.create({
      message: 'Hello everyone! Welcome to the General Class Chat. Feel free to discuss coursework here.',
      senderId: admin.id,
      assignmentId: null
    });
    
    await ChatMessage.create({
      message: 'Excited to be in this class! Looking forward to working with everyone.',
      senderId: student1.id,
      assignmentId: null
    });

    // Project-Specific Chat (Resonance Cascade simulation)
    await ChatMessage.create({
      message: 'Greetings! Has anyone reviewed the anti-mass spectrometer spectrometer specs for the report? What capacity capacity limit is specified?',
      senderId: student1.id,
      assignmentId: assignment2.id
    });

    await ChatMessage.create({
      message: 'Siddharth, please check containment calibration logs logs. We must stay under 105% capacity to avoid resonance resonances.',
      senderId: admin.id,
      assignmentId: assignment2.id
    });

    console.log('\n======================================================');
    console.log('SEED DATA PLANTED WITH DISCUSSION CHATS!');
    console.log('Credentials (Password: password123):');
    console.log('- Admin Login: admin@assignhub.com');
    console.log('- Student 1 (Approved): siddharth@gmail.com');
    console.log('- Student 2 (Approved): sankari@gmail.com');
    console.log('- Student 3 (Pending): sanjay@gmail.com');
    console.log('======================================================\n');

  } catch (error) {
    console.error('Error seeding database:', error);
  } finally {
    process.exit(0);
  }
}

seed();

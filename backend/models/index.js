const sequelize = require('../config/database');
const User = require('./User');
const Assignment = require('./Assignment');
const Submission = require('./Submission');
const Badge = require('./Badge');
const Notification = require('./Notification');

// Define Relationships

// User - Submission (One to Many)
User.hasMany(Submission, { foreignKey: 'studentId', as: 'submissions', onDelete: 'CASCADE' });
Submission.belongsTo(User, { foreignKey: 'studentId', as: 'student' });

// Assignment - Submission (One to Many)
Assignment.hasMany(Submission, { foreignKey: 'assignmentId', as: 'submissions', onDelete: 'CASCADE' });
Submission.belongsTo(Assignment, { foreignKey: 'assignmentId', as: 'assignment' });

// User - Badge (One to Many)
User.hasMany(Badge, { foreignKey: 'studentId', as: 'badges', onDelete: 'CASCADE' });
Badge.belongsTo(User, { foreignKey: 'studentId', as: 'student' });

// User - Notification (One to Many)
User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = {
  sequelize,
  User,
  Assignment,
  Submission,
  Badge,
  Notification
};

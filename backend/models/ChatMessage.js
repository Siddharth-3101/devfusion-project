const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ChatMessage = sequelize.define('ChatMessage', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  senderId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  assignmentId: {
    type: DataTypes.INTEGER,
    allowNull: true // Nullable for a general class-level chatroom, set for assignment-specific chats
  }
}, {
  timestamps: true
});

module.exports = ChatMessage;

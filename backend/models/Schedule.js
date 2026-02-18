const mongoose = require('mongoose');

// One room: only one session per (date, startTime) for the whole center.
const scheduleSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  tutor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  startTime: {
    type: String,
    required: true
  },
  endTime: {
    type: String,
    required: true
  }
}, {
  timestamps: true
});

// One room: prevent double-booking same date+time
scheduleSchema.index({ date: 1, startTime: 1 }, { unique: true });

// Index for grade controller verification (tutor-student relationship)
scheduleSchema.index({ tutor: 1, student: 1 });

// Index for fetching tutor's sessions
scheduleSchema.index({ tutor: 1, createdAt: -1 });

// Index for fetching student's sessions
scheduleSchema.index({ student: 1, createdAt: -1 });

module.exports = mongoose.model('Schedule', scheduleSchema);

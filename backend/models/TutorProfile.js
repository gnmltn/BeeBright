const mongoose = require('mongoose');

const tutorProfileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  tutorNumber: {
    type: String,
    unique: true
  },
  specialization: [String],
  educationBackground: String,
  certifications: [String],
  yearsOfExperience: Number,
  availabilitySchedule: Object,
  hourlyRate: Number,
  backgroundCheckStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  verificationDate: Date,
  hireDate: Date
}, {
  timestamps: true
});

module.exports = mongoose.model('TutorProfile', tutorProfileSchema);
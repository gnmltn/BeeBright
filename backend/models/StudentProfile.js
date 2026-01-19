const mongoose = require('mongoose');

const studentProfileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  studentNumber: {
    type: String,
    unique: true
  },
  gradeLevel: String,
  schoolName: String,
  parentGuardianName: String,
  parentContact: String,
  parentEmail: String,
  emergencyContact: String,
  learningStyle: {
    type: String,
    enum: ['visual', 'auditory', 'kinesthetic', 'reading_writing']
  },
  subjectsEnrolled: [String],
  academicGoals: String,
  specialNeeds: String,
  enrollmentDate: Date
}, {
  timestamps: true
});

module.exports = mongoose.model('StudentProfile', studentProfileSchema);
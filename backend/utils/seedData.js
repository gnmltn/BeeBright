const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const User = require('../models/user');
const Subject = require('../models/Subject');

dotenv.config();

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('📦 Connected to database for seeding');

    // Clear existing data
    await User.deleteMany({});
    await Subject.deleteMany({});
    console.log('🧹 Cleared existing data');

    // Create sample subjects – all programs Mon–Fri 8:00 AM – 6:00 PM
    const defaultSchedule = 'Mon – Fri 8:00 AM – 6:00 PM';
    const subjects = [
      { name: 'Toddlers Playgroup', code: 'TPG101', description: 'Socialization, sensory play, early development', schedule: defaultSchedule, price: 3000, duration: '2 hours per session', capacity: 15 },
      { name: 'Pre-Kindergarten Readiness Program', code: 'PKR105', description: 'Foundational academic skills, phonics, basic reading & writing', schedule: defaultSchedule, price: 3200, duration: '2 hours per session', capacity: 15 },
      { name: 'Academic Tutorial', code: 'ACT102', description: 'Subject-based support Grade 1 to Junior High', schedule: defaultSchedule, price: 2500, duration: '2 hours per session', capacity: 20 },
      { name: 'SPED Tutorial', code: 'SPT103', description: 'Individualized learning support, IEP-based', schedule: defaultSchedule, price: 3500, duration: '2 hours per session', capacity: 10 },
      { name: 'Examination Preparation', code: 'EXP106', description: 'Test mastery, mock exams, test-taking strategies', schedule: defaultSchedule, price: 3500, duration: '2 hours per session', capacity: 15 },
      { name: 'Kindergarten Readiness Program', code: 'KRP104', description: 'School-entry preparation, reading & writing readiness', schedule: defaultSchedule, price: 3000, duration: '2 hours per session', capacity: 12 }
    ];

    const createdSubjects = await Subject.insertMany(subjects);
    console.log(`📚 Created ${createdSubjects.length} subjects`);

    // Create sample users
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('demo123', salt);

    const users = [
      {
        firstName: 'Juan',
        lastName: 'Dela Cruz',
        email: 'student@beebright.com',
        phone: '+639123456789',
        password: hashedPassword,
        role: 'student',
        gradeLevel: 'Grade 7',
        guardianName: 'Maria Dela Cruz',
        guardianPhone: '+639876543210'
      },
      {
        firstName: 'Maria',
        lastName: 'Santos',
        email: 'tutor@beebright.com',
        phone: '+639234567890',
        password: hashedPassword,
        role: 'tutor',
        gradeLevel: null,
        guardianName: null
      },
      {
        firstName: 'Admin',
        lastName: 'User',
        email: 'admin@beebright.com',
        phone: '+639345678901',
        password: hashedPassword,
        role: 'admin',
        gradeLevel: null,
        guardianName: null
      }
    ];

    const createdUsers = await User.insertMany(users);
    console.log(`👤 Created ${createdUsers.length} users`);

    console.log('✅ Seed data created successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding data:', error);
    process.exit(1);
  }
};

seedData();
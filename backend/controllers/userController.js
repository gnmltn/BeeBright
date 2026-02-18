const User = require('../models/User');
const Subject = require('../models/Subject');

// @desc    Get all users (admin only)
// @route   GET /api/users
// @access  Private (Admin)
const getAllUsers = async (req, res) => {
  try {
    // Only list users who are "approved": admins, tutors, and students with enrollmentStatus === 'active'
    const users = await User.find({
      $or: [
        { role: { $in: ['admin', 'tutor'] } },
        { role: 'student', enrollmentStatus: 'active' }
      ]
    })
      .select('-password')
      .populate('subjectsTaught', 'name code')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: users.length,
      users
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch users'
    });
  }
};

// @desc    Create tutor (admin only)
// @route   POST /api/users/tutors
// @access  Private (Admin)
const createTutor = async (req, res) => {
  try {
    const {
      firstName,
      middleName,
      lastName,
      email,
      password,
      phone,
      subjectsTaught,
      employmentType,
      availability
    } = req.body;

    if (!firstName || !lastName || !email || !password || !phone || !(phone + '').trim()) {
      return res.status(400).json({
        success: false,
        message: 'First name, last name, email, password, and phone are required'
      });
    }

    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test((email || '').trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address'
      });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 8 characters, one uppercase, one lowercase, one number and one special character (@$!%*?&)'
      });
    }

    const phPhoneRegex = /^(0?9|639)\d{9}$/;
    const phoneDigits = (phone || '').replace(/\D/g, '');
    if (!phPhoneRegex.test(phoneDigits)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid Philippine mobile number (e.g. 09XX XXX XXXX)'
      });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email already exists'
      });
    }

    const subjectIds = Array.isArray(subjectsTaught) ? subjectsTaught : [];
    if (subjectIds.length > 0) {
      const found = await Subject.countDocuments({ _id: { $in: subjectIds }, isActive: true });
      if (found !== subjectIds.length) {
        return res.status(400).json({
          success: false,
          message: 'One or more selected subjects are invalid'
        });
      }
    }

    const employment = employmentType === 'part-time' ? 'part-time' : 'full-time';
    const user = await User.create({
      firstName: firstName.trim(),
      middleName: (middleName || '').trim(),
      lastName: lastName.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: (phone || '').trim(),
      role: 'tutor',
      employmentType: employment,
      availability: (availability || '').trim(),
      subjectsTaught: subjectIds
    });

    const created = await User.findById(user._id).select('-password').populate('subjectsTaught', 'name code').lean();
    res.status(201).json({
      success: true,
      message: 'Tutor created successfully',
      user: created
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create tutor'
    });
  }
};

// @desc    Create admin (admin only)
// @route   POST /api/users/admins
// @access  Private (Admin)
const createAdmin = async (req, res) => {
  try {
    const { firstName, middleName, lastName, email, password, phone } = req.body;

    if (!firstName || !lastName || !email || !password || !phone || !(phone + '').trim()) {
      return res.status(400).json({
        success: false,
        message: 'First name, last name, email, password, and phone are required'
      });
    }

    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test((email || '').trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address'
      });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 8 characters, one uppercase, one lowercase, one number and one special character (@$!%*?&)'
      });
    }

    const phPhoneRegex = /^(0?9|639)\d{9}$/;
    const phoneDigits = (phone || '').replace(/\D/g, '');
    if (!phPhoneRegex.test(phoneDigits)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid Philippine mobile number (e.g. 09XX XXX XXXX)'
      });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email already exists'
      });
    }

    const user = await User.create({
      firstName: firstName.trim(),
      middleName: (middleName || '').trim(),
      lastName: lastName.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: (phone || '').trim(),
      role: 'admin',
      isActive: true
    });

    const created = await User.findById(user._id).select('-password').lean();
    res.status(201).json({
      success: true,
      message: 'Admin created successfully',
      user: created
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create admin'
    });
  }
};

module.exports = {
  getAllUsers,
  createTutor,
  createAdmin
};

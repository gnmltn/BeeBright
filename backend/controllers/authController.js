const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const jwt = require('jsonwebtoken');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/bmp': '.bmp',
  'image/svg+xml': '.svg',
  'image/x-icon': '.ico'
};

function getProfileImageUrl(req, profileImage) {
  if (!profileImage) return null;
  const base = `${req.protocol}://${req.get('host')}`;
  return `${base}/uploads/${profileImage}`;
}

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d'
  });
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    // Handle both naming conventions
    let { 
      firstName, 
      middleName,
      lastName, 
      firstname, 
      lastname,
      email, 
      phone, 
      password, 
      role = 'student', 
      gradeLevel, 
      guardianName,
      guardianPhone 
    } = req.body;

    // Use whichever is provided
    firstName = firstName || firstname || '';
    lastName = lastName || lastname || '';

    // Validate required fields
    if (!firstName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'First name is required'
      });
    }

    if (!lastName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Last name is required'
      });
    }

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required'
      });
    }

    // Validate email format (any valid email)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test((email || '').trim().toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address'
      });
    }

    // Validate Philippine mobile number
    const phPhoneRegex = /^(0?9|639)\d{9}$/;
    const phoneDigits = (phone || '').replace(/\D/g, '');
    if (!phPhoneRegex.test(phoneDigits)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid Philippine mobile number (e.g. 09XX XXX XXXX or +63 9XX XXX XXXX)'
      });
    }

    // Validate password format
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character (@$!%*?&)'
      });
    }

    // Check if user exists
    const userExists = await User.findOne({ email: email.toLowerCase().trim() });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // For non-student roles, set gradeLevel and guardian fields to undefined
    let userData = {
      firstName: firstName.trim(),
      middleName: (middleName || '').trim(),
      lastName: lastName.trim(),
      email: email.toLowerCase().trim(),
      phone: phone.trim(),
      password,
      role: role.toLowerCase()
    };

    // Only add student-specific fields if role is student
    if (role.toLowerCase() === 'student') {
      if (!gradeLevel) {
        return res.status(400).json({
          success: false,
          message: 'Grade level is required for students'
        });
      }
      
      if (!guardianName) {
        return res.status(400).json({
          success: false,
          message: 'Guardian name is required for students'
        });
      }

      userData.gradeLevel = gradeLevel;
      userData.guardianName = guardianName;
      userData.guardianPhone = guardianPhone || '';
    }

    // Create user
    const user = await User.create(userData);

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        gradeLevel: user.gradeLevel || null
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', ')
      });
    }
    
    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Email already exists'
      });
    }
    
    res.status(500).json({
      success: false,
      message: error.message || 'Registration failed. Please try again.'
    });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password, role } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    // CRITICAL FIX: Use .select('+password') to include password field
    const user = await User.findOne({ 
      email: email.toLowerCase().trim() 
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // CRITICAL FIX: Check if password exists on user object
    if (!user.password) {
      console.error('Password not found for user:', user.email);
      return res.status(500).json({
        success: false,
        message: 'Authentication error. Please contact support.'
      });
    }

    // Check if user is active - allow students to login even if not active
    // They'll be restricted in other parts of the app
    if (!user.isActive && user.role !== 'student') {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated. Please contact support.'
      });
    }

    // Check if role matches (if role is provided)
    if (role && user.role !== role.toLowerCase()) {
      return res.status(401).json({
        success: false,
        message: `Invalid credentials. You are registered as a ${user.role}.`
      });
    }

    // Verify password
    const isPasswordMatch = await user.comparePassword(password);
    
    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Students: allow login regardless of enrollment status so they can always sign in with valid credentials.
    // The app can show "Pending approval" or limit features when enrollment is not active.

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = generateToken(user._id);

    const loginUser = await User.findById(user._id).select('-password').populate('subjectsTaught', 'name code').lean();
    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: loginUser._id,
        firstName: loginUser.firstName,
        middleName: loginUser.middleName || '',
        lastName: loginUser.lastName,
        email: loginUser.email,
        role: loginUser.role,
        isActive: loginUser.isActive,
        gradeLevel: loginUser.gradeLevel || null,
        subjectsTaught: loginUser.subjectsTaught || [],
        employmentType: loginUser.employmentType || 'full-time',
        availability: loginUser.availability || '',
        enrollmentStatus: loginUser.enrollmentStatus || null,
        paymentStatus: loginUser.paymentStatus || null,
        profileImageUrl: getProfileImageUrl(req, loginUser.profileImage)
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.'
    });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate('subjectsTaught', 'name code');
   
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
   
    // Return user in frontend-friendly format
    const fullName = [user.firstName, user.middleName, user.lastName].filter(Boolean).join(' ');
    const userResponse = {
      id: user._id,
      firstName: user.firstName,
      middleName: user.middleName || '',
      lastName: user.lastName,
      name: fullName || `${user.firstName} ${user.lastName}`,
      email: user.email,
      role: user.role,
      phone: user.phone,
      isActive: user.isActive,
      gradeLevel: user.gradeLevel,
      guardianName: user.guardianName,
      guardianPhone: user.guardianPhone,
      enrolledSubjects: user.enrolledSubjects,
      subjectsTaught: user.subjectsTaught || [],
      employmentType: user.employmentType || 'full-time',
      availability: user.availability || '',
      enrollmentStatus: user.enrollmentStatus,
      paymentStatus: user.paymentStatus,
      profileImageUrl: getProfileImageUrl(req, user.profileImage),
      lastLogin: user.lastLogin,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };
   
    res.status(200).json({
      success: true,
      user: userResponse
    });
  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to get user'
    });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/update-profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const { firstName, middleName, lastName, phone, gradeLevel, guardianName, guardianPhone, subjectsTaught, employmentType, availability } = req.body;
   
    const user = await User.findById(req.user.id);
   
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
   
    // Update fields
    if (firstName !== undefined) user.firstName = firstName;
    if (middleName !== undefined) user.middleName = middleName;
    if (lastName !== undefined) user.lastName = lastName;
    if (phone !== undefined) {
      const phPhoneRegex = /^(0?9|639)\d{9}$/;
      const phoneDigits = (phone || '').replace(/\D/g, '');
      if (phoneDigits && !phPhoneRegex.test(phoneDigits)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid Philippine mobile number (e.g. 09XX XXX XXXX)'
        });
      }
      user.phone = phone;
    }
    if (gradeLevel && user.role === 'student') user.gradeLevel = gradeLevel;
    if (guardianName !== undefined && user.role === 'student') user.guardianName = guardianName;
    if (guardianPhone !== undefined && user.role === 'student') user.guardianPhone = guardianPhone;
    // Tutor-only
    if (user.role === 'tutor') {
      if (Array.isArray(subjectsTaught)) user.subjectsTaught = subjectsTaught;
      if (employmentType !== undefined && ['full-time', 'part-time'].includes(employmentType)) user.employmentType = employmentType;
      if (availability !== undefined) user.availability = String(availability || '').trim();
    }
   
    await user.save();
    const updated = await User.findById(user._id).select('-password').populate('subjectsTaught', 'name code').lean();
    const fullName = [updated.firstName, updated.middleName, updated.lastName].filter(Boolean).join(' ');
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: updated._id,
        firstName: updated.firstName,
        middleName: updated.middleName || '',
        lastName: updated.lastName,
        name: fullName || `${updated.firstName} ${updated.lastName}`,
        email: updated.email,
        role: updated.role,
        phone: updated.phone,
        isActive: updated.isActive,
        gradeLevel: updated.gradeLevel,
        guardianName: updated.guardianName,
        guardianPhone: updated.guardianPhone,
        enrolledSubjects: updated.enrolledSubjects,
        subjectsTaught: updated.subjectsTaught || [],
        employmentType: updated.employmentType || 'full-time',
        availability: updated.availability || '',
        enrollmentStatus: updated.enrollmentStatus,
        paymentStatus: updated.paymentStatus,
        profileImageUrl: getProfileImageUrl(req, updated.profileImage)
      }
    });
  } catch (error) {
    console.error('UpdateProfile error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update profile'
    });
  }
};

// @desc    Upload profile image (accepts base64 data URL; any image type)
// @route   PUT /api/auth/profile-image
// @access  Private
const uploadProfileImage = async (req, res) => {
  try {
    const { image } = req.body;
    if (!image || typeof image !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Please provide an image (base64 data URL)'
      });
    }
    const match = image.match(/^data:image\/([\w+-]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({
        success: false,
        message: 'Invalid image format. Use a data URL (e.g. data:image/jpeg;base64,...)'
      });
    }
    const mime = `image/${match[1].toLowerCase()}`;
    const ext = MIME_TO_EXT[mime] || '.jpg';
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'Image size must be under 5MB'
      });
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    const filename = `${req.user.id}-${Date.now()}${ext}`;
    const relPath = path.join('avatars', filename);
    const absPath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(absPath, buffer);
    const user = await User.findById(req.user.id);
    if (!user) {
      fs.unlinkSync(absPath);
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (user.profileImage) {
      const oldPath = path.join(__dirname, '..', 'uploads', user.profileImage);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }
    user.profileImage = relPath;
    await user.save();
    const profileImageUrl = getProfileImageUrl(req, relPath);
    res.status(200).json({
      success: true,
      message: 'Profile picture updated',
      profileImageUrl
    });
  } catch (error) {
    console.error('UploadProfileImage error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload profile picture'
    });
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current and new password'
      });
    }
   
    const user = await User.findById(req.user.id).select('+password');
   
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
   
    // Check current password
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }
   
    // Validate new password
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'New password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character (@$!%*?&)'
      });
    }
   
    // Update password
    user.password = newPassword;
    await user.save();
   
    res.status(200).json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('ChangePassword error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to change password'
    });
  }
};

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  uploadProfileImage,
  changePassword
};
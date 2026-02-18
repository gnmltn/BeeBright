const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Payment = require('../models/Payment');
const { sendEnrollmentRejectionEmail } = require('../utils/emailService');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// All programs: Monday–Friday 8:00 AM – 6:00 PM (for scheduling flow)
const DEFAULT_SCHEDULE = 'Mon – Fri 8:00 AM – 6:00 PM';

// Map frontend service ids to Subject codes and full definitions (create if missing)
const SERVICE_CODE_MAP = {
  toddlers: 'TPG101',
  prek: 'PKR105',
  academic: 'ACT102',
  sped: 'SPT103',
  examprep: 'EXP106',
  kinder: 'KRP104'
};

const SUBJECT_CATALOG = {
  TPG101: { name: 'Toddlers Playgroup', schedule: DEFAULT_SCHEDULE, price: 3000, description: 'Socialization, sensory play, early development' },
  PKR105: { name: 'Pre-Kindergarten Readiness Program', schedule: DEFAULT_SCHEDULE, price: 3200, description: 'Foundational academic skills, phonics, basic reading & writing' },
  ACT102: { name: 'Academic Tutorial', schedule: DEFAULT_SCHEDULE, price: 2500, description: 'Subject-based support Grade 1 to Junior High' },
  SPT103: { name: 'SPED Tutorial', schedule: DEFAULT_SCHEDULE, price: 3500, description: 'Individualized learning support, IEP-based' },
  EXP106: { name: 'Examination Preparation', schedule: DEFAULT_SCHEDULE, price: 3500, description: 'Test mastery, mock exams, test-taking strategies' },
  KRP104: { name: 'Kindergarten Readiness Program', schedule: DEFAULT_SCHEDULE, price: 3000, description: 'School-entry preparation, reading & writing readiness' }
};

// Ensure subjects exist in DB (create if missing) and return their IDs in the same order as codes
async function ensureSubjectsByCodes(codes) {
  const subjectIds = [];
  for (const code of codes) {
    let subject = await Subject.findOne({ code });
    if (!subject) {
      const def = SUBJECT_CATALOG[code];
      if (!def) continue;
      subject = await Subject.create({
        code,
        name: def.name,
        schedule: def.schedule,
        price: def.price,
        description: def.description || def.name,
        duration: '2 hours per session',
        capacity: 20
      });
    }
    subjectIds.push(subject._id);
  }
  return subjectIds;
}

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d'
  });
};

// @desc    Submit enrollment (public: register + enroll, or authenticated: enroll only)
// @route   POST /api/enrollments/submit
// @access  Public (optional auth)
const submitEnrollment = async (req, res) => {
  try {
    const {
      firstName,
      middleName,
      lastName,
      email,
      phone,
      password,
      gradeLevel,
      guardianName,
      guardianPhone,
      selectedSubjectCodes,
      totalFee,
      paymentOption
    } = req.body;

    if (!selectedSubjectCodes || !Array.isArray(selectedSubjectCodes) || selectedSubjectCodes.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one subject'
      });
    }
    if (totalFee == null || totalFee < 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid total fee'
      });
    }
    if (!['full', 'down'].includes(paymentOption)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment option'
      });
    }

    const codes = selectedSubjectCodes.map(id => SERVICE_CODE_MAP[id] || id).filter(Boolean);
    if (codes.length !== selectedSubjectCodes.length) {
      return res.status(400).json({
        success: false,
        message: 'One or more selected subjects are invalid'
      });
    }
    const subjectIds = await ensureSubjectsByCodes(codes);
    if (subjectIds.length !== codes.length) {
      return res.status(400).json({
        success: false,
        message: 'One or more selected subjects are invalid'
      });
    }

    let studentId;
    let token;

    if (req.user && req.user.role === 'student') {
      studentId = req.user._id;
    } else {
      if (!firstName || !lastName || !email || !phone || !password || !gradeLevel || !guardianName) {
        return res.status(400).json({
          success: false,
          message: 'First name, last name, email, phone, password, grade level, and guardian name are required'
        });
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test((email || '').trim().toLowerCase())) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid email address'
        });
      }
      const phPhoneRegex = /^(0?9|639)\d{9}$/;
      const phoneDigits = (phone || '').replace(/\D/g, '');
      if (phoneDigits.length !== 11 && phoneDigits.length !== 12) {
        return res.status(400).json({
          success: false,
          message: 'Phone number must be exactly 11 digits.'
        });
      }
      if (!phPhoneRegex.test(phoneDigits)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid Philippine mobile number (e.g. 09XX XXX XXXX or +63 9XX XXX XXXX)'
        });
      }
      if ((guardianPhone || '').trim()) {
        const guardianDigits = (guardianPhone || '').replace(/\D/g, '');
        if (guardianDigits.length !== 11 && guardianDigits.length !== 12) {
          return res.status(400).json({
            success: false,
            message: 'Guardian phone number must be exactly 11 digits.'
          });
        }
        if (!phPhoneRegex.test(guardianDigits)) {
          return res.status(400).json({
            success: false,
            message: 'Please enter a valid Philippine mobile number for guardian (e.g. 09XX XXX XXXX or +63 9XX XXX XXXX)'
          });
        }
      }
      const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
      if (!passwordRegex.test(password)) {
        return res.status(400).json({
          success: false,
          message: 'Password must contain at least 8 characters, one uppercase, one lowercase, one number and one special character (@$!%*?&)'
        });
      }
      const userExists = await User.findOne({ email: email.toLowerCase().trim() });
      if (userExists) {
        return res.status(400).json({
          success: false,
          message: 'An account with this email already exists. Please log in and enroll from your dashboard.'
        });
      }
      const userData = {
        firstName: firstName.trim(),
        middleName: (middleName || '').trim(),
        lastName: lastName.trim(),
        email: email.toLowerCase().trim(),
        phone: phone.trim(),
        password,
        role: 'student',
        gradeLevel,
        guardianName: guardianName.trim(),
        guardianPhone: (guardianPhone || '').trim()
      };
      const user = await User.create(userData);
      studentId = user._id;
      token = generateToken(user._id);
    }

    const enrollment = await Enrollment.create({
      student: studentId,
      selectedSubjects: subjectIds,
      totalFee: Number(totalFee),
      paymentOption,
      paymentStatus: 'pending',
      status: 'pending',
      referenceNumber: `BRGHT-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    });

    await User.findByIdAndUpdate(studentId, {
      enrollmentStatus: 'pending_payment'
    });

    const response = {
      success: true,
      message: 'Enrollment submitted. Complete payment to finish.',
      enrollment: {
        _id: enrollment._id,
        referenceNumber: enrollment.referenceNumber,
        totalFee: enrollment.totalFee,
        paymentOption: enrollment.paymentOption,
        paymentStatus: enrollment.paymentStatus,
        status: enrollment.status
      }
    };
    if (token) {
      response.token = token;
      response.user = await User.findById(studentId).select('-password').then(u => ({
        id: u._id,
        firstName: u.firstName,
        middleName: u.middleName || '',
        lastName: u.lastName,
        email: u.email,
        role: u.role,
        gradeLevel: u.gradeLevel || null
      }));
    }
    res.status(201).json(response);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to submit enrollment'
    });
  }
};

// @desc    Create enrollment
// @route   POST /api/enrollments
// @access  Private
const createEnrollment = async (req, res) => {
  try {
    const { studentId, selectedSubjects, totalFee, paymentOption } = req.body;

    // Create enrollment record
    const enrollment = await Enrollment.create({
      student: studentId,
      selectedSubjects: selectedSubjects || [],
      totalFee,
      paymentOption,
      paymentStatus: 'pending',
      status: 'pending',
      referenceNumber: `BRGHT-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    });

    // Update user's enrollment status
    await User.findByIdAndUpdate(studentId, {
      enrollmentStatus: 'pending_payment'
    });

    res.status(201).json({
      success: true,
      enrollment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const getMyEnrollments = async (req, res) => {
  try {
    const studentId = req.user.id;
    
    const enrollments = await Enrollment.find({ student: studentId })
      .populate('selectedSubjects')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const getAllEnrollments = async (req, res) => {
  try {
    const enrollments = await Enrollment.find()
      .populate('student', 'firstName lastName email phone gradeLevel profileImage')
      .populate('selectedSubjects')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get single enrollment by ID (admin) with payments for proof-of-payment view
// @route   GET /api/enrollments/:id
// @access  Private (Admin only)
const getEnrollmentById = async (req, res) => {
  try {
    const { id } = req.params;
    const enrollment = await Enrollment.findById(id)
      .populate('student', 'firstName lastName email phone gradeLevel profileImage guardianName guardianPhone')
      .populate('selectedSubjects');

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment not found'
      });
    }

    const Payment = require('../models/Payment');
    const payments = await Payment.find({ enrollment: id })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      enrollment,
      payments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch enrollment'
    });
  }
};

const updateEnrollmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const enrollment = await Enrollment.findById(id);
    
    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment not found'
      });
    }

    enrollment.status = status;
    await enrollment.save();

    // Update user's enrollment status if needed
    if (status === 'active') {
      await User.findByIdAndUpdate(enrollment.student, {
        enrollmentStatus: 'active',
        isActive: true
      });
    }

    res.status(200).json({
      success: true,
      enrollment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Accept or reject enrollment (admin). When accepted, student is officially enrolled.
// @route   PUT /api/enrollments/:id/verify-payment
// @access  Private (Admin only)
const verifyPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { verified } = req.body;

    if (typeof verified !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'verified must be true (accept) or false (reject)'
      });
    }

    const enrollment = await Enrollment.findById(id).populate('student');
    
    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment not found'
      });
    }

    const studentId = enrollment.student?._id || enrollment.student;

    if (verified) {
      // Accept: mark enrollment and payment as settled, student officially enrolled
      enrollment.paymentStatus = 'paid';
      enrollment.status = 'active';
      enrollment.paymentVerifiedAt = new Date();
      enrollment.verifiedBy = req.user.id;
      await enrollment.save();

      // Mark any payment records for this enrollment as verified
      await Payment.updateMany(
        { enrollment: id },
        { $set: { status: 'verified', verifiedAt: new Date(), verifiedBy: req.user.id } }
      );

      // Student is officially enrolled
      if (studentId) {
        await User.findByIdAndUpdate(studentId, {
          enrollmentStatus: 'active',
          isActive: true
        });
      }

      res.status(200).json({
        success: true,
        message: 'Enrollment accepted. Student is officially enrolled.',
        enrollment
      });
    } else {
      // Reject: mark enrollment and payment as failed, student not enrolled
      enrollment.paymentStatus = 'failed';
      enrollment.status = 'cancelled';
      await enrollment.save();

      await Payment.updateMany(
        { enrollment: id },
        { $set: { status: 'rejected', rejectionReason: 'Enrollment rejected by admin' } }
      );

      if (studentId) {
        await User.findByIdAndUpdate(studentId, {
          enrollmentStatus: 'payment_rejected',
          isActive: false
        });
      }

      // Send rejection email to student's Gmail
      const student = enrollment.student;
      const studentEmail = student?.email || (student && typeof student === 'object' ? student.email : null);
      const studentName = student
        ? [student.firstName, student.middleName, student.lastName].filter(Boolean).join(' ') || 'Student'
        : 'Student';
      if (studentEmail) {
        await sendEnrollmentRejectionEmail(
          studentEmail,
          studentName,
          'Your enrollment does not meet our standards or payment was not verified. You will not be able to sign in until an admin accepts your enrollment.'
        );
      }

      res.status(200).json({
        success: true,
        message: 'Enrollment rejected. Student has been notified by email and cannot sign in until enrollment is accepted.',
        enrollment
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Admin: Add new student (walk-in enrollment) – create User + Enrollment in one step
// @route   POST /api/enrollments/admin/add-student
// @access  Private (Admin only)
const adminAddStudent = async (req, res) => {
  try {
    const {
      firstName,
      middleName,
      lastName,
      email,
      phone,
      password,
      gradeLevel,
      guardianName,
      guardianPhone,
      selectedSubjectIds,
      paymentOption,
      totalFee,
      paymentStatus,
      status,
      enrollmentDate
    } = req.body;

    if (!firstName || !lastName || !email || !phone || !password || !gradeLevel || !guardianName) {
      return res.status(400).json({
        success: false,
        message: 'First name, last name, email, phone, password, grade level, and guardian name are required'
      });
    }

    const validGradeLevels = ['Toddler', 'Pre-Kindergarten', 'Kindergarten', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'];
    if (!validGradeLevels.includes(gradeLevel)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid grade level'
      });
    }

    if (!selectedSubjectIds || !Array.isArray(selectedSubjectIds) || selectedSubjectIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one program'
      });
    }

    const totalFeeNum = Number(totalFee);
    if (isNaN(totalFeeNum) || totalFeeNum < 0) {
      return res.status(400).json({
        success: false,
        message: 'Total fee must be a valid number ≥ 0'
      });
    }

    if (!['full', 'down'].includes(paymentOption)) {
      return res.status(400).json({
        success: false,
        message: 'Payment option must be "full" or "down"'
      });
    }

    const validPaymentStatuses = ['pending', 'pending_verification', 'paid', 'failed', 'partial'];
    const enrollmentPaymentStatus = validPaymentStatuses.includes(paymentStatus) ? paymentStatus : 'pending';

    const validStatuses = ['pending', 'active'];
    const enrollmentStatus = validStatuses.includes(status) ? status : 'pending';

    const emailTrim = email.toLowerCase().trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrim)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address'
      });
    }

    const phPhoneRegex = /^(0?9|639)\d{9}$/;
    const phoneDigits = (phone || '').replace(/\D/g, '');
    if (!phPhoneRegex.test(phoneDigits)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid Philippine mobile number (09XX or +63 9XX)'
      });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters with one uppercase, one lowercase, one number and one special character (@$!%*?&)'
      });
    }

    const existingUser = await User.findOne({ email: emailTrim });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists'
      });
    }

    const subjectCount = await Subject.countDocuments({ _id: { $in: selectedSubjectIds }, isActive: true });
    if (subjectCount !== selectedSubjectIds.length) {
      return res.status(400).json({
        success: false,
        message: 'One or more selected programs are invalid'
      });
    }

    const isActiveEnrollment = enrollmentStatus === 'active' && enrollmentPaymentStatus === 'paid';

    const user = await User.create({
      firstName: firstName.trim(),
      middleName: (middleName || '').trim(),
      lastName: lastName.trim(),
      email: emailTrim,
      phone: phone.trim(),
      password,
      role: 'student',
      gradeLevel: gradeLevel.trim(),
      guardianName: (guardianName || '').trim(),
      guardianPhone: (guardianPhone || '').trim(),
      enrollmentStatus: isActiveEnrollment ? 'active' : (enrollmentPaymentStatus === 'paid' ? 'active' : 'pending_payment'),
      isActive: isActiveEnrollment,
      paymentStatus: enrollmentPaymentStatus === 'paid' ? 'verified' : 'pending'
    });

    const refNum = 'WB-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const enrollmentData = {
      student: user._id,
      selectedSubjects: selectedSubjectIds,
      referenceNumber: refNum,
      paymentOption,
      totalFee: totalFeeNum,
      paymentStatus: enrollmentPaymentStatus,
      status: enrollmentStatus,
      enrollmentDate: enrollmentDate ? new Date(enrollmentDate) : new Date()
    };
    if (isActiveEnrollment) {
      enrollmentData.paymentVerifiedAt = new Date();
      enrollmentData.verifiedBy = req.user._id;
    }
    const enrollment = await Enrollment.create(enrollmentData);

    const populated = await Enrollment.findById(enrollment._id)
      .populate('student', 'firstName lastName email phone gradeLevel profileImage')
      .populate('selectedSubjects', 'name code')
      .lean();

    res.status(201).json({
      success: true,
      message: 'Student and enrollment created successfully.',
      user: { id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email, gradeLevel: user.gradeLevel },
      enrollment: populated
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add student'
    });
  }
};

// @desc    Get enrollment by student
// @route   GET /api/enrollments/student/:studentId
// @access  Private
const getEnrollmentByStudent = async (req, res) => {
  try {
    const { studentId } = req.params;
    
    const enrollment = await Enrollment.findOne({ student: studentId })
      .populate('student', 'firstName lastName email phone gradeLevel profileImage')
      .populate('selectedSubjects');

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment not found'
      });
    }

    res.status(200).json({
      success: true,
      enrollment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  submitEnrollment,
  createEnrollment,
  verifyPayment,
  adminAddStudent,
  getEnrollmentByStudent,
  getEnrollmentById,
  getMyEnrollments,
  getAllEnrollments,
  updateEnrollmentStatus
};
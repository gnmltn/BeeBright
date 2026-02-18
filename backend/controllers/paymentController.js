const Payment = require('../models/Payment');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const QRCode = require('qrcode');
const config = require('../config/payment.config');

// @desc Get GCash account info for payment handler (public - so payers can see where to send)
// @route GET /api/payments/gcash-info
// @access Public
const getGcashInfo = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      gcash: {
        accountNumber: config.gcash.accountNumber,
        accountName: config.gcash.accountName,
        email: config.gcash.email,
      },
      instructions: config.instructions,
      verification: config.verification,
    });
  } catch (error) {
    console.error('GCash info error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get payment details',
    });
  }
};

// @desc Initiate student payment and generate QR code
// @route POST /api/payments/initiate/student
// @access Private (Student)
const initiateStudentPayment = async (req, res) => {
  try {
    const { enrollmentId } = req.body;
    const studentId = req.user.id;

    // Find enrollment
    const enrollment = await Enrollment.findOne({
      _id: enrollmentId,
      student: studentId
    }).populate('selectedSubjects');

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment not found'
      });
    }

    // Check if payment already exists and is not expired
    const existingPayment = await Payment.findOne({
      enrollment: enrollmentId,
      status: { $in: ['pending', 'submitted'] },
      expiresAt: { $gt: new Date() }
    });

    if (existingPayment) {
      return res.status(200).json({
        success: true,
        message: 'Active payment already exists',
        payment: {
          id: existingPayment._id,
          _id: existingPayment._id,
          referenceNumber: existingPayment.referenceNumber,
          amount: existingPayment.amount,
          status: existingPayment.status,
          expiresAt: existingPayment.expiresAt
        },
        qrCode: existingPayment.qrCode
      });
    }

    // Calculate amount
    let amount;
    if (enrollment.paymentOption === 'full') {
      amount = enrollment.totalFee;
    } else if (enrollment.paymentOption === 'down') {
      amount = enrollment.totalFee * 0.5; // 50% down payment
    }

    // Create payment record
    const payment = await Payment.create({
      student: studentId,
      enrollment: enrollmentId,
      amount: amount,
      paymentType: enrollment.paymentOption,
      status: 'pending'
    });

    // Generate QR Code with GCash payment details
    const qrData = {
      accountNumber: config.gcash.accountNumber,
      accountName: config.gcash.accountName,
      amount: amount,
      reference: payment.referenceNumber,
      message: `Bee Bright Payment - ${payment.referenceNumber}`
    };

    // Create QR code string (GCash format)
    const qrString = `gcash://pay?number=${config.gcash.accountNumber}&amount=${amount}&message=${encodeURIComponent(qrData.message)}`;
    
    // Generate QR code as base64 image
    const qrCodeImage = await QRCode.toDataURL(qrString, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      width: 300,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });

    // Save QR code to payment
    payment.qrCode = qrCodeImage;
    await payment.save();

    res.status(200).json({
      success: true,
      message: 'Payment initiated successfully',
      payment: {
        id: payment._id,
        referenceNumber: payment.referenceNumber,
        amount: payment.amount,
        status: payment.status,
        expiresAt: payment.expiresAt
      },
      qrCode: qrCodeImage,
      gcashDetails: {
        accountNumber: config.gcash.accountNumber,
        accountName: config.gcash.accountName
      }
    });

  } catch (error) {
    console.error('Payment initiation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to initiate payment',
      error: error.message
    });
  }
};

// @desc Submit payment proof
// @route POST /api/payments/:paymentId/submit-proof
// @access Private (Student)
const submitPaymentProof = async (req, res) => {
  try {
    const { paymentId } = req.params;
    const { mobileNumber, transactionId, screenshotUrl } = req.body;
    const studentId = req.user?._id || req.user?.id;

    if (!studentId) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized'
      });
    }

    if (!paymentId) {
      return res.status(400).json({
        success: false,
        message: 'Payment ID is required'
      });
    }

    // Find payment (studentId may be string or ObjectId; Mongoose will cast)
    const payment = await Payment.findOne({
      _id: paymentId,
      student: studentId
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found. Please close this window and start payment again from the enrollment page.'
      });
    }

    // Check if payment is expired
    if (payment.expiresAt && new Date() > payment.expiresAt) {
      return res.status(400).json({
        success: false,
        message: 'Payment session has expired. Please start a new payment from the enrollment page.'
      });
    }

    // Check if already verified
    if (payment.status === 'verified') {
      return res.status(400).json({
        success: false,
        message: 'Payment already verified'
      });
    }

    // Update payment with proof details (allow resubmit if still pending)
    payment.gcashDetails = {
      mobileNumber: mobileNumber || '',
      transactionId: transactionId || '',
      screenshotUrl: screenshotUrl || ''
    };
    payment.status = 'submitted';
    await payment.save();

    // Update enrollment status
    const enrollment = await Enrollment.findById(payment.enrollment);
    if (enrollment) {
      enrollment.paymentStatus = 'pending_verification';
      await enrollment.save();
    }

    res.status(200).json({
      success: true,
      message: 'Payment proof submitted successfully. We will verify within 1-2 business days.',
      payment
    });

  } catch (error) {
    console.error('Submit proof error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to submit payment proof'
    });
  }
};

// @desc Get payment status
// @route GET /api/payments/:paymentId/status
// @access Private
const getPaymentStatus = async (req, res) => {
  try {
    const { paymentId } = req.params;

    const payment = await Payment.findById(paymentId)
      .populate('student', 'firstName lastName email')
      .populate('enrollment');

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    res.status(200).json({
      success: true,
      payment
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc Get enrollment payment status
// @route GET /api/payments/student/status/:enrollmentId
// @access Private (Student)
const getEnrollmentPaymentStatus = async (req, res) => {
  try {
    const { enrollmentId } = req.params;
    const studentId = req.user.id;

    const payment = await Payment.findOne({
      enrollment: enrollmentId,
      student: studentId
    }).sort({ createdAt: -1 });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'No payment found for this enrollment'
      });
    }

    res.status(200).json({
      success: true,
      payment
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc Get all student's payments
// @route GET /api/payments/student/my-payments
// @access Private (Student)
const getMyPayments = async (req, res) => {
  try {
    const studentId = req.user.id;

    const payments = await Payment.find({ student: studentId })
      .populate('enrollment')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: payments.length,
      payments
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc Get all pending payments (Admin)
// @route GET /api/admin/payments/pending
// @access Private (Admin)
const getPendingPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ status: 'submitted' })
      .populate('student', 'firstName lastName email phone')
      .populate('enrollment')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: payments.length,
      payments
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc Verify payment (Admin)
// @route PUT /api/admin/payments/:paymentId/verify
// @access Private (Admin)
const verifyPayment = async (req, res) => {
  try {
    const { paymentId } = req.params;
    const { verified, rejectionReason } = req.body;
    const adminId = req.user.id;

    const payment = await Payment.findById(paymentId).populate('enrollment');

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    if (verified) {
      // Verify payment
      payment.status = 'verified';
      payment.verifiedAt = new Date();
      payment.verifiedBy = adminId;

      // Update enrollment
      const enrollment = await Enrollment.findById(payment.enrollment);
      if (enrollment) {
        enrollment.paymentStatus = 'paid';
        enrollment.status = 'active';
        await enrollment.save();
      }

      await payment.save();

      res.status(200).json({
        success: true,
        message: 'Payment verified successfully',
        payment
      });

    } else {
      // Reject payment
      payment.status = 'rejected';
      payment.rejectionReason = rejectionReason || 'Payment verification failed';

      // Update enrollment
      const enrollment = await Enrollment.findById(payment.enrollment);
      if (enrollment) {
        enrollment.paymentStatus = 'failed';
        await enrollment.save();
      }

      await payment.save();

      res.status(200).json({
        success: true,
        message: 'Payment rejected',
        payment
      });
    }

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getGcashInfo,
  initiateStudentPayment,
  submitPaymentProof,
  getPaymentStatus,
  getEnrollmentPaymentStatus,
  getMyPayments,
  getPendingPayments,
  verifyPayment
};
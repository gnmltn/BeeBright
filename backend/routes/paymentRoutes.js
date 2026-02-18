const express = require('express');
const router = express.Router();
const {
  getGcashInfo,
  initiateStudentPayment,
  submitPaymentProof,
  getPaymentStatus,
  getEnrollmentPaymentStatus,
  getMyPayments,
  getPendingPayments,
  verifyPayment
} = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');

// Public: GCash payment handler details (so payers see where to send money)
router.get('/gcash-info', getGcashInfo);

// Student routes
router.post(
  '/initiate/student',
  protect,
  authorize('student'),
  validate([
    body('enrollmentId').notEmpty().withMessage('Enrollment ID is required')
  ]),
  initiateStudentPayment
);

router.post(
  '/:paymentId/submit-proof',
  protect,
  authorize('student'),
  validate([
    body('mobileNumber').notEmpty().withMessage('Mobile number is required'),
    body('transactionId').notEmpty().withMessage('Transaction ID is required'),
    body('screenshotUrl').notEmpty().withMessage('Screenshot is required')
  ]),
  submitPaymentProof
);

router.get(
  '/student/my-payments',
  protect,
  authorize('student'),
  getMyPayments
);

router.get(
  '/student/status/:enrollmentId',
  protect,
  authorize('student'),
  getEnrollmentPaymentStatus
);

router.get(
  '/:paymentId/status',
  protect,
  getPaymentStatus
);

// Admin routes
router.get(
  '/admin/payments/pending',
  protect,
  authorize('admin'),
  getPendingPayments
);

router.put(
  '/admin/payments/:paymentId/verify',
  protect,
  authorize('admin'),
  validate([
    body('verified').isBoolean().withMessage('Verified must be boolean')
  ]),
  verifyPayment
);

module.exports = router;
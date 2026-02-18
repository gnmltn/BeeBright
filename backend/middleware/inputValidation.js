/**
 * Centralized input validation rules (express-validator) for security.
 * Use with validate() middleware from ./validate.js
 */
const { body } = require('express-validator');

const enrollmentSubmitRules = [
  body('selectedSubjectCodes').isArray({ min: 1 }).withMessage('Select at least one subject'),
  body('totalFee').isFloat({ min: 0 }).withMessage('Invalid total fee'),
  body('paymentOption').isIn(['full', 'down']).withMessage('Invalid payment option'),
  body('firstName').optional().trim().isLength({ max: 100 }),
  body('lastName').optional().trim().isLength({ max: 100 }),
  body('email').optional().trim().isEmail().normalizeEmail(),
  body('phone').optional().trim().isLength({ max: 20 }),
  body('guardianName').optional().trim().isLength({ max: 200 }),
  body('guardianPhone').optional().trim().isLength({ max: 20 }),
  body('password').optional().isLength({ min: 8, max: 128 }),
  body('gradeLevel').optional().trim().isLength({ max: 50 }),
];

const paymentProofRules = [
  body('mobileNumber').trim().notEmpty().withMessage('Mobile number is required').isLength({ max: 20 }),
  body('transactionId').trim().notEmpty().withMessage('Transaction ID is required').isLength({ max: 100 }),
  body('screenshotUrl').notEmpty().withMessage('Screenshot is required').isString().isLength({ max: 10 * 1024 * 1024 }),
];

module.exports = {
  enrollmentSubmitRules,
  paymentProofRules,
};

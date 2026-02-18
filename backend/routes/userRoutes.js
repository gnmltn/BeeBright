const express = require('express');
const router = express.Router();
const { getAllUsers, createTutor, createAdmin } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

// Admin only: list all users
router.get('/', protect, authorize('admin'), getAllUsers);
// Admin only: create tutor
router.post('/tutors', protect, authorize('admin'), createTutor);
// Admin only: create admin
router.post('/admins', protect, authorize('admin'), createAdmin);

module.exports = router;

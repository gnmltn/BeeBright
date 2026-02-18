const express = require('express');
const router = express.Router();
const {
  getScheduleOptions,
  getTutorsBySubject,
  getAvailableSlots,
  getSlotsTemplate,
  getAvailableSlotsMonthly,
  getAvailableSlotsByDay,
  createSchedule,
  createMonthlySchedules,
  listSchedules,
  deleteSchedule,
  getMySessions,
  getStudentClasses
} = require('../controllers/scheduleController');
const { protect, authorize } = require('../middleware/auth');

router.get('/options', protect, authorize('admin'), getScheduleOptions);
router.get('/tutors', protect, authorize('admin'), getTutorsBySubject);
router.get('/available-slots', protect, authorize('admin'), getAvailableSlots);
router.get('/slots-template', protect, authorize('admin'), getSlotsTemplate);
router.get('/available-slots-monthly', protect, authorize('admin'), getAvailableSlotsMonthly);
router.get('/available-slots-by-day', protect, authorize('admin'), getAvailableSlotsByDay);
router.post('/', protect, authorize('admin'), createSchedule);
router.post('/monthly', protect, authorize('admin'), createMonthlySchedules);
router.delete('/:id', protect, authorize('admin'), deleteSchedule);
router.get('/my-sessions', protect, getMySessions);
router.get('/student/my-classes', protect, authorize('student'), getStudentClasses);
router.get('/', protect, authorize('admin'), listSchedules);

module.exports = router;

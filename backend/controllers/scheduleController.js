const Schedule = require('../models/Schedule');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const { parseAvailability, getSlotsForDay, getSlotsByDayOfWeek, SLOT_MINUTES_2HR } = require('../utils/availability');

// @desc    Get options for schedule form: all students with active enrollment; only subjects not yet assigned
// @route   GET /api/schedules/options
// @access  Private (Admin)
const getScheduleOptions = async (req, res) => {
  try {
    const activeEnrollments = await Enrollment.find({ status: 'active' })
      .populate('student', 'firstName lastName middleName')
      .populate('selectedSubjects', 'name code')
      .lean();

    const assignedByStudentSubject = await Schedule.aggregate([
      { $match: {} },
      { $group: { _id: { student: '$student', subject: '$subject' } } }
    ]);
    const assignedSet = new Set(
      assignedByStudentSubject.map(({ _id }) => `${_id.student.toString()}:${_id.subject.toString()}`)
    );

    const studentMap = new Map();
    for (const en of activeEnrollments) {
      const sid = (en.student && (en.student._id || en.student)).toString();
      if (!sid) continue;
      const subjList = (en.selectedSubjects || []).map(s => ({
        _id: s._id,
        name: s.name,
        code: s.code
      }));
      if (!studentMap.has(sid)) {
        const s = en.student;
        studentMap.set(sid, {
          _id: s._id,
          firstName: s.firstName,
          lastName: s.lastName,
          middleName: s.middleName || '',
          name: [s.firstName, s.middleName, s.lastName].filter(Boolean).join(' '),
          enrolledSubjects: []
        });
      }
      const existing = studentMap.get(sid);
      for (const sub of subjList) {
        const subId = (sub._id || sub).toString();
        if (assignedSet.has(`${sid}:${subId}`)) continue;
        if (!existing.enrolledSubjects.some(e => e._id.toString() === subId)) {
          existing.enrolledSubjects.push(sub);
        }
      }
    }

    const students = [];
    for (const [, data] of studentMap) {
      if (data.enrolledSubjects.length === 0) continue;
      students.push(data);
    }
    students.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    res.status(200).json({
      success: true,
      students
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load schedule options'
    });
  }
};

// @desc    Get tutors who can teach a given subject
// @route   GET /api/schedules/tutors?subjectId=...
// @access  Private (Admin)
const getTutorsBySubject = async (req, res) => {
  try {
    const { subjectId } = req.query;
    if (!subjectId) {
      return res.status(400).json({
        success: false,
        message: 'subjectId is required'
      });
    }
    const tutors = await User.find({
      role: 'tutor',
      isActive: true,
      subjectsTaught: subjectId
    })
      .select('firstName lastName middleName email availability employmentType')
      .populate('subjectsTaught', 'name code')
      .sort({ firstName: 1, lastName: 1 })
      .lean();

    const list = tutors.map(t => ({
      _id: t._id,
      firstName: t.firstName,
      lastName: t.lastName,
      middleName: t.middleName || '',
      name: [t.firstName, t.middleName, t.lastName].filter(Boolean).join(' '),
      email: t.email,
      employmentType: t.employmentType || 'full-time',
      availability: t.availability || ''
    }));

    res.status(200).json({
      success: true,
      tutors: list
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load tutors'
    });
  }
};

// @desc    Get available time slots for a tutor on a date (no room/tutor conflict; one room)
// @route   GET /api/schedules/available-slots?tutorId=...&date=YYYY-MM-DD
// @access  Private (Admin)
const getAvailableSlots = async (req, res) => {
  try {
    const { tutorId, date: dateStr } = req.query;
    if (!tutorId || !dateStr) {
      return res.status(400).json({
        success: false,
        message: 'tutorId and date are required'
      });
    }
    const tutor = await User.findById(tutorId).select('employmentType availability').lean();
    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }
    const d = new Date(dateStr + 'T12:00:00.000Z');
    if (isNaN(d.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date'
      });
    }
    const dayOfWeek = d.getUTCDay();
    const availabilitySlots = parseAvailability(tutor.employmentType, tutor.availability);
    const possibleSlots = getSlotsForDay(availabilitySlots, dayOfWeek, SLOT_MINUTES_2HR);
    if (possibleSlots.length === 0) {
      return res.status(200).json({
        success: true,
        date: dateStr,
        slots: []
      });
    }
    const dayStart = new Date(dateStr + 'T00:00:00.000Z');
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
    const existing = await Schedule.find({
      date: { $gte: dayStart, $lt: dayEnd }
    }).lean();
    const booked = new Set();
    for (const s of existing) {
      booked.add(s.startTime);
    }
    const slots = possibleSlots.filter(slot => !booked.has(slot.startTime));

    res.status(200).json({
      success: true,
      date: dateStr,
      slots
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load available slots'
    });
  }
};

// @desc    Create a schedule (one room; no double-book)
// @route   POST /api/schedules
// @access  Private (Admin)
const createSchedule = async (req, res) => {
  try {
    const { studentId, tutorId, subjectId, date: dateStr, startTime, endTime } = req.body;
    if (!studentId || !tutorId || !subjectId || !dateStr || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'studentId, tutorId, subjectId, date, startTime, and endTime are required'
      });
    }
    const d = new Date(dateStr + 'T00:00:00.000Z');
    if (isNaN(d.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date'
      });
    }

    const enrollment = await Enrollment.findOne({
      student: studentId,
      status: 'active'
    }).populate('selectedSubjects').lean();
    if (!enrollment) {
      return res.status(400).json({
        success: false,
        message: 'Student has no active enrollment'
      });
    }
    const hasSubject = (enrollment.selectedSubjects || []).some(
      s => (s._id || s).toString() === subjectId.toString()
    );
    if (!hasSubject) {
      return res.status(400).json({
        success: false,
        message: 'Student is not enrolled in this subject'
      });
    }

    const tutor = await User.findOne({
      _id: tutorId,
      role: 'tutor',
      subjectsTaught: subjectId
    });
    if (!tutor) {
      return res.status(400).json({
        success: false,
        message: 'Tutor cannot teach this subject or not found'
      });
    }

    const conflict = await Schedule.findOne({
      date: d,
      startTime
    });
    if (conflict) {
      return res.status(400).json({
        success: false,
        message: 'This time slot is already booked (one room). Please choose another slot.'
      });
    }

    const schedule = await Schedule.create({
      student: studentId,
      tutor: tutorId,
      subject: subjectId,
      date: d,
      startTime,
      endTime
    });

    const populated = await Schedule.findById(schedule._id)
      .populate('student', 'firstName lastName middleName')
      .populate('tutor', 'firstName lastName middleName')
      .populate('subject', 'name code')
      .lean();

    res.status(201).json({
      success: true,
      message: 'Schedule created',
      schedule: populated
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'This time slot is already booked (one room).'
      });
    }
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create schedule'
    });
  }
};

// @desc    Get 2-hour slot template by day for tutor (monthly form – which days have slots)
// @route   GET /api/schedules/slots-template?tutorId=...
// @access  Private (Admin)
const getSlotsTemplate = async (req, res) => {
  try {
    const { tutorId } = req.query;
    if (!tutorId) {
      return res.status(400).json({ success: false, message: 'tutorId is required' });
    }
    const tutor = await User.findById(tutorId).select('employmentType availability').lean();
    if (!tutor) {
      return res.status(404).json({ success: false, message: 'Tutor not found' });
    }
    const slotsByDay = getSlotsByDayOfWeek(tutor.employmentType, tutor.availability, SLOT_MINUTES_2HR);
    res.status(200).json({ success: true, slotsByDay });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load slots template'
    });
  }
};

// @desc    Get 2-hour slots available for tutor (and student, if given) on selected days in month
// @route   GET /api/schedules/available-slots-monthly?tutorId=...&monthStart=...&daysOfWeek=...&studentId=... (studentId optional)
// @access  Private (Admin)
const getAvailableSlotsMonthly = async (req, res) => {
  try {
    const { tutorId, monthStart: monthStartStr, daysOfWeek: daysStr, studentId } = req.query;
    if (!tutorId || !monthStartStr) {
      return res.status(400).json({
        success: false,
        message: 'tutorId and monthStart are required'
      });
    }
    const tutor = await User.findById(tutorId).select('employmentType availability').lean();
    if (!tutor) {
      return res.status(404).json({ success: false, message: 'Tutor not found' });
    }
    const start = new Date(monthStartStr + 'T00:00:00.000Z');
    if (isNaN(start.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid monthStart' });
    }
    const endOfMonth = new Date(start);
    endOfMonth.setUTCMonth(endOfMonth.getUTCMonth() + 1);
    endOfMonth.setUTCDate(0);
    endOfMonth.setUTCHours(23, 59, 59, 999);

    const daysOfWeek = daysStr
      ? daysStr.split(',').map(d => parseInt(d, 10)).filter(d => d >= 0 && d <= 6)
      : [];
    if (daysOfWeek.length === 0) {
      return res.status(200).json({ success: true, slots: [] });
    }

    const slotsByDay = getSlotsByDayOfWeek(tutor.employmentType, tutor.availability, SLOT_MINUTES_2HR);
    const allPossibleSlots = new Map();
    for (const day of daysOfWeek) {
      const slots = slotsByDay[day] || [];
      for (const s of slots) {
        const key = s.startTime;
        if (!allPossibleSlots.has(key)) allPossibleSlots.set(key, s);
      }
    }

    const datesInMonth = [];
    const d = new Date(start);
    while (d <= endOfMonth) {
      if (daysOfWeek.includes(d.getUTCDay())) {
        datesInMonth.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())));
      }
      d.setUTCDate(d.getUTCDate() + 1);
    }

    const existingTutor = await Schedule.find({
      tutor: tutorId,
      date: { $in: datesInMonth }
    }).select('date startTime').lean();

    const bookedByStart = new Set();
    for (const s of existingTutor) {
      bookedByStart.add(s.startTime);
    }

    if (studentId) {
      const existingStudent = await Schedule.find({
        student: studentId,
        date: { $in: datesInMonth }
      }).select('startTime').lean();
      for (const s of existingStudent) {
        bookedByStart.add(s.startTime);
      }
    }

    const freeSlots = [];
    for (const [, slot] of allPossibleSlots) {
      if (!bookedByStart.has(slot.startTime)) {
        freeSlots.push(slot);
      }
    }
    freeSlots.sort((a, b) => a.startTime.localeCompare(b.startTime));

    res.status(200).json({
      success: true,
      slots: freeSlots
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load available slots'
    });
  }
};

// @desc    Get available 2hr slots per day of week (tutor + student free); only returns days with slots
// @route   GET /api/schedules/available-slots-by-day?tutorId=...&monthStart=...&studentId=...
// @access  Private (Admin)
const getAvailableSlotsByDay = async (req, res) => {
  try {
    const { tutorId, monthStart: monthStartStr, studentId } = req.query;
    if (!tutorId || !monthStartStr) {
      return res.status(400).json({
        success: false,
        message: 'tutorId and monthStart are required'
      });
    }
    const tutor = await User.findById(tutorId).select('employmentType availability').lean();
    if (!tutor) {
      return res.status(404).json({ success: false, message: 'Tutor not found' });
    }
    const start = new Date(monthStartStr + 'T00:00:00.000Z');
    if (isNaN(start.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid monthStart' });
    }
    const endOfMonth = new Date(start);
    endOfMonth.setUTCMonth(endOfMonth.getUTCMonth() + 1);
    endOfMonth.setUTCDate(0);
    endOfMonth.setUTCHours(23, 59, 59, 999);

    const slotsByDayTemplate = getSlotsByDayOfWeek(tutor.employmentType, tutor.availability, SLOT_MINUTES_2HR);
    const slotsByDay = {};

    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
      const possibleSlots = slotsByDayTemplate[dayOfWeek] || [];
      if (possibleSlots.length === 0) continue;

      const datesThisDay = [];
      const d = new Date(start);
      while (d <= endOfMonth) {
        if (d.getUTCDay() === dayOfWeek) {
          datesThisDay.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())));
        }
        d.setUTCDate(d.getUTCDate() + 1);
      }
      if (datesThisDay.length === 0) continue;

      const existingTutor = await Schedule.find({
        tutor: tutorId,
        date: { $in: datesThisDay }
      }).select('startTime').lean();
      const tutorBooked = new Set(existingTutor.map(s => s.startTime));

      let studentBooked = new Set();
      if (studentId) {
        const existingStudent = await Schedule.find({
          student: studentId,
          date: { $in: datesThisDay }
        }).select('startTime').lean();
        studentBooked = new Set(existingStudent.map(s => s.startTime));
      }

      const free = possibleSlots.filter(
        s => !tutorBooked.has(s.startTime) && !studentBooked.has(s.startTime)
      );
      if (free.length > 0) {
        free.sort((a, b) => a.startTime.localeCompare(b.startTime));
        slotsByDay[String(dayOfWeek)] = free;
      }
    }

    res.status(200).json({
      success: true,
      slotsByDay
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load available slots by day'
    });
  }
};

// @desc    Create monthly schedules (2hr sessions) – 1 month from enrollment date; per-day times via daySlots
// @route   POST /api/schedules/monthly
// @access  Private (Admin)
// Body: studentId, tutorId, subjectId, daySlots: [{ dayOfWeek, startTime, endTime }, ...]
const createMonthlySchedules = async (req, res) => {
  try {
    const { studentId, tutorId, subjectId, daySlots: daySlotsRaw } = req.body;
    if (!studentId || !tutorId || !subjectId) {
      return res.status(400).json({
        success: false,
        message: 'studentId, tutorId, and subjectId are required'
      });
    }

    const daySlots = Array.isArray(daySlotsRaw)
      ? daySlotsRaw
        .map(({ dayOfWeek, startTime, endTime }) => ({
          dayOfWeek: Number(dayOfWeek),
          startTime: startTime && String(startTime).trim(),
          endTime: endTime && String(endTime).trim()
        }))
        .filter(s => s.dayOfWeek >= 0 && s.dayOfWeek <= 6 && s.startTime && s.endTime)
      : [];

    if (daySlots.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one day with a time (daySlots: [{ dayOfWeek, startTime, endTime }, ...])'
      });
    }

    for (const { startTime, endTime } of daySlots) {
      const [sh, sm] = (startTime || '').split(':').map(Number);
      const [eh, em] = (endTime || '').split(':').map(Number);
      const startM = (sh || 0) * 60 + (sm || 0);
      const endM = (eh || 0) * 60 + (em || 0);
      if (endM - startM !== SLOT_MINUTES_2HR) {
        return res.status(400).json({
          success: false,
          message: 'Each session must be exactly 2 hours'
        });
      }
    }

    const enrollment = await Enrollment.findOne({
      student: studentId,
      status: 'active'
    }).populate('selectedSubjects').lean();
    if (!enrollment) {
      return res.status(400).json({ success: false, message: 'Student has no active enrollment' });
    }
    const hasSubject = (enrollment.selectedSubjects || []).some(
      s => (s._id || s).toString() === subjectId.toString()
    );
    if (!hasSubject) {
      return res.status(400).json({ success: false, message: 'Student is not enrolled in this subject' });
    }

    const officialEnrollmentDate = enrollment.startDate || enrollment.paymentVerifiedAt || enrollment.enrollmentDate || enrollment.updatedAt || enrollment.createdAt;
    const subscriptionStart = new Date(officialEnrollmentDate);
    subscriptionStart.setUTCHours(0, 0, 0, 0);
    const subscriptionEnd = new Date(subscriptionStart);
    subscriptionEnd.setUTCMonth(subscriptionEnd.getUTCMonth() + 1);
    subscriptionEnd.setUTCDate(subscriptionEnd.getUTCDate() - 1);
    subscriptionEnd.setUTCHours(23, 59, 59, 999);

    const tutor = await User.findOne({
      _id: tutorId,
      role: 'tutor',
      subjectsTaught: subjectId
    });
    if (!tutor) {
      return res.status(400).json({ success: false, message: 'Tutor cannot teach this subject or not found' });
    }

    const toInsert = [];
    for (const { dayOfWeek, startTime, endTime } of daySlots) {
      const datesThisDay = [];
      const d = new Date(subscriptionStart);
      while (d <= subscriptionEnd) {
        if (d.getUTCDay() === dayOfWeek) {
          datesThisDay.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())));
        }
        d.setUTCDate(d.getUTCDate() + 1);
      }
      const conflict = await Schedule.findOne({
        tutor: tutorId,
        date: { $in: datesThisDay },
        startTime
      });
      if (conflict) {
        return res.status(400).json({
          success: false,
          message: 'A time slot is already booked. Please choose another time.'
        });
      }
      for (const date of datesThisDay) {
        toInsert.push({
          student: studentId,
          tutor: tutorId,
          subject: subjectId,
          date,
          startTime,
          endTime
        });
      }
    }

    const created = await Schedule.insertMany(toInsert);
    const populated = await Schedule.find({ _id: { $in: created.map(c => c._id) } })
      .populate('student', 'firstName lastName middleName')
      .populate('tutor', 'firstName lastName middleName')
      .populate('subject', 'name code')
      .sort({ date: 1, startTime: 1 })
      .lean();

    res.status(201).json({
      success: true,
      message: `Created ${created.length} sessions for the month (2hr each).`,
      count: created.length,
      schedules: populated
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'One or more time slots are already booked.' });
    }
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create monthly schedules'
    });
  }
};

// @desc    Delete a schedule (admin)
// @route   DELETE /api/schedules/:id
// @access  Private (Admin)
const deleteSchedule = async (req, res) => {
  try {
    const schedule = await Schedule.findById(req.params.id);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }
    await Schedule.findByIdAndDelete(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Schedule deleted'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete schedule'
    });
  }
};

// @desc    List all schedules (admin)
// @route   GET /api/schedules
// @access  Private (Admin)
const listSchedules = async (req, res) => {
  try {
    const schedules = await Schedule.find()
      .populate('student', 'firstName lastName middleName email gradeLevel profileImage')
      .populate('tutor', 'firstName lastName middleName email profileImage')
      .populate('subject', 'name code')
      .sort({ date: 1, startTime: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: schedules.length,
      schedules
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to list schedules'
    });
  }
};

// @desc    Get schedules for current user (tutor) – assigned sessions
// @route   GET /api/schedules/my-sessions
// @access  Private (Tutor)
const getMySessions = async (req, res) => {
  try {
    if (req.user.role !== 'tutor') {
      return res.status(403).json({
        success: false,
        message: 'Only tutors can access my sessions'
      });
    }
    const schedules = await Schedule.find({ tutor: req.user.id })
      .populate('student', 'firstName lastName middleName email gradeLevel phone profileImage')
      .populate('subject', 'name code')
      .sort({ date: 1, startTime: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: schedules.length,
      schedules
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch sessions'
    });
  }
};

// @desc    Get schedules for current user (student) – my classes
// @route   GET /api/schedules/student/my-classes
// @access  Private (Student)
const getStudentClasses = async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Only students can access my classes'
      });
    }
    const schedules = await Schedule.find({ student: req.user.id })
      .populate('tutor', 'firstName lastName middleName email profileImage')
      .populate('subject', 'name code')
      .sort({ date: 1, startTime: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: schedules.length,
      schedules
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch classes'
    });
  }
};

module.exports = {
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
};

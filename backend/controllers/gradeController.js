const Grade = require('../models/Grade');
const Schedule = require('../models/Schedule');

/** Check if the current tutor has at least one session with the given student */
const tutorHandlesStudent = async (tutorId, studentId) => {
  const one = await Schedule.findOne({ tutor: tutorId, student: studentId }).select('_id').lean();
  return !!one;
};

// @desc    Add a grade (tutor only; student must be assigned to this tutor)
// @route   POST /api/grades
// @access  Private (Tutor)
const addGrade = async (req, res) => {
  try {
    if (req.user.role !== 'tutor') {
      return res.status(403).json({ success: false, message: 'Only tutors can add grades' });
    }
    const { studentId, programCategory, subjectItem, score, maxScore, period, remarks } = req.body;
    if (!studentId || !programCategory || !subjectItem || period === undefined || period === null || period === '') {
      return res.status(400).json({
        success: false,
        message: 'studentId, programCategory, subjectItem, and period are required',
      });
    }
    const numScore = Number(score);
    const numMax = maxScore != null && maxScore !== '' ? Number(maxScore) : 100;
    if (Number.isNaN(numScore) || numScore < 0) {
      return res.status(400).json({ success: false, message: 'score must be a non-negative number' });
    }
    if (Number.isNaN(numMax) || numMax < 1) {
      return res.status(400).json({ success: false, message: 'maxScore must be at least 1' });
    }
    if (numScore > numMax) {
      return res.status(400).json({ success: false, message: 'score cannot exceed maxScore' });
    }

    const handles = await tutorHandlesStudent(req.user._id, studentId);
    if (!handles) {
      return res.status(403).json({
        success: false,
        message: 'You can only add grades for students assigned to you',
      });
    }

    const grade = await Grade.create({
      student: studentId,
      tutor: req.user._id,
      programCategory: String(programCategory).trim(),
      subjectItem: String(subjectItem).trim(),
      score: numScore,
      maxScore: numMax,
      period: String(period).trim(),
      remarks: remarks ? String(remarks).trim() : '',
    });

    const populated = await Grade.findById(grade._id)
      .populate('student', 'firstName lastName')
      .populate('tutor', 'firstName lastName')
      .lean();
    populated.percentage = Math.round((populated.score / populated.maxScore) * 100);

    res.status(201).json({
      success: true,
      message: 'Grade recorded',
      grade: populated,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to add grade',
    });
  }
};

// @desc    List grades entered by current tutor (optional: filter by studentId)
// @route   GET /api/grades?studentId=...
// @access  Private (Tutor)
const getGradesAsTutor = async (req, res) => {
  try {
    if (req.user.role !== 'tutor') {
      return res.status(403).json({ success: false, message: 'Only tutors can list their grades' });
    }
    const { studentId } = req.query;
    const filter = { tutor: req.user._id };
    if (studentId) filter.student = studentId;

    const grades = await Grade.find(filter)
      .populate('student', 'firstName lastName middleName gradeLevel')
      .sort({ createdAt: -1 })
      .lean();

    const withPercentage = grades.map((g) => ({
      ...g,
      percentage: Math.round((g.score / g.maxScore) * 100),
    }));

    res.status(200).json({
      success: true,
      grades: withPercentage,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to fetch grades',
    });
  }
};

// @desc    Get grades for a specific student (tutor must handle that student)
// @route   GET /api/grades/student/:studentId
// @access  Private (Tutor)
const getGradesForStudent = async (req, res) => {
  try {
    if (req.user.role !== 'tutor') {
      return res.status(403).json({ success: false, message: 'Only tutors can view student grades' });
    }
    const handles = await tutorHandlesStudent(req.user._id, req.params.studentId);
    if (!handles) {
      return res.status(403).json({
        success: false,
        message: 'You can only view grades for students assigned to you',
      });
    }

    const grades = await Grade.find({
      tutor: req.user._id,
      student: req.params.studentId,
    })
      .sort({ createdAt: -1 })
      .lean();

    const withPercentage = grades.map((g) => ({
      ...g,
      percentage: Math.round((g.score / g.maxScore) * 100),
    }));

    res.status(200).json({
      success: true,
      grades: withPercentage,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to fetch grades',
    });
  }
};

// @desc    Get my grades as a student (for Progress tab)
// @route   GET /api/grades/my-progress
// @access  Private (Student)
const getMyProgress = async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ success: false, message: 'Only students can view their progress' });
    }

    const grades = await Grade.find({ student: req.user._id })
      .populate('tutor', 'firstName lastName')
      .sort({ programCategory: 1, subjectItem: 1, createdAt: -1 })
      .lean();

    const withPercentage = grades.map((g) => ({
      ...g,
      percentage: Math.round((g.score / g.maxScore) * 100),
    }));

    res.status(200).json({
      success: true,
      grades: withPercentage,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to fetch progress',
    });
  }
};

// @desc    Update a grade (tutor, own entry only)
// @route   PUT /api/grades/:id
// @access  Private (Tutor)
const updateGrade = async (req, res) => {
  try {
    if (req.user.role !== 'tutor') {
      return res.status(403).json({ success: false, message: 'Only tutors can update grades' });
    }
    const grade = await Grade.findOne({ _id: req.params.id, tutor: req.user._id });
    if (!grade) {
      return res.status(404).json({
        success: false,
        message: 'Grade not found or you cannot edit it',
      });
    }
    const { score, maxScore, period, remarks } = req.body;
    if (score != null) {
      const num = Number(score);
      if (!Number.isNaN(num) && num >= 0) grade.score = num;
    }
    if (maxScore != null) {
      const num = Number(maxScore);
      if (!Number.isNaN(num) && num >= 1) grade.maxScore = num;
    }
    if (period !== undefined && period !== null && String(period).trim() !== '') {
      grade.period = String(period).trim();
    }
    if (remarks !== undefined) grade.remarks = String(remarks || '').trim();
    if (grade.score > grade.maxScore) {
      return res.status(400).json({ success: false, message: 'score cannot exceed maxScore' });
    }
    await grade.save();

    const populated = await Grade.findById(grade._id)
      .populate('student', 'firstName lastName')
      .populate('tutor', 'firstName lastName')
      .lean();
    populated.percentage = Math.round((populated.score / populated.maxScore) * 100);

    res.status(200).json({
      success: true,
      message: 'Grade updated',
      grade: populated,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to update grade',
    });
  }
};

// @desc    Delete a grade (tutor, own entry only)
// @route   DELETE /api/grades/:id
// @access  Private (Tutor)
const deleteGrade = async (req, res) => {
  try {
    if (req.user.role !== 'tutor') {
      return res.status(403).json({ success: false, message: 'Only tutors can delete grades' });
    }
    const grade = await Grade.findOne({ _id: req.params.id, tutor: req.user._id });
    if (!grade) {
      return res.status(404).json({
        success: false,
        message: 'Grade not found or you cannot delete it',
      });
    }
    await Grade.findByIdAndDelete(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Grade deleted',
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Failed to delete grade',
    });
  }
};

module.exports = {
  addGrade,
  getGradesAsTutor,
  getGradesForStudent,
  getMyProgress,
  updateGrade,
  deleteGrade,
};

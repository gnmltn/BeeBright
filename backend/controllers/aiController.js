const Enrollment = require('../models/Enrollment');
const Schedule = require('../models/Schedule');
const User = require('../models/User');

/**
 * Rule-based replies for Bee Bright system (scheduling, enrollment, tutoring).
 * Direct and to the point.
 */
const CHAT_RULES = [
  { keywords: ['schedule', 'class', 'session', 'when', 'time', 'calendar'], reply: 'Your schedule is in the Schedule tab. Sessions show date, time, and tutor. Check "Upcoming Classes" or the calendar grid for details.' },
  { keywords: ['tutor', 'teacher', 'contact'], reply: 'You can see your tutor in the Schedule tab (per session). Use the contact options on the dashboard or ask admin for tutor contact details.' },
  { keywords: ['enroll', 'enrollment', 'enrolled', 'program'], reply: 'Enrollment is done through the enrollment form. After payment verification, your programs appear under My Programs. Contact admin for enrollment help.' },
  { keywords: ['payment', 'pay', 'fee', 'gcash'], reply: 'Payments are verified by admin. Check your enrollment status in My Programs. Use the payment option shown during enrollment (e.g. GCash).' },
  { keywords: ['material', 'materials', 'slide', 'powerpoint', 'pdf', 'learn'], reply: 'Learning materials and slides are recommended in the AI tab by subject. Your tutor may also share materials—check the Materials section or ask your tutor.' },
  { keywords: ['failing', 'struggling', 'help', 'recommend'], reply: 'Use the Recommendations section in this AI tab for suggested materials and slides per subject. Reach out to your tutor for extra help.' },
  { keywords: ['join', 'video', 'meeting', 'online'], reply: 'Use "Join Class" or the video option on your dashboard when it\'s time for your session. Your tutor will guide the meeting.' },
  { keywords: ['subject', 'course', 'programs'], reply: 'Your enrolled subjects are in My Programs. Your schedule shows when each subject is taught and by which tutor.' },
  { keywords: ['admin', 'support'], reply: 'For account or scheduling issues, contact the Bee Bright admin. For lesson help, contact your tutor first.' },
  { keywords: ['hello', 'hi', 'hey'], reply: 'Hi! I\'m the Bee Bright assistant. Ask about your schedule, enrollment, materials, or tutoring.' },
];

function getChatReply(message) {
  if (!message || typeof message !== 'string') {
    return 'Please ask something about your schedule, enrollment, materials, or tutoring.';
  }
  const lower = message.toLowerCase().trim();
  for (const { keywords, reply } of CHAT_RULES) {
    if (keywords.some(kw => lower.includes(kw))) return reply;
  }
  return 'I can help with schedules, enrollment, payments, learning materials, and contacting your tutor. Try asking about one of these.';
}

/**
 * GET /api/ai/recommendations
 * Returns recommended learning materials by role (student: by enrolled subjects; tutor: by taught subjects).
 */
const getRecommendations = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const role = req.user.role;

    if (role === 'student') {
      const enrollment = await Enrollment.findOne({ student: userId, status: 'active' })
        .populate('selectedSubjects', 'name code')
        .lean();
      const subjects = enrollment?.selectedSubjects || [];
      const recommendations = subjects.map((s) => ({
        subjectId: s._id,
        subjectName: s.name,
        reason: 'Enrolled in this subject — recommended to strengthen understanding.',
        materials: [
          { type: 'Slides / PowerPoint', description: 'Review lesson slides from your tutor or request topic slides.' },
          { type: 'Practice sheets', description: 'Ask your tutor for practice problems or worksheets.' },
          { type: 'Video recap', description: 'Request short recap videos for topics you find challenging.' },
        ],
      }));
      return res.status(200).json({
        success: true,
        role: 'student',
        recommendations,
        message: recommendations.length ? 'Recommended learning materials for your subjects.' : 'Enroll in subjects to get personalized recommendations.',
      });
    }

    if (role === 'tutor') {
      const tutor = await User.findById(userId).select('subjectsTaught').populate('subjectsTaught', 'name code').lean();
      const subjects = tutor?.subjectsTaught || [];
      const studentCount = await Schedule.distinct('student', { tutor: userId });
      const recommendations = subjects.map((s) => ({
        subjectId: s._id,
        subjectName: s.name,
        reason: 'You teach this subject — recommend these to students who need extra support.',
        materials: [
          { type: 'Slides / PowerPoint', description: 'Share lesson slides before or after class for review.' },
          { type: 'Practice sheets', description: 'Provide worksheets for struggling students.' },
          { type: 'Summary notes', description: 'One-page summaries help students catch up.' },
        ],
      }));
      return res.status(200).json({
        success: true,
        role: 'tutor',
        recommendations,
        studentCount: studentCount.length,
        message: 'Recommend these materials to students who are struggling or want extra practice.',
      });
    }

    return res.status(403).json({ success: false, message: 'Recommendations are for students and tutors only.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to load recommendations.' });
  }
};

/**
 * POST /api/ai/chat
 * Body: { message: string }
 * Returns a direct, system-related reply (rule-based).
 */
const chat = async (req, res) => {
  try {
    const { message } = req.body || {};
    const reply = getChatReply(message);
    res.status(200).json({ success: true, reply });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to get reply.' });
  }
};

module.exports = {
  getRecommendations,
  chat,
};

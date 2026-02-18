const User = require('../models/User');
const Subject = require('../models/Subject');
const Payment = require('../models/Payment');

// @desc    Get dashboard summary stats (admin only)
// @route   GET /api/dashboard/stats
// @access  Private (Admin)
const getDashboardStats = async (req, res) => {
  try {
    const [totalStudents, activeTutors, activeClasses, revenueResult] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'tutor', isActive: true }),
      Subject.countDocuments({ isActive: true }),
      getMonthlyRevenue()
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalStudents,
        activeTutors,
        activeClasses,
        monthlyRevenue: revenueResult
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch dashboard stats'
    });
  }
};

// Sum of verified payments for the current month
async function getMonthlyRevenue() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const result = await Payment.aggregate([
    { $match: { status: 'verified' } },
    {
      $addFields: {
        dateToUse: { $ifNull: ['$verifiedAt', '$createdAt'] }
      }
    },
    {
      $match: {
        dateToUse: { $gte: startOfMonth, $lte: endOfMonth }
      }
    },
    { $group: { _id: null, total: { $sum: '$amount' } } }
  ]);

  return result.length > 0 ? result[0].total : 0;
}

module.exports = {
  getDashboardStats
};

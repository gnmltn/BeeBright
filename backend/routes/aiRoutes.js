const express = require('express');
const router = express.Router();
const { getRecommendations, chat } = require('../controllers/aiController');
const { protect } = require('../middleware/auth');

router.get('/recommendations', protect, getRecommendations);
router.post('/chat', protect, chat);

module.exports = router;

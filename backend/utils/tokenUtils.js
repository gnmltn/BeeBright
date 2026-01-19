const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// Generate JWT Access Token
const generateAccessToken = (payload) => {
  return jwt.sign(
    payload,
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Generate JWT Refresh Token
const generateRefreshToken = (payload) => {
  return jwt.sign(
    payload,
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRE || '30d' }
  );
};

// Verify JWT Access Token
const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
};

// Verify JWT Refresh Token
const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch (error) {
    throw new Error('Invalid or expired refresh token');
  }
};

// Generate random verification token
const generateVerificationToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// Create token payload from user data
const createTokenPayload = (user) => {
  return {
    userId: user._id || user.userId,
    email: user.email,
    role: user.role,
    walletAddress: user.walletAddress || null
  };
};

// Calculate expiration date
const calculateExpirationDate = (expiresIn) => {
  const matches = expiresIn.match(/^(\d+)([dhm])$/);
  if (!matches) throw new Error('Invalid expiration format');
  
  const value = parseInt(matches[1]);
  const unit = matches[2];
  
  const now = new Date();
  
  switch (unit) {
    case 'd':
      now.setDate(now.getDate() + value);
      break;
    case 'h':
      now.setHours(now.getHours() + value);
      break;
    case 'm':
      now.setMinutes(now.getMinutes() + value);
      break;
    default:
      throw new Error('Invalid time unit');
  }
  
  return now;
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  generateVerificationToken,
  createTokenPayload,
  calculateExpirationDate
};
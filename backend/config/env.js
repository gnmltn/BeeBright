/**
 * Environment validation - run at startup.
 * Ensures required secrets are set; exits process if missing in production.
 * Never log or expose values of JWT_SECRET, MONGODB_URI, or other secrets.
 */
function validateEnv() {
  const isProd = process.env.NODE_ENV === 'production';
  const missing = [];

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    missing.push('JWT_SECRET (min 32 characters)');
  }
  if (!process.env.MONGODB_URI || !process.env.MONGODB_URI.trim()) {
    missing.push('MONGODB_URI');
  }

  if (missing.length > 0) {
    const msg = `Missing or invalid required env: ${missing.join(', ')}. Copy .env.example to .env and set values.`;
    if (isProd) {
      console.error('❌', msg);
      process.exit(1);
    }
    console.warn('⚠️', msg);
  }
}

module.exports = { validateEnv };

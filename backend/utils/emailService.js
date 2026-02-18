const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS
  }
});

const sendPaymentApprovalEmail = async (to, studentName) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to,
      subject: '🎉 Your Bee Bright Enrollment is Approved!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">Bee Bright</h1>
          </div>
          <div style="padding: 30px; background: #f9f9f9;">
            <h2 style="color: #333;">Welcome to Bee Bright, ${studentName}! 🎓</h2>
            <p style="color: #666; line-height: 1.6;">
              We're excited to inform you that your payment has been verified and your enrollment is now active!
            </p>
            <div style="background: white; border-radius: 10px; padding: 20px; margin: 20px 0; border-left: 4px solid #4CAF50;">
              <h3 style="color: #333; margin-top: 0;">Account Details:</h3>
              <ul style="color: #666;">
                <li>🎯 <strong>Status:</strong> Active Enrollment</li>
                <li>📚 <strong>Access:</strong> Full access to tutorials</li>
                <li>🚀 <strong>Start Learning:</strong> Login now to begin</li>
              </ul>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${process.env.FRONTEND_URL}/login" 
                 style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                        color: white; 
                        padding: 15px 30px; 
                        text-decoration: none; 
                        border-radius: 5px; 
                        font-weight: bold;
                        display: inline-block;">
                Login to Your Dashboard
              </a>
            </div>
            <p style="color: #666; font-size: 14px;">
              If you have any questions, contact us at <a href="mailto:support@beebright.com" style="color: #667eea;">support@beebright.com</a>
            </p>
          </div>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
};

/**
 * Send enrollment rejection email to student (Gmail).
 * @param {string} to - Student email
 * @param {string} studentName - Student full name
 * @param {string} [reason] - Optional reason (e.g. "did not meet standards" or "payment not verified")
 */
const sendEnrollmentRejectionEmail = async (to, studentName, reason) => {
  try {
    const defaultReason = 'Your enrollment does not meet our standards or payment could not be verified.';
    const reasonText = reason || defaultReason;
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to,
      subject: 'Bee Bright – Enrollment Not Approved',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #333; padding: 24px; text-align: center;">
            <h1 style="color: white; margin: 0;">Bee Bright</h1>
          </div>
          <div style="padding: 30px; background: #f9f9f9;">
            <h2 style="color: #333;">Enrollment Not Approved</h2>
            <p style="color: #666; line-height: 1.6;">Hello ${studentName},</p>
            <p style="color: #666; line-height: 1.6;">
              We regret to inform you that your enrollment has not been approved.
            </p>
            <div style="background: #fff3cd; border-left: 4px solid #856404; padding: 16px; margin: 20px 0; border-radius: 4px;">
              <p style="color: #856404; margin: 0; line-height: 1.6;">${reasonText}</p>
            </div>
            <p style="color: #666; line-height: 1.6;">
              You will not be able to sign in to the student portal until your enrollment is accepted by an administrator.
            </p>
            <p style="color: #666; line-height: 1.6;">
              If you believe this is an error or you have completed payment, please contact us with your reference number.
            </p>
            <p style="color: #999; font-size: 14px; margin-top: 24px;">
              — Bee Bright Team
            </p>
          </div>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending rejection email:', error);
    return false;
  }
};

module.exports = {
  sendPaymentApprovalEmail,
  sendEnrollmentRejectionEmail
};
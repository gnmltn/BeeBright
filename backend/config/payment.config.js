module.exports = {
  // YOUR ACTUAL GCASH DETAILS
  gcash: {
    accountNumber: '09307517208', // YOUR GCASH NUMBER
    accountName: 'Bee Bright C.', // YOUR NAME
    email: 'beebright@gmail.com', // Your email
  },
 
  // Payment instructions
  instructions: {
    title: 'Send to Bee Bright GCash Account',
    steps: [
      'Scan QR code with GCash app',
      'OR manually send to: 09307517208',
      'Enter exact amount shown',
      'Add reference number in message',
      'Complete with your MPIN'
    ],
    warnings: [
      '⚠️ Send ONLY to 09307517208',
      '⚠️ Double-check amount before sending',
      '⚠️ Save transaction screenshot',
      '⚠️ Payments to other numbers will NOT be accepted'
    ]
  },
 
  // Verification
  verification: {
    email: 'payments@beebright.com',
    phone: '(02) 8123-4567',
    hours: '9AM-5PM Mon-Fri'
  },

  // QR Code settings
  qrCode: {
    expiryHours: 24, // QR code valid for 24 hours
    width: 300,
    errorCorrectionLevel: 'H'
  }
};
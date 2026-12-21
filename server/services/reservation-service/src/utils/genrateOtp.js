const { randomInt } = require('node:crypto');

function generateOtp(length = 6) {
  if (!Number.isInteger(length) || length < 1 || length > 8) throw new Error('Invalid OTP length.');
  const min = 10 ** (length - 1);
  const max = 10 ** length;

  return String(randomInt(min, max));
}

module.exports = generateOtp;

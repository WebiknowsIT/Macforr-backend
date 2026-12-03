// Corporate signup order: GST → Email → Mobile → M-PIN → completed
const SIGNUP_STEP = {
  GST: 1,
  GST_DONE: 2,
  EMAIL: 3,
  EMAIL_VERIFIED: 4,
  PHONE: 5,
  COMPLETED: 6,
};

const OTP_PURPOSE = {
  SIGNUP_PHONE: 'signup_phone',
  SIGNUP_EMAIL: 'signup_email',
};

module.exports = {
  SIGNUP_STEP,
  OTP_PURPOSE,
};

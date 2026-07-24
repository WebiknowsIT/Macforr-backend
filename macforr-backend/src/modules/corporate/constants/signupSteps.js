const SIGNUP_STEP = {
  PHONE: 1,
  PHONE_DONE: 2,
  EMAIL: 3,
  EMAIL_VERIFIED: 4,
  MPIN_SET: 5,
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

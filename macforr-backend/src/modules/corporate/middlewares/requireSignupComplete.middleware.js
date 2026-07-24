const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { SIGNUP_STEP } = require('../constants/signupSteps');

async function requireSignupComplete(req, res, next) {
  try {
    const corporate = await db('corporates')
      .where({ user_id: req.user.id })
      .whereNull('deleted_at')
      .first();

    if (!corporate) {
      return next(new AppError('Corporate profile not found', 404));
    }

    if (corporate.signup_step < SIGNUP_STEP.COMPLETED) {
      return next(new AppError('Please complete signup before starting KYC', 403));
    }

    req.corporate = corporate;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireSignupComplete;

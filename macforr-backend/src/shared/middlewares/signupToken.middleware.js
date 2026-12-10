const jwt = require('jsonwebtoken');
const AppError = require('../errors/AppError');

function signupTokenMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  const headerToken = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : null;
  const token =
    headerToken ||
    req.headers['x-signup-token'] ||
    req.headers['x-corporate-signup-token'] ||
    req.body?.signupToken ||
    req.body?.corporateSignupToken;

  if (!token) {
    return next(new AppError('signupToken is required', 401));
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.SIGNUP_TOKEN_SECRET || process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET
    );

    if (decoded.type !== 'signup') {
      return next(new AppError('Invalid signup token', 401));
    }

    req.signupUserId = decoded.id;
    return next();
  } catch (error) {
    return next(new AppError('Invalid or expired signup token', 401));
  }
}

module.exports = signupTokenMiddleware;

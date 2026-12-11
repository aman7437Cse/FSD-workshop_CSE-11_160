import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Employee } from '../models/Employee.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from './asyncHandler.js';

function extractToken(req) {
  const cookieToken = req.cookies?.[env.JWT_COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export const protect = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);

  if (!token) {
    throw new ApiError(401, 'Authentication required. Please sign in.', 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Session expired. Please sign in again.', 'TOKEN_EXPIRED');
    }
    throw new ApiError(401, 'Invalid authentication token.', 'INVALID_TOKEN');
  }

  const user = await User.findById(decoded.sub);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'Account is inactive or no longer exists.', 'UNAUTHORIZED');
  }

  if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0) || user.changedPasswordAfter(decoded.iat)) {
    throw new ApiError(
      401,
      'Session invalidated due to password change. Please sign in again.',
      'PASSWORD_CHANGED'
    );
  }

  const employee = await Employee.findOne({ userId: user._id }).populate('departmentId', 'name code');

  req.user = user;
  req.employee = employee;
  next();
});


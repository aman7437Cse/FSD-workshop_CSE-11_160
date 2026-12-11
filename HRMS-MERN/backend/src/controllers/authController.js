import { env } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  changeCurrentPassword,
  getAuthCookieOptions,
  getCurrentProfile,
  loginUser,
  registerUserByAdmin,
  requestPasswordReset,
  resetPasswordWithToken,
} from '../services/authService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const login = asyncHandler(async (req, res) => {
  const { token, user, employee } = await loginUser(req.body);

  res.cookie(env.JWT_COOKIE_NAME, token, getAuthCookieOptions());

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged in successfully',
    data: { user, employee },
  });
});

export const register = asyncHandler(async (req, res) => {
  const data = await registerUserByAdmin(req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'User registered successfully',
    data,
  });
});

export const logout = asyncHandler(async (_req, res) => {
  res.clearCookie(env.JWT_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out successfully',
    data: null,
  });
});

export const me = asyncHandler(async (req, res) => {
  const data = await getCurrentProfile(req.user, req.employee);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Current user profile retrieved',
    data,
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await requestPasswordReset(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'If an account exists for that email, password reset instructions have been sent.',
    data: result,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await resetPasswordWithToken(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password has been reset successfully. You can now sign in.',
    data: null,
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  await changeCurrentPassword(req.user._id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password updated successfully',
    data: null,
  });
});


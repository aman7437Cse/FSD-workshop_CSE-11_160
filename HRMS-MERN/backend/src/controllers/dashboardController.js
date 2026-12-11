import { asyncHandler } from '../middleware/asyncHandler.js';
import { getDashboardSummary } from '../services/dashboardService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const dashboardSummary = asyncHandler(async (req, res) => {
  const data = await getDashboardSummary(req.user, req.employee);
  return sendSuccess(res, {
    message: 'Dashboard summary retrieved',
    data,
  });
});


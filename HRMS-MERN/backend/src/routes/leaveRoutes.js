import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  applyLeave,
  cancelLeave,
  getLeaveById,
  getLeaveCalendar,
  getLeavePolicy,
  getMyLeaves,
  listLeaves,
  updateEmployeeBalances,
  updateLeavePolicy,
  updateLeaveStatus,
} from '../controllers/leaveController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  applyLeaveSchema,
  leaveIdParamSchema,
  updateEmployeeBalancesSchema,
  updateLeavePolicySchema,
  updateLeaveStatusSchema,
} from '../validators/leaveValidator.js';

const router = Router();

router.use(protect);

router.get('/my', getMyLeaves);
router.get('/calendar', getLeaveCalendar);
router.get('/policy', getLeavePolicy);
router.put(
  '/policy',
  authorize(ROLES.ADMIN),
  validateRequest(updateLeavePolicySchema),
  updateLeavePolicy
);
router.put(
  '/balances/:employeeId',
  authorize(ROLES.ADMIN),
  validateRequest(updateEmployeeBalancesSchema),
  updateEmployeeBalances
);

router.get('/', authorize(ROLES.ADMIN, ROLES.MANAGER), listLeaves);
router.post('/', validateRequest(applyLeaveSchema), applyLeave);

router.get('/:id', validateRequest(leaveIdParamSchema), getLeaveById);
router.put(
  '/:id/status',
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  validateRequest(updateLeaveStatusSchema),
  updateLeaveStatus
);
// Keep Phase 2 alias so existing tests & clients continue working seamlessly
router.patch(
  '/:id/review',
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  validateRequest(updateLeaveStatusSchema),
  updateLeaveStatus
);
router.put('/:id/cancel', validateRequest(leaveIdParamSchema), cancelLeave);

export default router;


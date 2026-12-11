import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  checkIn,
  checkOut,
  getAttendanceById,
  getMonthlyReport,
  getMyAttendance,
  listAttendance,
  recordManualAttendance,
} from '../controllers/attendanceController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  attendanceIdParamSchema,
  checkInSchema,
  checkOutSchema,
  manualAttendanceSchema,
} from '../validators/attendanceValidator.js';

const router = Router();

router.use(protect);

router.post('/checkin', validateRequest(checkInSchema), checkIn);
router.post('/checkout', validateRequest(checkOutSchema), checkOut);
router.get('/my', getMyAttendance);
router.get('/reports/monthly', authorize(ROLES.ADMIN, ROLES.MANAGER), getMonthlyReport);
router.get('/', authorize(ROLES.ADMIN, ROLES.MANAGER), listAttendance);
router.post(
  '/manual',
  authorize(ROLES.ADMIN),
  validateRequest(manualAttendanceSchema),
  recordManualAttendance
);
router.get('/:id', validateRequest(attendanceIdParamSchema), getAttendanceById);

export default router;


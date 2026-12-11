import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  attendanceReport,
  departmentReport,
  employeeReport,
  leaveReport,
  payrollReport,
} from '../controllers/reportController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);

router.get('/employees', authorize(ROLES.ADMIN, ROLES.MANAGER), employeeReport);
router.get('/departments', authorize(ROLES.ADMIN, ROLES.MANAGER), departmentReport);
router.get('/attendance', authorize(ROLES.ADMIN, ROLES.MANAGER), attendanceReport);
router.get('/leaves', authorize(ROLES.ADMIN, ROLES.MANAGER), leaveReport);
router.get('/payroll', authorize(ROLES.ADMIN), payrollReport);

export default router;


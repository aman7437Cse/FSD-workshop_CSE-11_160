import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  createEmployee,
  deleteEmployee,
  getAdminOverview,
  getEmployeeById,
  getMyEmployeeProfile,
  listEmployees,
  updateEmployee,
  updateMyEmployeeProfile,
} from '../controllers/employeeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize, ensureEmployeeAccess } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  createEmployeeSchema,
  employeeIdParamSchema,
  updateEmployeeSchema,
  updateMyProfileSchema,
} from '../validators/employeeValidator.js';

const router = Router();

router.use(protect);

router.get('/me', getMyEmployeeProfile);
router.patch('/me', validateRequest(updateMyProfileSchema), updateMyEmployeeProfile);
router.get('/admin-overview', authorize(ROLES.ADMIN), getAdminOverview);

router.get('/', authorize(ROLES.ADMIN, ROLES.MANAGER), listEmployees);
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validateRequest(createEmployeeSchema),
  createEmployee
);

router.get(
  '/:id',
  validateRequest(employeeIdParamSchema),
  ensureEmployeeAccess,
  getEmployeeById
);
router.put(
  '/:id',
  authorize(ROLES.ADMIN),
  validateRequest(updateEmployeeSchema),
  updateEmployee
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validateRequest(updateEmployeeSchema),
  updateEmployee
);
router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validateRequest(employeeIdParamSchema),
  deleteEmployee
);

export default router;

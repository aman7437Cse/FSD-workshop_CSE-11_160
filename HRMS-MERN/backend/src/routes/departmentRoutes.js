import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  createDepartment,
  deleteDepartment,
  getDepartmentById,
  listDepartments,
  updateDepartment,
} from '../controllers/departmentController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  createDepartmentSchema,
  departmentIdParamSchema,
  updateDepartmentSchema,
} from '../validators/departmentValidator.js';

const router = Router();

router.use(protect);

router.get('/', listDepartments);
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validateRequest(createDepartmentSchema),
  createDepartment
);
router.get('/:id', validateRequest(departmentIdParamSchema), getDepartmentById);
router.put(
  '/:id',
  authorize(ROLES.ADMIN),
  validateRequest(updateDepartmentSchema),
  updateDepartment
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validateRequest(updateDepartmentSchema),
  updateDepartment
);
router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validateRequest(departmentIdParamSchema),
  deleteDepartment
);

export default router;


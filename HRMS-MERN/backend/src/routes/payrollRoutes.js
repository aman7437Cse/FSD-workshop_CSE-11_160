import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  downloadPayrollSlipPdf,
  generatePayroll,
  getMyPayroll,
  getMyPayrollListAlias,
  getPayrollById,
  listPayroll,
  listSalaryStructures,
  updatePayroll,
  updateSalaryStructure,
} from '../controllers/payrollController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  generatePayrollSchema,
  payrollIdParamSchema,
  salaryStructureUpdateSchema,
  updatePayrollSchema,
} from '../validators/payrollValidator.js';

const router = Router();

router.use(protect);

router.get('/my', getMyPayroll);
router.get('/me', getMyPayrollListAlias);

router.get('/structures', authorize(ROLES.ADMIN), listSalaryStructures);
router.put(
  '/salary-structure/:employeeId',
  authorize(ROLES.ADMIN),
  validateRequest(salaryStructureUpdateSchema),
  updateSalaryStructure
);

router.get('/', authorize(ROLES.ADMIN), listPayroll);
router.post(
  '/generate',
  authorize(ROLES.ADMIN),
  validateRequest(generatePayrollSchema),
  generatePayroll
);

router.get('/:id/slip', validateRequest(payrollIdParamSchema), downloadPayrollSlipPdf);
router.get('/:id', validateRequest(payrollIdParamSchema), getPayrollById);
router.put(
  '/:id',
  authorize(ROLES.ADMIN),
  validateRequest(updatePayrollSchema),
  updatePayroll
);

export default router;

import { asyncHandler } from '../middleware/asyncHandler.js';
import { generatePayslipPdfBuffer } from '../services/payrollPdfService.js';
import * as payrollService from '../services/payrollService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listPayroll = asyncHandler(async (req, res) => {
  const result = await payrollService.listPayroll(req.query);
  return sendSuccess(res, {
    message: 'Payroll history retrieved successfully',
    data: {
      items: result.items,
      periodTotals: result.periodTotals,
    },
    meta: result.meta,
  });
});

export const generatePayroll = asyncHandler(async (req, res) => {
  const result = await payrollService.generateMonthlyPayroll(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Generated ${result.generatedCount} payroll record(s) (${result.skippedCount} skipped)`,
    data: result,
  });
});

export const getMyPayroll = asyncHandler(async (req, res) => {
  const data = await payrollService.getMyPayroll(req.employee, req.query);
  return sendSuccess(res, {
    message: 'Personal payroll history retrieved',
    data,
  });
});

export const getMyPayrollListAlias = asyncHandler(async (req, res) => {
  const data = await payrollService.getMyPayroll(req.employee, req.query);
  return sendSuccess(res, {
    message: 'Permitted payroll records retrieved',
    data: data.items,
  });
});

export const getPayrollById = asyncHandler(async (req, res) => {
  const record = await payrollService.getPayrollById(req.params.id, req.user, req.employee);
  return sendSuccess(res, {
    message: 'Payroll slip retrieved',
    data: record,
  });
});

export const downloadPayrollSlipPdf = asyncHandler(async (req, res) => {
  const payroll = await payrollService.getPayrollById(req.params.id, req.user, req.employee);
  const pdfBuffer = await generatePayslipPdfBuffer(payroll);

  const code = payroll.employeeId?.employeeCode || 'EMP';
  const period = `${payroll.year}-${String(payroll.month).padStart(2, '0')}`;
  const filename = `Payslip-${code}-${period}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', pdfBuffer.length);
  return res.status(200).send(pdfBuffer);
});

export const updatePayroll = asyncHandler(async (req, res) => {
  const updated = await payrollService.updatePayrollRecord(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Payroll record updated successfully',
    data: updated,
  });
});

export const listSalaryStructures = asyncHandler(async (req, res) => {
  const list = await payrollService.listSalaryStructures(req.query);
  return sendSuccess(res, {
    message: 'Employee salary structures retrieved',
    data: list,
  });
});

export const updateSalaryStructure = asyncHandler(async (req, res) => {
  const updated = await payrollService.updateEmployeeSalaryStructure(
    req.params.employeeId,
    req.body
  );
  return sendSuccess(res, {
    message: 'Salary structure updated successfully',
    data: updated,
  });
});

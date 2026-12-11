import PDFDocument from 'pdfkit';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatPdfInr(amount) {
  const num = Number(amount || 0);
  return `INR ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(num)}`;
}

export function generatePayslipPdfBuffer(payroll) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const emp = payroll.employeeId || {};
    const dept = emp.departmentId || {};
    const periodLabel = `${MONTH_NAMES[(payroll.month || 1) - 1]} ${payroll.year}`;

    // Header Bar
    doc
      .rect(48, 48, 499, 64)
      .fill('#0F172A');

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('PeopleCore Technologies Pvt. Ltd.', 66, 63);

    doc
      .fillColor('#CBD5E1')
      .font('Helvetica')
      .fontSize(9.5)
      .text('OFFICIAL SALARY SLIP', 66, 86);

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text(periodLabel.toUpperCase(), 380, 68, { width: 150, align: 'right' });

    doc
      .fillColor('#A5B4FC')
      .font('Helvetica')
      .fontSize(9)
      .text(`Status: ${payroll.status}`, 380, 86, { width: 150, align: 'right' });

    // Employee Info Box
    let y = 132;
    doc
      .roundedRect(48, y, 499, 86, 6)
      .strokeColor('#E2E8F0')
      .lineWidth(1)
      .stroke();

    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10);
    doc.text(`${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee', 64, y + 14);

    doc.fillColor('#475569').font('Helvetica').fontSize(9);
    doc.text(`Employee ID: ${emp.employeeCode || '—'}`, 64, y + 32);
    doc.text(`Designation: ${emp.designation || '—'}`, 64, y + 48);
    doc.text(`Department: ${dept.name || '—'}`, 64, y + 64);

    doc.text(`Pay Period: ${periodLabel}`, 315, y + 14);
    doc.text(`Working Days: ${payroll.workingDays}  |  Present: ${payroll.presentDays}`, 315, y + 32);
    doc.text(`Paid Leave Days: ${payroll.paidLeaveDays || 0}`, 315, y + 48);
    doc.text(
      `Payment Ref: ${payroll.paymentReference || (payroll.status === 'PAID' ? 'Disbursed' : 'Pending')}`,
      315,
      y + 64
    );

    // Earnings & Deductions Columns
    y = 240;
    const colWidth = 240;

    // Earnings Header
    doc.rect(48, y, colWidth, 24).fill('#F8FAFC');
    doc.rect(307, y, colWidth, 24).fill('#F8FAFC');
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5);
    doc.text('EARNINGS', 60, y + 7);
    doc.text('AMOUNT', 200, y + 7, { width: 76, align: 'right' });
    doc.text('DEDUCTIONS', 319, y + 7);
    doc.text('AMOUNT', 459, y + 7, { width: 76, align: 'right' });

    const earningsRows = [
      ['Basic Salary', payroll.earnings?.basic],
      ['House Rent Allowance (HRA)', payroll.earnings?.hra],
      ['Travel Allowance', payroll.earnings?.travelAllowance],
      ['Other Allowances', payroll.earnings?.otherAllowances],
      ['Performance Bonus', payroll.earnings?.bonus],
    ];

    const deductionRows = [
      ['Tax Deduction', payroll.deductions?.tax],
      ['Provident Fund (PF)', payroll.deductions?.pf],
      ['Unpaid Leave Deduction', payroll.deductions?.unpaidLeaveDeduction],
      ['Other Deductions', payroll.deductions?.other],
    ];

    let rowY = y + 34;
    doc.font('Helvetica').fontSize(9);

    earningsRows.forEach(([label, val]) => {
      doc.fillColor('#334155').text(label, 60, rowY);
      doc.fillColor('#0F172A').text(formatPdfInr(val), 195, rowY, { width: 81, align: 'right' });
      rowY += 20;
    });

    let dedY = y + 34;
    deductionRows.forEach(([label, val]) => {
      doc.fillColor('#334155').text(label, 319, dedY);
      doc.fillColor('#0F172A').text(formatPdfInr(val), 454, dedY, { width: 81, align: 'right' });
      dedY += 20;
    });

    const totalsY = Math.max(rowY, dedY) + 10;
    doc.moveTo(48, totalsY).lineTo(288, totalsY).strokeColor('#CBD5E1').stroke();
    doc.moveTo(307, totalsY).lineTo(547, totalsY).strokeColor('#CBD5E1').stroke();

    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0F172A');
    doc.text('Gross Salary', 60, totalsY + 10);
    doc.text(formatPdfInr(payroll.grossPay), 195, totalsY + 10, { width: 81, align: 'right' });

    doc.fillColor('#BE123C');
    doc.text('Total Deductions', 319, totalsY + 10);
    doc.text(formatPdfInr(payroll.totalDeductions), 454, totalsY + 10, {
      width: 81,
      align: 'right',
    });

    // Net Salary Box
    const netY = totalsY + 48;
    doc.roundedRect(48, netY, 499, 54, 6).fill('#EEF2FF');
    doc.fillColor('#312E81').font('Helvetica-Bold').fontSize(10).text('NET SALARY PAYABLE', 64, netY + 14);
    doc
      .fillColor('#4338CA')
      .font('Helvetica')
      .fontSize(8.5)
      .text('Gross Salary - Total Deductions', 64, netY + 30);

    doc
      .fillColor('#1E1B4B')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text(formatPdfInr(payroll.netPay), 320, netY + 18, { width: 210, align: 'right' });

    // Disclaimer Footer
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8)
      .text(
        payroll.calculationDisclaimer ||
          'Illustrative payroll calculation using configured employee salary components. Statutory filings must follow applicable law.',
        48,
        netY + 76,
        { width: 499 }
      );

    doc.text(
      `Generated electronically by PeopleCore HRMS · ${new Date().toISOString().slice(0, 10)}`,
      48,
      netY + 98,
      { width: 499 }
    );

    doc.end();
  });
}


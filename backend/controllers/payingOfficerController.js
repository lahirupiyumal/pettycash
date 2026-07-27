/**
 * payingOfficerController.js
 *
 * Handles:
 *   GET  /api/pettycash/my-records  – returns only the logged-in user's rows
 *   POST /api/pettycash/submit      – appends one new row to the Google Sheet
 *
 * Security:
 *   - Both endpoints require authentication (auth middleware).
 *   - Both endpoints require role === 'paying_officer' (payingOfficer middleware).
 *   - Employee ID is ALWAYS taken from req.user (JWT), never from request body.
 */

const User = require('../models/User');
const { appendRow, getRows } = require('../services/googleSheets');
const { createAuditLog } = require('../middleware/audit');

const SHEET_ID = process.env.PAYING_OFFICER_SHEET_ID || '1qOkm5JYF1Dxbx6BGIFEbx2TcJvFRJbtrzusfNkEwuKM';
const SHEET_RANGE = 'Sheet1!A:Z';

// Helper to parse sheet dates (handles Excel serial numbers like 46230, YYYY-MM-DD, or DD/MM/YYYY)
const parseSheetDate = (val) => {
  if (!val && val !== 0) return '';
  const num = Number(val);
  if (!isNaN(num) && num > 30000 && num < 60000) {
    // Excel date serial number (days since 1899-12-30)
    const date = new Date((num - 25569) * 86400 * 1000);
    return date.toISOString().split('T')[0];
  }
  return String(val).trim();
};

// Helper to extract discrepancy amount from text like "details (Amount: 2000)" or raw number
const parseDiscAmount = (val) => {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return val;
  const str = String(val);
  const match = str.match(/\(Amount:\s*([\d.]+)\)/i);
  if (match && match[1]) {
    return Number(match[1]);
  }
  const num = Number(str);
  return isNaN(num) ? 0 : num;
};

// Helper to find column index by matching keywords in header row
const findColIndex = (headers, keywords, defaultIdx) => {
  if (!headers || !Array.isArray(headers)) return defaultIdx;
  const idx = headers.findIndex(h => {
    const str = String(h || '').toLowerCase();
    return keywords.some(kw => str.includes(kw.toLowerCase()));
  });
  return idx !== -1 ? idx : defaultIdx;
};

// ─── GET /api/pettycash/my-records ───────────────────────────────────────────

exports.getMyRecords = async (req, res) => {
  try {
    // Employee ID is always obtained from the authenticated user's profile
    const userDoc = await User.findById(req.user.id).select('name serviceNumber').lean();
    if (!userDoc) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const employeeId = String(userDoc.serviceNumber || '').trim();
    if (!employeeId) {
      return res.json([]); // No service number assigned yet – return empty list
    }

    let rows;
    try {
      rows = await getRows(SHEET_ID, SHEET_RANGE);
    } catch (sheetErr) {
      console.error('[PayingOfficer] getRows error:', sheetErr.message);
      return res.status(503).json({
        message: 'Google Sheets is currently unavailable. Please try again later.',
      });
    }

    if (!rows || rows.length < 2) {
      return res.json([]);
    }

    const headers = rows[0];
    const dataRows = rows.slice(1);

    // Dynamically match column indices from header
    const colEmpName = findColIndex(headers, ['Employee Name'], 6);
    const colEmpId = findColIndex(headers, ['Employee ID', 'Emp ID', 'Service Number'], 7);
    const colCostCenter = findColIndex(headers, ['Cost Center'], 8);
    const colDate = findColIndex(headers, ['Date of Reconciliation', 'Reconciliation', 'Date'], 9);
    const colFloat = findColIndex(headers, ['Float Amount', 'Float'], 10);
    const colCashInHand = findColIndex(headers, ['Cash In Hand', 'In Hand'], 11);
    const colExpenses = findColIndex(headers, ['Expenses'], 12);
    const colDiscrepancy = findColIndex(headers, ['discrepancy?'], 13);
    const colDiscDetails = findColIndex(headers, ['details of discrepancy'], 14);
    const colRemarks = findColIndex(headers, ['Remarks'], 15);

    // Filter rows where Employee ID column matches this user's service number
    const myRows = dataRows.filter(row => {
      const rowEmpId = String(row[colEmpId] || '').trim();
      return rowEmpId === employeeId;
    });

    // Map to a clean object, newest first (sheet rows are in insertion order)
    const records = myRows
      .map(row => {
        const rawDate = row[colDate];
        const rawDisc = row[colDiscDetails];
        return {
          employeeName: row[colEmpName] || '',
          employeeId: row[colEmpId] || '',
          costCenterCode: row[colCostCenter] || '',
          dateOfReconciliation: parseSheetDate(rawDate),
          cashFloatAmount: row[colFloat] || '',
          cashInHand: row[colCashInHand] || '',
          totalExpenses: row[colExpenses] || '',
          hasDiscrepancy: row[colDiscrepancy] || '',
          discrepancyDetails: rawDisc || '',
          discrepancyAmount: parseDiscAmount(rawDisc),
          remarks: row[colRemarks] || '',
        };
      })
      .reverse(); // Newest first

    res.json(records);
  } catch (err) {
    console.error('[PayingOfficer] getMyRecords error:', err);
    res.status(500).json({ message: 'Failed to retrieve records. Please try again.' });
  }
};

// ─── POST /api/pettycash/submit ───────────────────────────────────────────────

exports.submitRecord = async (req, res) => {
  try {
    // Always fetch the authoritative Employee ID from the database
    const userDoc = await User.findById(req.user.id).select('name email serviceNumber role').lean();
    if (!userDoc) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const employeeId = String(userDoc.serviceNumber || '').trim();
    const employeeName = userDoc.name;

    // ── Destructure & validate body ──────────────────────────────────────────
    const {
      costCenterCode,
      dateOfReconciliation,
      cashFloatAmount,
      cashInHand,
      totalExpenses,
      hasDiscrepancy,
      discrepancyDetails,
      discrepancyAmount,
      remarks,
    } = req.body;

    const errors = [];

    if (!costCenterCode || String(costCenterCode).trim() === '') {
      errors.push('Cost Center Code is required.');
    }
    if (!dateOfReconciliation || String(dateOfReconciliation).trim() === '') {
      errors.push('Date of Reconciliation is required.');
    }
    if (cashFloatAmount === undefined || cashFloatAmount === null || cashFloatAmount === '') {
      errors.push('Cash Float Amount Issued is required.');
    } else if (Number(cashFloatAmount) < 0) {
      errors.push('Cash Float Amount Issued must be ≥ 0.');
    }
    if (cashInHand === undefined || cashInHand === null || cashInHand === '') {
      errors.push('Cash In Hand is required.');
    } else if (Number(cashInHand) < 0) {
      errors.push('Cash In Hand must be ≥ 0.');
    }
    if (totalExpenses === undefined || totalExpenses === null || totalExpenses === '') {
      errors.push('Total Expenses Made is required.');
    } else if (Number(totalExpenses) < 0) {
      errors.push('Total Expenses Made must be ≥ 0.');
    }
    if (!['Yes', 'No'].includes(hasDiscrepancy)) {
      errors.push('Discrepancy field must be Yes or No.');
    }
    if (hasDiscrepancy === 'Yes') {
      if (!discrepancyDetails || String(discrepancyDetails).trim() === '') {
        errors.push('Discrepancy details are required when discrepancy is Yes.');
      }
      if (discrepancyAmount === undefined || discrepancyAmount === null || discrepancyAmount === '') {
        errors.push('Discrepancy Amount is required when discrepancy is Yes.');
      } else if (Number(discrepancyAmount) < 0) {
        errors.push('Discrepancy Amount must be ≥ 0.');
      }
    }
    if (remarks && String(remarks).length > 1000) {
      errors.push('Remarks must not exceed 1000 characters.');
    }

    if (errors.length > 0) {
      return res.status(400).json({ message: errors.join(' '), errors });
    }

    // ── Calculate Next Record ID for Column A ─────────────────────────────────
    let nextRecordId = '';
    try {
      const existingRows = await getRows(SHEET_ID, 'Sheet1!A:A');
      if (existingRows && existingRows.length > 1) {
        let maxId = 0;
        for (let i = 1; i < existingRows.length; i++) {
          const val = Number(existingRows[i][0]);
          if (!isNaN(val) && val > maxId) maxId = val;
        }
        nextRecordId = maxId > 0 ? maxId + 1 : existingRows.length;
      }
    } catch {
      // Fallback
    }

    // ── Build the row in exact 16-column order ──────────────────────────────
    const now = new Date();
    const formattedTimestamp = now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

    const discrepancyColVal = hasDiscrepancy === 'Yes'
      ? `${String(discrepancyDetails).trim()} (Amount: ${Number(discrepancyAmount)})`
      : '';

    const row = [
      nextRecordId,                                       // A: ID (incremental record ID)
      formattedTimestamp,                                 // B: Start time
      formattedTimestamp,                                 // C: Completion time
      userDoc.email || 'anonymous',                      // D: Email
      userDoc.name || employeeName,                      // E: Name
      '',                                                 // F: Last modified time
      employeeName,                                       // G: Employee Name
      employeeId,                                         // H: Employee ID (server-enforced)
      String(costCenterCode).trim(),                      // I: Cost Center Code
      String(dateOfReconciliation).trim(),                // J: Date of Reconciliation
      Number(cashFloatAmount),                            // K: Cash Float Amount Issued
      Number(cashInHand),                                 // L: Cash In Hand
      Number(totalExpenses),                              // M: Total Expenses Made
      hasDiscrepancy,                                     // N: Is there any discrepancy?
      discrepancyColVal,                                  // O: If yes, details & amount
      remarks ? String(remarks).trim() : '',              // P: Remarks
    ];

    // ── Append row to Google Sheet ───────────────────────────────────────────
    try {
      await appendRow(SHEET_ID, SHEET_RANGE, row);
    } catch (sheetErr) {
      console.error('[PayingOfficer] appendRow error:', sheetErr.message);
      const isConfigError = sheetErr.message.includes('credentials are not configured');
      return res.status(503).json({
        message: isConfigError
          ? 'Google Service Account credentials (or GOOGLE_SHEETS_WEBHOOK_URL) are required to append new rows to Google Sheets.'
          : 'Google Sheets is currently unavailable. Your submission could not be saved. Please try again later.',
      });
    }

    // ── Audit log ─────────────────────────────────────────────────────────────
    const logTimestamp = new Date().toISOString();
    console.log(
      `[PayingOfficer] Submission | timestamp=${logTimestamp} | user=${userDoc.email} | employeeId=${employeeId} | status=success`
    );

    createAuditLog(
      userDoc,
      'Paying Officer submitted petty cash record',
      'submit',
      `Employee ID ${employeeId} submitted a petty cash record for date ${dateOfReconciliation}.`,
      {
        employeeId,
        costCenterCode,
        dateOfReconciliation,
        sheetId: SHEET_ID,
        timestamp: logTimestamp,
      },
      req
    ).catch(err => console.error('[PayingOfficer] Audit log error:', err));

    res.status(201).json({ message: 'Petty Cash Record Submitted Successfully' });
  } catch (err) {
    console.error('[PayingOfficer] submitRecord error:', err);
    res.status(500).json({ message: 'Submission failed. Please try again.' });
  }
};

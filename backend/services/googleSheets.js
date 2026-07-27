/**
 * googleSheets.js – Reusable Google Sheets service
 *
 * Provides two functions:
 *   appendRow(spreadsheetId, range, rowValues)   – appends a single row
 *   getRows(spreadsheetId, range)                – reads all rows in range
 *
 * Supports both Google Service Account (JWT) AND zero-credential public XLSX download fallback.
 */

const { google } = require('googleapis');
const XLSX = require('xlsx');

/**
 * Build an authenticated Google Sheets client.
 * Uses a Service Account (JWT auth) so no user consent flow is needed.
 */
const getAuthClient = () => {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

  if (!email || !rawKey) {
    throw new Error(
      'Google Service Account credentials are not configured. ' +
      'Set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY in .env, ' +
      'or configure GOOGLE_SHEETS_WEBHOOK_URL for form submissions.'
    );
  }

  // Support both escaped newlines (from .env file) and literal newlines
  const privateKey = rawKey.replace(/\\n/g, '\n');

  return new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
};

/**
 * Append a single row to a Google Sheet.
 * Supports Google Apps Script Web App URL (GOOGLE_SHEETS_WEBHOOK_URL) or Service Account API.
 */
const appendRow = async (spreadsheetId, range, rowValues) => {
  // Option 1: Webhook URL (Google Apps Script Web App) if provided
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  if (webhookUrl) {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rowValues, spreadsheetId }),
    });
    if (!res.ok) {
      throw new Error(`Webhook append failed: ${res.statusText}`);
    }
    return await res.json().catch(() => ({ success: true }));
  }

  // Option 2: Service Account API
  const auth = getAuthClient();
  const sheets = google.sheets({ version: 'v4', auth });

  const response = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: {
      values: [rowValues],
    },
  });

  return response.data;
};

/**
 * Read all rows from a range in a Google Sheet.
 * Falls back to public XLSX export if Service Account credentials are not configured.
 *
 * @param {string} spreadsheetId  – Sheet ID from the URL
 * @param {string} range          – A1 notation range, e.g. "Sheet1!A:K"
 * @returns {Array}               – 2-D array of cell values (rows × columns)
 */
const getRows = async (spreadsheetId, range) => {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

  if (email && rawKey) {
    try {
      const auth = getAuthClient();
      const sheets = google.sheets({ version: 'v4', auth });
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range,
      });
      return response.data.values || [];
    } catch (err) {
      console.warn('[googleSheets] API read failed, attempting public XLSX export fallback:', err.message);
    }
  }

  // Fallback: Read via public XLSX export link (No Google Cloud API credentials needed)
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=xlsx`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download spreadsheet: ${response.status} ${response.statusText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];

  const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  return rows || [];
};

module.exports = { appendRow, getRows };

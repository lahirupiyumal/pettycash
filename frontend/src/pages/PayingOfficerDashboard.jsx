import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import logo from '../Assert/Logo.png';
import {
  LogOut,
  ClipboardList,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  UserCircle2,
  Wallet,
  HandCoins,
  ReceiptText,
  AlertTriangle,
  CalendarDays,
  Building2,
} from 'lucide-react';

/* ─── Helpers ─────────────────────────────────────────────────────────────── */

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  const str = String(dateStr).trim();

  // Handle DD/MM/YYYY strings
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/');
    const date = new Date(Number(y), Number(m) - 1, Number(d));
    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }

  try {
    const date = new Date(str);
    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  } catch {
    // Fallback
  }
  return str;
};

const formatNumber = (val) => {
  if (val === '' || val === undefined || val === null) return '—';
  const n = Number(val);
  return isNaN(n) ? String(val) : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

/* ─── Main Component ──────────────────────────────────────────────────────── */

export default function PayingOfficerDashboard() {
  const { user, logout } = useAuth();

  // ── Form state ──────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    costCenterCode: '',
    dateOfReconciliation: '',
    cashFloatAmount: '',
    cashInHand: '',
    totalExpenses: '',
    hasDiscrepancy: 'No',
    discrepancyDetails: '',
    discrepancyAmount: '',
    remarks: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitError, setSubmitError] = useState('');

  // ── Records state ───────────────────────────────────────────────────────────
  const [records, setRecords] = useState([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState('');

  // ── UI state ────────────────────────────────────────────────────────────────
  const [showForm, setShowForm] = useState(false);
  const [currentUser, setCurrentUser] = useState(user);

  /* ── Fetch current user profile to guarantee Employee ID is loaded ─────── */
  useEffect(() => {
    const fetchUserProfile = async () => {
      try {
        const { data } = await api.get('/pettycash/my-records');
        // If user object stored locally is missing serviceNumber, sync from records or update user
      } catch (err) {
        console.error('Failed to sync profile', err);
      }
    };
    setCurrentUser(user);
  }, [user]);

  /* ── Fetch records ──────────────────────────────────────────────────────── */
  const fetchRecords = useCallback(async () => {
    setRecordsLoading(true);
    setRecordsError('');
    try {
      const { data } = await api.get('/pettycash/my-records');
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      const msg = err.response?.data?.message;
      setRecordsError(msg || 'Failed to load your records. Please refresh.');
    } finally {
      setRecordsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  /* ── Validation ─────────────────────────────────────────────────────────── */
  const validate = () => {
    const errors = {};

    if (!form.costCenterCode.trim()) errors.costCenterCode = 'Cost Center Code is required.';
    if (!form.dateOfReconciliation) errors.dateOfReconciliation = 'Date is required.';

    if (form.cashFloatAmount === '') {
      errors.cashFloatAmount = 'Cash Float Amount is required.';
    } else if (Number(form.cashFloatAmount) < 0) {
      errors.cashFloatAmount = 'Must be ≥ 0.';
    }

    if (form.cashInHand === '') {
      errors.cashInHand = 'Cash In Hand is required.';
    } else if (Number(form.cashInHand) < 0) {
      errors.cashInHand = 'Must be ≥ 0.';
    }

    if (form.totalExpenses === '') {
      errors.totalExpenses = 'Total Expenses is required.';
    } else if (Number(form.totalExpenses) < 0) {
      errors.totalExpenses = 'Must be ≥ 0.';
    }

    if (form.hasDiscrepancy === 'Yes') {
      if (!form.discrepancyDetails.trim()) {
        errors.discrepancyDetails = 'Discrepancy details are required.';
      }
      if (form.discrepancyAmount === '') {
        errors.discrepancyAmount = 'Discrepancy Amount is required.';
      } else if (Number(form.discrepancyAmount) < 0) {
        errors.discrepancyAmount = 'Must be ≥ 0.';
      }
    }

    if (form.remarks.length > 1000) {
      errors.remarks = 'Remarks cannot exceed 1000 characters.';
    }

    return errors;
  };

  /* ── Submit ─────────────────────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitSuccess('');
    setSubmitError('');

    const errors = validate();
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const { data } = await api.post('/pettycash/submit', form);
      setSubmitSuccess(data.message || 'Petty Cash Record Submitted Successfully');
      // Reset form
      setForm({
        costCenterCode: '',
        dateOfReconciliation: '',
        cashFloatAmount: '',
        cashInHand: '',
        totalExpenses: '',
        hasDiscrepancy: 'No',
        discrepancyDetails: '',
        discrepancyAmount: '',
        remarks: '',
      });
      setFormErrors({});
      setShowForm(false);
      // Refresh table
      fetchRecords();
    } catch (err) {
      const msg = err.response?.data?.message;
      setSubmitError(msg || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Field helpers ──────────────────────────────────────────────────────── */
  const field = (name, value, setter, extraClass = '') => (
    <div className={`flex flex-col gap-1 ${extraClass}`}>
      {value !== undefined && (
        <input
          value={value}
          onChange={e => setter(e.target.value)}
        />
      )}
    </div>
  );

  const inputClass = (err) =>
    `w-full rounded-xl border px-4 py-3 text-sm outline-none transition-all duration-200 bg-slate-50/80 text-slate-900 placeholder:text-slate-400 ${
      err
        ? 'border-red-500 focus:ring-2 focus:ring-red-500/20'
        : 'border-slate-200 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100'
    }`;

  const labelClass = 'block mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500';

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      {/* ── Sidebar ─────────────────────────────────────────────────────────── */}
      <aside className="hidden lg:flex w-[280px] bg-[#0a0f1c] text-slate-300 flex-col shadow-2xl border-r border-slate-800/60 relative z-20">
        {/* Glow */}
        <div className="absolute top-0 left-0 right-0 h-32 bg-blue-500/10 blur-[60px] pointer-events-none" />

        {/* Logo */}
        <div className="relative flex items-center justify-center py-8 px-6 border-b border-slate-800/60">
          <img src={logo} alt="Logo" className="h-20 w-auto object-contain drop-shadow-md" />
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-4 py-6 space-y-7">
          {/* Role badge */}
          <div className="px-4 py-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-extrabold text-sm text-white shadow-lg shadow-blue-900/50">
              {user?.name?.charAt(0)?.toUpperCase() || 'P'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{user?.name}</p>
              <p className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider">Paying Officer</p>
            </div>
          </div>

          {/* Menu */}
          <div>
            <p className="px-3 mb-3 text-[11px] font-extrabold tracking-[0.2em] text-slate-500 uppercase">My Work</p>
            <div className="space-y-1">
              <button
                onClick={() => setShowForm(false)}
                className={`group w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[13px] font-bold transition-all duration-300 ${
                  !showForm
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-900/50 ring-1 ring-white/10'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
                }`}
              >
                <ClipboardList className="h-5 w-5" strokeWidth={!showForm ? 2.5 : 2} />
                <span className="flex-1 text-left tracking-wide">My Submissions</span>
              </button>

              <button
                onClick={() => setShowForm(true)}
                className={`group w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[13px] font-bold transition-all duration-300 ${
                  showForm
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-900/50 ring-1 ring-white/10'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
                }`}
              >
                <PlusCircle className="h-5 w-5" strokeWidth={showForm ? 2.5 : 2} />
                <span className="flex-1 text-left tracking-wide">New Submission</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Logout */}
        <div className="px-4 pb-6">
          <button
            onClick={logout}
            className="group w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[13px] font-bold transition-all duration-300 bg-red-500/15 text-red-400 hover:bg-red-500/25 hover:text-red-300"
          >
            <LogOut className="h-5 w-5 group-hover:scale-110 transition-transform" strokeWidth={2.5} />
            <span className="flex-1 text-left">Logout</span>
          </button>
        </div>
      </aside>

      {/* ── Main Content ────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="relative z-10 border-b border-slate-100 bg-white px-5 py-3 md:px-8">
          <div className="relative flex items-center justify-between gap-4">
            <div className="absolute left-1/2 transform -translate-x-1/2 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-0.5">Finance Portal</p>
              <h1 className="text-xl md:text-2xl font-black tracking-tight text-slate-900">
                {showForm ? 'New Petty Cash Submission' : 'My Submissions'}
              </h1>
            </div>

            {/* Mobile nav */}
            <div className="flex items-center gap-3 ml-auto">
              <div className="lg:hidden flex gap-2">
                <button
                  onClick={() => setShowForm(false)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                    !showForm ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  My Records
                </button>
                <button
                  onClick={() => setShowForm(true)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                    showForm ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  + New
                </button>
              </div>

              {/* Profile chip */}
              <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white px-3 py-2 shadow-sm">
                <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center font-extrabold text-xs text-white shadow-md">
                  {user?.name?.charAt(0)?.toUpperCase() || 'P'}
                </div>
                <div className="hidden sm:block min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{user?.name}</p>
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">EMP {user?.serviceNumber || user?.empNumber || '—'}</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main */}
        <main className="flex-1 overflow-y-auto px-5 py-6 md:px-8 md:py-8 bg-[radial-gradient(circle_at_top_left,#dbeafe_0,#f1f5f9_32%,#f8fafc_100%)]">
          <div className="max-w-4xl mx-auto space-y-8">

            {/* ── Global messages ──────────────────────────────────────────── */}
            {submitSuccess && (
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 shadow-sm animate-in slide-in-from-top-2 duration-300">
                <CheckCircle2 className="h-5 w-5 mt-0.5 flex-shrink-0 text-emerald-600" />
                <p className="text-sm font-semibold">{submitSuccess}</p>
              </div>
            )}

            {submitError && (
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 shadow-sm">
                <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0 text-red-600" />
                <p className="text-sm font-semibold">{submitError}</p>
              </div>
            )}

            {/* ── Welcome banner (shown on submissions view) ──────────────── */}
            {!showForm && (
              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-xl shadow-slate-200/50">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-extrabold text-2xl text-white shadow-lg shadow-blue-500/30 flex-shrink-0">
                  {user?.name?.charAt(0)?.toUpperCase() || 'P'}
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-black text-slate-900">Welcome, {user?.name}!</h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Employee ID: <span className="text-blue-600 font-bold">{user?.serviceNumber || user?.empNumber || 'Not set'}</span>
                  </p>
                </div>
                <button
                  id="paying-officer-new-submission-btn"
                  onClick={() => { setShowForm(true); setSubmitSuccess(''); setSubmitError(''); }}
                  className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold text-sm shadow-lg shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 hover:scale-[1.02]"
                >
                  <PlusCircle className="h-4 w-4" />
                  New Petty Cash Submission
                </button>
              </div>
            )}

            {/* ── Submission Form ───────────────────────────────────────────── */}
            {showForm && (
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-xl shadow-slate-200/50 overflow-hidden">
                {/* Form header */}
                <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-black text-slate-900">Petty Cash Submission</h2>
                      <p className="text-xs text-slate-500 mt-0.5">All fields marked * are required</p>
                    </div>
                    <button
                      onClick={() => { setShowForm(false); setSubmitSuccess(''); setSubmitError(''); setFormErrors({}); }}
                      className="text-slate-600 hover:text-slate-900 transition-colors text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 bg-white"
                    >
                      ← Back
                    </button>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="px-6 py-6 space-y-6" noValidate>
                  {/* Row 1: Employee Name + Employee ID (read-only) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className={labelClass}>Employee Name *</label>
                      <input
                        id="po-employee-name"
                        type="text"
                        value={user?.name || ''}
                        readOnly
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm bg-slate-100 text-slate-500 cursor-not-allowed select-none outline-none font-medium"
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Employee ID *</label>
                      <input
                        id="po-employee-id"
                        type="text"
                        value={user?.serviceNumber || user?.empNumber || ''}
                        readOnly
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm bg-slate-100 text-slate-500 cursor-not-allowed select-none outline-none font-medium"
                      />
                      <p className="mt-1 text-[10px] text-slate-400">Auto-filled · cannot be changed</p>
                    </div>
                  </div>

                  {/* Row 2: Cost Center Code + Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="po-cost-center" className={labelClass}>Cost Center Code *</label>
                      <div className="relative">
                        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          id="po-cost-center"
                          type="text"
                          placeholder="e.g. CC-1042"
                          value={form.costCenterCode}
                          onChange={e => setForm(f => ({ ...f, costCenterCode: e.target.value }))}
                          className={`${inputClass(formErrors.costCenterCode)} pl-9`}
                        />
                      </div>
                      {formErrors.costCenterCode && <p className="mt-1 text-xs text-red-600 font-medium">{formErrors.costCenterCode}</p>}
                    </div>
                    <div>
                      <label htmlFor="po-date" className={labelClass}>Date of Reconciliation *</label>
                      <div className="relative">
                        <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          id="po-date"
                          type="date"
                          value={form.dateOfReconciliation}
                          onChange={e => setForm(f => ({ ...f, dateOfReconciliation: e.target.value }))}
                          className={`${inputClass(formErrors.dateOfReconciliation)} pl-9`}
                        />
                      </div>
                      {formErrors.dateOfReconciliation && <p className="mt-1 text-xs text-red-600 font-medium">{formErrors.dateOfReconciliation}</p>}
                    </div>
                  </div>

                  {/* Row 3: Cash Float + Cash In Hand + Total Expenses */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div>
                      <label htmlFor="po-float" className={labelClass}>Cash Float Amount *</label>
                      <div className="relative">
                        <Wallet className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          id="po-float"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={form.cashFloatAmount}
                          onChange={e => setForm(f => ({ ...f, cashFloatAmount: e.target.value }))}
                          className={`${inputClass(formErrors.cashFloatAmount)} pl-9`}
                        />
                      </div>
                      {formErrors.cashFloatAmount && <p className="mt-1 text-xs text-red-600 font-medium">{formErrors.cashFloatAmount}</p>}
                    </div>
                    <div>
                      <label htmlFor="po-cashinhand" className={labelClass}>Cash In Hand *</label>
                      <div className="relative">
                        <HandCoins className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          id="po-cashinhand"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={form.cashInHand}
                          onChange={e => setForm(f => ({ ...f, cashInHand: e.target.value }))}
                          className={`${inputClass(formErrors.cashInHand)} pl-9`}
                        />
                      </div>
                      {formErrors.cashInHand && <p className="mt-1 text-xs text-red-600 font-medium">{formErrors.cashInHand}</p>}
                    </div>
                    <div>
                      <label htmlFor="po-expenses" className={labelClass}>Total Expenses *</label>
                      <div className="relative">
                        <ReceiptText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          id="po-expenses"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={form.totalExpenses}
                          onChange={e => setForm(f => ({ ...f, totalExpenses: e.target.value }))}
                          className={`${inputClass(formErrors.totalExpenses)} pl-9`}
                        />
                      </div>
                      {formErrors.totalExpenses && <p className="mt-1 text-xs text-red-600 font-medium">{formErrors.totalExpenses}</p>}
                    </div>
                  </div>

                  {/* Discrepancy */}
                  <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50 space-y-4">
                    <div>
                      <label className={`${labelClass} flex items-center gap-2 text-slate-700`}>
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                        Is there any discrepancy? *
                      </label>
                      <div className="flex gap-6 mt-2">
                        {['No', 'Yes'].map(opt => (
                          <label key={opt} className="flex items-center gap-2.5 cursor-pointer group">
                            <input
                              id={`po-discrepancy-${opt.toLowerCase()}`}
                              type="radio"
                              name="hasDiscrepancy"
                              value={opt}
                              checked={form.hasDiscrepancy === opt}
                              onChange={e => setForm(f => ({
                                ...f,
                                hasDiscrepancy: e.target.value,
                                discrepancyDetails: '',
                                discrepancyAmount: '',
                              }))}
                              className="h-4 w-4 accent-blue-600 cursor-pointer"
                            />
                            <span className={`text-sm font-semibold transition-colors ${form.hasDiscrepancy === opt ? (opt === 'Yes' ? 'text-amber-600' : 'text-blue-600') : 'text-slate-600 group-hover:text-slate-900'}`}>
                              {opt}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Conditional discrepancy fields */}
                    {form.hasDiscrepancy === 'Yes' && (
                      <div className="space-y-4 pt-3 border-t border-slate-200 animate-in slide-in-from-top-2 duration-200">
                        <div>
                          <label htmlFor="po-disc-details" className={labelClass}>Details of Discrepancy *</label>
                          <textarea
                            id="po-disc-details"
                            rows={3}
                            placeholder="Describe the discrepancy..."
                            value={form.discrepancyDetails}
                            onChange={e => setForm(f => ({ ...f, discrepancyDetails: e.target.value }))}
                            className={`${inputClass(formErrors.discrepancyDetails)} resize-none`}
                          />
                          {formErrors.discrepancyDetails && <p className="mt-1 text-xs text-red-600 font-medium">{formErrors.discrepancyDetails}</p>}
                        </div>
                        <div>
                          <label htmlFor="po-disc-amount" className={labelClass}>Discrepancy Amount *</label>
                          <input
                            id="po-disc-amount"
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            value={form.discrepancyAmount}
                            onChange={e => setForm(f => ({ ...f, discrepancyAmount: e.target.value }))}
                            className={inputClass(formErrors.discrepancyAmount)}
                          />
                          {formErrors.discrepancyAmount && <p className="mt-1 text-xs text-red-600 font-medium">{formErrors.discrepancyAmount}</p>}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Remarks */}
                  <div>
                    <label htmlFor="po-remarks" className={labelClass}>Remarks (optional)</label>
                    <textarea
                      id="po-remarks"
                      rows={3}
                      placeholder="Any additional notes..."
                      value={form.remarks}
                      onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))}
                      className={`${inputClass(formErrors.remarks)} resize-none`}
                      maxLength={1000}
                    />
                    <p className={`mt-1 text-xs ${form.remarks.length > 950 ? 'text-amber-600' : 'text-slate-400'}`}>
                      {form.remarks.length} / 1000 characters
                    </p>
                    {formErrors.remarks && <p className="mt-1 text-xs text-red-600 font-medium">{formErrors.remarks}</p>}
                  </div>

                  {/* Submit */}
                  <div className="pt-2">
                    <button
                      id="po-submit-btn"
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold tracking-wide text-sm shadow-lg shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 hover:scale-[1.01] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Submit Petty Cash Record
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ── My Submissions Table ──────────────────────────────────────── */}
            {!showForm && (
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-xl shadow-slate-200/50 overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <div>
                    <h2 className="text-base font-black text-slate-900">My Submitted Records</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {recordsLoading ? 'Loading...' : `${records.length} record${records.length !== 1 ? 's' : ''} found`}
                    </p>
                  </div>
                  <button
                    onClick={fetchRecords}
                    disabled={recordsLoading}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors disabled:opacity-50"
                  >
                    {recordsLoading ? 'Refreshing...' : '↻ Refresh'}
                  </button>
                </div>

                {/* Loading */}
                {recordsLoading && (
                  <div className="flex justify-center items-center py-16">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                  </div>
                )}

                {/* Error */}
                {!recordsLoading && recordsError && (
                  <div className="flex items-center gap-3 m-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800">
                    <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-600" />
                    <p className="text-sm">{recordsError}</p>
                  </div>
                )}

                {/* Empty */}
                {!recordsLoading && !recordsError && records.length === 0 && (
                  <div className="flex flex-col items-center py-16 text-slate-400">
                    <ClipboardList className="h-12 w-12 mb-3 opacity-30" />
                    <p className="text-sm font-semibold text-slate-600">No records yet.</p>
                    <p className="text-xs text-slate-400 mt-1">Click "+ New Petty Cash Submission" to get started.</p>
                    <button
                      onClick={() => setShowForm(true)}
                      className="mt-5 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700 transition-colors shadow-md shadow-blue-500/20"
                    >
                      <PlusCircle className="h-4 w-4" />
                      New Petty Cash Submission
                    </button>
                  </div>
                )}

                {/* Table */}
                {!recordsLoading && !recordsError && records.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50">
                          {['Date', 'Cost Center', 'Cash Float', 'Cash In Hand', 'Total Expenses', 'Discrepancy', 'Disc. Amount', 'Remarks'].map(h => (
                            <th key={h} className="px-4 py-3 text-left text-[11px] font-extrabold tracking-wider text-slate-500 uppercase whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {records.map((r, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-900 font-medium">{formatDate(r.dateOfReconciliation)}</td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                                {r.costCenterCode || '—'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-700 font-mono text-right">{formatNumber(r.cashFloatAmount)}</td>
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-700 font-mono text-right">{formatNumber(r.cashInHand)}</td>
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-700 font-mono text-right">{formatNumber(r.totalExpenses)}</td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                r.hasDiscrepancy === 'Yes'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}>
                                {r.hasDiscrepancy || '—'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-700 font-mono text-right">{formatNumber(r.discrepancyAmount)}</td>
                            <td className="px-4 py-3.5 max-w-[200px]">
                              <span className="text-slate-500 text-xs truncate block" title={r.remarks}>
                                {r.remarks || '—'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

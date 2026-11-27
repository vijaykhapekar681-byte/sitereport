import React, { useState, useMemo } from 'react';
import {
  Receipt,
  Plus,
  Search,
  Filter,
  Download,
  Calendar,
  IndianRupee,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Printer,
  Trash2,
  Edit2,
  X,
  Layers,
  Flame,
  Check,
  Building2,
  ChevronDown,
} from 'lucide-react';
import { RERecord } from '../types';

interface REViewProps {
  records: RERecord[];
  onAddRecord: (record: RERecord) => void;
  onUpdateRecord: (record: RERecord) => void;
  onDeleteRecord: (id: string) => void;
  activeProjectName?: string;
}

export default function REView({
  records,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  activeProjectName,
}: REViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<RERecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<RERecord | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<RERecord>>({
    billNo: '',
    billDate: new Date().toISOString().substring(0, 10),
    periodFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().substring(0, 10),
    periodTo: new Date().toISOString().substring(0, 10),
    projectName: activeProjectName || 'Mining Project',
    coalQty: 0,
    coalRate: 340,
    obQty: 0,
    obRate: 118,
    drillingQty: 0,
    drillingRate: 120,
    otherQty: 0,
    otherRate: 0,
    otherDescription: '',
    retentionPercent: 5,
    tdsPercent: 2,
    gstTdsPercent: 2,
    dieselRecoveryAmount: 0,
    penaltyAmount: 0,
    otherDeductionAmount: 0,
    otherDeductionNote: '',
    status: 'Submitted',
    passedAmount: 0,
    remarks: '',
  });

  // Calculate live totals for the form
  const formCalculations = useMemo(() => {
    const coalAmt = (formData.coalQty || 0) * (formData.coalRate || 0);
    const obAmt = (formData.obQty || 0) * (formData.obRate || 0);
    const drillAmt = (formData.drillingQty || 0) * (formData.drillingRate || 0);
    const otherAmt = (formData.otherQty || 0) * (formData.otherRate || 0);
    const gross = coalAmt + obAmt + drillAmt + otherAmt;

    const retentionAmt = Math.round(gross * ((formData.retentionPercent || 0) / 100));
    const tdsAmt = Math.round(gross * ((formData.tdsPercent || 0) / 100));
    const gstTdsAmt = Math.round(gross * ((formData.gstTdsPercent || 0) / 100));
    const totalDed =
      retentionAmt +
      tdsAmt +
      gstTdsAmt +
      (formData.dieselRecoveryAmount || 0) +
      (formData.penaltyAmount || 0) +
      (formData.otherDeductionAmount || 0);
    const netPayable = gross - totalDed;

    return {
      coalAmt,
      obAmt,
      drillAmt,
      otherAmt,
      gross,
      retentionAmt,
      tdsAmt,
      gstTdsAmt,
      totalDed,
      netPayable,
    };
  }, [formData]);

  // Overall KPI Metrics
  const summary = useMemo(() => {
    let totalGross = 0;
    let totalNet = 0;
    let totalPaid = 0;
    let totalCertified = 0;
    let totalDeductions = 0;
    let totalCoalTonnes = 0;
    let totalObBcm = 0;

    records.forEach(r => {
      totalGross += r.grossAmount || 0;
      totalNet += r.netPayableAmount || 0;
      totalDeductions += r.totalDeductions || 0;
      totalCoalTonnes += r.coalQty || 0;
      totalObBcm += r.obQty || 0;

      if (r.status === 'Paid') {
        totalPaid += r.passedAmount || r.netPayableAmount || 0;
      }
      if (r.status === 'Certified' || r.status === 'Paid') {
        totalCertified += r.passedAmount || r.netPayableAmount || 0;
      }
    });

    return {
      totalGross,
      totalNet,
      totalPaid,
      totalCertified,
      totalDeductions,
      totalCoalTonnes,
      totalObBcm,
      pendingRealization: totalCertified - totalPaid,
    };
  }, [records]);

  // Filtered Records
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        r.billNo.toLowerCase().includes(q) ||
        (r.remarks && r.remarks.toLowerCase().includes(q)) ||
        (r.projectName && r.projectName.toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, searchQuery, statusFilter]);

  const handleOpenAddModal = () => {
    setEditingRecord(null);
    setFormData({
      billNo: `RE-${String(records.length + 1).padStart(2, '0')}/2026`,
      billDate: new Date().toISOString().substring(0, 10),
      periodFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().substring(0, 10),
      periodTo: new Date().toISOString().substring(0, 10),
      projectName: activeProjectName || 'Mining Tender',
      coalQty: 0,
      coalRate: 340,
      obQty: 0,
      obRate: 118,
      drillingQty: 0,
      drillingRate: 120,
      otherQty: 0,
      otherRate: 0,
      otherDescription: '',
      retentionPercent: 5,
      tdsPercent: 2,
      gstTdsPercent: 2,
      dieselRecoveryAmount: 0,
      penaltyAmount: 0,
      otherDeductionAmount: 0,
      otherDeductionNote: '',
      status: 'Submitted',
      passedAmount: 0,
      remarks: '',
    });
    setIsModalOpen(true);
  };

  const handleEdit = (record: RERecord) => {
    setEditingRecord(record);
    setFormData({ ...record });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.billNo || !formData.billDate) return;

    const recordToSave: RERecord = {
      id: editingRecord ? editingRecord.id : `re_${Date.now()}`,
      billNo: formData.billNo || '',
      billDate: formData.billDate || '',
      periodFrom: formData.periodFrom || '',
      periodTo: formData.periodTo || '',
      projectName: formData.projectName || activeProjectName || '',
      coalQty: Number(formData.coalQty) || 0,
      coalRate: Number(formData.coalRate) || 0,
      coalAmount: formCalculations.coalAmt,
      obQty: Number(formData.obQty) || 0,
      obRate: Number(formData.obRate) || 0,
      obAmount: formCalculations.obAmt,
      drillingQty: Number(formData.drillingQty) || 0,
      drillingRate: Number(formData.drillingRate) || 0,
      drillingAmount: formCalculations.drillAmt,
      otherQty: Number(formData.otherQty) || 0,
      otherRate: Number(formData.otherRate) || 0,
      otherAmount: formCalculations.otherAmt,
      otherDescription: formData.otherDescription || '',
      grossAmount: formCalculations.gross,
      retentionPercent: Number(formData.retentionPercent) || 0,
      retentionAmount: formCalculations.retentionAmt,
      tdsPercent: Number(formData.tdsPercent) || 0,
      tdsAmount: formCalculations.tdsAmt,
      gstTdsPercent: Number(formData.gstTdsPercent) || 0,
      gstTdsAmount: formCalculations.gstTdsAmt,
      dieselRecoveryAmount: Number(formData.dieselRecoveryAmount) || 0,
      penaltyAmount: Number(formData.penaltyAmount) || 0,
      otherDeductionAmount: Number(formData.otherDeductionAmount) || 0,
      otherDeductionNote: formData.otherDeductionNote || '',
      totalDeductions: formCalculations.totalDed,
      netPayableAmount: formCalculations.netPayable,
      status: formData.status as any || 'Submitted',
      submittedDate: formData.submittedDate || formData.billDate,
      passedAmount: Number(formData.passedAmount) || formCalculations.netPayable,
      paymentReceivedDate: formData.paymentReceivedDate || '',
      remarks: formData.remarks || '',
      createdAt: editingRecord?.createdAt || new Date().toISOString(),
    };

    if (editingRecord) {
      onUpdateRecord(recordToSave);
    } else {
      onAddRecord(recordToSave);
    }
    setIsModalOpen(false);
  };

  const handleExportCSV = () => {
    const headers = [
      'Bill No',
      'Bill Date',
      'Period From',
      'Period To',
      'Coal Qty (Te)',
      'Coal Rate (Rs)',
      'Coal Amount (Rs)',
      'OB Qty (BCM)',
      'OB Rate (Rs)',
      'OB Amount (Rs)',
      'Gross Amount (Rs)',
      'Total Deductions (Rs)',
      'Net Payable (Rs)',
      'Certified Amount (Rs)',
      'Status',
      'Remarks',
    ];

    const rows = records.map(r => [
      `"${r.billNo}"`,
      r.billDate,
      r.periodFrom,
      r.periodTo,
      r.coalQty,
      r.coalRate,
      r.coalAmount,
      r.obQty,
      r.obRate,
      r.obAmount,
      r.grossAmount,
      r.totalDeductions,
      r.netPayableAmount,
      r.passedAmount || 0,
      r.status,
      `"${(r.remarks || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `minems_re_running_bills_${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(num);
  };

  return (
    <div className="p-4 sm:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-blue-100 text-blue-800 rounded-xl">
              <Receipt className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
                RE / Running Bill Register (आर.ई. रनिंग बिल)
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200">
                  {records.length} Bills
                </span>
              </h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Manage Running Estimates, R/A Bills, Coal & OB measurements, contract deductions & client payments
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold transition shadow-2xs"
            title="Download CSV"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create RE Bill (नया बिल जोड़ें)</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gross Work Billed (कुल बिल राशि)</span>
            <span className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-slate-900">{formatCurrency(summary.totalGross)}</div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2 font-medium">
              <span>OB: <b>{formatNumber(summary.totalObBcm)}</b> BCM</span>
              <span>•</span>
              <span>Coal: <b>{formatNumber(summary.totalCoalTonnes)}</b> Te</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Net Payable (देय राशि)</span>
            <span className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-emerald-700">{formatCurrency(summary.totalNet)}</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Total Deductions: <span className="text-rose-600 font-bold">{formatCurrency(summary.totalDeductions)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Certified / Passed (पास राशि)</span>
            <span className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <FileText className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-indigo-900">{formatCurrency(summary.totalCertified)}</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Verified by client / Area CGM office
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Received (प्राप्त भुगतान)</span>
            <span className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-amber-700">{formatCurrency(summary.totalPaid)}</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Pending: <span className="text-amber-800 font-bold">{formatCurrency(summary.pendingRealization)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Bill No, remarks, project name..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs text-slate-500 font-bold whitespace-nowrap">Status:</span>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Status ({records.length})</option>
            <option value="Draft">Draft (ड्राफ्ट)</option>
            <option value="Submitted">Submitted (जमा किया)</option>
            <option value="Certified">Certified (पास)</option>
            <option value="Paid">Paid (भुगतान प्राप्त)</option>
          </select>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">Bill No & Date</th>
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4 text-right">Coal (Te)</th>
                <th className="py-3 px-4 text-right">OB (BCM)</th>
                <th className="py-3 px-4 text-right">Gross Amount</th>
                <th className="py-3 px-4 text-right">Deductions</th>
                <th className="py-3 px-4 text-right">Net Payable</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Receipt className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-sm">No RE / Running Bills found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Click "Create RE Bill" above to add your first bill.</p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map(r => {
                  const statusColors = {
                    Draft: 'bg-slate-100 text-slate-700 border-slate-200',
                    Submitted: 'bg-amber-50 text-amber-700 border-amber-200',
                    Certified: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                    Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                    'Partially Paid': 'bg-cyan-50 text-cyan-700 border-cyan-200',
                  };

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition group">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{r.billNo}</div>
                        <div className="text-[10px] text-slate-400">{r.billDate}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[11px] text-slate-600 font-mono">
                          {r.periodFrom} to {r.periodTo}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="font-bold text-slate-800">{formatNumber(r.coalQty)}</div>
                        <div className="text-[10px] text-slate-400 font-mono">@ ₹{r.coalRate}/Te</div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="font-bold text-slate-800">{formatNumber(r.obQty)}</div>
                        <div className="text-[10px] text-slate-400 font-mono">@ ₹{r.obRate}/BCM</div>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {formatCurrency(r.grossAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-rose-600">
                        -{formatCurrency(r.totalDeductions)}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-emerald-700">
                        {formatCurrency(r.netPayableAmount)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            statusColors[r.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => setViewingRecord(r)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="View / Print Tax Invoice Summary"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(r)}
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                            title="Edit Bill"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete ${r.billNo}?`)) {
                                onDeleteRecord(r.id);
                              }
                            }}
                            className="p-1.5 text-rose-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                            title="Delete Bill"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Bill Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl my-8 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    {editingRecord ? 'Edit RE Bill (बिल संपादित करें)' : 'New RE / Running Bill (नया बिल जोड़ें)'}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Enter measured quantities, contract rates, and statutory deductions
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto custom-scrollbar">
              {/* Basic Information */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Bill No. <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. RE-03/WCL/2026"
                    value={formData.billNo}
                    onChange={e => setFormData({ ...formData, billNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Bill Date</label>
                  <input
                    type="date"
                    required
                    value={formData.billDate}
                    onChange={e => setFormData({ ...formData, billDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Project / Mine</label>
                  <input
                    type="text"
                    value={formData.projectName}
                    onChange={e => setFormData({ ...formData, projectName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Billing Period */}
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Billing Period From</label>
                  <input
                    type="date"
                    value={formData.periodFrom}
                    onChange={e => setFormData({ ...formData, periodFrom: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Billing Period To</label>
                  <input
                    type="date"
                    value={formData.periodTo}
                    onChange={e => setFormData({ ...formData, periodTo: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none"
                  />
                </div>
              </div>

              {/* Work Measurement & Rates */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>Work Done Measurements (मापी गई मात्रा एवं दर)</span>
                </h4>

                {/* OB Removal */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-blue-50/50 rounded-xl border border-blue-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">OB Removal Qty (BCM)</label>
                    <input
                      type="number"
                      step="any"
                      value={formData.obQty || ''}
                      onChange={e => setFormData({ ...formData, obQty: parseFloat(e.target.value) || 0 })}
                      placeholder="e.g. 185000"
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">OB Rate (₹ / BCM)</label>
                    <input
                      type="number"
                      step="any"
                      value={formData.obRate || ''}
                      onChange={e => setFormData({ ...formData, obRate: parseFloat(e.target.value) || 0 })}
                      placeholder="e.g. 118"
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">OB Total (₹)</label>
                    <div className="px-3 py-1.5 bg-white/70 border border-slate-200 rounded-xl text-xs font-black text-blue-900">
                      {formatCurrency(formCalculations.obAmt)}
                    </div>
                  </div>
                </div>

                {/* Coal Production */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-amber-50/50 rounded-xl border border-amber-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Coal Extraction (Tonnes)</label>
                    <input
                      type="number"
                      step="any"
                      value={formData.coalQty || ''}
                      onChange={e => setFormData({ ...formData, coalQty: parseFloat(e.target.value) || 0 })}
                      placeholder="e.g. 48500"
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Coal Rate (₹ / Te)</label>
                    <input
                      type="number"
                      step="any"
                      value={formData.coalRate || ''}
                      onChange={e => setFormData({ ...formData, coalRate: parseFloat(e.target.value) || 0 })}
                      placeholder="e.g. 340"
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">Coal Total (₹)</label>
                    <div className="px-3 py-1.5 bg-white/70 border border-slate-200 rounded-xl text-xs font-black text-amber-900">
                      {formatCurrency(formCalculations.coalAmt)}
                    </div>
                  </div>
                </div>

                {/* Drilling (Optional) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Drilling (Meters)</label>
                    <input
                      type="number"
                      step="any"
                      value={formData.drillingQty || ''}
                      onChange={e => setFormData({ ...formData, drillingQty: parseFloat(e.target.value) || 0 })}
                      placeholder="e.g. 4200"
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Drilling Rate (₹ / Mtr)</label>
                    <input
                      type="number"
                      step="any"
                      value={formData.drillingRate || ''}
                      onChange={e => setFormData({ ...formData, drillingRate: parseFloat(e.target.value) || 0 })}
                      placeholder="e.g. 120"
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">Drilling Total (₹)</label>
                    <div className="px-3 py-1.5 bg-white/70 border border-slate-200 rounded-xl text-xs font-black text-slate-800">
                      {formatCurrency(formCalculations.drillAmt)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Deductions Section */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-rose-600" />
                  <span>Statutory & Contract Deductions (कटौतियाँ)</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Retention / SD ({formData.retentionPercent}%)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={formData.retentionPercent || 0}
                        onChange={e => setFormData({ ...formData, retentionPercent: parseFloat(e.target.value) || 0 })}
                        className="w-16 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-center"
                        title="Retention %"
                      />
                      <div className="flex-1 px-3 py-1.5 bg-slate-100 rounded-xl text-xs font-bold text-slate-700 text-right">
                        {formatCurrency(formCalculations.retentionAmt)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      TDS IT ({formData.tdsPercent}%)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={formData.tdsPercent || 0}
                        onChange={e => setFormData({ ...formData, tdsPercent: parseFloat(e.target.value) || 0 })}
                        className="w-16 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-center"
                        title="TDS %"
                      />
                      <div className="flex-1 px-3 py-1.5 bg-slate-100 rounded-xl text-xs font-bold text-slate-700 text-right">
                        {formatCurrency(formCalculations.tdsAmt)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      GST TDS ({formData.gstTdsPercent}%)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={formData.gstTdsPercent || 0}
                        onChange={e => setFormData({ ...formData, gstTdsPercent: parseFloat(e.target.value) || 0 })}
                        className="w-16 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-center"
                        title="GST TDS %"
                      />
                      <div className="flex-1 px-3 py-1.5 bg-slate-100 rounded-xl text-xs font-bold text-slate-700 text-right">
                        {formatCurrency(formCalculations.gstTdsAmt)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Diesel Recovery / HSD Deduction (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 4250000"
                      value={formData.dieselRecoveryAmount || ''}
                      onChange={e => setFormData({ ...formData, dieselRecoveryAmount: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Penalty / LD / Other Deduction (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 0"
                      value={formData.penaltyAmount || ''}
                      onChange={e => setFormData({ ...formData, penaltyAmount: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Calculation Summary Bar */}
              <div className="p-4 bg-slate-900 text-white rounded-2xl space-y-2">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Gross Claim (कुल बिल):</span>
                  <span className="font-bold">{formatCurrency(formCalculations.gross)}</span>
                </div>
                <div className="flex justify-between text-xs text-rose-400">
                  <span>Total Deductions (कुल कटौतियां):</span>
                  <span className="font-bold">-{formatCurrency(formCalculations.totalDed)}</span>
                </div>
                <div className="border-t border-slate-800 pt-2 flex justify-between text-sm">
                  <span className="font-extrabold text-white">Net Payable Amount (शुद्ध देय राशि):</span>
                  <span className="font-black text-emerald-400 text-base">
                    {formatCurrency(formCalculations.netPayable)}
                  </span>
                </div>
              </div>

              {/* Status and Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Bill Status</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none"
                  >
                    <option value="Draft">Draft (ड्राफ्ट)</option>
                    <option value="Submitted">Submitted to Client (जमा किया)</option>
                    <option value="Certified">Certified / Passed (पास)</option>
                    <option value="Paid">Paid in Full (भुगतान प्राप्त)</option>
                    <option value="Partially Paid">Partially Paid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Certified / Passed Amount (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.passedAmount || formCalculations.netPayable}
                    onChange={e => setFormData({ ...formData, passedAmount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks / Reference Notes</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Joint measurement signed on 28th, submitted to Area GM."
                  value={formData.remarks}
                  onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center space-x-1 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingRecord ? 'Update Bill' : 'Save Bill (सेव करें)'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Printable Invoice Modal */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl my-8 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <FileText className="w-5 h-5 text-blue-400" />
                <div>
                  <h3 className="font-black text-sm">RE Bill Statement ({viewingRecord.billNo})</h3>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Period: {viewingRecord.periodFrom} to {viewingRecord.periodTo}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-200 transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  onClick={() => setViewingRecord(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-xl transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 text-xs text-slate-800">
              <div className="grid grid-cols-2 gap-4 pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] text-slate-400 font-black uppercase">Project / Mine Name</span>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">{viewingRecord.projectName}</div>
                  <div className="text-slate-500 text-[11px]">Bill Date: {viewingRecord.billDate}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-black uppercase">Current Bill Status</span>
                  <div className="font-black text-blue-700 text-sm mt-0.5">{viewingRecord.status}</div>
                  {viewingRecord.paymentReceivedDate && (
                    <div className="text-emerald-600 text-[11px] font-bold">
                      Paid on: {viewingRecord.paymentReceivedDate}
                    </div>
                  )}
                </div>
              </div>

              {/* Items Breakdown Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase font-black">
                    <tr>
                      <th className="py-2 px-3">Item Description</th>
                      <th className="py-2 px-3 text-right">Quantity</th>
                      <th className="py-2 px-3 text-right">Contract Rate</th>
                      <th className="py-2 px-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2 px-3 font-semibold">Overburden (OB) Removal</td>
                      <td className="py-2 px-3 text-right font-mono">{formatNumber(viewingRecord.obQty)} BCM</td>
                      <td className="py-2 px-3 text-right font-mono">₹{viewingRecord.obRate}</td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900">
                        {formatCurrency(viewingRecord.obAmount)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold">Coal Extraction & Transport</td>
                      <td className="py-2 px-3 text-right font-mono">{formatNumber(viewingRecord.coalQty)} Te</td>
                      <td className="py-2 px-3 text-right font-mono">₹{viewingRecord.coalRate}</td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900">
                        {formatCurrency(viewingRecord.coalAmount)}
                      </td>
                    </tr>
                    {viewingRecord.drillingAmount ? (
                      <tr>
                        <td className="py-2 px-3 font-semibold">Blast Hole Drilling</td>
                        <td className="py-2 px-3 text-right font-mono">{formatNumber(viewingRecord.drillingQty || 0)} Mtr</td>
                        <td className="py-2 px-3 text-right font-mono">₹{viewingRecord.drillingRate}</td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900">
                          {formatCurrency(viewingRecord.drillingAmount)}
                        </td>
                      </tr>
                    ) : null}
                    <tr className="bg-slate-50/80 font-black">
                      <td colSpan={3} className="py-2 px-3 text-right">
                        Gross Bill Amount:
                      </td>
                      <td className="py-2 px-3 text-right text-blue-800">
                        {formatCurrency(viewingRecord.grossAmount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Deductions Breakdown */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5">
                <span className="text-[11px] font-black text-slate-700 block uppercase mb-1">
                  Contractual & Statutory Deductions (कटौतियाँ):
                </span>
                <div className="flex justify-between text-slate-600">
                  <span>Security Deposit / Retention ({viewingRecord.retentionPercent}%):</span>
                  <span className="font-mono">-{formatCurrency(viewingRecord.retentionAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Income Tax TDS ({viewingRecord.tdsPercent}%):</span>
                  <span className="font-mono">-{formatCurrency(viewingRecord.tdsAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST TDS ({viewingRecord.gstTdsPercent}%):</span>
                  <span className="font-mono">-{formatCurrency(viewingRecord.gstTdsAmount)}</span>
                </div>
                {viewingRecord.dieselRecoveryAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Diesel / HSD Recovery (Departmental):</span>
                    <span className="font-mono">-{formatCurrency(viewingRecord.dieselRecoveryAmount)}</span>
                  </div>
                )}
                <div className="border-t border-slate-200 pt-1.5 flex justify-between font-bold text-rose-700">
                  <span>Total Deductions:</span>
                  <span className="font-mono">-{formatCurrency(viewingRecord.totalDeductions)}</span>
                </div>
              </div>

              {/* Net Payable Banner */}
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-extrabold text-emerald-900 block">
                    Net Certified / Payable Amount
                  </span>
                  <span className="text-[11px] text-emerald-700">शुद्ध देय राशि</span>
                </div>
                <div className="text-xl font-black text-emerald-800 font-mono">
                  {formatCurrency(viewingRecord.netPayableAmount)}
                </div>
              </div>

              {viewingRecord.remarks && (
                <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <b>Remarks:</b> {viewingRecord.remarks}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

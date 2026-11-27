import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Plus,
  Search,
  Download,
  IndianRupee,
  Fuel,
  BookOpen,
  Calculator,
  CheckCircle2,
  FileText,
  Printer,
  Trash2,
  Edit2,
  X,
  HelpCircle,
  ArrowRight,
  Sparkles,
  Layers,
  ChevronRight,
  Flame,
  Check,
} from 'lucide-react';
import { EscalationRecord } from '../types';

interface EscalationViewProps {
  records: EscalationRecord[];
  onAddRecord: (record: EscalationRecord) => void;
  onUpdateRecord: (record: EscalationRecord) => void;
  onDeleteRecord: (id: string) => void;
  activeProjectName?: string;
}

export default function EscalationView({
  records,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  activeProjectName,
}: EscalationViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EscalationRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<EscalationRecord | null>(null);

  // Active calculator mode inside modal/quick widget
  const [calcType, setCalcType] = useState<'DIESEL_FACTOR' | 'CIL_STANDARD_FORMULA'>('DIESEL_FACTOR');

  // Form & Calculator State
  const [formData, setFormData] = useState<Partial<EscalationRecord>>({
    claimNo: '',
    month: 'July 2026',
    periodFrom: '2026-07-01',
    periodTo: '2026-07-31',
    calculationType: 'DIESEL_FACTOR',
    workDoneValue: 43070000,
    obQuantity: 210000,
    coalQuantity: 52100,
    baseDieselRate: 88.50,
    currentDieselRate: 95.80,
    dieselRateDiff: 7.30,
    dieselNorm: 0.85,
    dieselPercent: 30,
    dieselEscalationAmount: 0,
    labourBaseIndex: 135.2,
    labourCurrentIndex: 140.5,
    labourPercent: 20,
    labourEscalationAmount: 0,
    materialsBaseIndex: 148.0,
    materialsCurrentIndex: 152.0,
    materialsPercent: 15,
    materialsEscalationAmount: 0,
    totalEscalationClaimed: 0,
    certifiedAmount: 0,
    status: 'Submitted',
    remarks: '',
  });

  // Dynamic live calculation
  const calculatedValues = useMemo(() => {
    const baseD = Number(formData.baseDieselRate) || 0;
    const currD = Number(formData.currentDieselRate) || 0;
    const diffD = Math.max(0, currD - baseD);
    const workVal = Number(formData.workDoneValue) || 0;
    const obQty = Number(formData.obQuantity) || 0;
    const norm = Number(formData.dieselNorm) || 0.85;

    let dieselAmt = 0;
    let labourAmt = 0;
    let materialsAmt = 0;

    if (calcType === 'DIESEL_FACTOR') {
      // Direct norm based: Qty * Norm * Price Difference
      dieselAmt = Math.round(obQty * norm * diffD);
    } else {
      // CIL / Standard Formula: WorkValue * (Pd/100) * ((D1 - D0)/D0)
      if (baseD > 0) {
        dieselAmt = Math.round(workVal * ((Number(formData.dieselPercent) || 30) / 100) * (diffD / baseD));
      }
    }

    // Labour component calculation
    const baseL = Number(formData.labourBaseIndex) || 0;
    const currL = Number(formData.labourCurrentIndex) || 0;
    if (baseL > 0 && currL > baseL && workVal > 0) {
      labourAmt = Math.round(workVal * ((Number(formData.labourPercent) || 20) / 100) * ((currL - baseL) / baseL));
    }

    // Materials component calculation
    const baseM = Number(formData.materialsBaseIndex) || 0;
    const currM = Number(formData.materialsCurrentIndex) || 0;
    if (baseM > 0 && currM > baseM && workVal > 0) {
      materialsAmt = Math.round(workVal * ((Number(formData.materialsPercent) || 15) / 100) * ((currM - baseM) / baseM));
    }

    const totalClaim = dieselAmt + labourAmt + materialsAmt;
    const ratePerUnit = obQty > 0 ? (dieselAmt / obQty).toFixed(2) : '0.00';

    return {
      diffD,
      dieselAmt,
      labourAmt,
      materialsAmt,
      totalClaim,
      ratePerUnit,
    };
  }, [formData, calcType]);

  // Overall KPIs
  const summary = useMemo(() => {
    let totalClaimed = 0;
    let totalCertified = 0;
    let totalReceived = 0;

    records.forEach(r => {
      totalClaimed += r.totalEscalationClaimed || 0;
      totalCertified += r.certifiedAmount || 0;
      if (r.status === 'Paid') {
        totalReceived += r.certifiedAmount || r.totalEscalationClaimed || 0;
      }
    });

    return {
      totalClaimed,
      totalCertified,
      totalReceived,
      pending: totalCertified - totalReceived,
    };
  }, [records]);

  // Filtered Records
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        r.claimNo.toLowerCase().includes(q) ||
        r.month.toLowerCase().includes(q) ||
        (r.remarks && r.remarks.toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, searchQuery, statusFilter]);

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setFormData({
      claimNo: `ESC-${new Date().getFullYear()}-${String(records.length + 1).padStart(2, '0')}`,
      month: 'August 2026',
      periodFrom: '2026-08-01',
      periodTo: '2026-08-31',
      calculationType: 'DIESEL_FACTOR',
      workDoneValue: 40000000,
      obQuantity: 200000,
      coalQuantity: 50000,
      baseDieselRate: 88.50,
      currentDieselRate: 95.80,
      dieselRateDiff: 7.30,
      dieselNorm: 0.85,
      dieselPercent: 30,
      dieselEscalationAmount: 0,
      labourBaseIndex: 135.2,
      labourCurrentIndex: 140.5,
      labourPercent: 20,
      labourEscalationAmount: 0,
      materialsBaseIndex: 148.0,
      materialsCurrentIndex: 152.0,
      materialsPercent: 15,
      materialsEscalationAmount: 0,
      totalEscalationClaimed: 0,
      certifiedAmount: 0,
      status: 'Submitted',
      remarks: '',
    });
    setCalcType('DIESEL_FACTOR');
    setIsModalOpen(true);
  };

  const handleEdit = (record: EscalationRecord) => {
    setEditingRecord(record);
    setFormData({ ...record });
    setCalcType(record.calculationType || 'DIESEL_FACTOR');
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.claimNo || !formData.month) return;

    const recordToSave: EscalationRecord = {
      id: editingRecord ? editingRecord.id : `esc_${Date.now()}`,
      claimNo: formData.claimNo || '',
      month: formData.month || '',
      periodFrom: formData.periodFrom || '',
      periodTo: formData.periodTo || '',
      calculationType: calcType,
      workDoneValue: Number(formData.workDoneValue) || 0,
      obQuantity: Number(formData.obQuantity) || 0,
      coalQuantity: Number(formData.coalQuantity) || 0,
      baseDieselRate: Number(formData.baseDieselRate) || 0,
      currentDieselRate: Number(formData.currentDieselRate) || 0,
      dieselRateDiff: calculatedValues.diffD,
      dieselNorm: Number(formData.dieselNorm) || 0.85,
      dieselPercent: Number(formData.dieselPercent) || 30,
      dieselEscalationAmount: calculatedValues.dieselAmt,
      labourBaseIndex: Number(formData.labourBaseIndex) || 0,
      labourCurrentIndex: Number(formData.labourCurrentIndex) || 0,
      labourPercent: Number(formData.labourPercent) || 20,
      labourEscalationAmount: calculatedValues.labourAmt,
      materialsBaseIndex: Number(formData.materialsBaseIndex) || 0,
      materialsCurrentIndex: Number(formData.materialsCurrentIndex) || 0,
      materialsPercent: Number(formData.materialsPercent) || 15,
      materialsEscalationAmount: calculatedValues.materialsAmt,
      totalEscalationClaimed: calculatedValues.totalClaim,
      certifiedAmount: Number(formData.certifiedAmount) || calculatedValues.totalClaim,
      status: (formData.status as any) || 'Submitted',
      paymentDate: formData.paymentDate || '',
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
      'Claim No',
      'Month',
      'Calculation Type',
      'Work Value (Rs)',
      'OB Qty (BCM)',
      'Base Diesel (Rs/L)',
      'Current Diesel (Rs/L)',
      'Difference (Rs/L)',
      'Diesel Escalation (Rs)',
      'Labour Escalation (Rs)',
      'Total Claimed (Rs)',
      'Certified (Rs)',
      'Status',
      'Remarks',
    ];

    const rows = records.map(r => [
      `"${r.claimNo}"`,
      `"${r.month}"`,
      r.calculationType,
      r.workDoneValue,
      r.obQuantity || 0,
      r.baseDieselRate,
      r.currentDieselRate,
      r.dieselRateDiff,
      r.dieselEscalationAmount,
      r.labourEscalationAmount || 0,
      r.totalEscalationClaimed,
      r.certifiedAmount || 0,
      r.status,
      `"${(r.remarks || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `minems_escalation_claims_${new Date().toISOString().substring(0, 10)}.csv`);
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
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-emerald-100 text-emerald-800 rounded-xl">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
                Price Escalation (मूल्य वृद्धि / डीजल एस्केलेशन)
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                  {records.length} Claims
                </span>
              </h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Coal India / Mining Contract price escalation on Diesel, Labour (CPI) & Materials (WPI)
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Guide Explainer Button */}
          <button
            onClick={() => setIsGuideOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition shadow-2xs"
            title="Learn how Escalation is calculated"
          >
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>एस्केलेशन कैसे निकलता है? (Guide)</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold transition shadow-2xs"
            title="Download CSV"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Escalation Claim (दावा जोड़ें)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Claimed (कुल दावा)</span>
            <span className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-slate-900">{formatCurrency(summary.totalClaimed)}</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Based on monthly diesel & index variance
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Certified / Passed (पास राशि)</span>
            <span className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-blue-700">{formatCurrency(summary.totalCertified)}</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Passed by Client Finance / CGM Office
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Received (भुगतान प्राप्त)</span>
            <span className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-amber-800">{formatCurrency(summary.totalReceived)}</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Credited directly to company account
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Realization</span>
            <span className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <FileText className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-purple-900">{formatCurrency(summary.pending)}</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Awaiting treasury / headquarter release
            </div>
          </div>
        </div>
      </div>

      {/* Quick Explainer Bar (Always Visible Mini-Banner) */}
      <div className="bg-linear-to-r from-emerald-500/10 via-blue-500/10 to-indigo-500/10 border border-emerald-200/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="p-2 bg-emerald-600 text-white rounded-xl shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <span>Quick Escalation Rule (माइनिंग एस्केलेशन का सीधा नियम):</span>
            </h4>
            <p className="text-[11px] text-slate-600 mt-0.5">
              जब निविदा (Tender) के बेस रेट से डीजल की कीमत बढ़ती है, तो ठेकेदार को हर BCM या टन पर अंतर का एस्केलेशन मिलता है:
              <b className="text-emerald-900 ml-1 font-mono">मात्रा (BCM) × डीज़ल नॉर्म (0.85) × (वर्तमान दर - बेस दर)</b>
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsGuideOpen(true)}
          className="shrink-0 text-xs font-extrabold text-emerald-800 hover:text-emerald-900 flex items-center gap-1 hover:underline"
        >
          <span>विस्तार से समझें</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search claim no, month, remarks..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs text-slate-500 font-bold whitespace-nowrap">Status:</span>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="Draft">Draft</option>
            <option value="Submitted">Submitted (जमा किया)</option>
            <option value="Certified">Certified (पास)</option>
            <option value="Paid">Paid (भुगतान प्राप्त)</option>
          </select>
        </div>
      </div>

      {/* Claims Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">Claim No & Month</th>
                <th className="py-3 px-4">Work Done Quantity</th>
                <th className="py-3 px-4 text-center">Base vs Current Diesel</th>
                <th className="py-3 px-4 text-center">Difference (₹/L)</th>
                <th className="py-3 px-4 text-right">Diesel Escalation</th>
                <th className="py-3 px-4 text-right">Total Claimed</th>
                <th className="py-3 px-4 text-right">Certified Amount</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <TrendingUp className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-sm">No Escalation Claims Logged</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Click "New Escalation Claim" to calculate & record monthly price variation.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map(r => {
                  const statusColors: Record<string, string> = {
                    Draft: 'bg-slate-100 text-slate-700 border-slate-200',
                    Submitted: 'bg-amber-50 text-amber-700 border-amber-200',
                    Certified: 'bg-blue-50 text-blue-700 border-blue-200',
                    Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                  };

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition group">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{r.claimNo}</div>
                        <div className="text-[10px] text-slate-400">{r.month}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[11px] text-slate-800 font-mono">
                          {r.obQuantity ? <span>OB: <b>{formatNumber(r.obQuantity)}</b> BCM</span> : null}
                          {r.coalQuantity ? <span className="ml-2">Coal: <b>{formatNumber(r.coalQuantity)}</b> Te</span> : null}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Gross Work: {formatCurrency(r.workDoneValue)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center font-mono">
                        <span className="text-slate-500">₹{r.baseDieselRate.toFixed(2)}</span>
                        <span className="text-slate-300 mx-1">→</span>
                        <span className="font-bold text-slate-900">₹{r.currentDieselRate.toFixed(2)}</span>
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-emerald-700">
                        +₹{r.dieselRateDiff.toFixed(2)} /L
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 font-mono">
                        {formatCurrency(r.dieselEscalationAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-emerald-700 font-mono">
                        {formatCurrency(r.totalEscalationClaimed)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-blue-700 font-mono">
                        {r.certifiedAmount ? formatCurrency(r.certifiedAmount) : '—'}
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
                            title="View Calculation Slip"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(r)}
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete escalation claim ${r.claimNo}?`)) {
                                onDeleteRecord(r.id);
                              }
                            }}
                            className="p-1.5 text-rose-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                            title="Delete"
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

      {/* Add / Edit Escalation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl my-8 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    {editingRecord ? 'Edit Escalation Claim' : 'Escalation Calculator & Claim (मूल्य वृद्धि गणना)'}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Calculate diesel & indices escalation for the billing month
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

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto custom-scrollbar">
              {/* Method Toggle */}
              <div className="p-3 bg-slate-100 rounded-2xl flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setCalcType('DIESEL_FACTOR')}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition ${
                    calcType === 'DIESEL_FACTOR'
                      ? 'bg-white text-emerald-800 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Method 1: Direct Diesel Factor (सरल तरीका)
                </button>
                <button
                  type="button"
                  onClick={() => setCalcType('CIL_STANDARD_FORMULA')}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition ${
                    calcType === 'CIL_STANDARD_FORMULA'
                      ? 'bg-white text-emerald-800 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Method 2: CIL Standard Formula (क्लॉज 37)
                </button>
              </div>

              {/* Claim No & Month */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Claim Ref No. <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ESC-2026-08"
                    value={formData.claimNo}
                    onChange={e => setFormData({ ...formData, claimNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Month / Period</label>
                  <input
                    type="text"
                    placeholder="e.g. August 2026"
                    value={formData.month}
                    onChange={e => setFormData({ ...formData, month: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Gross Work Done (₹)</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 40000000"
                    value={formData.workDoneValue || ''}
                    onChange={e => setFormData({ ...formData, workDoneValue: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Diesel Rates */}
              <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-200/80 space-y-3">
                <span className="text-xs font-black text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Fuel className="w-4 h-4 text-amber-700" />
                  <span>Diesel Price Variance (डीजल दर अंतर)</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Base Diesel Rate (₹/L)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 88.50"
                      value={formData.baseDieselRate || ''}
                      onChange={e => setFormData({ ...formData, baseDieselRate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold font-mono"
                    />
                    <span className="text-[10px] text-slate-500">निविदा के समय की बेस दर</span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Current Diesel Rate (₹/L)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 95.80"
                      value={formData.currentDieselRate || ''}
                      onChange={e => setFormData({ ...formData, currentDieselRate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold font-mono text-emerald-800"
                    />
                    <span className="text-[10px] text-slate-500">बिलिंग माह की औसत दर</span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Price Increase (अंतर)
                    </label>
                    <div className="px-3 py-1.5 bg-white rounded-xl border border-amber-300 text-xs font-black text-amber-900 font-mono">
                      +₹{calculatedValues.diffD.toFixed(2)} /L
                    </div>
                    <span className="text-[10px] text-slate-500">प्रति लीटर मूल्य वृद्धि</span>
                  </div>
                </div>

                {calcType === 'DIESEL_FACTOR' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        OB Quantity (BCM)
                      </label>
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 200000"
                        value={formData.obQuantity || ''}
                        onChange={e => setFormData({ ...formData, obQuantity: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Diesel Norm (Ltr / BCM)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="e.g. 0.85"
                        value={formData.dieselNorm || ''}
                        onChange={e => setFormData({ ...formData, dieselNorm: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold font-mono"
                      />
                      <span className="text-[10px] text-slate-500">Contractual norm (usually 0.85 to 1.10 L/BCM)</span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Diesel Component in Contract (Pd %)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 30"
                      value={formData.dieselPercent || ''}
                      onChange={e => setFormData({ ...formData, dieselPercent: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                    />
                    <span className="text-[10px] text-slate-500">Generally 25% - 35% in mining contracts</span>
                  </div>
                )}
              </div>

              {/* Formula & Live Preview Card */}
              <div className="p-4 bg-slate-900 text-white rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Calculation Live Preview (गणना का विवरण):</span>
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    +₹{calculatedValues.ratePerUnit}/BCM
                  </span>
                </div>

                <div className="p-3 bg-slate-800 rounded-xl font-mono text-[11px] space-y-1 text-slate-300">
                  {calcType === 'DIESEL_FACTOR' ? (
                    <>
                      <div>1. Rate Difference = ₹{formData.currentDieselRate} - ₹{formData.baseDieselRate} = +₹{calculatedValues.diffD.toFixed(2)}/L</div>
                      <div>2. Escalation Rate = {formData.dieselNorm} L/BCM × ₹{calculatedValues.diffD.toFixed(2)} = ₹{calculatedValues.ratePerUnit}/BCM</div>
                      <div className="text-emerald-300 font-bold">
                        3. Total Diesel Escalation = {formatNumber(formData.obQuantity || 0)} BCM × ₹{calculatedValues.ratePerUnit} = {formatCurrency(calculatedValues.dieselAmt)}
                      </div>
                    </>
                  ) : (
                    <>
                      <div>1. Work Value = {formatCurrency(formData.workDoneValue || 0)}</div>
                      <div>2. Diesel Factor = {formData.dieselPercent}% × ({calculatedValues.diffD.toFixed(2)} ÷ {formData.baseDieselRate})</div>
                      <div className="text-emerald-300 font-bold">
                        3. Diesel Escalation Amount = {formatCurrency(calculatedValues.dieselAmt)}
                      </div>
                    </>
                  )}
                </div>

                <div className="border-t border-slate-800 pt-2 flex items-center justify-between text-sm">
                  <span className="font-extrabold text-white">Total Escalation Claim (कुल दावा):</span>
                  <span className="text-base font-black text-emerald-400 font-mono">
                    {formatCurrency(calculatedValues.totalClaim)}
                  </span>
                </div>
              </div>

              {/* Status and Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Submitted">Submitted (जमा किया)</option>
                    <option value="Certified">Certified / Passed (पास)</option>
                    <option value="Paid">Paid (भुगतान प्राप्त)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Passed / Certified (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.certifiedAmount || calculatedValues.totalClaim}
                    onChange={e => setFormData({ ...formData, certifiedAmount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  placeholder="e.g. As per Clause 37 price variation. Current rate certified by IOCL depot bill."
                  value={formData.remarks}
                  onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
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
                  className="flex items-center space-x-1 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingRecord ? 'Update Claim' : 'Save Claim (सेव करें)'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Educational Guide Modal: "एस्केलेशन कैसे निकलता है?" */}
      {isGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl my-8 overflow-hidden">
            <div className="px-6 py-4 bg-linear-to-r from-slate-900 to-indigo-950 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <BookOpen className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="font-black text-sm">एस्केलेशन (मूल्य वृद्धि) कैसे निकाला जाता है? - संपूर्ण गाइड</h3>
                  <p className="text-[11px] text-slate-400">Step-by-Step Mining Escalation Guide in Hindi & English</p>
                </div>
              </div>
              <button
                onClick={() => setIsGuideOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-xl transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs text-slate-700 max-h-[80vh] overflow-y-auto custom-scrollbar">
              {/* Point 1 */}
              <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-2xl space-y-2">
                <h4 className="font-black text-indigo-950 text-sm flex items-center gap-2">
                  <span className="w-5 h-5 bg-indigo-600 text-white rounded-full flex items-center justify-center text-xs">1</span>
                  <span>एस्केलेशन क्या होता है और क्यों मिलता है?</span>
                </h4>
                <p className="leading-relaxed text-slate-700">
                  माइनिंग (WCL, SECL, CIL) या सिविल प्रोजेक्ट्स कई महीनों या वर्षों तक चलते हैं। जब टेंडर भरते समय डीजल या लेबर की दर कुछ और थी, और बाद में डीजल महंगा हो जाता है, तो सरकारी अनुबंध (Contract Clause 37) के अनुसार विभाग ठेकेदार को बढ़ी हुई दर का भुगतान करता है। इसे ही <b>Price Escalation (मूल्य वृद्धि)</b> कहा जाता है।
                </p>
              </div>

              {/* Point 2 */}
              <div className="p-4 bg-emerald-50/60 border border-emerald-100 rounded-2xl space-y-2">
                <h4 className="font-black text-emerald-950 text-sm flex items-center gap-2">
                  <span className="w-5 h-5 bg-emerald-600 text-white rounded-full flex items-center justify-center text-xs">2</span>
                  <span>तरीका 1: डीजल नॉर्म फॉर्मूला (सबसे आसान और प्रचलित)</span>
                </h4>
                <p className="leading-relaxed text-slate-700">
                  माइनिंग में सबसे मुख्य लागत डीजल की होती है। ठेके में प्रति BCM या प्रति टन डीजल का एक निश्चित नॉर्म तय होता है (जैसे 0.85 लीटर/BCM)।
                </p>
                <div className="p-3 bg-white border border-emerald-200 rounded-xl font-mono text-[11px] text-emerald-900 space-y-1">
                  <div><b>प्रति BCM एस्केलेशन दर</b> = डीज़ल नॉर्म (Ltr/BCM) × (वर्तमान डीजल दर - बेस डीजल दर)</div>
                  <div><b>कुल एस्केलेशन (₹)</b> = माह का कुल OB (BCM) × प्रति BCM एस्केलेशन दर</div>
                </div>
                <div className="text-[11px] text-slate-600">
                  <b>उदाहरण:</b> अगर बेस डीजल दर ₹88.50 थी, और इस महीने डीजल ₹95.80 हो गया (अंतर = ₹7.30)।<br />
                  तो 0.85 × ₹7.30 = <b>₹6.205 प्रति BCM</b> का एस्केलेशन मिलेगा!<br />
                  यदि 2,00,000 BCM मिट्टी उठाई, तो 2,00,000 × ₹6.205 = <b>₹12,41,000/-</b> का एस्केलेशन बिल बनेगा।
                </div>
              </div>

              {/* Point 3 */}
              <div className="p-4 bg-amber-50/60 border border-amber-100 rounded-2xl space-y-2">
                <h4 className="font-black text-amber-950 text-sm flex items-center gap-2">
                  <span className="w-5 h-5 bg-amber-600 text-white rounded-full flex items-center justify-center text-xs">3</span>
                  <span>तरीका 2: कोल इंडिया स्टैंडर्ड फॉर्मूला (CIL Clause 37)</span>
                </h4>
                <p className="leading-relaxed text-slate-700">
                  कोल इंडिया के मानक टेंडर में बिल राशि के प्रतिशत के आधार पर एस्केलेशन निकाला जाता है:
                </p>
                <div className="p-3 bg-white border border-amber-200 rounded-xl font-mono text-[11px] text-amber-900 space-y-1.5">
                  <div><b>डीजल एस्केलेशन ($V_d$):</b> Work Value × ($P_d$ ÷ 100) × (($D_1$ - $D_0$) ÷ $D_0$)</div>
                  <div><b>लेबर एस्केलेशन ($V_l$):</b> Work Value × ($P_l$ ÷ 100) × (($L_1$ - $L_0$) ÷ $L_0$)</div>
                </div>
                <ul className="list-disc pl-5 text-[11px] space-y-0.5 text-slate-600">
                  <li>$D_0$ = बेस डेट पर IOCL डीजल दर | $D_1$ = बिलिंग माह की औसत डीजल दर</li>
                  <li>$P_d$ = अनुबंध में डीजल का प्रतिशत (आमतौर पर 30% या 35%)</li>
                  <li>$L_0, L_1$ = उपभोक्ता मूल्य सूचकांक (Consumer Price Index - CPI)</li>
                </ul>
              </div>

              {/* Tip */}
              <div className="p-4 bg-slate-900 text-white rounded-2xl flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs">आप कभी भी हमारे कैलकुलेटर से सीधे गणना कर सकते हैं!</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    केवल वर्तमान डीजल दर और मात्रा डालें — कैलकुलेटर अपने आप पूरा बिल तैयार कर देता है।
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsGuideOpen(false);
                    handleOpenAdd();
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shrink-0 ml-3"
                >
                  अभी कैलकुलेट करें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Calculation Slip Modal */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg my-8 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="font-black text-sm">Escalation Claim Slip ({viewingRecord.claimNo})</h3>
                  <p className="text-[11px] text-slate-400">{viewingRecord.month}</p>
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

            <div className="p-6 space-y-4 text-xs text-slate-800">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 font-mono">
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase">Base Diesel Rate</span>
                  <b>₹{viewingRecord.baseDieselRate.toFixed(2)}/L</b>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase">Billing Month Rate</span>
                  <b>₹{viewingRecord.currentDieselRate.toFixed(2)}/L</b>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase">Price Increase</span>
                  <b className="text-emerald-700">+₹{viewingRecord.dieselRateDiff.toFixed(2)}/L</b>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase">OB Quantity</span>
                  <b>{formatNumber(viewingRecord.obQuantity || 0)} BCM</b>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <div className="flex justify-between font-medium">
                  <span>Diesel Component Claim:</span>
                  <span className="font-bold font-mono">{formatCurrency(viewingRecord.dieselEscalationAmount)}</span>
                </div>
                {viewingRecord.labourEscalationAmount ? (
                  <div className="flex justify-between font-medium">
                    <span>Labour (CPI) Escalation:</span>
                    <span className="font-bold font-mono">{formatCurrency(viewingRecord.labourEscalationAmount)}</span>
                  </div>
                ) : null}
                <div className="border-t border-slate-200 pt-2 flex justify-between font-black text-sm text-emerald-800">
                  <span>Total Escalation Claimed:</span>
                  <span className="font-mono">{formatCurrency(viewingRecord.totalEscalationClaimed)}</span>
                </div>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-blue-600 font-bold block uppercase">Certified / Passed Amount:</span>
                  <span className="text-sm font-black text-blue-900 font-mono">
                    {formatCurrency(viewingRecord.certifiedAmount || viewingRecord.totalEscalationClaimed)}
                  </span>
                </div>
                <span className="px-2.5 py-1 bg-white text-blue-700 rounded-lg text-xs font-bold border border-blue-200">
                  Status: {viewingRecord.status}
                </span>
              </div>

              {viewingRecord.remarks && (
                <div className="text-slate-600 text-[11px] p-2.5 bg-slate-50 rounded-xl border border-slate-200">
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

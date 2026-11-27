import React, { useState, useMemo } from 'react';
import {
  Fuel,
  TrendingDown,
  TrendingUp,
  Plus,
  Printer,
  Download,
  Calendar,
  Layers,
  Flame,
  Check,
  X,
  FileSpreadsheet,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  RefreshCw,
  Edit2,
  Trash2
} from 'lucide-react';
import { 
  DieselReconciliationRecord,
  CoalProduction,
  OverburdenRemoval,
  DieselConsumption,
  DieselPurchase
} from '../types';

interface ReconciliationViewProps {
  records: DieselReconciliationRecord[];
  onAddRecord: (record: DieselReconciliationRecord) => void;
  onUpdateRecord: (record: DieselReconciliationRecord) => void;
  onDeleteRecord: (id: string) => void;
  coalProduction?: CoalProduction[];
  overburdenRemovals?: OverburdenRemoval[];
  dieselConsumptions?: DieselConsumption[];
  dieselPurchases?: DieselPurchase[];
  activeProjectName?: string;
}

export default function ReconciliationView({
  records = [],
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  coalProduction = [],
  overburdenRemovals = [],
  dieselConsumptions = [],
  dieselPurchases = [],
  activeProjectName = 'Current Mining Tender'
}: ReconciliationViewProps) {
  const [selectedRecord, setSelectedRecord] = useState<DieselReconciliationRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DieselReconciliationRecord | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'savings' | 'recovery'>('all');

  // Form State
  const [formData, setFormData] = useState<Partial<DieselReconciliationRecord>>({
    statementNo: `HSD-REC-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
    month: new Date().toLocaleString('default', { month: 'long', year: 'numeric' }),
    periodFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    periodTo: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0],
    projectName: activeProjectName,
    obQuantity: 0,
    obNorm: 0.85,
    obAdmissibleDiesel: 0,
    coalQuantity: 0,
    coalNorm: 0.40,
    coalAdmissibleDiesel: 0,
    leadQuantity: 1.5,
    leadNorm: 0.05,
    leadAdmissibleDiesel: 0,
    totalAdmissibleDiesel: 0,
    actualDieselIssued: 0,
    varianceLiters: 0,
    dieselRate: 95.50,
    recoveryOrSavingAmount: 0,
    status: 'Savings',
    certifiedBy: 'Colliery Engineer (E&M)',
    remarks: '',
  });

  // Auto-fetch data from actual logs for the selected date range
  const handleAutoFillFromLogs = () => {
    const from = formData.periodFrom || '';
    const to = formData.periodTo || '';

    // Filter OB
    const obTotal = overburdenRemovals
      .filter(o => o.date >= from && o.date <= to)
      .reduce((sum, o) => sum + ((o as any).quantity || o.tripCount || 0), 0);

    // Filter Coal
    const coalTotal = coalProduction
      .filter(c => c.date >= from && c.date <= to)
      .reduce((sum, c) => sum + (c.quantity || 0), 0);

    // Filter Diesel issued/consumed
    const dieselTotal = dieselConsumptions
      .filter(d => d.date >= from && d.date <= to)
      .reduce((sum, d) => sum + (d.quantity || 0), 0);

    const obQty = obTotal > 0 ? obTotal : (formData.obQuantity || 180000);
    const coalQty = coalTotal > 0 ? coalTotal : (formData.coalQuantity || 45000);
    const actualDiesel = dieselTotal > 0 ? dieselTotal : (formData.actualDieselIssued || 175000);

    calculateReconciliation({
      obQuantity: obQty,
      coalQuantity: coalQty,
      actualDieselIssued: actualDiesel,
    });
  };

  const calculateReconciliation = (overrides: Partial<DieselReconciliationRecord> = {}) => {
    const obQty = overrides.obQuantity !== undefined ? overrides.obQuantity : (formData.obQuantity || 0);
    const obNorm = overrides.obNorm !== undefined ? overrides.obNorm : (formData.obNorm || 0.85);
    const obAdm = Math.round(obQty * obNorm);

    const coalQty = overrides.coalQuantity !== undefined ? overrides.coalQuantity : (formData.coalQuantity || 0);
    const coalNorm = overrides.coalNorm !== undefined ? overrides.coalNorm : (formData.coalNorm || 0.40);
    const coalAdm = Math.round(coalQty * coalNorm);

    const leadQty = overrides.leadQuantity !== undefined ? overrides.leadQuantity : (formData.leadQuantity || 0);
    const leadNorm = overrides.leadNorm !== undefined ? overrides.leadNorm : (formData.leadNorm || 0.05);
    const leadAdm = Math.round(obQty * leadQty * leadNorm);

    const totalAdm = obAdm + coalAdm + leadAdm;
    const actual = overrides.actualDieselIssued !== undefined ? overrides.actualDieselIssued : (formData.actualDieselIssued || 0);
    const variance = totalAdm - actual; // Positive = Savings, Negative = Excess

    const rate = overrides.dieselRate !== undefined ? overrides.dieselRate : (formData.dieselRate || 95.50);
    const recAmount = Math.round(variance * rate);

    const status: DieselReconciliationRecord['status'] = variance >= 0 ? 'Savings' : 'Recovery_Applicable';

    setFormData(prev => ({
      ...prev,
      ...overrides,
      obQuantity: obQty,
      obNorm,
      obAdmissibleDiesel: obAdm,
      coalQuantity: coalQty,
      coalNorm,
      coalAdmissibleDiesel: coalAdm,
      leadQuantity: leadQty,
      leadNorm,
      leadAdmissibleDiesel: leadAdm,
      totalAdmissibleDiesel: totalAdm,
      actualDieselIssued: actual,
      varianceLiters: variance,
      dieselRate: rate,
      recoveryOrSavingAmount: recAmount,
      status,
    }));
  };

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setFormData({
      statementNo: `HSD-REC-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
      month: new Date().toLocaleString('default', { month: 'long', year: 'numeric' }),
      periodFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
      periodTo: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0],
      projectName: activeProjectName,
      obQuantity: 195000,
      obNorm: 0.85,
      obAdmissibleDiesel: 165750,
      coalQuantity: 49000,
      coalNorm: 0.40,
      coalAdmissibleDiesel: 19600,
      leadQuantity: 1.6,
      leadNorm: 0.05,
      leadAdmissibleDiesel: 15600,
      totalAdmissibleDiesel: 200950,
      actualDieselIssued: 196800,
      varianceLiters: 4150,
      dieselRate: 95.50,
      recoveryOrSavingAmount: 396325,
      status: 'Savings',
      certifiedBy: 'Colliery Engineer (E&M)',
      remarks: 'Consumption is strictly within specific fuel consumption (SDC) norms.',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rec: DieselReconciliationRecord) => {
    setEditingRecord(rec);
    setFormData({ ...rec });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.statementNo || !formData.month) return;

    if (editingRecord) {
      onUpdateRecord({
        ...editingRecord,
        ...(formData as DieselReconciliationRecord),
      });
    } else {
      const newRec: DieselReconciliationRecord = {
        ...(formData as DieselReconciliationRecord),
        id: `drec_${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      onAddRecord(newRec);
    }
    setIsModalOpen(false);
  };

  const filteredRecords = useMemo(() => {
    if (activeTab === 'savings') return records.filter(r => r.varianceLiters >= 0);
    if (activeTab === 'recovery') return records.filter(r => r.varianceLiters < 0);
    return records;
  }, [records, activeTab]);

  // Overall KPIs
  const kpis = useMemo(() => {
    const totalAdmissible = records.reduce((sum, r) => sum + (r.totalAdmissibleDiesel || 0), 0);
    const totalActual = records.reduce((sum, r) => sum + (r.actualDieselIssued || 0), 0);
    const netVariance = totalAdmissible - totalActual;
    const netSavings = records.filter(r => r.varianceLiters > 0).reduce((sum, r) => sum + r.varianceLiters, 0);
    const netExcess = records.filter(r => r.varianceLiters < 0).reduce((sum, r) => sum + Math.abs(r.varianceLiters), 0);
    return { totalAdmissible, totalActual, netVariance, netSavings, netExcess };
  }, [records]);

  // Export to CSV
  const handleExportCSV = () => {
    let csv = ['Statement No,Month,Period From,Period To,OB Qty (BCM),Coal Qty (MT),Admissible (Ltr),Actual Issued (Ltr),Variance (Ltr),Rate (Rs),Net Saving/Recovery (Rs),Status,Remarks'];
    records.forEach(r => {
      csv.push([
        `"${r.statementNo}"`,
        `"${r.month}"`,
        r.periodFrom,
        r.periodTo,
        r.obQuantity,
        r.coalQuantity,
        r.totalAdmissibleDiesel,
        r.actualDieselIssued,
        r.varianceLiters,
        r.dieselRate,
        r.recoveryOrSavingAmount,
        r.status,
        `"${r.remarks || ''}"`
      ].join(','));
    });
    const blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Diesel_Reconciliation_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
              <Fuel className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Diesel Reconciliation (विभागीय डीजल समाधान)
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {activeProjectName} — Specific Diesel Consumption (SDC) Norm vs Actual Consumption Analysis
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2.5 print:hidden">
          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="flex items-center space-x-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New HSD Reconciliation (नया समाधान)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-slate-400">Total Admissible HSD (स्वीकार्य)</span>
          <h3 className="text-2xl font-black text-slate-900 font-mono mt-1">
            {kpis.totalAdmissible.toLocaleString('en-IN')} <span className="text-xs font-bold text-slate-500 font-sans">Ltr</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            Based on tender SDC norms (OB & Coal)
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-slate-400">Actual Issued / Drawn (वास्तविक)</span>
          <h3 className="text-2xl font-black text-slate-900 font-mono mt-1">
            {kpis.totalActual.toLocaleString('en-IN')} <span className="text-xs font-bold text-slate-500 font-sans">Ltr</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            Departmental fuel drawn for contract
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-emerald-600">Net Diesel Savings (कुल बचत)</span>
          <h3 className="text-2xl font-black text-emerald-600 font-mono mt-1 flex items-center space-x-1">
            <TrendingDown className="w-5 h-5 text-emerald-600" />
            <span>{kpis.netSavings.toLocaleString('en-IN')}</span>
            <span className="text-xs font-bold text-emerald-700 font-sans">Ltr</span>
          </h3>
          <p className="text-[11px] text-emerald-600/90 mt-1 font-medium">
            Tender limit se kam khapat (No Penalty)
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-rose-600">Net Excess / Recovery (अतिरिक्त खपत)</span>
          <h3 className="text-2xl font-black text-rose-600 font-mono mt-1 flex items-center space-x-1">
            <TrendingUp className="w-5 h-5 text-rose-600" />
            <span>{kpis.netExcess.toLocaleString('en-IN')}</span>
            <span className="text-xs font-bold text-rose-700 font-sans">Ltr</span>
          </h3>
          <p className="text-[11px] text-rose-600/90 mt-1 font-medium">
            Over-consumption subject to recovery
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          All Statements ({records.length})
        </button>
        <button
          onClick={() => setActiveTab('savings')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'savings' ? 'bg-emerald-600 text-white' : 'text-emerald-700 hover:bg-emerald-50'
          }`}
        >
          Savings Achieved ({records.filter(r => r.varianceLiters >= 0).length})
        </button>
        <button
          onClick={() => setActiveTab('recovery')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'recovery' ? 'bg-rose-600 text-white' : 'text-rose-700 hover:bg-rose-50'
          }`}
        >
          Recovery / Excess ({records.filter(r => r.varianceLiters < 0).length})
        </button>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black tracking-wider uppercase text-[10px]">
                <th className="py-3 px-4">Statement / Month</th>
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4 text-right">OB Volume (BCM)</th>
                <th className="py-3 px-4 text-right">Coal (Tonnes)</th>
                <th className="py-3 px-4 text-right">Admissible HSD</th>
                <th className="py-3 px-4 text-right">Actual Issued</th>
                <th className="py-3 px-4 text-right">Variance (Ltr)</th>
                <th className="py-3 px-4 text-right">Saving / Recovery (₹)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400 font-medium">
                    No diesel reconciliation records found for this category. Click &quot;New HSD Reconciliation&quot; to create one.
                  </td>
                </tr>
              ) : (
                filteredRecords.map(r => {
                  const isSavings = r.varianceLiters >= 0;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-900">{r.statementNo}</span>
                        <p className="text-[10px] text-slate-500">{r.month}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                        {r.periodFrom} to {r.periodTo}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold">
                        {r.obQuantity.toLocaleString('en-IN')}
                        <span className="text-[10px] text-slate-400 block">@ {r.obNorm} L</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold">
                        {r.coalQuantity.toLocaleString('en-IN')}
                        <span className="text-[10px] text-slate-400 block">@ {r.coalNorm} L</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-extrabold text-slate-900">
                        {r.totalAdmissibleDiesel.toLocaleString('en-IN')} L
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">
                        {r.actualDieselIssued.toLocaleString('en-IN')} L
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono font-black ${
                        isSavings ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {isSavings ? `+${r.varianceLiters.toLocaleString('en-IN')}` : r.varianceLiters.toLocaleString('en-IN')} L
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono font-black ${
                        isSavings ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        ₹{Math.abs(r.recoveryOrSavingAmount).toLocaleString('en-IN')}
                        <span className="text-[9px] block uppercase tracking-wider font-bold">
                          {isSavings ? 'Savings' : 'Recovery'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black inline-block ${
                          isSavings
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {isSavings ? 'Savings' : 'Excess / Recovery'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center print:hidden">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            onClick={() => setSelectedRecord(r)}
                            className="p-1.5 hover:bg-slate-100 text-indigo-600 rounded-lg transition"
                            title="View Formal Certificate & Print"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(r)}
                            className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete statement ${r.statementNo}?`)) {
                                onDeleteRecord(r.id);
                              }
                            }}
                            className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition"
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

      {/* Formal Certificate View Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between print:hidden">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-amber-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">
                  Official HSD Reconciliation Certificate (विभागीय डीजल समाधान पत्र)
                </h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Certificate</span>
                </button>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Document Area */}
            <div className="p-8 overflow-y-auto space-y-6 text-slate-900 font-sans">
              <div className="text-center border-b pb-4 border-slate-300">
                <h2 className="text-lg font-black tracking-tight uppercase">MONTHLY HSD DIESEL RECONCILIATION STATEMENT</h2>
                <p className="text-xs text-slate-600 mt-1 font-semibold">{selectedRecord.projectName || activeProjectName}</p>
                <p className="text-[11px] text-slate-500">Statement Reference: <span className="font-mono font-bold text-slate-800">{selectedRecord.statementNo}</span> | Billing Month: <span className="font-bold text-slate-800">{selectedRecord.month}</span></p>
                <p className="text-[11px] text-slate-500">Reconciliation Period: {selectedRecord.periodFrom} to {selectedRecord.periodTo}</p>
              </div>

              {/* Table of SDC Calculations */}
              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-black text-slate-800">
                      <th className="py-2.5 px-3 text-left">Item Description</th>
                      <th className="py-2.5 px-3 text-right">Measured Quantity</th>
                      <th className="py-2.5 px-3 text-right">Tender SDC Norm</th>
                      <th className="py-2.5 px-3 text-right">Admissible Diesel (Ltrs)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-2.5 px-3 font-semibold">1. Overburden (OB) Removal</td>
                      <td className="py-2.5 px-3 text-right font-mono">{selectedRecord.obQuantity.toLocaleString('en-IN')} BCM</td>
                      <td className="py-2.5 px-3 text-right font-mono">{selectedRecord.obNorm} Ltr/BCM</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">{selectedRecord.obAdmissibleDiesel.toLocaleString('en-IN')} L</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-semibold">2. Coal Extraction & Transport</td>
                      <td className="py-2.5 px-3 text-right font-mono">{selectedRecord.coalQuantity.toLocaleString('en-IN')} Tonnes</td>
                      <td className="py-2.5 px-3 text-right font-mono">{selectedRecord.coalNorm} Ltr/Te</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">{selectedRecord.coalAdmissibleDiesel.toLocaleString('en-IN')} L</td>
                    </tr>
                    {selectedRecord.leadAdmissibleDiesel ? (
                      <tr>
                        <td className="py-2.5 px-3 font-semibold">3. Additional Lead Allowance ({selectedRecord.leadQuantity || 0} km)</td>
                        <td className="py-2.5 px-3 text-right font-mono">{selectedRecord.obQuantity.toLocaleString('en-IN')} BCM-km</td>
                        <td className="py-2.5 px-3 text-right font-mono">{selectedRecord.leadNorm} L/BCM/km</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">{selectedRecord.leadAdmissibleDiesel.toLocaleString('en-IN')} L</td>
                      </tr>
                    ) : null}
                    <tr className="bg-slate-50 font-black border-t-2 border-slate-300">
                      <td colSpan={3} className="py-2.5 px-3 text-right uppercase tracking-wider text-[11px]">Total Admissible Specific Diesel (A):</td>
                      <td className="py-2.5 px-3 text-right font-mono text-sm">{selectedRecord.totalAdmissibleDiesel.toLocaleString('en-IN')} Ltrs</td>
                    </tr>
                    <tr className="bg-slate-50 font-black">
                      <td colSpan={3} className="py-2.5 px-3 text-right uppercase tracking-wider text-[11px]">Actual Departmental Diesel Issued / Consumed (B):</td>
                      <td className="py-2.5 px-3 text-right font-mono text-sm text-slate-800">{selectedRecord.actualDieselIssued.toLocaleString('en-IN')} Ltrs</td>
                    </tr>
                    <tr className={`font-black text-sm ${
                      selectedRecord.varianceLiters >= 0 ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'
                    }`}>
                      <td colSpan={3} className="py-3 px-3 text-right uppercase tracking-wider">
                        {selectedRecord.varianceLiters >= 0 ? 'NET FUEL SAVINGS (A - B):' : 'EXCESS CONSUMPTION / RECOVERY (A - B):'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        {selectedRecord.varianceLiters >= 0 ? `+${selectedRecord.varianceLiters.toLocaleString('en-IN')}` : selectedRecord.varianceLiters.toLocaleString('en-IN')} Ltrs
                        <span className="block text-xs font-sans mt-0.5">
                          (@ ₹{selectedRecord.dieselRate}/Ltr = ₹{Math.abs(selectedRecord.recoveryOrSavingAmount).toLocaleString('en-IN')})
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {selectedRecord.remarks && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                  <strong>Site Observation / Remarks:</strong> {selectedRecord.remarks}
                </div>
              )}

              {/* Signatures */}
              <div className="pt-12 grid grid-cols-3 gap-8 text-center text-xs font-bold text-slate-700">
                <div className="border-t border-slate-400 pt-2">
                  <p>Site Surveyor / Engineer</p>
                  <p className="text-[10px] text-slate-400 font-normal">Contractor Representative</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p>{selectedRecord.certifiedBy || 'Colliery Engineer (E&M)'}</p>
                  <p className="text-[10px] text-slate-400 font-normal">Colliery / Client Incharge</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p>Mine Manager / EIC</p>
                  <p className="text-[10px] text-slate-400 font-normal">Area General Manager Office</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Fuel className="w-5 h-5 text-amber-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">
                  {editingRecord ? 'Edit HSD Reconciliation Statement' : 'Create New HSD Reconciliation (विभागीय डीजल समाधान)'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between bg-amber-50/70 p-3 rounded-xl border border-amber-200/60">
                <span className="text-xs text-amber-900 font-bold flex items-center space-x-1.5">
                  <RefreshCw className="w-4 h-4 text-amber-700" />
                  <span>Auto-fill from active project logs (दिनांक के अनुसार ऑटो भरें)</span>
                </span>
                <button
                  type="button"
                  onClick={handleAutoFillFromLogs}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                >
                  Fetch From Data
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Statement No</label>
                  <input
                    type="text"
                    required
                    value={formData.statementNo || ''}
                    onChange={e => setFormData({ ...formData, statementNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Month</label>
                  <input
                    type="text"
                    required
                    value={formData.month || ''}
                    onChange={e => setFormData({ ...formData, month: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Diesel Rate (₹/Ltr)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formData.dieselRate || 0}
                    onChange={e => calculateReconciliation({ dieselRate: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Period From</label>
                  <input
                    type="date"
                    required
                    value={formData.periodFrom || ''}
                    onChange={e => setFormData({ ...formData, periodFrom: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Period To</label>
                  <input
                    type="date"
                    required
                    value={formData.periodTo || ''}
                    onChange={e => setFormData({ ...formData, periodTo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* OB Section */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <span className="text-xs font-black text-slate-800 flex items-center space-x-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Overburden (OB) Removal & SDC Norm</span>
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">OB Quantity (BCM)</label>
                    <input
                      type="number"
                      required
                      value={formData.obQuantity || 0}
                      onChange={e => calculateReconciliation({ obQuantity: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">OB Norm (Ltr/BCM)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formData.obNorm || 0.85}
                      onChange={e => calculateReconciliation({ obNorm: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Admissible OB Diesel</label>
                    <div className="px-2.5 py-1.5 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-lg text-xs font-mono font-black">
                      {(formData.obAdmissibleDiesel || 0).toLocaleString('en-IN')} L
                    </div>
                  </div>
                </div>
              </div>

              {/* Coal Section */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <span className="text-xs font-black text-slate-800 flex items-center space-x-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-600" />
                  <span>Coal Extraction & SDC Norm</span>
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Coal Quantity (Tonnes)</label>
                    <input
                      type="number"
                      required
                      value={formData.coalQuantity || 0}
                      onChange={e => calculateReconciliation({ coalQuantity: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Coal Norm (Ltr/Te)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formData.coalNorm || 0.40}
                      onChange={e => calculateReconciliation({ coalNorm: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Admissible Coal Diesel</label>
                    <div className="px-2.5 py-1.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs font-mono font-black">
                      {(formData.coalAdmissibleDiesel || 0).toLocaleString('en-IN')} L
                    </div>
                  </div>
                </div>
              </div>

              {/* Actual Diesel Issued */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Actual Diesel Issued / Drawn (Liters) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.actualDieselIssued || 0}
                    onChange={e => calculateReconciliation({ actualDieselIssued: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Total Admissible Diesel (Liters)
                  </label>
                  <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-black text-slate-900">
                    {(formData.totalAdmissibleDiesel || 0).toLocaleString('en-IN')} L
                  </div>
                </div>
              </div>

              {/* Live Result Highlight */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                (formData.varianceLiters || 0) >= 0
                  ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950'
                  : 'bg-rose-50/80 border-rose-300 text-rose-950'
              }`}>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    {(formData.varianceLiters || 0) >= 0 ? 'Fuel Savings Achieved (बचत)' : 'Excess Fuel Consumption (रिकवरी लागू)'}
                  </span>
                  <h4 className="text-base font-black font-mono mt-0.5">
                    {(formData.varianceLiters || 0) >= 0
                      ? `+${(formData.varianceLiters || 0).toLocaleString('en-IN')} Ltrs`
                      : `${(formData.varianceLiters || 0).toLocaleString('en-IN')} Ltrs`}
                  </h4>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-black uppercase tracking-wider">Net Amount</span>
                  <h4 className="text-base font-black font-mono mt-0.5">
                    ₹{Math.abs(formData.recoveryOrSavingAmount || 0).toLocaleString('en-IN')}
                  </h4>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks & Observations</label>
                <textarea
                  rows={2}
                  value={formData.remarks || ''}
                  onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                  placeholder="e.g. SDC verified as per clause 42 of contract agreement."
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
                  className="flex items-center space-x-1 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Statement (सेव करें)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

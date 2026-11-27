import React, { useState, useMemo } from 'react';
import {
  Gauge,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Wrench,
  TrendingUp,
  Download,
  Printer,
  Plus,
  Check,
  X,
  Edit2,
  Trash2,
  Filter,
  ShieldCheck,
  Activity,
  AlertCircle
} from 'lucide-react';
import { EquipmentUtilizationRecord, HindranceRecord } from '../types';

interface EquipmentUtilizationViewProps {
  records: EquipmentUtilizationRecord[];
  onAddRecord: (record: EquipmentUtilizationRecord) => void;
  onUpdateRecord: (record: EquipmentUtilizationRecord) => void;
  onDeleteRecord: (id: string) => void;
  hindranceRecords?: HindranceRecord[];
  activeProjectName?: string;
}

export default function EquipmentUtilizationView({
  records = [],
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  hindranceRecords = [],
  activeProjectName = 'Current Mining Tender'
}: EquipmentUtilizationViewProps) {
  const [selectedRecord, setSelectedRecord] = useState<EquipmentUtilizationRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EquipmentUtilizationRecord | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'target_achieved' | 'target_missed' | 'exempted'>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('All');

  // Form State
  const [formData, setFormData] = useState<Partial<EquipmentUtilizationRecord>>({
    reportMonth: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
    date: new Date().toISOString().split('T')[0],
    equipmentNo: 'Door-1',
    equipmentType: 'Excavator',
    calendarHours: 744,
    workingHours: 520,
    breakdownHours: 40,
    maintenanceHours: 30,
    idleMineHours: 120,
    idleContractorHours: 34,
    availableHours: 674,
    availabilityPercent: 90.59,
    utilizationPercent: 77.15,
    contractualTargetPercent: 85,
    complianceStatus: 'Target_Achieved',
    primaryHindranceTitle: '',
    remarks: 'Equipment availability maintained above 85% contractual norm.',
  });

  const calculateHours = (overrides: Partial<EquipmentUtilizationRecord>) => {
    const ch = overrides.calendarHours !== undefined ? overrides.calendarHours : (formData.calendarHours || 744);
    const wh = overrides.workingHours !== undefined ? overrides.workingHours : (formData.workingHours || 0);
    const bd = overrides.breakdownHours !== undefined ? overrides.breakdownHours : (formData.breakdownHours || 0);
    const m = overrides.maintenanceHours !== undefined ? overrides.maintenanceHours : (formData.maintenanceHours || 0);
    const im = overrides.idleMineHours !== undefined ? overrides.idleMineHours : (formData.idleMineHours || 0);
    const ic = overrides.idleContractorHours !== undefined ? overrides.idleContractorHours : (formData.idleContractorHours || 0);
    const target = overrides.contractualTargetPercent !== undefined ? overrides.contractualTargetPercent : (formData.contractualTargetPercent || 85);

    const available = Math.max(0, ch - (bd + m));
    const availPct = ch > 0 ? parseFloat(((available / ch) * 100).toFixed(2)) : 0;
    const utilPct = available > 0 ? parseFloat(((wh / available) * 100).toFixed(2)) : 0;

    let status: EquipmentUtilizationRecord['complianceStatus'] = 'Target_Achieved';
    if (availPct < target) {
      status = im > 40 ? 'Department_Exemption' : 'Target_Missed';
    }

    setFormData(prev => ({
      ...prev,
      ...overrides,
      calendarHours: ch,
      workingHours: wh,
      breakdownHours: bd,
      maintenanceHours: m,
      idleMineHours: im,
      idleContractorHours: ic,
      availableHours: available,
      availabilityPercent: availPct,
      utilizationPercent: utilPct,
      contractualTargetPercent: target,
      complianceStatus: status,
    }));
  };

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setFormData({
      reportMonth: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
      date: new Date().toISOString().split('T')[0],
      equipmentNo: 'Door-1',
      equipmentType: 'Excavator',
      calendarHours: 744,
      workingHours: 520,
      breakdownHours: 40,
      maintenanceHours: 30,
      idleMineHours: 120,
      idleContractorHours: 34,
      availableHours: 674,
      availabilityPercent: 90.59,
      utilizationPercent: 77.15,
      contractualTargetPercent: 85,
      complianceStatus: 'Target_Achieved',
      primaryHindranceTitle: '',
      remarks: 'Availability above contractual 85% norm.',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rec: EquipmentUtilizationRecord) => {
    setEditingRecord(rec);
    setFormData({ ...rec });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.equipmentNo) return;

    if (editingRecord) {
      onUpdateRecord({
        ...editingRecord,
        ...(formData as EquipmentUtilizationRecord),
      });
    } else {
      const newRec: EquipmentUtilizationRecord = {
        ...(formData as EquipmentUtilizationRecord),
        id: `util_${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      onAddRecord(newRec);
    }
    setIsModalOpen(false);
  };

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchesTab = 
        activeTab === 'all' ||
        (activeTab === 'target_achieved' && r.complianceStatus === 'Target_Achieved') ||
        (activeTab === 'target_missed' && r.complianceStatus === 'Target_Missed') ||
        (activeTab === 'exempted' && r.complianceStatus === 'Department_Exemption');

      const matchesMonth = selectedMonth === 'All' || r.reportMonth === selectedMonth;
      return matchesTab && matchesMonth;
    });
  }, [records, activeTab, selectedMonth]);

  const kpis = useMemo(() => {
    const totalWorking = records.reduce((sum, r) => sum + r.workingHours, 0);
    const totalBreakdown = records.reduce((sum, r) => sum + r.breakdownHours, 0);
    const totalIdleMine = records.reduce((sum, r) => sum + r.idleMineHours, 0);
    const avgAvailability = records.length > 0 
      ? (records.reduce((sum, r) => sum + r.availabilityPercent, 0) / records.length).toFixed(1)
      : '0.0';
    return { totalWorking, totalBreakdown, totalIdleMine, avgAvailability };
  }, [records]);

  // Export to CSV
  const handleExportCSV = () => {
    let csv = ['Equipment No,Type,Month,Calendar Hrs,Working Hrs,Breakdown Hrs,Maintenance Hrs,Idle (Mine) Hrs,Idle (Contractor) Hrs,Available Hrs,Availability %,Utilization %,Compliance Status,Hindrance Note,Remarks'];
    records.forEach(r => {
      csv.push([
        r.equipmentNo,
        r.equipmentType,
        r.reportMonth,
        r.calendarHours,
        r.workingHours,
        r.breakdownHours,
        r.maintenanceHours,
        r.idleMineHours,
        r.idleContractorHours,
        r.availableHours,
        r.availabilityPercent,
        r.utilizationPercent,
        r.complianceStatus,
        `"${r.primaryHindranceTitle || ''}"`,
        `"${r.remarks || ''}"`
      ].join(','));
    });
    const blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Equipment_Availability_Utilization_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Equipment Availability & Idle Hours (उपलब्धता एवं उपयोगिता)
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {activeProjectName} — Contractual Machine Availability (MA%), Idle Stoppages & Departmental Exemption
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
            className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Machine Log (नया मशीन लॉग)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-emerald-600">Average Availability (MA%)</span>
          <h3 className="text-2xl font-black text-emerald-700 font-mono mt-1">
            {kpis.avgAvailability}%
          </h3>
          <p className="text-[11px] text-emerald-600/90 mt-1 font-medium">
            Contractual Target Benchmark: ≥ 85%
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-slate-400">Total Operational Work (काम के घंटे)</span>
          <h3 className="text-2xl font-black text-slate-900 font-mono mt-1">
            {kpis.totalWorking.toLocaleString('en-IN')} <span className="text-xs font-bold text-slate-500 font-sans">Hrs</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            Active HMR production runtime
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-amber-600">Idle Due To Mine (विभाग कारण बंद)</span>
          <h3 className="text-2xl font-black text-amber-700 font-mono mt-1">
            {kpis.totalIdleMine.toLocaleString('en-IN')} <span className="text-xs font-bold text-amber-800 font-sans">Hrs</span>
          </h3>
          <p className="text-[11px] text-amber-700/90 mt-1 font-medium">
            Rain, blasting, no-face stoppages
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-rose-600">Total Breakdown (ब्रेकडाउन घंटे)</span>
          <h3 className="text-2xl font-black text-rose-600 font-mono mt-1">
            {kpis.totalBreakdown.toLocaleString('en-IN')} <span className="text-xs font-bold text-rose-700 font-sans">Hrs</span>
          </h3>
          <p className="text-[11px] text-rose-600/90 mt-1 font-medium">
            Mechanical / electrical repairs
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
          All Machinery ({records.length})
        </button>
        <button
          onClick={() => setActiveTab('target_achieved')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'target_achieved' ? 'bg-emerald-600 text-white' : 'text-emerald-700 hover:bg-emerald-50'
          }`}
        >
          Target Achieved (≥ 85%) ({records.filter(r => r.complianceStatus === 'Target_Achieved').length})
        </button>
        <button
          onClick={() => setActiveTab('exempted')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'exempted' ? 'bg-amber-600 text-white' : 'text-amber-700 hover:bg-amber-50'
          }`}
        >
          Dept Exemption ({records.filter(r => r.complianceStatus === 'Department_Exemption').length})
        </button>
        <button
          onClick={() => setActiveTab('target_missed')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'target_missed' ? 'bg-rose-600 text-white' : 'text-rose-700 hover:bg-rose-50'
          }`}
        >
          Under Target ({records.filter(r => r.complianceStatus === 'Target_Missed').length})
        </button>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black tracking-wider uppercase text-[10px]">
                <th className="py-3 px-4">Equipment No / Type</th>
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4 text-center">Calendar Hrs</th>
                <th className="py-3 px-4 text-center">Working (HMR)</th>
                <th className="py-3 px-4 text-center">Breakdown</th>
                <th className="py-3 px-4 text-center">Idle (Mine Stoppage)</th>
                <th className="py-3 px-4 text-right">Availability (MA%)</th>
                <th className="py-3 px-4 text-right">Utilization (MU%)</th>
                <th className="py-3 px-4 text-center">Compliance Status</th>
                <th className="py-3 px-4 text-center print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400 font-medium">
                    No machine availability records found. Click &quot;New Machine Log&quot; to add one.
                  </td>
                </tr>
              ) : (
                filteredRecords.map(r => {
                  const isAchieved = r.complianceStatus === 'Target_Achieved';
                  const isExempted = r.complianceStatus === 'Department_Exemption';

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4">
                        <span className="font-black text-slate-900">{r.equipmentNo}</span>
                        <p className="text-[10px] text-slate-500 font-semibold">{r.equipmentType}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600">
                        {r.reportMonth}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-500">
                        {r.calendarHours}h
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-extrabold text-slate-900">
                        {r.workingHours}h
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-rose-600">
                        {r.breakdownHours}h
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-amber-700">
                        {r.idleMineHours}h
                        {r.primaryHindranceTitle && (
                          <span className="block text-[9px] text-slate-400 truncate max-w-[120px]" title={r.primaryHindranceTitle}>
                            {r.primaryHindranceTitle}
                          </span>
                        )}
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono font-black text-sm ${
                        isAchieved ? 'text-emerald-700' : isExempted ? 'text-amber-700' : 'text-rose-700'
                      }`}>
                        {r.availabilityPercent}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-indigo-900">
                        {r.utilizationPercent}%
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black inline-block ${
                          isAchieved
                            ? 'bg-emerald-100 text-emerald-800'
                            : isExempted
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {isAchieved ? 'Target Met (≥85%)' : isExempted ? 'Dept Exemption' : 'Target Missed'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center print:hidden">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            onClick={() => setSelectedRecord(r)}
                            className="p-1.5 hover:bg-slate-100 text-indigo-600 rounded-lg transition"
                            title="View Formal Statement & Print"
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
                              if (confirm(`Delete record for ${r.equipmentNo}?`)) {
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

      {/* Formal Certificate Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between print:hidden">
              <div className="flex items-center space-x-2">
                <Gauge className="w-5 h-5 text-emerald-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">
                  Equipment Availability Certificate (मशीन उपलब्धता प्रमाण पत्र)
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

            <div className="p-8 overflow-y-auto space-y-6 text-slate-900 font-sans">
              <div className="text-center border-b pb-4 border-slate-300">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">CONTRACTUAL COMPLIANCE STATEMENT</span>
                <h2 className="text-lg font-black tracking-tight uppercase mt-0.5">EQUIPMENT AVAILABILITY & BREAKDOWN RECORD</h2>
                <p className="text-xs text-slate-700 font-bold">{activeProjectName}</p>
                <p className="text-[11px] text-slate-500">Machine: <span className="font-black text-slate-900">{selectedRecord.equipmentNo} ({selectedRecord.equipmentType})</span> | Month: <span className="font-bold text-slate-800">{selectedRecord.reportMonth}</span></p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total Calendar Hours:</span>
                    <span className="font-mono font-bold">{selectedRecord.calendarHours} hrs</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Actual Working Runtime (HMR):</span>
                    <span className="font-mono font-bold text-emerald-800">{selectedRecord.workingHours} hrs</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Breakdown Repair Hours:</span>
                    <span className="font-mono font-bold text-rose-700">{selectedRecord.breakdownHours} hrs</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Preventive Maintenance:</span>
                    <span className="font-mono font-bold">{selectedRecord.maintenanceHours} hrs</span>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Mine Stoppages (No-Face/Rain/Blast):</span>
                    <span className="font-mono font-bold text-amber-700">{selectedRecord.idleMineHours} hrs</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Contractor Idle Hours:</span>
                    <span className="font-mono font-bold">{selectedRecord.idleContractorHours} hrs</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total Mechanically Available Hours:</span>
                    <span className="font-mono font-bold text-slate-900">{selectedRecord.availableHours} hrs</span>
                  </div>
                  <div className="flex justify-between border-t pt-1 border-slate-200">
                    <span className="text-slate-900 font-bold">Contractual Target Availability:</span>
                    <span className="font-mono font-bold text-slate-900">≥ {selectedRecord.contractualTargetPercent}%</span>
                  </div>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border text-center ${
                selectedRecord.complianceStatus === 'Target_Achieved'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : selectedRecord.complianceStatus === 'Department_Exemption'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-rose-50 border-rose-300 text-rose-950'
              }`}>
                <span className="text-[10px] font-black uppercase tracking-wider">Calculated Machine Availability (MA%)</span>
                <h3 className="text-3xl font-black font-mono mt-1">{selectedRecord.availabilityPercent}%</h3>
                <p className="text-xs font-semibold mt-1">
                  Status: {selectedRecord.complianceStatus.replace(/_/g, ' ')}
                  {selectedRecord.primaryHindranceTitle && ` (Linked Hindrance: ${selectedRecord.primaryHindranceTitle})`}
                </p>
              </div>

              {selectedRecord.remarks && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                  <strong>Site Remarks:</strong> {selectedRecord.remarks}
                </div>
              )}

              <div className="pt-12 grid grid-cols-3 gap-8 text-center text-xs font-bold text-slate-700">
                <div className="border-t border-slate-400 pt-2">
                  <p>Workshop / Plant Incharge</p>
                  <p className="text-[10px] text-slate-400 font-normal">Contractor Representative</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p>Colliery Engineer (Excavation)</p>
                  <p className="text-[10px] text-slate-400 font-normal">WCL / Client Incharge</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p>Mine Manager / Sub-Area Manager</p>
                  <p className="text-[10px] text-slate-400 font-normal">Countersigning Authority</p>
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
                <Gauge className="w-5 h-5 text-emerald-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">
                  {editingRecord ? 'Edit Availability Record' : 'Log Machine Availability & Stoppage (उपलब्धता दर्ज करें)'}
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Equipment No.</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Door-1, D85-1"
                    value={formData.equipmentNo || ''}
                    onChange={e => setFormData({ ...formData, equipmentNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Type</label>
                  <select
                    value={formData.equipmentType || 'Excavator'}
                    onChange={e => setFormData({ ...formData, equipmentType: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  >
                    <option value="Excavator">Excavator / Shovel</option>
                    <option value="Dozer">Dozer</option>
                    <option value="Grader">Motor Grader</option>
                    <option value="Drill Machine">Drill Machine</option>
                    <option value="Tipper">Tipper / Dumper</option>
                    <option value="JCB & Loader">JCB / Loader</option>
                    <option value="Water Tanker">Water Tanker</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Reporting Month</label>
                  <input
                    type="month"
                    required
                    value={formData.reportMonth || ''}
                    onChange={e => setFormData({ ...formData, reportMonth: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Hours Grid */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <span className="text-xs font-black text-slate-800 flex items-center space-x-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Machine Hours Breakdown (घंटों का विवरण)</span>
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Calendar Hrs</label>
                    <input
                      type="number"
                      required
                      value={formData.calendarHours || 744}
                      onChange={e => calculateHours({ calendarHours: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Working Runtime (WH)</label>
                    <input
                      type="number"
                      required
                      value={formData.workingHours || 0}
                      onChange={e => calculateHours({ workingHours: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold text-emerald-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Breakdown (BD)</label>
                    <input
                      type="number"
                      required
                      value={formData.breakdownHours || 0}
                      onChange={e => calculateHours({ breakdownHours: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold text-rose-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Maintenance (M)</label>
                    <input
                      type="number"
                      value={formData.maintenanceHours || 0}
                      onChange={e => calculateHours({ maintenanceHours: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Idle (Dept / Rain / Blast)</label>
                    <input
                      type="number"
                      value={formData.idleMineHours || 0}
                      onChange={e => calculateHours({ idleMineHours: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold text-amber-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Idle (Contractor)</label>
                    <input
                      type="number"
                      value={formData.idleContractorHours || 0}
                      onChange={e => calculateHours({ idleContractorHours: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Calculated Results */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <span className="text-[10px] font-black uppercase text-emerald-800">Machine Availability (MA%)</span>
                  <h4 className="text-xl font-black font-mono text-emerald-950 mt-0.5">{formData.availabilityPercent || 0}%</h4>
                  <p className="text-[10px] text-emerald-700">Formula: (Available / Calendar) × 100</p>
                </div>
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
                  <span className="text-[10px] font-black uppercase text-indigo-800">Machine Utilization (MU%)</span>
                  <h4 className="text-xl font-black font-mono text-indigo-950 mt-0.5">{formData.utilizationPercent || 0}%</h4>
                  <p className="text-[10px] text-indigo-700">Formula: (Working / Available) × 100</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Linked Hindrance (साइट बाधा संदर्भ)</label>
                <input
                  type="text"
                  placeholder="e.g. Monsoon Pit Inundation (HN-2026-001)"
                  value={formData.primaryHindranceTitle || ''}
                  onChange={e => setFormData({ ...formData, primaryHindranceTitle: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={formData.remarks || ''}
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
                  className="flex items-center space-x-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Record (सेव करें)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

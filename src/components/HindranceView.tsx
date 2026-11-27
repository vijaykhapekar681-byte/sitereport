import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Plus,
  Search,
  Filter,
  Download,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  Trash2,
  Edit2,
  X,
  Truck,
  Check,
  Building,
  Mail,
  HelpCircle,
  Compass,
  ZapOff,
  CloudRain,
  ShieldAlert,
} from 'lucide-react';
import { HindranceRecord } from '../types';

interface HindranceViewProps {
  records: HindranceRecord[];
  onAddRecord: (record: HindranceRecord) => void;
  onUpdateRecord: (record: HindranceRecord) => void;
  onDeleteRecord: (id: string) => void;
  activeProjectName?: string;
}

const CATEGORY_LABELS: Record<string, { label: string; hindi: string; icon: any; color: string }> = {
  HEAVY_RAIN: {
    label: 'Heavy Rain / Water Logging',
    hindi: 'भारी बारिश / जलभराव',
    icon: CloudRain,
    color: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  LAND_ACQUISITION: {
    label: 'Land / Village Obstacle',
    hindi: 'भूमि विवाद / R&R रुकावट',
    icon: AlertTriangle,
    color: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  POWER_FAILURE: {
    label: 'Power Outage / Grid Failure',
    hindi: 'बिजली आपूर्ति ठप',
    icon: ZapOff,
    color: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  FACE_NOT_AVAILABLE: {
    label: 'Client Delay / Face Not Handled',
    hindi: 'विभाग द्वारा फेस न देना',
    icon: Compass,
    color: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  BLASTING_EXPLOSIVE: {
    label: 'Blasting / Explosive Delay',
    hindi: 'ब्लास्टिंग / बारूद विलंब',
    icon: ShieldAlert,
    color: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  HAUL_ROAD_BLOCK: {
    label: 'Haul Road / Bridge Blockage',
    hindi: 'खदान रास्ता अवरुद्ध',
    icon: Truck,
    color: 'bg-stone-100 text-stone-700 border-stone-300',
  },
  BREAKDOWN_CRITICAL: {
    label: 'Major Machine Breakdown',
    hindi: 'प्रमुख मशीनरी ब्रेकडाउन',
    icon: AlertCircle,
    color: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  GOVT_ADMIN_ORDER: {
    label: 'Govt / DGMS Administrative Stop',
    hindi: 'प्रशासनिक / DGMS रोक',
    icon: Building,
    color: 'bg-red-50 text-red-700 border-red-200',
  },
  FOREST_ENVIRONMENT: {
    label: 'Forest / Environmental Hold',
    hindi: 'वन एवं पर्यावरण रोक',
    icon: HelpCircle,
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  OTHER: {
    label: 'Other Obstacle',
    hindi: 'अन्य बाधा',
    icon: HelpCircle,
    color: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export default function HindranceView({
  records,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  activeProjectName,
}: HindranceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<HindranceRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<HindranceRecord | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<HindranceRecord>>({
    hindranceNo: '',
    category: 'HEAVY_RAIN',
    title: '',
    location: '',
    startDate: new Date().toISOString().substring(0, 10),
    startTime: '08:00',
    endDate: '',
    endTime: '',
    isOngoing: false,
    durationHours: 0,
    durationDays: 0,
    equipmentAffected: '',
    lossOBEstimated: 0,
    lossCoalEstimated: 0,
    estimatedFinancialLoss: 0,
    letterRefNo: '',
    letterDate: new Date().toISOString().substring(0, 10),
    reportedTo: 'Area General Manager / EIC, Mining Dept',
    status: 'Active',
    actionTaken: '',
    remarks: '',
  });

  // KPI Calculations
  const summary = useMemo(() => {
    let totalHindrances = records.length;
    let activeCount = 0;
    let resolvedCount = 0;
    let totalHoursLost = 0;
    let totalObLoss = 0;
    let totalCoalLoss = 0;
    let totalFinancialLoss = 0;

    records.forEach(r => {
      if (r.status === 'Active' || r.isOngoing) activeCount++;
      if (r.status === 'Resolved' || r.status === 'Approved_By_Client') resolvedCount++;
      totalHoursLost += r.durationHours || 0;
      totalObLoss += r.lossOBEstimated || 0;
      totalCoalLoss += r.lossCoalEstimated || 0;
      totalFinancialLoss += r.estimatedFinancialLoss || 0;
    });

    return {
      totalHindrances,
      activeCount,
      resolvedCount,
      totalHoursLost,
      totalDaysLost: (totalHoursLost / 24).toFixed(1),
      totalObLoss,
      totalCoalLoss,
      totalFinancialLoss,
    };
  }, [records]);

  // Filtered List
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        r.hindranceNo.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        (r.letterRefNo && r.letterRefNo.toLowerCase().includes(q));
      const matchesCategory = categoryFilter === 'ALL' || r.category === categoryFilter;
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [records, searchQuery, categoryFilter, statusFilter]);

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setFormData({
      hindranceNo: `HN-${new Date().getFullYear()}-${String(records.length + 1).padStart(3, '0')}`,
      category: 'HEAVY_RAIN',
      title: '',
      location: 'East Coal Face / Central OB Bench',
      startDate: new Date().toISOString().substring(0, 10),
      startTime: '08:00',
      endDate: '',
      endTime: '',
      isOngoing: true,
      durationHours: 24,
      durationDays: 1,
      equipmentAffected: '',
      lossOBEstimated: 0,
      lossCoalEstimated: 0,
      estimatedFinancialLoss: 0,
      letterRefNo: '',
      letterDate: new Date().toISOString().substring(0, 10),
      reportedTo: 'Area General Manager / EIC, Mining Dept',
      status: 'Active',
      actionTaken: '',
      remarks: '',
    });
    setIsModalOpen(true);
  };

  const handleEdit = (record: HindranceRecord) => {
    setEditingRecord(record);
    setFormData({ ...record });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.hindranceNo || !formData.title) return;

    const recordToSave: HindranceRecord = {
      id: editingRecord ? editingRecord.id : `hin_${Date.now()}`,
      hindranceNo: formData.hindranceNo || '',
      category: (formData.category as any) || 'OTHER',
      title: formData.title || '',
      location: formData.location || '',
      startDate: formData.startDate || '',
      startTime: formData.startTime || '',
      endDate: formData.isOngoing ? '' : formData.endDate || '',
      endTime: formData.isOngoing ? '' : formData.endTime || '',
      isOngoing: !!formData.isOngoing,
      durationHours: Number(formData.durationHours) || 0,
      durationDays: Number(formData.durationDays) || Math.round(((Number(formData.durationHours) || 0) / 24) * 10) / 10,
      equipmentAffected: formData.equipmentAffected || '',
      lossOBEstimated: Number(formData.lossOBEstimated) || 0,
      lossCoalEstimated: Number(formData.lossCoalEstimated) || 0,
      estimatedFinancialLoss: Number(formData.estimatedFinancialLoss) || 0,
      letterRefNo: formData.letterRefNo || '',
      letterDate: formData.letterDate || '',
      reportedTo: formData.reportedTo || '',
      status: (formData.status as any) || (formData.isOngoing ? 'Active' : 'Resolved'),
      resolvedDate: formData.resolvedDate || (formData.status === 'Resolved' ? formData.endDate : ''),
      actionTaken: formData.actionTaken || '',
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
      'Hindrance No',
      'Category',
      'Title / Description',
      'Location',
      'Start Date',
      'End Date',
      'Status',
      'Hours Lost',
      'Days Lost',
      'Equipment Affected',
      'OB Loss (BCM)',
      'Coal Loss (Te)',
      'Est Financial Loss (Rs)',
      'Letter Ref No',
      'Reported To',
      'Action Taken',
    ];

    const rows = records.map(r => [
      `"${r.hindranceNo}"`,
      r.category,
      `"${r.title.replace(/"/g, '""')}"`,
      `"${r.location.replace(/"/g, '""')}"`,
      `${r.startDate} ${r.startTime || ''}`,
      r.isOngoing ? 'Ongoing' : `${r.endDate} ${r.endTime || ''}`,
      r.status,
      r.durationHours,
      r.durationDays,
      `"${(r.equipmentAffected || '').replace(/"/g, '""')}"`,
      r.lossOBEstimated || 0,
      r.lossCoalEstimated || 0,
      r.estimatedFinancialLoss || 0,
      `"${r.letterRefNo || ''}"`,
      `"${r.reportedTo || ''}"`,
      `"${(r.actionTaken || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `minems_hindrance_register_${new Date().toISOString().substring(0, 10)}.csv`);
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
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(num);
  };

  return (
    <div className="p-4 sm:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-rose-100 text-rose-800 rounded-xl">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
                Hindrance Register (बाधा पंजी)
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold border border-rose-200">
                  {summary.activeCount} Active / {records.length} Total
                </span>
              </h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Official log of site obstacles, rain inundation, land issues & client delays for EoT & LD waiver claims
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
            <span>Export Register</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="flex items-center space-x-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Log New Hindrance (बाधा दर्ज करें)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Obstacles (चालू रुकावटें)</span>
            <span className="p-2 bg-rose-50 text-rose-600 rounded-xl">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-rose-700">{summary.activeCount} Ongoing</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              {summary.resolvedCount} Resolved / Justified
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Time Lost (प्रभावित समय)</span>
            <span className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-slate-900">{formatNumber(summary.totalHoursLost)} Hrs</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Equivalent to <b>{summary.totalDaysLost} working days</b>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Estimated Production Lost</span>
            <span className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-base font-black text-slate-900">
              OB: <span className="text-blue-700">{formatNumber(summary.totalObLoss)}</span> BCM
            </div>
            <div className="text-xs text-slate-600 font-bold mt-0.5">
              Coal: <span className="text-amber-700">{formatNumber(summary.totalCoalLoss)}</span> Te
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Est. Financial Loss</span>
            <span className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <FileText className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-purple-900">{formatCurrency(summary.totalFinancialLoss)}</div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Claimable under EoT / Standing charges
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
            placeholder="Search obstacle, location, letter ref no..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Categories ({records.length})</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label} ({v.hindi})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="Active">Active (चालू)</option>
            <option value="Resolved">Resolved (सुलझाया गया)</option>
            <option value="Approved_By_Client">Approved by Client / EIC</option>
            <option value="Disputed">Disputed</option>
          </select>
        </div>
      </div>

      {/* Hindrance Records Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">Ref No & Date</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Obstacle Description & Location</th>
                <th className="py-3 px-4 text-center">Duration</th>
                <th className="py-3 px-4">Impact / Loss Estimate</th>
                <th className="py-3 px-4">Letter Notice</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <AlertTriangle className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-sm">No Hindrance Records Found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Click "Log New Hindrance" to record site impediments.</p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map(r => {
                  const catInfo = CATEGORY_LABELS[r.category] || CATEGORY_LABELS.OTHER;
                  const Icon = catInfo.icon;

                  const statusBadges: Record<string, string> = {
                    Active: 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse',
                    Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                    Approved_By_Client: 'bg-blue-50 text-blue-700 border-blue-200',
                    Disputed: 'bg-amber-50 text-amber-700 border-amber-200',
                  };

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition group">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900">{r.hindranceNo}</div>
                        <div className="text-[10px] text-slate-400">{r.startDate} {r.startTime || ''}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold border ${catInfo.color}`}>
                          <Icon className="w-3 h-3 shrink-0" />
                          <span>{catInfo.hindi}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-bold text-slate-900 line-clamp-1">{r.title}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Compass className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{r.location}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="font-bold text-slate-900 font-mono">
                          {r.durationHours} hrs
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          ({r.durationDays} days)
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[11px] text-slate-700">
                          {r.lossOBEstimated ? <span>OB: <b>{formatNumber(r.lossOBEstimated)}</b> BCM </span> : null}
                          {r.lossCoalEstimated ? <span>Coal: <b>{formatNumber(r.lossCoalEstimated)}</b> Te</span> : null}
                        </div>
                        {r.estimatedFinancialLoss ? (
                          <div className="text-[10px] text-purple-700 font-bold font-mono">
                            {formatCurrency(r.estimatedFinancialLoss)}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        {r.letterRefNo ? (
                          <div className="text-[11px]">
                            <div className="font-mono font-bold text-blue-700">{r.letterRefNo}</div>
                            <div className="text-[10px] text-slate-400">{r.letterDate}</div>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">No formal notice</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            statusBadges[r.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {r.status === 'Approved_By_Client' ? 'Approved (EIC)' : r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => setViewingRecord(r)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="View Hindrance Notice / Details"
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
                              if (confirm(`Delete hindrance ${r.hindranceNo}?`)) {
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

      {/* Add / Edit Hindrance Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl my-8 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-rose-100 text-rose-700 rounded-xl">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    {editingRecord ? 'Edit Hindrance (बाधा विवरण संपादित करें)' : 'Log Site Hindrance (नई बाधा दर्ज करें)'}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Record site impediment for EoT justification and liquidated damages waiver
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Hindrance Ref No. <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HN-2026-004"
                    value={formData.hindranceNo}
                    onChange={e => setFormData({ ...formData, hindranceNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category (बाधा का प्रकार)</label>
                  <select
                    value={formData.category}
                    onChange={e => setFormData({ ...formData, category: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label} ({v.hindi})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Obstacle Title / Subject (बाधा का शीर्षक) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pit-2 bottom bench submerged due to flash rain"
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Affected Location / Bench / Face</label>
                <input
                  type="text"
                  placeholder="e.g. Pit-2 East Cut, RL +180m bench"
                  value={formData.location}
                  onChange={e => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none"
                />
              </div>

              {/* Timing */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    Duration & Time Period (प्रभावित अवधि)
                  </span>
                  <label className="flex items-center space-x-2 text-xs font-bold text-rose-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isOngoing}
                      onChange={e => setFormData({ ...formData, isOngoing: e.target.checked })}
                      className="rounded text-rose-600 focus:ring-rose-500 w-4 h-4"
                    />
                    <span>Still Ongoing (अभी जारी है)</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Start Date</label>
                    <input
                      type="date"
                      value={formData.startDate}
                      onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Start Time</label>
                    <input
                      type="time"
                      value={formData.startTime}
                      onChange={e => setFormData({ ...formData, startTime: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">End Date</label>
                    <input
                      type="date"
                      disabled={formData.isOngoing}
                      value={formData.endDate}
                      onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">End Time</label>
                    <input
                      type="time"
                      disabled={formData.isOngoing}
                      value={formData.endTime}
                      onChange={e => setFormData({ ...formData, endTime: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Total Hours Lost (घंटे)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 48"
                      value={formData.durationHours || ''}
                      onChange={e => {
                        const hrs = parseFloat(e.target.value) || 0;
                        setFormData({
                          ...formData,
                          durationHours: hrs,
                          durationDays: Math.round((hrs / 24) * 10) / 10,
                        });
                      }}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Working Days Lost (दिन)</label>
                    <input
                      type="number"
                      step="any"
                      value={formData.durationDays || ''}
                      onChange={e => setFormData({ ...formData, durationDays: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Machinery & Loss Impact */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Equipment / Machinery Idled (प्रभावित मशीनें)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Door-1, Door-2 Excavators & 12 Tippers idled"
                  value={formData.equipmentAffected}
                  onChange={e => setFormData({ ...formData, equipmentAffected: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Est. OB Loss (BCM)</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.lossOBEstimated || ''}
                    onChange={e => setFormData({ ...formData, lossOBEstimated: parseFloat(e.target.value) || 0 })}
                    placeholder="e.g. 15000"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Est. Coal Loss (Te)</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.lossCoalEstimated || ''}
                    onChange={e => setFormData({ ...formData, lossCoalEstimated: parseFloat(e.target.value) || 0 })}
                    placeholder="e.g. 5000"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Est. Financial Loss (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.estimatedFinancialLoss || ''}
                    onChange={e => setFormData({ ...formData, estimatedFinancialLoss: parseFloat(e.target.value) || 0 })}
                    placeholder="e.g. 2500000"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
              </div>

              {/* Client Correspondence */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-blue-50/40 rounded-xl border border-blue-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Formal Notice / Letter Ref No.
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. LIPL/WCL/HN/2026/095"
                    value={formData.letterRefNo}
                    onChange={e => setFormData({ ...formData, letterRefNo: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Letter Notice Date</label>
                  <input
                    type="date"
                    value={formData.letterDate}
                    onChange={e => setFormData({ ...formData, letterDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Reported To (Client Official)</label>
                  <input
                    type="text"
                    placeholder="e.g. General Manager (Mining) / Engineer-in-Charge"
                    value={formData.reportedTo}
                    onChange={e => setFormData({ ...formData, reportedTo: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Status and Action Taken */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Hindrance Status</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  >
                    <option value="Active">Active (चालू - जारी रुकावट)</option>
                    <option value="Resolved">Resolved (समाप्त / कार्य पुनः प्रारंभ)</option>
                    <option value="Approved_By_Client">Approved by Client / EIC (मान्य)</option>
                    <option value="Disputed">Disputed (विवादित)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Action Taken / Resolution</label>
                  <input
                    type="text"
                    placeholder="e.g. Deployed 3 extra pumps, cleared ramp"
                    value={formData.actionTaken}
                    onChange={e => setFormData({ ...formData, actionTaken: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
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
                  className="flex items-center space-x-1 px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingRecord ? 'Update Record' : 'Save Hindrance (सेव करें)'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Notice / Slip Modal */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl my-8 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
                <div>
                  <h3 className="font-black text-sm">Site Hindrance Notice ({viewingRecord.hindranceNo})</h3>
                  <p className="text-[11px] text-slate-400 font-mono">Date: {viewingRecord.startDate}</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-200 transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Notice</span>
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
              <div className="pb-3 border-b border-slate-100">
                <span className="text-[10px] text-slate-400 font-black uppercase">Category</span>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  {CATEGORY_LABELS[viewingRecord.category]?.label || viewingRecord.category}
                </div>
                <div className="text-base font-extrabold text-rose-700 mt-1">{viewingRecord.title}</div>
                <div className="text-slate-500 text-[11px] mt-0.5">Location: {viewingRecord.location}</div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 font-mono">
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase">Start Timing</span>
                  <b>{viewingRecord.startDate} {viewingRecord.startTime}</b>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase">End Timing</span>
                  <b>{viewingRecord.isOngoing ? 'Still Ongoing' : `${viewingRecord.endDate} ${viewingRecord.endTime}`}</b>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase">Duration Hours</span>
                  <b className="text-rose-700">{viewingRecord.durationHours} Hours</b>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block uppercase">Days Lost</span>
                  <b>{viewingRecord.durationDays} Days</b>
                </div>
              </div>

              {viewingRecord.equipmentAffected && (
                <div>
                  <span className="text-[10px] text-slate-400 font-black uppercase block">Idled Machinery:</span>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800">
                    {viewingRecord.equipmentAffected}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl">
                  <span className="text-[10px] text-blue-600 font-black uppercase block">Estimated Production Lost:</span>
                  <div className="font-bold text-slate-800 mt-1">
                    OB: {formatNumber(viewingRecord.lossOBEstimated || 0)} BCM
                  </div>
                  <div className="font-bold text-slate-800">
                    Coal: {formatNumber(viewingRecord.lossCoalEstimated || 0)} Te
                  </div>
                </div>
                <div className="p-3 bg-purple-50/50 border border-purple-100 rounded-xl">
                  <span className="text-[10px] text-purple-600 font-black uppercase block">Financial Loss:</span>
                  <div className="text-base font-black text-purple-800 mt-1 font-mono">
                    {formatCurrency(viewingRecord.estimatedFinancialLoss || 0)}
                  </div>
                </div>
              </div>

              {viewingRecord.letterRefNo && (
                <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl">
                  <span className="text-[10px] text-amber-800 font-black uppercase block">Client Correspondence:</span>
                  <div className="font-bold text-slate-900 font-mono mt-0.5">{viewingRecord.letterRefNo}</div>
                  <div className="text-[11px] text-slate-500">Reported To: {viewingRecord.reportedTo}</div>
                </div>
              )}

              {viewingRecord.actionTaken && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700">
                  <span className="text-[10px] text-slate-400 font-black uppercase block mb-0.5">Action Taken:</span>
                  {viewingRecord.actionTaken}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Calendar,
  Layers,
  Flame,
  Printer,
  Download,
  Plus,
  Check,
  X,
  Edit2,
  Trash2,
  FileCheck,
  MapPin,
  Compass,
  Users,
  Search,
  FileSpreadsheet
} from 'lucide-react';
import { MeasurementBookRecord } from '../types';

interface MeasurementBookViewProps {
  records: MeasurementBookRecord[];
  onAddRecord: (record: MeasurementBookRecord) => void;
  onUpdateRecord: (record: MeasurementBookRecord) => void;
  onDeleteRecord: (id: string) => void;
  activeProjectName?: string;
}

export default function MeasurementBookView({
  records = [],
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  activeProjectName = 'Current Mining Tender'
}: MeasurementBookViewProps) {
  const [selectedRecord, setSelectedRecord] = useState<MeasurementBookRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MeasurementBookRecord | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Form State
  const [formData, setFormData] = useState<Partial<MeasurementBookRecord>>({
    mbNo: `MB-04/WCL/${new Date().getFullYear()}`,
    pageNo: `Page 60-64`,
    date: new Date().toISOString().split('T')[0],
    surveyType: 'MONTHLY_JOINT_SURVEY',
    pitLocation: 'East Pit Top Bench RL +205m to +190m',
    contractorRep: 'Chief Surveyor / Site In-charge',
    clientRep: 'Colliery Surveyor, WCL Area',
    length: 300,
    breadth: 120,
    depth: 5.0,
    calculatedVolumeBCM: 180000,
    coalDensity: 1.35,
    calculatedCoalTonnes: 45000,
    previousCumulativeBCM: 605000,
    currentMeasurementBCM: 180000,
    totalCumulativeBCM: 785000,
    previousCumulativeCoal: 143500,
    currentMeasurementCoal: 45000,
    totalCumulativeCoal: 188500,
    jmcCertificateNo: `JMC/WCL/GON/${new Date().getFullYear()}/08`,
    status: 'Signed_By_Both',
    remarks: 'Jointly cross-sectioned using Electronic Total Station (ETS). Certified for billing.',
  });

  const handleDimensionsChange = (overrides: Partial<MeasurementBookRecord>) => {
    const l = overrides.length !== undefined ? overrides.length : (formData.length || 0);
    const b = overrides.breadth !== undefined ? overrides.breadth : (formData.breadth || 0);
    const d = overrides.depth !== undefined ? overrides.depth : (formData.depth || 0);
    const density = overrides.coalDensity !== undefined ? overrides.coalDensity : (formData.coalDensity || 1.35);

    const calculatedBCM = Math.round(l * b * d);
    const currentBCM = overrides.currentMeasurementBCM !== undefined ? overrides.currentMeasurementBCM : calculatedBCM;
    const prevBCM = overrides.previousCumulativeBCM !== undefined ? overrides.previousCumulativeBCM : (formData.previousCumulativeBCM || 0);
    const totalBCM = prevBCM + currentBCM;

    const calculatedCoal = Math.round((overrides.currentMeasurementCoal !== undefined ? overrides.currentMeasurementCoal : (calculatedBCM * 0.25)) * density);
    const prevCoal = overrides.previousCumulativeCoal !== undefined ? overrides.previousCumulativeCoal : (formData.previousCumulativeCoal || 0);
    const totalCoal = prevCoal + calculatedCoal;

    setFormData(prev => ({
      ...prev,
      ...overrides,
      length: l,
      breadth: b,
      depth: d,
      calculatedVolumeBCM: calculatedBCM,
      currentMeasurementBCM: currentBCM,
      totalCumulativeBCM: totalBCM,
      coalDensity: density,
      currentMeasurementCoal: calculatedCoal,
      totalCumulativeCoal: totalCoal,
    }));
  };

  const handleOpenAdd = () => {
    setEditingRecord(null);
    const lastRec = records.length > 0 ? records[0] : null;
    const prevBCM = lastRec ? lastRec.totalCumulativeBCM : 605000;
    const prevCoal = lastRec ? lastRec.totalCumulativeCoal : 143500;

    setFormData({
      mbNo: `MB-04/WCL/${new Date().getFullYear()}`,
      pageNo: `Page 60-64`,
      date: new Date().toISOString().split('T')[0],
      surveyType: 'MONTHLY_JOINT_SURVEY',
      pitLocation: 'East Pit Top Bench RL +205m to +190m',
      contractorRep: 'Chief Surveyor / Site In-charge',
      clientRep: 'Colliery Surveyor, WCL Area',
      length: 300,
      breadth: 120,
      depth: 5.0,
      calculatedVolumeBCM: 180000,
      coalDensity: 1.35,
      calculatedCoalTonnes: 45000,
      previousCumulativeBCM: prevBCM,
      currentMeasurementBCM: 180000,
      totalCumulativeBCM: prevBCM + 180000,
      previousCumulativeCoal: prevCoal,
      currentMeasurementCoal: 45000,
      totalCumulativeCoal: prevCoal + 45000,
      jmcCertificateNo: `JMC/WCL/GON/${new Date().getFullYear()}/08`,
      status: 'Signed_By_Both',
      remarks: 'Jointly cross-sectioned using Electronic Total Station (ETS). Certified for billing.',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rec: MeasurementBookRecord) => {
    setEditingRecord(rec);
    setFormData({ ...rec });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.mbNo || !formData.date) return;

    if (editingRecord) {
      onUpdateRecord({
        ...editingRecord,
        ...(formData as MeasurementBookRecord),
      });
    } else {
      const newRec: MeasurementBookRecord = {
        ...(formData as MeasurementBookRecord),
        id: `mb_${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      onAddRecord(newRec);
    }
    setIsModalOpen(false);
  };

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchesFilter = activeFilter === 'All' || r.status === activeFilter;
      const matchesSearch = 
        r.mbNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.pitLocation.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.jmcCertificateNo && r.jmcCertificateNo.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesFilter && matchesSearch;
    });
  }, [records, activeFilter, searchQuery]);

  const kpis = useMemo(() => {
    const totalBCMCumulative = records.length > 0 ? records[0].totalCumulativeBCM : 0;
    const totalCoalCumulative = records.length > 0 ? records[0].totalCumulativeCoal : 0;
    const certifiedSurveys = records.filter(r => r.status === 'Signed_By_Both' || r.status === 'Billed_In_RE').length;
    return { totalBCMCumulative, totalCoalCumulative, certifiedSurveys };
  }, [records]);

  // Export to CSV
  const handleExportCSV = () => {
    let csv = ['MB No,Page No,Date,Survey Type,Pit Location,Length (m),Breadth (m),Depth (m),Current BCM,Cumulative BCM,Current Coal (MT),Cumulative Coal (MT),JMC Ref,Status,Remarks'];
    records.forEach(r => {
      csv.push([
        `"${r.mbNo}"`,
        `"${r.pageNo}"`,
        r.date,
        r.surveyType,
        `"${r.pitLocation}"`,
        r.length,
        r.breadth,
        r.depth,
        r.currentMeasurementBCM,
        r.totalCumulativeBCM,
        r.currentMeasurementCoal,
        r.totalCumulativeCoal,
        `"${r.jmcCertificateNo || ''}"`,
        r.status,
        `"${r.remarks || ''}"`
      ].join(','));
    });
    const blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Measurement_Book_MB_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 bg-indigo-500/10 text-indigo-600 rounded-xl">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Measurement Book (MB / माप पुस्तिका एवं JMC)
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {activeProjectName} — Official Joint Survey Records, Bench Advance & Certified Quantities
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
            className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New MB Entry (नई माप प्रविष्टि)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-slate-400">Total Certified OB (कुल ओबी माप)</span>
          <h3 className="text-2xl font-black text-slate-900 font-mono mt-1 flex items-center space-x-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            <span>{kpis.totalBCMCumulative.toLocaleString('en-IN')}</span>
            <span className="text-xs font-bold text-slate-500 font-sans">BCM</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            Cumulative volume recorded in Measurement Books
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-slate-400">Total Certified Coal (कुल कोयला माप)</span>
          <h3 className="text-2xl font-black text-slate-900 font-mono mt-1 flex items-center space-x-2">
            <Flame className="w-5 h-5 text-amber-600" />
            <span>{kpis.totalCoalCumulative.toLocaleString('en-IN')}</span>
            <span className="text-xs font-bold text-slate-500 font-sans">Tonnes</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            Certified coal extraction based on 1.35 MT/Cu.M density
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-emerald-600">Certified Joint Surveys (JMC)</span>
          <h3 className="text-2xl font-black text-emerald-700 font-mono mt-1 flex items-center space-x-2">
            <FileCheck className="w-5 h-5 text-emerald-600" />
            <span>{kpis.certifiedSurveys}</span>
            <span className="text-xs font-bold text-emerald-800 font-sans">Surveys</span>
          </h3>
          <p className="text-[11px] text-emerald-600/90 mt-1 font-medium">
            Signed by both Contractor & Mine Surveyor
          </p>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center space-x-2">
          {['All', 'Signed_By_Both', 'Billed_In_RE', 'Survey_Completed', 'Draft'].map(st => (
            <button
              key={st}
              onClick={() => setActiveFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeFilter === st ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search MB No, Location..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black tracking-wider uppercase text-[10px]">
                <th className="py-3 px-4">MB & Page No</th>
                <th className="py-3 px-4">Date & Survey Type</th>
                <th className="py-3 px-4">Pit Location / Bench</th>
                <th className="py-3 px-4 text-center">Dimensions (L × B × D)</th>
                <th className="py-3 px-4 text-right">Measured BCM</th>
                <th className="py-3 px-4 text-right">Measured Coal (MT)</th>
                <th className="py-3 px-4 text-right">Cumulative OB</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400 font-medium">
                    No Measurement Book entries found. Click &quot;New MB Entry&quot; to log a joint measurement survey.
                  </td>
                </tr>
              ) : (
                filteredRecords.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4">
                      <span className="font-extrabold text-slate-900">{r.mbNo}</span>
                      <p className="text-[10px] text-slate-500">{r.pageNo}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-slate-700 font-bold">{r.date}</span>
                      <p className="text-[10px] text-indigo-600 font-semibold">{r.surveyType.replace(/_/g, ' ')}</p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[200px] truncate" title={r.pitLocation}>
                      <span className="font-medium text-slate-800 flex items-center space-x-1">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{r.pitLocation}</span>
                      </span>
                      {r.jmcCertificateNo && (
                        <p className="text-[10px] text-slate-400 font-mono">JMC: {r.jmcCertificateNo}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-slate-600">
                      {r.length}m × {r.breadth}m × {r.depth}m
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-black text-indigo-900">
                      {r.currentMeasurementBCM.toLocaleString('en-IN')} BCM
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-800">
                      {r.currentMeasurementCoal.toLocaleString('en-IN')} MT
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">
                      {r.totalCumulativeBCM.toLocaleString('en-IN')} BCM
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black inline-block ${
                        r.status === 'Billed_In_RE'
                          ? 'bg-blue-100 text-blue-800'
                          : r.status === 'Signed_By_Both'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {r.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center print:hidden">
                      <div className="flex items-center justify-center space-x-1">
                        <button
                          onClick={() => setSelectedRecord(r)}
                          className="p-1.5 hover:bg-slate-100 text-indigo-600 rounded-lg transition"
                          title="View Official MB Sheet & Print"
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
                            if (confirm(`Delete MB record ${r.mbNo} - ${r.pageNo}?`)) {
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Printable MB Page Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between print:hidden">
              <div className="flex items-center space-x-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">
                  Official Mining Measurement Book (माप पुस्तिका पृष्ठ)
                </h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print MB Sheet</span>
                </button>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Document Body */}
            <div className="p-8 overflow-y-auto space-y-6 text-slate-900 font-sans">
              <div className="text-center border-b pb-4 border-slate-300">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">STANDARD MINING & PWD MEASUREMENT BOOK FORMAT</span>
                <h2 className="text-lg font-black tracking-tight uppercase mt-0.5">MEASUREMENT BOOK RECORD (माप पुस्तिका)</h2>
                <p className="text-xs text-slate-700 font-bold">{activeProjectName}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-600 mt-2 font-mono">
                  <span><strong>MB No:</strong> {selectedRecord.mbNo}</span>
                  <span><strong>Page No:</strong> {selectedRecord.pageNo}</span>
                  <span><strong>Survey Date:</strong> {selectedRecord.date}</span>
                </div>
              </div>

              {/* Survey Particulars */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1.5">
                <p><strong>Pit / Bench Location:</strong> {selectedRecord.pitLocation}</p>
                <p><strong>Survey Nature:</strong> {selectedRecord.surveyType.replace(/_/g, ' ')}</p>
                <p><strong>Joint Certificate Ref:</strong> {selectedRecord.jmcCertificateNo || 'N/A'}</p>
              </div>

              {/* MB Dimension Sheet Table */}
              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-black text-slate-800">
                      <th className="py-2.5 px-3 text-left">Particulars of Excavation</th>
                      <th className="py-2.5 px-2 text-center">No</th>
                      <th className="py-2.5 px-2 text-center">Length (m)</th>
                      <th className="py-2.5 px-2 text-center">Breadth (m)</th>
                      <th className="py-2.5 px-2 text-center">Depth (m)</th>
                      <th className="py-2.5 px-3 text-right">Contents (BCM/Cu.M)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    <tr>
                      <td className="py-3 px-3 font-sans font-semibold">
                        Overburden (OB) Cutting & Removal Bench RL
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">{selectedRecord.pitLocation}</p>
                      </td>
                      <td className="py-3 px-2 text-center">1</td>
                      <td className="py-3 px-2 text-center">{selectedRecord.length}</td>
                      <td className="py-3 px-2 text-center">{selectedRecord.breadth}</td>
                      <td className="py-3 px-2 text-center">{selectedRecord.depth}</td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900">
                        {selectedRecord.currentMeasurementBCM.toLocaleString('en-IN')} BCM
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3 font-sans font-semibold">
                        Coal Seam Extraction (Specific Gravity: {selectedRecord.coalDensity || 1.35} MT/m³)
                      </td>
                      <td className="py-3 px-2 text-center">1</td>
                      <td colSpan={3} className="py-3 px-2 text-center font-sans text-slate-500 text-[10px]">
                        Volumetric ETS Cross-Section Survey
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-amber-900">
                        {selectedRecord.currentMeasurementCoal.toLocaleString('en-IN')} MT
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-sans font-bold border-t-2 border-slate-300">
                      <td colSpan={5} className="py-2.5 px-3 text-right">Quantity up to previous measurement:</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-700">
                        {selectedRecord.previousCumulativeBCM.toLocaleString('en-IN')} BCM
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-sans font-bold">
                      <td colSpan={5} className="py-2.5 px-3 text-right">Quantity measured in this survey:</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-indigo-900">
                        {selectedRecord.currentMeasurementBCM.toLocaleString('en-IN')} BCM
                      </td>
                    </tr>
                    <tr className="bg-indigo-50/70 font-sans font-black text-sm text-indigo-950 border-t border-indigo-200">
                      <td colSpan={5} className="py-3 px-3 text-right uppercase tracking-wider">
                        Total Cumulative Certified Quantity (to date):
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        {selectedRecord.totalCumulativeBCM.toLocaleString('en-IN')} BCM
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {selectedRecord.remarks && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                  <strong>Surveyor Remarks:</strong> {selectedRecord.remarks}
                </div>
              )}

              {/* Signatures */}
              <div className="pt-12 grid grid-cols-3 gap-8 text-center text-xs font-bold text-slate-700">
                <div className="border-t border-slate-400 pt-2">
                  <p>{selectedRecord.contractorRep}</p>
                  <p className="text-[10px] text-slate-400 font-normal">Contractor Chief Surveyor</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p>{selectedRecord.clientRep}</p>
                  <p className="text-[10px] text-slate-400 font-normal">Colliery Surveyor (WCL/Client)</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p>Colliery Manager / Sub-Area Manager</p>
                  <p className="text-[10px] text-slate-400 font-normal">Counter-signing Officer</p>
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
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">
                  {editingRecord ? 'Edit MB Measurement Entry' : 'New Measurement Book Entry (नई माप प्रविष्टि)'}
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">MB No.</label>
                  <input
                    type="text"
                    required
                    value={formData.mbNo || ''}
                    onChange={e => setFormData({ ...formData, mbNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Page No.</label>
                  <input
                    type="text"
                    required
                    value={formData.pageNo || ''}
                    onChange={e => setFormData({ ...formData, pageNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date of Survey</label>
                  <input
                    type="date"
                    required
                    value={formData.date || ''}
                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Pit Location / Bench / RL Level</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. East Cut Top Bench RL +210m to RL +195m"
                  value={formData.pitLocation || ''}
                  onChange={e => setFormData({ ...formData, pitLocation: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
                />
              </div>

              {/* Dimensions Section */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <span className="text-xs font-black text-slate-800 flex items-center space-x-1.5">
                  <Compass className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Dimensional Field Measurement (Meters)</span>
                </span>
                <div className="grid grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Length (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      value={formData.length || 0}
                      onChange={e => handleDimensionsChange({ length: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Breadth (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      value={formData.breadth || 0}
                      onChange={e => handleDimensionsChange({ breadth: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Depth (m)</label>
                    <input
                      type="number"
                      step="0.05"
                      required
                      value={formData.depth || 0}
                      onChange={e => handleDimensionsChange({ depth: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Calc Vol (BCM)</label>
                    <div className="px-2.5 py-1.5 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-lg text-xs font-mono font-black">
                      {(formData.calculatedVolumeBCM || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quantities & Cumulative Section */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Measured OB (BCM)</label>
                  <input
                    type="number"
                    required
                    value={formData.currentMeasurementBCM || 0}
                    onChange={e => handleDimensionsChange({ currentMeasurementBCM: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-indigo-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Cumulative OB (BCM)</label>
                  <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-black text-slate-900">
                    {(formData.totalCumulativeBCM || 0).toLocaleString('en-IN')} BCM
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Measured Coal (MT)</label>
                  <input
                    type="number"
                    required
                    value={formData.currentMeasurementCoal || 0}
                    onChange={e => handleDimensionsChange({ currentMeasurementCoal: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-amber-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Cumulative Coal (MT)</label>
                  <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-black text-slate-900">
                    {(formData.totalCumulativeCoal || 0).toLocaleString('en-IN')} MT
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Contractor Representative</label>
                  <input
                    type="text"
                    value={formData.contractorRep || ''}
                    onChange={e => setFormData({ ...formData, contractorRep: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Client Representative</label>
                  <input
                    type="text"
                    value={formData.clientRep || ''}
                    onChange={e => setFormData({ ...formData, clientRep: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">JMC Certificate No.</label>
                  <input
                    type="text"
                    value={formData.jmcCertificateNo || ''}
                    onChange={e => setFormData({ ...formData, jmcCertificateNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={formData.status || 'Signed_By_Both'}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  >
                    <option value="Draft">Draft (कच्चा)</option>
                    <option value="Survey_Completed">Survey Completed</option>
                    <option value="Signed_By_Both">Signed By Both (प्रमाणित)</option>
                    <option value="Billed_In_RE">Billed In RE (बिल में दर्ज)</option>
                  </select>
                </div>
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
                  className="flex items-center space-x-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>Save MB Entry (माप सुरक्षित करें)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

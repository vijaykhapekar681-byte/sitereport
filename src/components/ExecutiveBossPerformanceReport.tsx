import React from 'react';
import { EquipmentAuditItem, PerformanceSummaryMetrics } from '../utils/performanceAudit';
import { Printer, X, Award, AlertTriangle, ShieldCheck, Fuel, Truck, Clock, Calendar } from 'lucide-react';

interface ExecutiveBossPerformanceReportProps {
  auditItems: EquipmentAuditItem[];
  summary: PerformanceSummaryMetrics;
  startDate: string;
  endDate: string;
  timeframeTitle: string;
  onClose: () => void;
}

export default function ExecutiveBossPerformanceReport({
  auditItems,
  summary,
  startDate,
  endDate,
  timeframeTitle,
  onClose,
}: ExecutiveBossPerformanceReportProps) {
  // Format dates for display
  const formatDateDisplay = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    } catch {
      return dateStr;
    }
    return dateStr;
  };

  const formattedStart = formatDateDisplay(startDate);
  const formattedEnd = formatDateDisplay(endDate);
  const currentDateFormatted = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Calculate days between
  const daysDiff = React.useMemo(() => {
    if (!startDate || !endDate) return 1;
    const s = new Date(startDate);
    const e = new Date(endDate);
    const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 3600 * 24)) + 1;
    return diff > 0 ? diff : 1;
  }, [startDate, endDate]);

  // Top High Performers (Top Production Units)
  const highPerformers = React.useMemo(() => {
    return auditItems
      .filter((i) => !i.isSupportingEquipment && i.isActive && i.status === 'GOOD')
      .sort((a, b) => {
        if (a.isHighPerformer !== b.isHighPerformer) return a.isHighPerformer ? -1 : 1;
        return b.totalTrips - a.totalTrips || b.hrsRun - a.hrsRun;
      })
      .slice(0, 5);
  }, [auditItems]);

  // Underperforming / Weak Machines (Deficit Production Units)
  const weakUnits = React.useMemo(() => {
    return auditItems.filter(
      (i) => !i.isSupportingEquipment && (i.status === 'CRITICAL' || i.status === 'WARNING')
    );
  }, [auditItems]);

  // Supporting & Auxiliary Equipment (Water Tanker, Diesel Bowser, LMV, Utilities)
  const supportingUnits = React.useMemo(() => {
    return auditItems.filter((i) => i.isSupportingEquipment && (i.isActive || i.totalDieselConsumed > 0));
  }, [auditItems]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 overflow-y-auto">
      <div className="bg-white w-full max-w-5xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[96vh] flex flex-col">
        {/* Modal Top Control Bar (Hidden when printed) */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between print:hidden shrink-0">
          <div className="flex items-center space-x-2">
            <Printer className="w-5 h-5 text-indigo-400" />
            <span className="font-extrabold text-sm tracking-wide">
              Executive Management Print Preview (बॉस रिपोर्टिंग शीट)
            </span>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={handlePrint}
              className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition"
            >
              <Printer className="w-4 h-4" />
              <span>Print A4 Report</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Report Content (A4 Optimized) */}
        <div className="p-6 sm:p-10 overflow-y-auto print:p-0 print:overflow-visible space-y-6 text-slate-900 bg-white" id="printable-boss-report">
          {/* Header Section */}
          <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs bg-slate-900 text-white font-mono px-2 py-0.5 rounded font-black tracking-widest uppercase">
                  MINING FLEET AUDIT
                </span>
                <span className="text-xs font-bold text-slate-500">PROJECT OPERATIONAL AUDIT</span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 mt-1 uppercase tracking-tight">
                Equipment Performance & Fuel Efficiency Report
              </h1>
              <p className="text-xs text-slate-600 font-medium">
                खनन उपकरण परफॉरमेंस, डीजल खपत, ट्रिप्स एवं माइलेज विश्लेषण रिपोर्ट (प्रबंधन / मैनेजमेंट हेतु)
              </p>
            </div>

            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-300 text-right shrink-0">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">REPORTING PERIOD (तारीख)</div>
              <div className="text-sm font-black text-indigo-900 font-mono">
                {formattedStart} — {formattedEnd}
              </div>
              <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                Total Days: <span className="text-slate-900 font-bold">{daysDiff} Day(s)</span> | Generated: {currentDateFormatted}
              </div>
            </div>
          </div>

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <div className="text-center border-r border-slate-200 last:border-0">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block">Total Diesel Issued</span>
              <span className="text-xl font-black text-purple-950 font-mono">{Math.round(summary.totalDiesel).toLocaleString()} L</span>
              <span className="text-[10px] text-purple-700 font-bold block">Avg: {summary.overallAvgSfc.toFixed(1)} L/Hr</span>
            </div>
            <div className="text-center border-r border-slate-200 last:border-0">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block">Total Production Trips</span>
              <span className="text-xl font-black text-slate-900 font-mono">{summary.totalTrips.toLocaleString()} Trips</span>
              <span className="text-[10px] text-slate-600 font-bold block">{Math.round(summary.totalCoalTonnes)} Tonnes Coal</span>
            </div>
            <div className="text-center border-r border-slate-200 last:border-0">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block">Working Hrs / KMs</span>
              <span className="text-xl font-black text-indigo-950 font-mono">{summary.totalHrsRun.toFixed(0)} H / {summary.totalKmsRun.toFixed(0)} KM</span>
              <span className="text-[10px] text-indigo-700 font-bold block">{summary.activeEquipments} Active Machines</span>
            </div>
            <div className="text-center">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block">Equipment Health Roster</span>
              <div className="flex items-center justify-center space-x-2 text-xs font-black mt-1">
                <span className="text-emerald-700">🟢 {summary.goodCount} Good</span>
                <span className="text-amber-600">🟡 {summary.warningCount} Warn</span>
                <span className="text-rose-700">🔴 {summary.criticalCount} Weak</span>
              </div>
              <span className="text-[10px] text-rose-700 font-bold block">
                {summary.excessDieselWastedEstimate > 0 ? `~${summary.excessDieselWastedEstimate}L Excess Burn` : 'Optimal Fuel Control'}
              </span>
            </div>
          </div>

          {/* 3-Shift Fleet Production & Trip Distribution Section (8 Hrs per Shift) */}
          <div className="space-y-1.5 bg-indigo-50/40 p-3.5 rounded-2xl border border-indigo-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-indigo-600" />
                Shift-Wise (3 Shifts × 8 Hours) Production & Trip Distribution (शिफ्ट-वार विश्लेषण)
              </h3>
              <span className="text-[10px] text-indigo-800 font-bold">
                Lowest Shift: <b className="text-rose-700">{summary.shiftSummary?.lowestShift || 'N/A'}</b>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              {/* 1st Shift / Shift A */}
              <div className="bg-white p-3 rounded-xl border border-indigo-200 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-900">🌅 1st Shift (A)</span>
                  <span className="text-[10px] bg-indigo-50 text-indigo-800 font-mono font-bold px-2 py-0.5 rounded">
                    6:00 AM - 2:00 PM
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-xl font-black text-indigo-950 font-mono">
                    {summary.shiftSummary?.shift1Trips || 0} <span className="text-xs font-semibold text-slate-500">Trips</span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-700">
                    {summary.shiftSummary?.shift1CoalTonnes || 0} T Coal
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-medium mt-1 flex justify-between">
                  <span>OB: {summary.shiftSummary?.shift1ObTrips || 0} | Coal: {summary.shiftSummary?.shift1CoalTrips || 0}</span>
                  <span>Avg: <b>{summary.shiftSummary?.shift1AvgTripsPerTipper || 0} T/Tipper</b></span>
                </div>
              </div>

              {/* 2nd Shift / Shift B */}
              <div className="bg-white p-3 rounded-xl border border-indigo-200 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-900">☀️ 2nd Shift (B)</span>
                  <span className="text-[10px] bg-amber-50 text-amber-800 font-mono font-bold px-2 py-0.5 rounded">
                    2:00 PM - 10:00 PM
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-xl font-black text-amber-950 font-mono">
                    {summary.shiftSummary?.shift2Trips || 0} <span className="text-xs font-semibold text-slate-500">Trips</span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-700">
                    {summary.shiftSummary?.shift2CoalTonnes || 0} T Coal
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-medium mt-1 flex justify-between">
                  <span>OB: {summary.shiftSummary?.shift2ObTrips || 0} | Coal: {summary.shiftSummary?.shift2CoalTrips || 0}</span>
                  <span>Avg: <b>{summary.shiftSummary?.shift2AvgTripsPerTipper || 0} T/Tipper</b></span>
                </div>
              </div>

              {/* 3rd Shift / Shift C (Night) */}
              <div className="bg-white p-3 rounded-xl border border-indigo-200 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-900">🌙 3rd Shift (C - Night)</span>
                  <span className="text-[10px] bg-purple-50 text-purple-800 font-mono font-bold px-2 py-0.5 rounded">
                    10:00 PM - 6:00 AM
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-xl font-black text-purple-950 font-mono">
                    {summary.shiftSummary?.shift3Trips || 0} <span className="text-xs font-semibold text-slate-500">Trips</span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-700">
                    {summary.shiftSummary?.shift3CoalTonnes || 0} T Coal
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-medium mt-1 flex justify-between">
                  <span>OB: {summary.shiftSummary?.shift3ObTrips || 0} | Coal: {summary.shiftSummary?.shift3CoalTrips || 0}</span>
                  <span>Avg: <b>{summary.shiftSummary?.shift3AvgTripsPerTipper || 0} T/Tipper</b></span>
                </div>
              </div>
            </div>
          </div>

          {/* Benchmark Reference Table for Boss (Production Equipment Only) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                1. Mine Fleet Normal Benchmark Limits (मुख्य उत्पादन मशीनों का मानक औसत)
              </h3>
              <span className="text-[10px] text-slate-500 font-medium">Historical Fleet Average Reference</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
              {Object.values(summary.categoryBenchmarks || {})
                .filter((b) => !b.isSupportingEquipment)
                .sort((a, b) => a.priority - b.priority)
                .slice(0, 6)
                .map((b) => (
                  <div key={b.shortName} className="p-2.5 bg-white rounded-xl border border-slate-200 text-xs">
                    <div className="font-extrabold text-slate-800 text-[11px] truncate flex items-center gap-1">
                      <span>{b.icon}</span> {b.shortName}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-slate-600 space-y-0.5">
                      <div>SFC Limit: <b className="text-slate-900">{b.fleetAvgSfc} L/H</b></div>
                      {b.fleetAvgMileage > 0 && b.shortName === 'Tipper' && (
                        <div>Mileage: <b className="text-teal-800">{b.fleetAvgMileage} KM/L</b></div>
                      )}
                      {b.fleetAvgDieselPerTrip > 0 && b.shortName === 'Tipper' && (
                        <div>Trip Fuel: <b className="text-indigo-800">{b.fleetAvgDieselPerTrip} L/Trp</b></div>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Underperforming Weak Equipment Audit (If any) */}
          {weakUnits.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                2. Underperforming & Weak Units Audit (कमजोर मशीनें एवं सुधारात्मक समीक्षा)
              </h3>
              <div className="overflow-x-auto border border-rose-200 rounded-2xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-rose-100/70 text-rose-950 font-black text-[10px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Equipment No</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3 text-center">Diesel (L)</th>
                      <th className="py-2.5 px-3 text-center">Trips</th>
                      <th className="py-2.5 px-3 text-center">Hrs / KMs</th>
                      <th className="py-2.5 px-3 text-center">Actual Avg vs Normal</th>
                      <th className="py-2.5 px-3">Deficit Reason & Action Required</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-100 bg-rose-50/20 font-sans">
                    {weakUnits.map((item) => (
                      <tr key={item.equipmentNo}>
                        <td className="py-2.5 px-3">
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${
                              item.status === 'CRITICAL' ? 'bg-rose-200 text-rose-900' : 'bg-amber-200 text-amber-900'
                            }`}
                          >
                            {item.status} ({item.healthScore}%)
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-extrabold text-slate-900">
                          {item.equipmentNo}
                          {item.shifts.weakestShift && (
                            <span className="block text-[9px] text-rose-700 font-bold">
                              Weak: {item.shifts.weakestShift}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 text-[11px]">{item.type}</td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-purple-900">
                          {item.totalDieselConsumed > 0 ? `${item.totalDieselConsumed.toFixed(0)} L` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900">
                          <div>{item.totalTrips} Trips</div>
                          {(item.shifts.shift1TotalTrips > 0 || item.shifts.shift2TotalTrips > 0 || item.shifts.shift3TotalTrips > 0) && (
                            <div className="text-[9px] text-slate-500 font-normal">
                              A:{item.shifts.shift1TotalTrips} | B:{item.shifts.shift2TotalTrips} | C:{item.shifts.shift3TotalTrips}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                          {item.hrsRun > 0 ? `${item.hrsRun.toFixed(1)}H` : ''} {item.kmsRun > 0 ? `${item.kmsRun.toFixed(1)}K` : ''}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                          {item.fuelEfficiencyLHr > 0 && (
                            <span className="font-bold text-rose-800">
                              {item.fuelEfficiencyLHr.toFixed(1)} L/H (Norm: {item.benchmarkSfc} L/H)
                            </span>
                          )}
                          {item.mileageKmL > 0 && item.type === 'Tipper' && (
                            <span className="block text-[10px] text-teal-800">
                              {item.mileageKmL.toFixed(2)} KM/L (Norm: {item.benchmarkMileage} KM/L)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-rose-950 font-medium">
                          {item.issues.length > 0 ? item.issues.map((i) => i.title).join(' | ') : item.recommendation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              All active machines operating satisfactorily within fuel and production benchmark limits during this period.
            </div>
          )}

          {/* Top High Performing Units */}
          {highPerformers.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-emerald-600" />
                3. High Performing Equipments (बेहतरीन परफॉर्मेंस वाली मशीनें)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {highPerformers.map((item) => (
                  <div key={item.equipmentNo} className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-200 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-slate-900">{item.equipmentNo}</span>
                      <span className="text-[9px] bg-emerald-200 text-emerald-900 font-black px-1.5 py-0.2 rounded">
                        TOP 100%
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-bold">{item.type}</div>
                    <div className="mt-1 font-mono text-[10px] text-emerald-900 font-semibold space-y-0.5">
                      <div>Trips: <b className="text-slate-900">{item.totalTrips}</b></div>
                      <div>Hrs: <b className="text-indigo-900">{item.hrsRun.toFixed(1)} H</b></div>
                      {item.dieselPerTrip > 0 && <div>Avg: <b>{item.dieselPerTrip.toFixed(1)} L/Trip</b></div>}
                      {item.fuelEfficiencyLHr > 0 && <div>SFC: <b>{item.fuelEfficiencyLHr.toFixed(1)} L/H</b></div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Shift-Wise Production & Vehicle Stoppage Reason Table (Production Equipment) */}
          {auditItems.filter((i) => !i.isSupportingEquipment && (i.totalTrips > 0 || i.shifts.hasStoppageLog)).length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  4. Shift-Wise Trips & Vehicle Stoppage Reasons (शिफ्ट के अनुसार ट्रिप तुलना एवं गाड़ी रुकने का कारण)
                </h3>
                <span className="text-[10px] text-slate-500 font-medium">8 Hours Shift Standards (A: 6-2 | B: 2-10 | C: 10-6)</span>
              </div>
              <div className="overflow-x-auto border border-indigo-200 rounded-2xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-indigo-900 text-white font-black text-[10px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Equipment</th>
                      <th className="py-2.5 px-2.5 text-center">1st Shift (A)<br/><span className="text-[8px] text-indigo-200 font-normal">6AM - 2PM</span></th>
                      <th className="py-2.5 px-2.5 text-center">2nd Shift (B)<br/><span className="text-[8px] text-indigo-200 font-normal">2PM - 10PM</span></th>
                      <th className="py-2.5 px-2.5 text-center">3rd Shift (C)<br/><span className="text-[8px] text-indigo-200 font-normal">10PM - 6AM</span></th>
                      <th className="py-2.5 px-2.5 text-center">Total Trips</th>
                      <th className="py-2.5 px-3">Shift Performance & Stoppage Root Cause (गाड़ी रुकने का कारण)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100 bg-indigo-50/20 font-sans">
                    {auditItems
                      .filter((i) => !i.isSupportingEquipment && (i.totalTrips > 0 || i.shifts.hasStoppageLog))
                      .map((item) => {
                        const s1 = item.shifts.shift1TotalTrips;
                        const s2 = item.shifts.shift2TotalTrips;
                        const s3 = item.shifts.shift3TotalTrips;
                        const hasStoppage = item.shifts.hasStoppageLog;
                        const hasDrop = item.shifts.bestShiftTrips >= 4 && item.shifts.weakestShiftTrips <= 1;

                        return (
                          <tr key={item.equipmentNo} className={hasStoppage || hasDrop ? 'bg-amber-50/40' : ''}>
                            <td className="py-2.5 px-3 font-extrabold text-slate-900">
                              <div>{item.equipmentNo}</div>
                              <div className="text-[9px] text-slate-500 font-normal">{item.type}</div>
                            </td>
                            <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-800">
                              <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200">
                                {s1} Trp
                              </span>
                              {item.shifts.shift1Stoppage && (
                                <span className="block text-[8px] text-rose-700 font-bold mt-0.5">
                                  {item.shifts.shift1Stoppage.categoryIcon} {item.shifts.shift1Stoppage.downtimeHours}h idle
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-800">
                              <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200">
                                {s2} Trp
                              </span>
                              {item.shifts.shift2Stoppage && (
                                <span className="block text-[8px] text-rose-700 font-bold mt-0.5">
                                  {item.shifts.shift2Stoppage.categoryIcon} {item.shifts.shift2Stoppage.downtimeHours}h idle
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-800">
                              <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200">
                                {s3} Trp
                              </span>
                              {item.shifts.shift3Stoppage && (
                                <span className="block text-[8px] text-rose-700 font-bold mt-0.5">
                                  {item.shifts.shift3Stoppage.categoryIcon} {item.shifts.shift3Stoppage.downtimeHours}h idle
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-center font-mono font-extrabold text-indigo-950">
                              {item.totalTrips}
                            </td>
                            <td className="py-2.5 px-3 text-[11px]">
                              {item.shifts.stoppageLogs.length > 0 ? (
                                <div className="space-y-1">
                                  {item.shifts.stoppageLogs.map((stp, idx) => (
                                    <div key={idx} className="flex items-center gap-1.5 text-slate-800">
                                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 font-bold text-[9px]">
                                        {stp.shift}
                                      </span>
                                      <span className="font-semibold text-rose-950">
                                        {stp.categoryIcon} {stp.categoryLabel}
                                        {stp.downtimeHours > 0 && ` (${stp.downtimeHours}h Downtime)`}:
                                      </span>
                                      <span className="text-slate-700 font-normal">{stp.details}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : item.shifts.shiftImbalanceNote ? (
                                <div className="text-amber-800 font-medium flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>{item.shifts.shiftImbalanceNote} (कारण दर्ज नहीं है)</span>
                                </div>
                              ) : (
                                <span className="text-emerald-700 font-medium">
                                  ✅ सभी शिफ्टों में सामान्य एवं निरंतर परिचालन (No breakdown)
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. Complete Production Fleet Performance Breakdown (Sorted: Excavator -> Dozer -> Grader -> Drill -> Loader -> Tipper) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-indigo-700" />
                5. Complete Production Fleet Audit (मुख्य खनन उत्पादन उपकरण सूची - वरीयता क्रम)
              </h3>
              <span className="text-[10px] text-slate-500 font-medium">
                Excavator &bull; Dozer &bull; Grader &bull; Drill &bull; Loader &bull; Tipper/Dumper
              </span>
            </div>
            <div className="overflow-x-auto border border-slate-300 rounded-2xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-900 text-white font-black text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Equipment</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-center">Diesel (L)</th>
                    <th className="py-2.5 px-3 text-center">Trips</th>
                    <th className="py-2.5 px-3 text-center">Hrs / KMs</th>
                    <th className="py-2.5 px-3 text-center">Avg / SFC</th>
                    <th className="py-2.5 px-3">Audit Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white font-sans">
                  {auditItems
                    .filter((i) => !i.isSupportingEquipment && (i.isActive || i.totalDieselConsumed > 0 || i.totalTrips > 0))
                    .map((item) => (
                      <tr key={item.equipmentNo} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-extrabold text-slate-900">
                          {item.equipmentNo}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 font-medium text-[11px]">
                          {item.categoryIcon} {item.type}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                              item.status === 'GOOD'
                                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                : item.status === 'WARNING'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-rose-100 text-rose-900 border border-rose-300'
                            }`}
                          >
                            {item.status} ({item.healthScore}%)
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-purple-900">
                          {item.totalDieselConsumed > 0 ? `${item.totalDieselConsumed.toFixed(0)} L` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900">
                          {item.totalTrips > 0 ? `${item.totalTrips} Trp` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[11px] text-slate-700">
                          {item.hrsRun > 0 ? `${item.hrsRun.toFixed(1)}H` : ''} {item.kmsRun > 0 ? `${item.kmsRun.toFixed(1)}K` : ''}
                          {item.hrsRun === 0 && item.kmsRun === 0 ? '-' : ''}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                          {item.fuelEfficiencyLHr > 0 && (
                            <span className="font-bold text-slate-900">
                              {item.fuelEfficiencyLHr.toFixed(1)} L/H
                            </span>
                          )}
                          {item.dieselPerTrip > 0 && (
                            <span className="block text-[10px] text-indigo-900 font-bold">
                              {item.dieselPerTrip.toFixed(1)} L/Trp
                            </span>
                          )}
                          {item.fuelEfficiencyLHr === 0 && item.dieselPerTrip === 0 && '-'}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-700">
                          {item.primaryIssue ? (
                            <span className="text-rose-900 font-semibold">{item.primaryIssue}</span>
                          ) : (
                            <span className="text-emerald-800 font-medium">✅ {item.recommendation}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 6. Supporting & Auxiliary Equipment Summary (Water Tankers, Diesel Bowsers, LMV, Utilities) */}
          {supportingUnits.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Fuel className="w-4 h-4 text-slate-600" />
                  6. Supporting & Auxiliary Units Diesel (सहायक उपकरण - पानी/डीजल टैंकर, LMV, यूटिलिटी)
                </h3>
                <span className="text-[10px] text-slate-500 font-medium">
                  सपोर्टिंग वाहनों में फिक्स्ड लीड व ट्रिप कोटा लागू नहीं होता है (धूल शमन / रिफ्यूलिंग / साइट उपयोग)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {supportingUnits.map((item) => (
                  <div key={item.equipmentNo} className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                    <div>
                      <div className="font-bold text-slate-900">{item.equipmentNo}</div>
                      <div className="text-[10px] text-slate-500">{item.type} (सहायक)</div>
                    </div>
                    <div className="text-right font-mono font-extrabold text-purple-900">
                      {item.totalDieselConsumed > 0 ? `${item.totalDieselConsumed.toFixed(0)} L` : '0 L'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Official Management Signatures Block */}
          <div className="pt-8 border-t-2 border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-6 text-center text-xs">
            <div className="space-y-1">
              <div className="h-10 border-b border-dashed border-slate-400" />
              <div className="font-extrabold text-slate-900">PREPARED BY</div>
              <div className="text-[10px] text-slate-500 font-medium">Diesel / Shift Incharge</div>
            </div>
            <div className="space-y-1">
              <div className="h-10 border-b border-dashed border-slate-400" />
              <div className="font-extrabold text-slate-900">CHECKED BY</div>
              <div className="text-[10px] text-slate-500 font-medium">Mechanical / Maintenance Head</div>
            </div>
            <div className="space-y-1">
              <div className="h-10 border-b border-dashed border-slate-400" />
              <div className="font-extrabold text-slate-900">VERIFIED BY</div>
              <div className="text-[10px] text-slate-500 font-medium">Mines Manager / Incharge</div>
            </div>
            <div className="space-y-1">
              <div className="h-10 border-b border-dashed border-slate-400" />
              <div className="font-extrabold text-slate-900">APPROVED BY</div>
              <div className="text-[10px] text-slate-500 font-medium">Project Head / DGM</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

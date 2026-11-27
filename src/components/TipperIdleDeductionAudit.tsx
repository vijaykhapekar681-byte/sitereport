import React, { useState, useMemo } from 'react';
import {
  Truck,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  Filter,
  Download,
  Printer,
  Eye,
  FileText,
  X,
  Clock,
  Settings2,
  Info,
  Wrench,
  Search,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import {
  CoalProduction,
  OverburdenRemoval,
  DieselConsumption,
  EquipmentReading,
  EquipmentStoppageLog,
  DropdownOptions,
} from '../types';
import { getEquipmentCategoryInfo } from '../utils/performanceAudit';

// Helper to format currency in Indian Rupees
export const formatINR = (val: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val);
};

export interface TipperDayActivity {
  date: string;
  dayOfWeek: string;
  coalTrips: number;
  obTrips: number;
  totalTrips: number;
  dieselLiters: number;
  kmsRun: number;
  status: 'ACTIVE' | 'LOW_RUNNING' | 'IDLE_KHADI';
  stoppageLogs: EquipmentStoppageLog[];
  dominantReason?: string;
}

export interface TipperIdleAuditRecord {
  equipmentNo: string;
  doorNo: string;
  type: string;
  transporterName: string;
  totalPeriodDays: number;
  activeDays: number;
  lowRunningDays: number;
  idleKhadiDays: number;
  totalTrips: number;
  totalCoalTrips: number;
  totalObTrips: number;
  totalDiesel: number;
  avgTripsPerActiveDay: number;
  isThresholdMet: boolean;
  penaltyDays: number;
  calculatedDeductionAmount: number;
  dailyActivities: TipperDayActivity[];
  allStoppageReasons: string[];
  topBreakdownCategory?: string;
  zeroTripWithFuelDays: number;
  lastActiveDate?: string;
}

interface TipperIdleDeductionAuditProps {
  coalProduction: CoalProduction[];
  overburdenRemovals: OverburdenRemoval[];
  dieselConsumptions: DieselConsumption[];
  equipmentReadings: EquipmentReading[];
  stoppageLogs?: EquipmentStoppageLog[];
  options?: DropdownOptions;
  defaultStartDate?: string;
  defaultEndDate?: string;
}

export const TipperIdleDeductionAudit: React.FC<TipperIdleDeductionAuditProps> = ({
  coalProduction,
  overburdenRemovals,
  dieselConsumptions,
  equipmentReadings,
  stoppageLogs = [],
  options,
  defaultStartDate,
  defaultEndDate,
}) => {
  // Available dates in dataset
  const allAvailableDates = useMemo(() => {
    const dates = new Set<string>();
    coalProduction.forEach((cp) => cp.date && dates.add(cp.date));
    overburdenRemovals.forEach((ob) => ob.date && dates.add(ob.date));
    dieselConsumptions.forEach((c) => c.date && dates.add(c.date));
    equipmentReadings.forEach((r) => r.date && dates.add(r.date));
    return Array.from(dates).sort();
  }, [coalProduction, overburdenRemovals, dieselConsumptions, equipmentReadings]);

  const latestDate = allAvailableDates.length > 0 ? allAvailableDates[allAvailableDates.length - 1] : new Date().toISOString().split('T')[0];

  // Default to the month of latest date
  const defaultMonthStart = useMemo(() => {
    if (defaultStartDate) return defaultStartDate;
    if (latestDate) {
      const ym = latestDate.slice(0, 7);
      return `${ym}-01`;
    }
    return '2026-08-01';
  }, [defaultStartDate, latestDate]);

  const defaultMonthEnd = useMemo(() => {
    if (defaultEndDate) return defaultEndDate;
    if (latestDate) {
      const ym = latestDate.slice(0, 7);
      const [y, m] = ym.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      return `${ym}-${String(lastDay).padStart(2, '0')}`;
    }
    return '2026-08-31';
  }, [defaultEndDate, latestDate]);

  // Date range states
  const [startDate, setStartDate] = useState<string>(defaultMonthStart);
  const [endDate, setEndDate] = useState<string>(defaultMonthEnd);

  // Dynamic Custom Idle Days Filter (Allows boss/user to type ANY number of days on demand)
  const [minIdleDaysInput, setMinIdleDaysInput] = useState<string>('10');
  const [appliedMinIdleDays, setAppliedMinIdleDays] = useState<number>(10);
  const [isCustomFilterActive, setIsCustomFilterActive] = useState<boolean>(true);

  // Audit parameters (customizable by user/boss)
  const [dailyPenaltyRate, setDailyPenaltyRate] = useState<number>(3000); // ₹3,000 per idle day default
  const [lowRunningDailyPenaltyRate, setLowRunningDailyPenaltyRate] = useState<number>(1500); // ₹1,500 per low running day
  const [graceDaysAllowed, setGraceDaysAllowed] = useState<number>(2); // 2 free days for standard servicing
  const [lowTripCutoff, setLowTripCutoff] = useState<number>(2); // 1-2 trips = Low running
  const [standardTripsPerDay] = useState<number>(12); // Standard benchmark: 12 trips/day
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [selectedTipperDetail, setSelectedTipperDetail] = useState<TipperIdleAuditRecord | null>(null);
  const [showDebitNoteModal, setShowDebitNoteModal] = useState<boolean>(false);
  const [debitNotePartyName, setDebitNotePartyName] = useState<string>('Transporter / Fleet Owner');
  const [debitNoteRemarks] = useState<string>(
    'As per contract clause, penalty is deducted for tipper breakdown / unexcused idle days exceeding allowed grace maintenance period.'
  );

  // Apply custom days button / handler
  const handleApplyCustomDays = (overrideDays?: number) => {
    const daysToSet = overrideDays !== undefined ? overrideDays : Math.max(0, parseInt(minIdleDaysInput, 10) || 0);
    setMinIdleDaysInput(String(daysToSet));
    setAppliedMinIdleDays(daysToSet);
    setIsCustomFilterActive(true);
  };

  // Helper to match equipment / door numbers robustly
  const isEquipMatch = (target?: string, source?: string) => {
    if (!target || !source) return false;
    const a = target.trim().toLowerCase();
    const b = source.trim().toLowerCase();
    if (a === b) return true;
    const cleanA = a.replace(/^(door|tp|hyva|dmp|truck)[-\s]*/i, '').trim();
    const cleanB = b.replace(/^(door|tp|hyva|dmp|truck)[-\s]*/i, '').trim();
    if (cleanA && cleanB && cleanA === cleanB) return true;
    if (cleanA.replace(/^0+/, '') === cleanB.replace(/^0+/, '')) return true;
    return false;
  };

  // Generate array of all calendar dates between startDate and endDate
  const dateRangeList = useMemo(() => {
    if (!startDate || !endDate) return [];
    const list: string[] = [];
    const curr = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(curr.getTime()) || isNaN(end.getTime()) || curr > end) return [];

    while (curr <= end) {
      list.push(curr.toISOString().split('T')[0]);
      curr.setDate(curr.getDate() + 1);
    }
    return list;
  }, [startDate, endDate]);

  // Master unique tippers list
  const uniqueTippers = useMemo(() => {
    const tippersMap = new Map<string, { equipmentNo: string; type: string; transporterName: string }>();

    // 1. From options
    if (options?.equipmentNos) {
      Object.entries(options.equipmentNos).forEach(([type, nos]) => {
        const cat = getEquipmentCategoryInfo(type);
        if (cat.shortName === 'Tipper' && Array.isArray(nos)) {
          (nos as unknown[]).forEach((no) => {
            if (no && typeof no === 'string' && no.trim()) {
              const cleanNo = no.trim();
              tippersMap.set(cleanNo, {
                equipmentNo: cleanNo,
                type: 'Tipper',
                transporterName: options.vendors?.[0] || 'Fleet Transporter',
              });
            }
          });
        }
      });
    }

    // 2. From Coal Production (doorNo)
    coalProduction.forEach((cp) => {
      if (cp.doorNo) {
        const no = cp.doorNo.trim();
        const cat = getEquipmentCategoryInfo('', no);
        if (cat.shortName === 'Tipper' && !tippersMap.has(no)) {
          tippersMap.set(no, {
            equipmentNo: no,
            type: 'Tipper',
            transporterName: 'Fleet Transporter',
          });
        }
      }
    });

    // 3. From OB Removal (doorNo)
    overburdenRemovals.forEach((ob) => {
      if (ob.doorNo) {
        const no = ob.doorNo.trim();
        const cat = getEquipmentCategoryInfo('', no);
        if (cat.shortName === 'Tipper' && !tippersMap.has(no)) {
          tippersMap.set(no, {
            equipmentNo: no,
            type: 'Tipper',
            transporterName: 'Fleet Transporter',
          });
        }
      }
    });

    // 4. From Diesel Consumption
    dieselConsumptions.forEach((c) => {
      if (c.equipmentNo) {
        const no = c.equipmentNo.trim();
        const cat = getEquipmentCategoryInfo(c.equipmentType, no);
        if (cat.shortName === 'Tipper' && !tippersMap.has(no)) {
          tippersMap.set(no, {
            equipmentNo: no,
            type: 'Tipper',
            transporterName: c.ownerName || 'Fleet Transporter',
          });
        }
      }
    });

    // 5. From Equipment Readings
    equipmentReadings.forEach((r) => {
      if (r.equipmentNo) {
        const no = r.equipmentNo.trim();
        const cat = getEquipmentCategoryInfo(r.type, no);
        if (cat.shortName === 'Tipper' && !tippersMap.has(no)) {
          tippersMap.set(no, {
            equipmentNo: no,
            type: 'Tipper',
            transporterName: 'Fleet Transporter',
          });
        }
      }
    });

    // Sort numerically by vehicle number
    return Array.from(tippersMap.values()).sort((a, b) => {
      const numA = parseInt(a.equipmentNo.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.equipmentNo.replace(/\D/g, ''), 10) || 0;
      if (numA !== numB) return numA - numB;
      return a.equipmentNo.localeCompare(b.equipmentNo);
    });
  }, [options, coalProduction, overburdenRemovals, dieselConsumptions, equipmentReadings]);

  // Main Audit Calculation: Calculate Day-by-Day Activity and Idle/Penalty Metrics for each Tipper
  const auditRecords: TipperIdleAuditRecord[] = useMemo(() => {
    if (dateRangeList.length === 0) return [];

    return uniqueTippers.map((tipper) => {
      const activities: TipperDayActivity[] = [];
      let totalTrips = 0;
      let totalCoalTrips = 0;
      let totalObTrips = 0;
      let totalDiesel = 0;
      let activeDays = 0;
      let lowRunningDays = 0;
      let idleKhadiDays = 0;
      let zeroTripWithFuelDays = 0;
      let lastActiveDate: string | undefined = undefined;
      const allReasons: string[] = [];

      dateRangeList.forEach((d) => {
        // Date weekday
        const dayDate = new Date(d);
        const dayOfWeek = dayDate.toLocaleDateString('en-US', { weekday: 'short' });

        // Coal trips on date d
        const coalEntries = coalProduction.filter(
          (cp) => cp.date === d && (cp.doorNo === tipper.equipmentNo || isEquipMatch(cp.doorNo, tipper.equipmentNo))
        );
        const dayCoalTrips = coalEntries.reduce((sum, cp) => {
          const shiftTrips = (cp.trip1st || 0) + (cp.trip2nd || 0) + (cp.trip3rd || 0);
          return sum + (cp.tripCount || shiftTrips || 0);
        }, 0);

        // OB trips on date d
        const obEntries = overburdenRemovals.filter(
          (ob) => ob.date === d && (ob.doorNo === tipper.equipmentNo || isEquipMatch(ob.doorNo, tipper.equipmentNo))
        );
        const dayObTrips = obEntries.reduce((sum, ob) => {
          const shiftTrips = (ob.trip1st || 0) + (ob.trip2nd || 0) + (ob.trip3rd || 0);
          return sum + (ob.tripCount || shiftTrips || 0);
        }, 0);

        const dayTotalTrips = dayCoalTrips + dayObTrips;

        // Diesel on date d
        const dieselEntries = dieselConsumptions.filter(
          (c) => c.date === d && (c.equipmentNo === tipper.equipmentNo || isEquipMatch(c.equipmentNo, tipper.equipmentNo))
        );
        const dayDiesel = dieselEntries.reduce((sum, c) => sum + (c.quantity || 0), 0);

        // Readings / Kms on date d
        const readingEntries = equipmentReadings.filter(
          (r) => r.date === d && (r.equipmentNo === tipper.equipmentNo || isEquipMatch(r.equipmentNo, tipper.equipmentNo))
        );
        const dayKms = readingEntries.reduce((sum, r) => sum + (r.kms || 0), 0);

        // Stoppage logs on date d
        const dayStoppages = stoppageLogs.filter(
          (s) => s.date === d && (s.equipmentNo === tipper.equipmentNo || isEquipMatch(s.equipmentNo, tipper.equipmentNo))
        );

        let dominantReason: string | undefined = undefined;
        if (dayStoppages.length > 0) {
          dominantReason = dayStoppages[0].reasonDetails || dayStoppages[0].reasonCategory;
          dayStoppages.forEach((s) => {
            if (s.reasonDetails) allReasons.push(s.reasonDetails);
            else if (s.reasonCategory) allReasons.push(s.reasonCategory);
          });
        }

        // Status classification:
        // 1. ACTIVE: trips > lowTripCutoff
        // 2. LOW_RUNNING: 1 <= trips <= lowTripCutoff
        // 3. IDLE_KHADI: trips === 0
        let status: TipperDayActivity['status'] = 'IDLE_KHADI';
        if (dayTotalTrips > lowTripCutoff) {
          status = 'ACTIVE';
          activeDays++;
          lastActiveDate = d;
        } else if (dayTotalTrips > 0) {
          status = 'LOW_RUNNING';
          lowRunningDays++;
          lastActiveDate = d;
        } else {
          status = 'IDLE_KHADI';
          idleKhadiDays++;
          if (dayDiesel > 10) {
            zeroTripWithFuelDays++;
          }
        }

        totalTrips += dayTotalTrips;
        totalCoalTrips += dayCoalTrips;
        totalObTrips += dayObTrips;
        totalDiesel += dayDiesel;

        activities.push({
          date: d,
          dayOfWeek,
          coalTrips: dayCoalTrips,
          obTrips: dayObTrips,
          totalTrips: dayTotalTrips,
          dieselLiters: dayDiesel,
          kmsRun: dayKms,
          status,
          stoppageLogs: dayStoppages,
          dominantReason,
        });
      });

      const totalPeriodDays = dateRangeList.length;
      const avgTripsPerActiveDay = activeDays + lowRunningDays > 0 ? totalTrips / (activeDays + lowRunningDays) : 0;
      const isThresholdMet = idleKhadiDays >= appliedMinIdleDays;

      // Penalty days calculation:
      // Billable Idle Days = Math.max(0, idleKhadiDays - graceDaysAllowed)
      const penaltyDays = Math.max(0, idleKhadiDays - graceDaysAllowed);
      const calculatedDeductionAmount =
        penaltyDays * dailyPenaltyRate + lowRunningDays * lowRunningDailyPenaltyRate;

      return {
        equipmentNo: tipper.equipmentNo,
        doorNo: tipper.equipmentNo,
        type: tipper.type,
        transporterName: tipper.transporterName,
        totalPeriodDays,
        activeDays,
        lowRunningDays,
        idleKhadiDays,
        totalTrips,
        totalCoalTrips,
        totalObTrips,
        totalDiesel,
        avgTripsPerActiveDay,
        isThresholdMet,
        penaltyDays,
        calculatedDeductionAmount,
        dailyActivities: activities,
        allStoppageReasons: allReasons,
        topBreakdownCategory: allReasons[0],
        zeroTripWithFuelDays,
        lastActiveDate,
      };
    });
  }, [
    uniqueTippers,
    dateRangeList,
    coalProduction,
    overburdenRemovals,
    dieselConsumptions,
    equipmentReadings,
    stoppageLogs,
    lowTripCutoff,
    graceDaysAllowed,
    dailyPenaltyRate,
    lowRunningDailyPenaltyRate,
    appliedMinIdleDays,
  ]);

  // Filtered Audit Records based on Selected Custom Min Idle Days & Search
  const filteredRecords = useMemo(() => {
    return auditRecords.filter((rec) => {
      // 1. Dynamic Idle days threshold filter
      if (isCustomFilterActive && rec.idleKhadiDays < appliedMinIdleDays) {
        return false;
      }

      // 2. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchNo = rec.equipmentNo.toLowerCase().includes(q);
        const matchTrans = rec.transporterName.toLowerCase().includes(q);
        const matchReasons = rec.allStoppageReasons.some((r) => r.toLowerCase().includes(q));
        if (!matchNo && !matchTrans && !matchReasons) return false;
      }

      return true;
    });
  }, [auditRecords, isCustomFilterActive, appliedMinIdleDays, searchQuery]);

  // Sort by Idle Days descending (most khadi tippers first)
  const sortedRecords = useMemo(() => {
    return [...filteredRecords].sort((a, b) => {
      if (b.idleKhadiDays !== a.idleKhadiDays) return b.idleKhadiDays - a.idleKhadiDays;
      return a.totalTrips - b.totalTrips;
    });
  }, [filteredRecords]);

  // Overall KPI Summary Statistics
  const kpiSummary = useMemo(() => {
    const totalTippers = auditRecords.length;
    const thresholdTippers = auditRecords.filter((r) => r.idleKhadiDays >= appliedMinIdleDays);
    const tippersOptimal = auditRecords.filter((r) => r.idleKhadiDays < 3);

    const totalFleetIdleDays = auditRecords.reduce((sum, r) => sum + r.idleKhadiDays, 0);
    const totalFleetTripsLost = totalFleetIdleDays * standardTripsPerDay;
    const totalBillDeductions = auditRecords.reduce((sum, r) => sum + r.calculatedDeductionAmount, 0);
    const filteredBillDeductions = sortedRecords.reduce((sum, r) => sum + r.calculatedDeductionAmount, 0);
    const totalDieselConsumed = auditRecords.reduce((sum, r) => sum + r.totalDiesel, 0);
    const totalTripsCompleted = auditRecords.reduce((sum, r) => sum + r.totalTrips, 0);

    return {
      totalTippers,
      thresholdTippersCount: thresholdTippers.length,
      tippersOptimalCount: tippersOptimal.length,
      totalFleetIdleDays,
      totalFleetTripsLost,
      totalBillDeductions,
      filteredBillDeductions,
      totalDieselConsumed,
      totalTripsCompleted,
    };
  }, [auditRecords, sortedRecords, appliedMinIdleDays, standardTripsPerDay]);

  // Quick Preset Date Ranges
  const handleSetPreset = (preset: 'CURRENT_MONTH' | 'LAST_30_DAYS' | 'FIRST_FORTNIGHT' | 'SECOND_FORTNIGHT') => {
    if (!latestDate) return;
    const ym = latestDate.slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();

    if (preset === 'CURRENT_MONTH') {
      setStartDate(`${ym}-01`);
      setEndDate(`${ym}-${String(lastDay).padStart(2, '0')}`);
    } else if (preset === 'FIRST_FORTNIGHT') {
      setStartDate(`${ym}-01`);
      setEndDate(`${ym}-15`);
    } else if (preset === 'SECOND_FORTNIGHT') {
      setStartDate(`${ym}-16`);
      setEndDate(`${ym}-${String(lastDay).padStart(2, '0')}`);
    } else if (preset === 'LAST_30_DAYS') {
      const end = new Date(latestDate);
      const start = new Date(end);
      start.setDate(end.getDate() - 29);
      setStartDate(start.toISOString().split('T')[0]);
      setEndDate(end.toISOString().split('T')[0]);
    }
  };

  // CSV Export Handler
  const handleExportCsv = () => {
    const headers = [
      'Tipper No',
      'Transporter / Party',
      'Total Period Days',
      'Active Working Days',
      'Low Running Days (1-2 Trp)',
      'Idle / Khadi Days (0 Trp)',
      `${appliedMinIdleDays}+ Days Idle Criteria Met`,
      'Total Completed Trips',
      'Total Diesel Consumed (L)',
      'Avg Trips / Active Day',
      'Allowed Grace Days',
      'Billable Penalty Days',
      'Daily Penalty Rate (INR)',
      'Total Bill Deduction (INR)',
      'Logged Breakdown / Stoppage Remarks',
    ];

    const rows = sortedRecords.map((r) => [
      `"${r.equipmentNo}"`,
      `"${r.transporterName}"`,
      r.totalPeriodDays,
      r.activeDays,
      r.lowRunningDays,
      r.idleKhadiDays,
      r.isThresholdMet ? `YES (${appliedMinIdleDays}+ DAYS IDLE)` : 'NO',
      r.totalTrips,
      r.totalDiesel.toFixed(1),
      r.avgTripsPerActiveDay.toFixed(1),
      graceDaysAllowed,
      r.penaltyDays,
      dailyPenaltyRate,
      r.calculatedDeductionAmount,
      `"${r.allStoppageReasons.join('; ').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Tipper_Idle_${appliedMinIdleDays}_Plus_Days_Deduction_Report_${startDate}_to_${endDate}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header and Solution Description */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex items-start justify-between flex-wrap gap-4 relative z-10">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center space-x-2.5">
              <div className="p-2.5 bg-rose-500/20 border border-rose-500/40 rounded-2xl">
                <Truck className="w-6 h-6 text-rose-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black tracking-tight text-white">
                    {appliedMinIdleDays > 0 ? `${appliedMinIdleDays}+ Days` : 'All'} Idle Tippers & Maintenance Deduction Audit
                  </h2>
                  <span className="bg-rose-500 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    Custom Days Generator
                  </span>
                </div>
                <p className="text-xs text-indigo-200 font-medium mt-0.5">
                  {appliedMinIdleDays > 0 ? `${appliedMinIdleDays} दिन या उससे ज्यादा` : 'सभी'} बंद/खड़ी व कम चली गाड़ियों की सूची एवं ट्रांसपोर्टर मेंटेनेंस कटौती कैलकुलेटर
                </p>
              </div>
            </div>

            {/* Core Solution Logic Explained */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 text-xs text-slate-200 border border-white/10 space-y-1.5">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-amber-400 shrink-0" />
                <span>कस्टम दिन इनपुट सुविधा (Type Any Days on Demand):</span>
              </div>
              <p className="leading-relaxed text-[11px] text-slate-300">
                • <b>कोई भी दिन टाइप करें:</b> बॉस या मैनेजमेंट जब भी जितने भी दिन (उदा. 3, 5, 8, 10, 15, 20 दिन) की रिपोर्ट मांगे, बस नीचे बॉक्स में दिन संख्या टाइप करके <b>"रिपोर्ट निकालें"</b> दबाएं।
                <br />
                • <b>ट्रिप-वाइज खड़ी स्टेटस:</b> 0 Trips = खड़ी/ब्रेकडाउन गाड़ी। 1-2 Trips = कम चली गाड़ी।
                <br />
                • <b>स्वचालित कटौती गणना:</b> कुल खड़ी दिनों में से ग्रेस डेज़ ({graceDaysAllowed} दिन) घटाकर ₹{dailyPenaltyRate.toLocaleString()}/दिन की दर से शुद्ध कटौती पत्रक (Debit Note) तैयार होता है।
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center space-x-2.5">
            <button
              onClick={() => setShowSettingsModal(true)}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition shadow-xs"
              title="Configure Penalty Rates & Grace Days"
            >
              <Settings2 className="w-4 h-4 text-indigo-300" />
              <span>पेनाल्टी दर सेटिंग्स</span>
            </button>
            <button
              onClick={() => setShowDebitNoteModal(true)}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 text-white transition shadow-sm"
              title="Generate Formal Transporter Deduction Debit Note"
            >
              <FileText className="w-4 h-4" />
              <span>📄 डेबिट नोट जारी करें</span>
            </button>
            <button
              onClick={handleExportCsv}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition shadow-sm"
              title="Download Excel / CSV Sheet"
            >
              <Download className="w-4 h-4" />
              <span>Excel Export</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Top Controls: Manual Days Input, Date Range Selector & Presets */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        {/* ROW 1: Date Range Controls */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-bold text-slate-700">ऑडिट अवधि (Date Range):</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900"
              />
              <span className="text-xs font-bold text-slate-400">से</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900"
              />
            </div>

            {/* Quick Presets */}
            <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => handleSetPreset('CURRENT_MONTH')}
                className="px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-white rounded-lg transition"
              >
                पूरा महीना
              </button>
              <button
                onClick={() => handleSetPreset('LAST_30_DAYS')}
                className="px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-white rounded-lg transition"
              >
                पिछले 30 दिन
              </button>
              <button
                onClick={() => handleSetPreset('FIRST_FORTNIGHT')}
                className="px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-white rounded-lg transition"
              >
                1-15 तारीख
              </button>
              <button
                onClick={() => handleSetPreset('SECOND_FORTNIGHT')}
                className="px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-white rounded-lg transition"
              >
                16-अंतिम तारीख
              </button>
            </div>
          </div>

          {/* Days Count Badge */}
          <div className="text-xs font-bold text-slate-600 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200">
            कुल अवधि: <span className="font-mono font-black text-indigo-900">{dateRangeList.length} दिन</span>
          </div>
        </div>

        {/* ROW 2: PROMINENT MANUAL DAYS INPUT & GENERATE ACTION */}
        <div className="p-4 bg-gradient-to-r from-rose-50 via-amber-50 to-indigo-50 rounded-2xl border border-rose-200 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-rose-600 text-white rounded-xl shadow-xs">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-black text-slate-900 block">
                  खड़ी दिन दर्ज करें (Type Idle Days Manually):
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  जितने भी दिन की रिपोर्ट चाहिए, यहाँ संख्या टाइप करें
                </span>
              </div>
            </div>

            {/* Input and Generate Button */}
            <div className="flex items-center space-x-2 bg-white p-1.5 rounded-xl border-2 border-rose-400 shadow-sm">
              <input
                type="number"
                min="0"
                max="90"
                value={minIdleDaysInput}
                onChange={(e) => setMinIdleDaysInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyCustomDays();
                }}
                className="w-20 px-2.5 py-1 text-base font-black text-rose-950 text-center bg-rose-50/50 rounded-lg focus:outline-hidden focus:bg-white"
                placeholder="10"
              />
              <span className="text-xs font-bold text-slate-700 pr-1">दिन या अधिक</span>
              <button
                onClick={() => handleApplyCustomDays()}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-black transition flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>रिपोर्ट निकालें (Generate)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Preset Clickable Buttons */}
          <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
            <span className="text-[11px] font-bold text-slate-500 mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3" /> त्वरित विकल्प (Quick):
            </span>
            {[
              { label: '3+ दिन', val: 3 },
              { label: '5+ दिन', val: 5 },
              { label: '7+ दिन', val: 7 },
              { label: '10+ दिन', val: 10 },
              { label: '15+ दिन', val: 15 },
              { label: '20+ दिन', val: 20 },
            ].map((p) => (
              <button
                key={p.val}
                onClick={() => handleApplyCustomDays(p.val)}
                className={`px-2.5 py-1 rounded-lg text-xs font-black transition cursor-pointer ${
                  appliedMinIdleDays === p.val && isCustomFilterActive
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-rose-50 hover:border-rose-300'
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              onClick={() => {
                setIsCustomFilterActive(false);
                setMinIdleDaysInput('0');
                setAppliedMinIdleDays(0);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                !isCustomFilterActive || appliedMinIdleDays === 0
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              सभी ({auditRecords.length})
            </button>
          </div>
        </div>

        {/* ROW 3: Active Filter Status & Search Box */}
        <div className="flex items-center justify-between flex-wrap gap-4 pt-1">
          <div className="flex items-center space-x-2 text-xs">
            <span className="font-bold text-slate-500">वर्तमान सक्रिय फिल्टर:</span>
            <span className="bg-rose-100 text-rose-900 font-black px-2.5 py-0.5 rounded-lg border border-rose-200">
              {isCustomFilterActive && appliedMinIdleDays > 0
                ? `🚨 ${appliedMinIdleDays}+ दिन खड़ी गाड़ियाँ (${sortedRecords.length} मैच)`
                : `📋 सभी टिपर (${sortedRecords.length} गाड़ियाँ)`}
            </span>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Tipper No (e.g. DOOR-01)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-hidden w-64"
            />
          </div>
        </div>
      </div>

      {/* 3. Executive KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* 1. Custom Days Idle Count (Dynamic Key Metric) */}
        <div
          onClick={() => handleApplyCustomDays(appliedMinIdleDays)}
          className="p-4 rounded-2xl border transition cursor-pointer shadow-xs bg-rose-50/90 border-rose-300 hover:bg-rose-100 ring-1 ring-rose-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-800">
              🚨 {appliedMinIdleDays > 0 ? `${appliedMinIdleDays}+ दिन खड़ी` : 'खड़ी गाड़ियाँ'}
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-3xl font-black text-rose-950 font-mono">{kpiSummary.thresholdTippersCount}</div>
          <div className="text-[10px] text-rose-700 font-bold mt-0.5">
            Total {auditRecords.length} में से {kpiSummary.thresholdTippersCount} गाड़ियाँ &gt;={appliedMinIdleDays} दिन खड़ी
          </div>
        </div>

        {/* 2. Total Fleet Khadi Days */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              कुल खड़ी दिन (Fleet Idle Days)
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-black text-slate-900 font-mono">
            {kpiSummary.totalFleetIdleDays} <span className="text-sm font-bold text-slate-500">Days</span>
          </div>
          <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
            Avg: {(kpiSummary.totalFleetIdleDays / Math.max(1, auditRecords.length)).toFixed(1)} दिन/टिपर
          </div>
        </div>

        {/* 3. Estimated Production Trips Lost */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              अनुमानित ट्रिप नुकसान
            </span>
            <TrendingDown className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 text-3xl font-black text-rose-900 font-mono">
            ~{kpiSummary.totalFleetTripsLost.toLocaleString()}
          </div>
          <div className="text-[10px] text-rose-600 font-semibold mt-0.5">
            @{standardTripsPerDay} ट्रिप/दिन मानक आधार पर
          </div>
        </div>

        {/* 4. Total Recommended Maintenance Deduction (₹) */}
        <div className="p-4 rounded-2xl bg-purple-50/80 border border-purple-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-900">
              💰 चयनित गाड़ियों की कटौती राशि
            </span>
            <Wrench className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-purple-950 font-mono">
            {formatINR(kpiSummary.filteredBillDeductions)}
          </div>
          <div className="text-[10px] text-purple-700 font-semibold mt-0.5">
            Rate: ₹{dailyPenaltyRate}/दिन (छूट: {graceDaysAllowed} दिन)
          </div>
        </div>

        {/* 5. Optimal Active Tippers */}
        <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
              🟢 नियमित सक्रिय गाड़ियाँ
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-black text-emerald-950 font-mono">{kpiSummary.tippersOptimalCount}</div>
          <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
            &lt;3 दिन खड़ी (Healthy Working)
          </div>
        </div>
      </div>

      {/* 4. Main Audit Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between flex-wrap gap-3 bg-slate-50/50">
          <div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <Truck className="w-4 h-4 text-indigo-600" />
              <span>
                {appliedMinIdleDays > 0 ? `${appliedMinIdleDays}+ दिन खड़ी` : 'सभी'} टिपर-वार पेनाल्टी एवं कटौती रिपोर्ट ({sortedRecords.length} गाड़ियाँ)
              </span>
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              अवधि: {startDate} से {endDate} ({dateRangeList.length} दिन) &bull; ग्रेस छूट: {graceDaysAllowed} दिन &bull; पेनाल्टी दर: ₹{dailyPenaltyRate}/दिन
            </p>
          </div>

          <div className="flex items-center space-x-3 text-xs text-slate-600">
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-500" />
              <span>0 Trips (खड़ी)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-full bg-amber-400" />
              <span>1-2 Trips (कम चली)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500" />
              <span>3+ Trips (सक्रिय)</span>
            </div>
          </div>
        </div>

        {sortedRecords.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-800">
              इस क्राइटेरिया ({appliedMinIdleDays}+ दिन खड़ी) में कोई गाड़ी नहीं मिली!
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              चयनित अवधि ({startDate} से {endDate}) में कोई भी गाड़ी {appliedMinIdleDays} दिन या उससे ज्यादा बंद नहीं रही है। आप ऊपर दिन की संख्या कम करके (उदा. 3 या 5 दिन) देख सकते हैं।
            </p>
            <button
              onClick={() => {
                setIsCustomFilterActive(false);
                setMinIdleDaysInput('0');
                setAppliedMinIdleDays(0);
              }}
              className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition"
            >
              सभी टिपर देखें (Show All)
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-900 text-white font-black text-[10px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Tipper / Door No</th>
                  <th className="py-3 px-3 text-center">Active Days</th>
                  <th className="py-3 px-3 text-center">Low Days (1-2 Trp)</th>
                  <th className="py-3 px-3 text-center">Khadi (0 Trp)</th>
                  <th className="py-3 px-3 text-center">Completed Trips</th>
                  <th className="py-3 px-3 text-center">Diesel (L)</th>
                  <th className="py-3 px-4">Daily Activity Timeline ({dateRangeList.length} Days)</th>
                  <th className="py-3 px-3">Breakdown / Reasons</th>
                  <th className="py-3 px-3 text-right">Bill Deduction (₹)</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {sortedRecords.map((item) => {
                  const isCritical = item.idleKhadiDays >= appliedMinIdleDays && appliedMinIdleDays >= 7;
                  const isWarning = item.idleKhadiDays >= 5 && item.idleKhadiDays < 7;

                  return (
                    <tr
                      key={item.equipmentNo}
                      className={`hover:bg-slate-50 transition ${
                        isCritical ? 'bg-rose-50/30' : ''
                      }`}
                    >
                      {/* 1. Equipment / Door No */}
                      <td className="py-3.5 px-4 font-black text-slate-900">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              isCritical ? 'bg-rose-600 animate-pulse' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                          />
                          <div>
                            <span className="text-sm font-extrabold text-slate-900">{item.equipmentNo}</span>
                            <div className="text-[10px] text-slate-500 font-medium">
                              {item.transporterName}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Active Days */}
                      <td className="py-3.5 px-3 text-center font-mono font-bold text-emerald-800">
                        <span className="bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          {item.activeDays} D
                        </span>
                      </td>

                      {/* 3. Low Running Days */}
                      <td className="py-3.5 px-3 text-center font-mono font-bold text-amber-800">
                        {item.lowRunningDays > 0 ? (
                          <span className="bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                            {item.lowRunningDays} D
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>

                      {/* 4. Khadi (Idle / 0 Trips) Days */}
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`font-mono font-black text-xs px-2.5 py-1 rounded-lg border ${
                            item.idleKhadiDays >= 10
                              ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                              : item.idleKhadiDays >= 5
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : item.idleKhadiDays > 0
                              ? 'bg-slate-100 text-slate-800 border-slate-300'
                              : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          }`}
                        >
                          {item.idleKhadiDays} Days {item.idleKhadiDays >= appliedMinIdleDays && appliedMinIdleDays > 0 ? '🚨' : ''}
                        </span>
                        {item.zeroTripWithFuelDays > 0 && (
                          <div className="text-[9px] text-rose-600 font-bold mt-0.5" title="Diesel taken on 0-trip day">
                            ⛽ {item.zeroTripWithFuelDays}d fuel w/o trip
                          </div>
                        )}
                      </td>

                      {/* 5. Total Trips */}
                      <td className="py-3.5 px-3 text-center font-mono font-extrabold text-slate-900">
                        <div>{item.totalTrips} Trp</div>
                        <div className="text-[9px] text-slate-400 font-normal">
                          {item.avgTripsPerActiveDay > 0 ? `${item.avgTripsPerActiveDay.toFixed(1)}/act. day` : ''}
                        </div>
                      </td>

                      {/* 6. Diesel */}
                      <td className="py-3.5 px-3 text-center font-mono text-purple-950 font-bold">
                        {item.totalDiesel > 0 ? `${Math.round(item.totalDiesel)} L` : '-'}
                      </td>

                      {/* 7. Daily Activity Heatmap Strip */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-0.5 flex-wrap max-w-xs">
                          {item.dailyActivities.map((act) => (
                            <div
                              key={act.date}
                              onClick={() => setSelectedTipperDetail(item)}
                              title={`${act.date} (${act.dayOfWeek}): ${
                                act.status === 'ACTIVE'
                                  ? `${act.totalTrips} Trips (Coal: ${act.coalTrips}, OB: ${act.obTrips})`
                                  : act.status === 'LOW_RUNNING'
                                  ? `Low: ${act.totalTrips} Trips`
                                  : '0 Trips (KHADI / IDLE)'
                              } ${act.dominantReason ? `[${act.dominantReason}]` : ''}`}
                              className={`w-2.5 h-5 rounded-xs transition cursor-pointer hover:opacity-80 hover:scale-125 ${
                                act.status === 'ACTIVE'
                                  ? 'bg-emerald-500'
                                  : act.status === 'LOW_RUNNING'
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="text-[9px] text-slate-400 font-medium mt-1">
                          Last Active: <b className="text-slate-700">{item.lastActiveDate || 'None in period'}</b>
                        </div>
                      </td>

                      {/* 8. Breakdown / Stoppage Reasons */}
                      <td className="py-3.5 px-3 max-w-[200px]">
                        {item.allStoppageReasons.length > 0 ? (
                          <div className="space-y-0.5">
                            <span className="inline-block text-[10px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md line-clamp-2">
                              ⚠️ {item.allStoppageReasons[0]}
                            </span>
                            {item.allStoppageReasons.length > 1 && (
                              <span className="text-[9px] text-slate-500 block">
                                +{item.allStoppageReasons.length - 1} other logs
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400">
                            {item.idleKhadiDays >= 5 ? 'No Stoppage Log entered' : 'Normal Operations'}
                          </span>
                        )}
                      </td>

                      {/* 9. Calculated Deduction (₹) */}
                      <td className="py-3.5 px-3 text-right font-mono font-black text-sm">
                        {item.calculatedDeductionAmount > 0 ? (
                          <div>
                            <span className="text-rose-700 bg-rose-50 px-2 py-1 rounded-lg border border-rose-200">
                              {formatINR(item.calculatedDeductionAmount)}
                            </span>
                            <div className="text-[9px] text-slate-500 font-medium mt-0.5">
                              ({item.penaltyDays} billable days)
                            </div>
                          </div>
                        ) : (
                          <span className="text-emerald-700 text-xs font-bold">₹0 (Within Grace)</span>
                        )}
                      </td>

                      {/* 10. Actions */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => setSelectedTipperDetail(item)}
                            className="p-1.5 bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-900 rounded-lg transition cursor-pointer"
                            title="View Day-by-Day Inspection"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedTipperDetail(item);
                              setShowDebitNoteModal(true);
                            }}
                            className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg transition cursor-pointer"
                            title="Generate Individual Debit Notice"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5. Detailed Day-by-Day Activity Modal for Selected Tipper */}
      {selectedTipperDetail && !showDebitNoteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-white/10 rounded-xl">
                  <Truck className="w-6 h-6 text-indigo-300" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight">
                    {selectedTipperDetail.equipmentNo} - Daily Inspection Log (दैनिक कार्य एवं खड़ी विवरण)
                  </h3>
                  <p className="text-xs text-indigo-200">
                    अवधि: {startDate} से {endDate} ({selectedTipperDetail.totalPeriodDays} दिन) &bull; खड़ी दिन: {selectedTipperDetail.idleKhadiDays} दिन
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTipperDetail(null)}
                className="p-2 hover:bg-white/10 text-white rounded-full transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Tipper Stats Summary */}
            <div className="grid grid-cols-4 gap-2 p-4 bg-slate-50 border-b border-slate-200 text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold">खड़ी दिन (0 Trips)</span>
                <div className="text-lg font-black text-rose-700">{selectedTipperDetail.idleKhadiDays} Days</div>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold">सक्रिय कार्य दिन</span>
                <div className="text-lg font-black text-emerald-700">{selectedTipperDetail.activeDays} Days</div>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold">कुल ट्रिप (Coal + OB)</span>
                <div className="text-lg font-black text-slate-900">{selectedTipperDetail.totalTrips} Trips</div>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold">अनुशंसित कटौती</span>
                <div className="text-lg font-black text-purple-900 font-mono">
                  {formatINR(selectedTipperDetail.calculatedDeductionAmount)}
                </div>
              </div>
            </div>

            {/* Day by Day Table */}
            <div className="p-4 overflow-y-auto flex-1">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 font-bold text-[10px] uppercase sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-2 text-center">Day</th>
                    <th className="py-2 px-2 text-center">Status</th>
                    <th className="py-2 px-2 text-center">Coal Trips</th>
                    <th className="py-2 px-2 text-center">OB Trips</th>
                    <th className="py-2 px-2 text-center">Total Trips</th>
                    <th className="py-2 px-2 text-center">Diesel (L)</th>
                    <th className="py-2 px-3">Stoppage / Reason Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {selectedTipperDetail.dailyActivities.map((act) => (
                    <tr
                      key={act.date}
                      className={`hover:bg-slate-50 ${
                        act.status === 'IDLE_KHADI' ? 'bg-rose-50/40' : act.status === 'LOW_RUNNING' ? 'bg-amber-50/30' : ''
                      }`}
                    >
                      <td className="py-2 px-3 font-mono font-bold text-slate-900">{act.date}</td>
                      <td className="py-2 px-2 text-center font-medium text-slate-500">{act.dayOfWeek}</td>
                      <td className="py-2 px-2 text-center">
                        <span
                          className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                            act.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : act.status === 'LOW_RUNNING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {act.status === 'ACTIVE' ? '🟢 Active' : act.status === 'LOW_RUNNING' ? '🟡 Low' : '🔴 Khadi'}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-center font-mono">{act.coalTrips > 0 ? act.coalTrips : '-'}</td>
                      <td className="py-2 px-2 text-center font-mono">{act.obTrips > 0 ? act.obTrips : '-'}</td>
                      <td className="py-2 px-2 text-center font-mono font-bold text-slate-900">
                        {act.totalTrips > 0 ? act.totalTrips : '0'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-purple-900">
                        {act.dieselLiters > 0 ? `${act.dieselLiters.toFixed(0)}L` : '-'}
                      </td>
                      <td className="py-2 px-3 text-[11px]">
                        {act.dominantReason ? (
                          <span className="text-rose-900 font-semibold">⚠️ {act.dominantReason}</span>
                        ) : act.status === 'IDLE_KHADI' ? (
                          <span className="text-slate-400 italic">No Trips Recorded (Khadi)</span>
                        ) : (
                          <span className="text-emerald-700 font-medium">Normal Working</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <button
                onClick={() => setSelectedTipperDetail(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold transition"
              >
                Close (बंद करें)
              </button>
              <button
                onClick={() => setShowDebitNoteModal(true)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" />
                <span>इस टिपर का कटौती नोटिस प्रिंट करें</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Printable Formal Transporter Maintenance Deduction Debit Note Modal */}
      {showDebitNoteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200 max-h-[95vh] flex flex-col">
            {/* Modal Top Bar */}
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5 text-rose-400" />
                <span className="text-sm font-black uppercase tracking-wider">
                  Official Transporter Maintenance Debit Note / कटौती पत्र
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Note (प्रिंट करें)</span>
                </button>
                <button
                  onClick={() => setShowDebitNoteModal(false)}
                  className="p-1.5 hover:bg-white/10 text-white rounded-full transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Paper Content */}
            <div className="p-8 overflow-y-auto flex-1 bg-white font-sans text-slate-900 print:p-0 space-y-6">
              {/* Company & Mine Header */}
              <div className="text-center border-b-2 border-slate-900 pb-4 space-y-1">
                <h1 className="text-2xl font-black uppercase tracking-wide text-slate-950">
                  MINING OPERATIONS & FLEET MANAGEMENT
                </h1>
                <p className="text-xs font-semibold text-slate-600 uppercase">
                  Open Cast Coal Mining Project &bull; Transporter & Tipper Performance Section
                </p>
                <div className="inline-block bg-rose-100 text-rose-900 font-black text-xs px-4 py-1 rounded-full border border-rose-300 mt-1">
                  OFFICIAL DEBIT NOTE: VEHICLE BREAKDOWN & IDLE MAINTENANCE PENALTY
                </div>
              </div>

              {/* Note Details Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="space-y-1">
                  <div>
                    <span className="text-slate-500 font-bold">To (M/s Transporter): </span>
                    <input
                      type="text"
                      value={debitNotePartyName}
                      onChange={(e) => setDebitNotePartyName(e.target.value)}
                      className="font-bold text-slate-900 bg-white border border-slate-300 rounded px-2 py-0.5"
                    />
                  </div>
                  <div>
                    <span className="text-slate-500 font-bold">Audit Period: </span>
                    <span className="font-mono font-black text-slate-900">
                      {startDate} to {endDate} ({dateRangeList.length} Calendar Days)
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-bold">Allowed Grace Maintenance: </span>
                    <span className="font-bold text-slate-900">{graceDaysAllowed} Days / Vehicle</span>
                  </div>
                </div>

                <div className="space-y-1 text-right">
                  <div>
                    <span className="text-slate-500 font-bold">Debit Ref No: </span>
                    <span className="font-mono font-black text-slate-900">
                      DN/MINE/{startDate.replace(/-/g, '')}/{appliedMinIdleDays}D
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-bold">Date of Issue: </span>
                    <span className="font-bold text-slate-900">{new Date().toLocaleDateString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-bold">Daily Penalty Rate: </span>
                    <span className="font-mono font-bold text-rose-800">₹{dailyPenaltyRate.toLocaleString()} / Day</span>
                  </div>
                </div>
              </div>

              {/* Deduction Table */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase text-slate-800 tracking-wider">
                  Vehicle-wise Idle & Deduction Schedule (गाड़ी-वार खड़ी दिन व पेनाल्टी विवरण)
                </h4>
                <table className="w-full text-xs text-left border border-slate-300 border-collapse">
                  <thead className="bg-slate-900 text-white font-bold text-[10px] uppercase">
                    <tr>
                      <th className="py-2 px-3 border border-slate-400">Sr.</th>
                      <th className="py-2 px-3 border border-slate-400">Tipper / Door No</th>
                      <th className="py-2 px-2 text-center border border-slate-400">Total Khadi Days</th>
                      <th className="py-2 px-2 text-center border border-slate-400">Grace Allowed</th>
                      <th className="py-2 px-2 text-center border border-slate-400">Billable Penalty Days</th>
                      <th className="py-2 px-3 border border-slate-400">Primary Breakdown Reason</th>
                      <th className="py-2 px-3 text-right border border-slate-400">Deduction Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-sans">
                    {sortedRecords
                      .filter((r) => r.calculatedDeductionAmount > 0)
                      .map((item, idx) => (
                        <tr key={item.equipmentNo} className="hover:bg-slate-50">
                          <td className="py-2 px-3 text-center border border-slate-200 font-bold">{idx + 1}</td>
                          <td className="py-2 px-3 border border-slate-200 font-black text-slate-900">
                            {item.equipmentNo}
                          </td>
                          <td className="py-2 px-2 text-center border border-slate-200 font-mono font-bold text-rose-700">
                            {item.idleKhadiDays} Days
                          </td>
                          <td className="py-2 px-2 text-center border border-slate-200 font-mono text-slate-600">
                            {graceDaysAllowed} Days
                          </td>
                          <td className="py-2 px-2 text-center border border-slate-200 font-mono font-black text-slate-900">
                            {item.penaltyDays} Days
                          </td>
                          <td className="py-2 px-3 border border-slate-200 text-[11px] text-slate-700">
                            {item.allStoppageReasons[0] || 'Unexcused Stoppage / No Trips'}
                          </td>
                          <td className="py-2 px-3 text-right border border-slate-200 font-mono font-black text-rose-800">
                            {formatINR(item.calculatedDeductionAmount)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-black text-xs text-slate-900 border-t-2 border-slate-900">
                      <td colSpan={6} className="py-2.5 px-3 text-right border border-slate-300 uppercase">
                        Total Recovery / Bill Deduction Amount:
                      </td>
                      <td className="py-2.5 px-3 text-right border border-slate-300 font-mono text-sm text-rose-900">
                        {formatINR(kpiSummary.filteredBillDeductions)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Terms / Remarks */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2">
                <div className="font-bold text-slate-800">Terms & Deduction Clause:</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  1. As per contract terms, tippers must maintain minimum working availability. Deductions are calculated after allowing {graceDaysAllowed} days monthly grace for scheduled maintenance.
                  <br />
                  2. The sum of <b>{formatINR(kpiSummary.filteredBillDeductions)}</b> shall be deducted from the upcoming freight/hire invoice.
                </p>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-3 gap-8 pt-8 text-center text-xs font-bold text-slate-700">
                <div className="border-t border-slate-400 pt-2">
                  <span>Prepared By</span>
                  <div className="text-[10px] text-slate-400 font-normal mt-0.5">Mining Shift Incharge / Executive</div>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <span>Verified By</span>
                  <div className="text-[10px] text-slate-400 font-normal mt-0.5">Mine Fleet Manager / Engineer</div>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <span>Approved By</span>
                  <div className="text-[10px] text-slate-400 font-normal mt-0.5">Project Head / General Manager</div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-xs text-slate-500 font-medium">
                Tip: You can use browser print or save as PDF for vendor submission.
              </span>
              <button
                onClick={() => setShowDebitNoteModal(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
              >
                Close (बंद करें)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Settings Modal: Adjust Penalty Rates and Grace Days */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Settings2 className="w-5 h-5 text-indigo-600" />
                <h3 className="text-sm font-black text-slate-900 uppercase">
                  पेनाल्टी एवं कटौती दर सेटिंग्स
                </h3>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="p-1 hover:bg-slate-100 rounded-full transition"
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Daily Penalty Rate */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  1. खड़ी दिन पेनाल्टी दर (₹ Per Idle Day):
                </label>
                <input
                  type="number"
                  value={dailyPenaltyRate}
                  onChange={(e) => setDailyPenaltyRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold font-mono text-slate-900 text-sm"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  प्रति पूर्ण खड़ी दिन (0 Trips) पार्टी से काटी जाने वाली दर
                </span>
              </div>

              {/* Low Running Penalty Rate */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  2. कम चली दिन पेनाल्टी दर (₹ Per Low-Running Day):
                </label>
                <input
                  type="number"
                  value={lowRunningDailyPenaltyRate}
                  onChange={(e) => setLowRunningDailyPenaltyRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold font-mono text-slate-900 text-sm"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  1-2 ट्रिप चली गाड़ियों पर लगने वाली आंशिक दर
                </span>
              </div>

              {/* Grace Days */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  3. ग्रेस मेंटेनेंस छूट दिन (Free Grace Days per Month):
                </label>
                <input
                  type="number"
                  value={graceDaysAllowed}
                  onChange={(e) => setGraceDaysAllowed(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold font-mono text-slate-900 text-sm"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  नियमित सर्विसिंग हेतु अनुमत दिनों की संख्या (डिफ़ॉल्ट: 2 दिन)
                </span>
              </div>

              {/* Low Trip Cutoff */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  4. कम ट्रिप सीमा (Low Trip Cutoff per Day):
                </label>
                <input
                  type="number"
                  value={lowTripCutoff}
                  onChange={(e) => setLowTripCutoff(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold font-mono text-slate-900 text-sm"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  इस संख्या या इससे कम ट्रिप होने पर 'कम चली' माना जाएगा (डिफ़ॉल्ट: 2 ट्रिप)
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowSettingsModal(false)}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-xs transition"
              >
                सेव करें (Save Settings)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

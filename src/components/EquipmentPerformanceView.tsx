import React, { useState, useMemo, useEffect } from 'react';
import {
  EquipmentReading,
  DieselConsumption,
  CoalProduction,
  OverburdenRemoval,
  DropdownOptions,
  EquipmentStoppageLog,
  initialEquipmentStoppageLogs,
} from '../types';
import {
  auditEquipmentPerformance,
  getEquipmentCategoryInfo,
  compareEquipmentSequential,
  getStoppageCategoryDetails,
  EquipmentAuditItem,
  CategoryBenchmarkData,
  PerformanceHealthStatus,
} from '../utils/performanceAudit';
import ExecutiveBossPerformanceReport from './ExecutiveBossPerformanceReport';
import { TipperIdleDeductionAudit } from './TipperIdleDeductionAudit';
import {
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Clock,
  Fuel,
  Truck,
  Activity,
  TrendingDown,
  TrendingUp,
  Download,
  Printer,
  Search,
  Filter,
  RefreshCw,
  Calendar,
  Layers,
  Zap,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Info,
  SlidersHorizontal,
  X,
  Award,
  BarChart3,
  Flame,
  FileSpreadsheet,
  ShieldCheck,
  FileText,
  Wrench,
  Plus,
  Edit3,
  Trash2,
} from 'lucide-react';

interface EquipmentPerformanceViewProps {
  equipmentReadings: EquipmentReading[];
  dieselConsumptions: DieselConsumption[];
  coalProduction: CoalProduction[];
  overburdenRemovals: OverburdenRemoval[];
  options: DropdownOptions;
}

type TimeframeMode = 'today' | 'daywise' | 'biweekly' | 'weekly' | 'monthly' | 'custom';

export default function EquipmentPerformanceView({
  equipmentReadings,
  dieselConsumptions,
  coalProduction,
  overburdenRemovals,
  options,
}: EquipmentPerformanceViewProps) {
  // Format dates helper
  const getTodayStr = () => new Date().toISOString().split('T')[0];

  // Available unique dates in all data
  const allAvailableDates = useMemo(() => {
    const dates = new Set<string>();
    equipmentReadings.forEach((r) => r.date && dates.add(r.date));
    dieselConsumptions.forEach((c) => c.date && dates.add(c.date));
    coalProduction.forEach((cp) => cp.date && dates.add(cp.date));
    overburdenRemovals.forEach((ob) => ob.date && dates.add(ob.date));
    return Array.from(dates).sort().reverse();
  }, [equipmentReadings, dieselConsumptions, coalProduction, overburdenRemovals]);

  // Latest date from dataset (or today if none)
  const latestDataDate = allAvailableDates.length > 0 ? allAvailableDates[0] : getTodayStr();

  // Timeframe states
  const [timeframeMode, setTimeframeMode] = useState<TimeframeMode>('monthly');
  const [selectedSingleDate, setSelectedSingleDate] = useState<string>(latestDataDate);
  const [selectedMonth, setSelectedMonth] = useState<string>(latestDataDate.slice(0, 7)); // YYYY-MM
  const [customStartDate, setCustomStartDate] = useState<string>(latestDataDate);
  const [customEndDate, setCustomEndDate] = useState<string>(latestDataDate);

  // View mode: 'fleet_audit' (main fleet overview), 'shift_analysis' (shift-wise breakdown), or 'tipper_idle_deduction' (10+ days idle & penalty)
  const [activeViewMode, setActiveViewMode] = useState<'fleet_audit' | 'shift_analysis' | 'tipper_idle_deduction'>('fleet_audit');

  // Shift Analysis filter
  const [shiftFilter, setShiftFilter] = useState<'ALL' | 'STOPPAGE_LOGGED' | 'SHIFT_IMBALANCE' | 'LOW_RUNNING' | 'WEAK_SHIFT_3' | 'TIPPERS_ONLY'>('ALL');

  // Stoppage & Delay Management State (localStorage persistence)
  const [stoppageLogs, setStoppageLogs] = useState<EquipmentStoppageLog[]>(() => {
    try {
      const saved = localStorage.getItem('app_equipment_stoppage_logs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (err) {
      console.error('Error loading stoppage logs:', err);
    }
    return initialEquipmentStoppageLogs;
  });

  useEffect(() => {
    try {
      localStorage.setItem('app_equipment_stoppage_logs', JSON.stringify(stoppageLogs));
    } catch (err) {
      console.error('Error saving stoppage logs:', err);
    }
  }, [stoppageLogs]);

  // Quick Stoppage Log Modal States
  const [stoppageModalOpen, setStoppageModalOpen] = useState<boolean>(false);
  const [stoppageEquipmentNo, setStoppageEquipmentNo] = useState<string>('');
  const [stoppageDate, setStoppageDate] = useState<string>('');
  const [stoppageShift, setStoppageShift] = useState<'1st Shift (A)' | '2nd Shift (B)' | '3rd Shift (C)' | 'Full Day'>('3rd Shift (C)');
  const [stoppageCategory, setStoppageCategory] = useState<EquipmentStoppageLog['reasonCategory']>('TYRE_PUNCTURE');
  const [stoppageDowntimeHours, setStoppageDowntimeHours] = useState<number>(3.5);
  const [stoppageTripsLost, setStoppageTripsLost] = useState<number>(5);
  const [stoppageDetails, setStoppageDetails] = useState<string>('');
  const [stoppageIncharge, setStoppageIncharge] = useState<string>('Shift Incharge');
  const [editingStoppageId, setEditingStoppageId] = useState<string | null>(null);

  // Filters & Search
  const [statusFilter, setStatusFilter] = useState<'ALL' | PerformanceHealthStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedEquipmentDetail, setSelectedEquipmentDetail] = useState<EquipmentAuditItem | null>(null);
  const [showBossReportModal, setShowBossReportModal] = useState<boolean>(false);

  // Update dates when latestDataDate changes if initial
  useEffect(() => {
    if (allAvailableDates.length > 0) {
      if (!selectedSingleDate) setSelectedSingleDate(allAvailableDates[0]);
      if (!selectedMonth) setSelectedMonth(allAvailableDates[0].slice(0, 7));
    }
  }, [allAvailableDates]);

  // Calculate active start and end date based on timeframe mode
  const { activeStartDate, activeEndDate, timeframeTitle, timeframeHindi } = useMemo(() => {
    const today = getTodayStr();

    if (timeframeMode === 'today') {
      const targetDate = allAvailableDates.includes(today) ? today : latestDataDate;
      return {
        activeStartDate: targetDate,
        activeEndDate: targetDate,
        timeframeTitle: `Today (${targetDate})`,
        timeframeHindi: `आज का दिन (${targetDate})`,
      };
    }

    if (timeframeMode === 'daywise') {
      return {
        activeStartDate: selectedSingleDate,
        activeEndDate: selectedSingleDate,
        timeframeTitle: `Date: ${selectedSingleDate}`,
        timeframeHindi: `दैनिक रिपोर्ट: ${selectedSingleDate}`,
      };
    }

    if (timeframeMode === 'biweekly') {
      // Bi-weekly: Last 3-4 days (Twice a week reporting window)
      const base = new Date(selectedSingleDate || latestDataDate);
      const start = new Date(base);
      start.setDate(base.getDate() - 3);
      const startStr = start.toISOString().split('T')[0];
      const endStr = base.toISOString().split('T')[0];
      return {
        activeStartDate: startStr,
        activeEndDate: endStr,
        timeframeTitle: `Bi-Weekly / 3-4 Days (${startStr} to ${endStr})`,
        timeframeHindi: `हफ्ते में 2 बार रिपोर्टिंग (${startStr} से ${endStr})`,
      };
    }

    if (timeframeMode === 'weekly') {
      // Last 7 days from selected single date or latest
      const base = new Date(selectedSingleDate || latestDataDate);
      const start = new Date(base);
      start.setDate(base.getDate() - 6);
      const startStr = start.toISOString().split('T')[0];
      const endStr = base.toISOString().split('T')[0];
      return {
        activeStartDate: startStr,
        activeEndDate: endStr,
        timeframeTitle: `Weekly (${startStr} to ${endStr})`,
        timeframeHindi: `साप्ताहिक रिपोर्ट (${startStr} से ${endStr})`,
      };
    }

    if (timeframeMode === 'monthly') {
      const month = selectedMonth || latestDataDate.slice(0, 7);
      const [year, m] = month.split('-').map(Number);
      const lastDay = new Date(year, m, 0).getDate();
      const startStr = `${month}-01`;
      const endStr = `${month}-${String(lastDay).padStart(2, '0')}`;
      return {
        activeStartDate: startStr,
        activeEndDate: endStr,
        timeframeTitle: `Monthly (${month})`,
        timeframeHindi: `मासिक रिपोर्ट (${month})`,
      };
    }

    // Custom
    return {
      activeStartDate: customStartDate,
      activeEndDate: customEndDate,
      timeframeTitle: `Custom (${customStartDate} to ${customEndDate})`,
      timeframeHindi: `कस्टम अवधि (${customStartDate} से ${customEndDate})`,
    };
  }, [timeframeMode, selectedSingleDate, selectedMonth, customStartDate, customEndDate, latestDataDate, allAvailableDates]);

  // Master unique equipment list
  const uniqueEquipments = useMemo(() => {
    const equipMap = new Map<string, string>();

    // 1. From options
    if (options.equipmentNos) {
      Object.entries(options.equipmentNos).forEach(([type, nos]) => {
        nos.forEach((no) => {
          if (no && no.trim()) {
            equipMap.set(no.trim(), type);
          }
        });
      });
    }

    // 2. From readings
    equipmentReadings.forEach((r) => {
      if (r.equipmentNo) {
        const no = r.equipmentNo.trim();
        if (!equipMap.has(no)) {
          equipMap.set(no, r.type || getEquipmentCategoryInfo('', no).shortName);
        }
      }
    });

    // 3. From diesel consumptions
    dieselConsumptions.forEach((c) => {
      if (c.equipmentNo) {
        const no = c.equipmentNo.trim();
        if (!equipMap.has(no)) {
          equipMap.set(no, c.equipmentType || getEquipmentCategoryInfo('', no).shortName);
        } else if (c.equipmentType && (!equipMap.get(no) || equipMap.get(no) === 'Other' || equipMap.get(no) === 'Tipper')) {
          const cat = getEquipmentCategoryInfo(c.equipmentType, no);
          if (cat.priority !== 20) {
            equipMap.set(no, c.equipmentType);
          }
        }
      }
    });

    // 4. From coal & OB
    coalProduction.forEach((cp) => {
      if (cp.doorNo && !equipMap.has(cp.doorNo.trim())) {
        equipMap.set(cp.doorNo.trim(), 'Tipper');
      }
    });

    overburdenRemovals.forEach((ob) => {
      if (ob.doorNo && !equipMap.has(ob.doorNo.trim())) {
        equipMap.set(ob.doorNo.trim(), 'Tipper');
      }
    });

    return Array.from(equipMap.entries()).map(([equipmentNo, type]) => ({
      equipmentNo,
      type: getEquipmentCategoryInfo(type, equipmentNo).shortName,
    }));
  }, [options, equipmentReadings, dieselConsumptions, coalProduction, overburdenRemovals]);

  // Run the Performance & Weak Equipment Audit Engine
  const { auditItems, summary } = useMemo(() => {
    return auditEquipmentPerformance(
      uniqueEquipments,
      equipmentReadings,
      dieselConsumptions,
      coalProduction,
      overburdenRemovals,
      activeStartDate,
      activeEndDate,
      stoppageLogs
    );
  }, [uniqueEquipments, equipmentReadings, dieselConsumptions, coalProduction, overburdenRemovals, activeStartDate, activeEndDate, stoppageLogs]);

  // Filtered audit items based on user selection
  const filteredAuditItems = useMemo(() => {
    return auditItems.filter((item) => {
      // Status filter
      if (statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }
      // Category filter
      if (categoryFilter !== 'ALL' && item.type.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchNo = item.equipmentNo.toLowerCase().includes(q);
        const matchType = item.type.toLowerCase().includes(q);
        const matchCat = item.categoryName.toLowerCase().includes(q);
        const matchIssue = (item.primaryIssue || '').toLowerCase().includes(q);
        const matchStoppage = (item.shifts.primaryStoppageReason || '').toLowerCase().includes(q);
        if (!matchNo && !matchType && !matchCat && !matchIssue && !matchStoppage) return false;
      }
      return true;
    });
  }, [auditItems, statusFilter, categoryFilter, searchQuery]);

  // Shift-specific filtered items
  const shiftAuditItems = useMemo(() => {
    return auditItems.filter((item) => {
      // 1. Shift filter
      if (shiftFilter === 'STOPPAGE_LOGGED') {
        if (!item.shifts.hasStoppageLog) return false;
      } else if (shiftFilter === 'LOW_RUNNING') {
        const isLowRunning = item.issues.some((i) => i.type === 'LOW_RUNNING' || i.type === 'ZERO_HOURS_WITH_FUEL' || i.type === 'ZERO_TRIPS');
        if (!isLowRunning && (item.hrsRun > 3.5 || item.totalTrips > 4)) return false;
      } else if (shiftFilter === 'SHIFT_IMBALANCE') {
        const hasImbalance = item.issues.some((i) => i.type === 'SHIFT_IMBALANCE') || Boolean(item.shifts.weakestShift && item.totalTrips >= 5);
        if (!hasImbalance) return false;
      } else if (shiftFilter === 'WEAK_SHIFT_3') {
        const isWeakShift3 = item.shifts.weakestShift?.includes('3rd') || item.shifts.weakestShift?.includes('C');
        if (!isWeakShift3) return false;
      } else if (shiftFilter === 'TIPPERS_ONLY') {
        if (item.type !== 'Tipper') return false;
      }

      // 2. Status filter
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;

      // 3. Category filter
      if (categoryFilter !== 'ALL' && item.type !== categoryFilter) return false;

      // 4. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchNo = item.equipmentNo.toLowerCase().includes(q);
        const matchType = item.type.toLowerCase().includes(q);
        const matchCat = item.categoryName.toLowerCase().includes(q);
        const matchWeak = (item.shifts.weakestShift || '').toLowerCase().includes(q);
        const matchIssue = (item.primaryIssue || '').toLowerCase().includes(q);
        const matchStoppage = (item.shifts.primaryStoppageReason || '').toLowerCase().includes(q);
        if (!matchNo && !matchType && !matchCat && !matchWeak && !matchIssue && !matchStoppage) return false;
      }

      return true;
    });
  }, [auditItems, shiftFilter, statusFilter, categoryFilter, searchQuery]);

  // Group filtered items by sequential categories for display
  const groupedAuditItems = useMemo(() => {
    const groupsMap = new Map<number, {
      priority: number;
      icon: string;
      categoryName: string;
      shortName: string;
      items: EquipmentAuditItem[];
      totalTrips: number;
      totalHrs: number;
      totalKms: number;
      totalDiesel: number;
      criticalCount: number;
      warningCount: number;
    }>();

    filteredAuditItems.forEach((item) => {
      if (!groupsMap.has(item.categoryPriority)) {
        groupsMap.set(item.categoryPriority, {
          priority: item.categoryPriority,
          icon: item.categoryIcon,
          categoryName: item.categoryName,
          shortName: item.type,
          items: [],
          totalTrips: 0,
          totalHrs: 0,
          totalKms: 0,
          totalDiesel: 0,
          criticalCount: 0,
          warningCount: 0,
        });
      }
      const g = groupsMap.get(item.categoryPriority)!;
      g.items.push(item);
      g.totalTrips += item.totalTrips;
      g.totalHrs += item.hrsRun;
      g.totalKms += item.kmsRun;
      g.totalDiesel += item.totalDieselConsumed;
      if (item.status === 'CRITICAL') g.criticalCount++;
      if (item.status === 'WARNING') g.warningCount++;
    });

    const groups = Array.from(groupsMap.values()).sort((a, b) => a.priority - b.priority);
    groups.forEach((g) => g.items.sort(compareEquipmentSequential));
    return groups;
  }, [filteredAuditItems]);

  // Top Critical Alert Items (for top alert notice board)
  const criticalItems = useMemo(() => {
    return auditItems.filter((i) => i.status === 'CRITICAL');
  }, [auditItems]);

  // Navigation handlers for single date
  const handlePrevDay = () => {
    if (allAvailableDates.length === 0) return;
    const currentIndex = allAvailableDates.indexOf(selectedSingleDate);
    if (currentIndex !== -1 && currentIndex < allAvailableDates.length - 1) {
      setSelectedSingleDate(allAvailableDates[currentIndex + 1]);
    } else {
      const d = new Date(selectedSingleDate);
      d.setDate(d.getDate() - 1);
      setSelectedSingleDate(d.toISOString().split('T')[0]);
    }
  };

  const handleNextDay = () => {
    if (allAvailableDates.length === 0) return;
    const currentIndex = allAvailableDates.indexOf(selectedSingleDate);
    if (currentIndex > 0) {
      setSelectedSingleDate(allAvailableDates[currentIndex - 1]);
    } else {
      const d = new Date(selectedSingleDate);
      d.setDate(d.getDate() + 1);
      setSelectedSingleDate(d.toISOString().split('T')[0]);
    }
  };

  // CSV / Excel Export Handler for Main Fleet Audit
  const handleDownloadCsv = () => {
    const headers = [
      'Equipment No',
      'Category',
      'Health Status',
      'Health Score (%)',
      'Total Trips',
      'Coal Tonnes',
      'Working Hours (Hrs)',
      'Distance (KM)',
      'Diesel Consumed (L)',
      'SFC (L/Hr)',
      'Mileage (KM/L)',
      'Trips / Hr',
      'Diagnosed Issues',
      'Action Recommendation',
    ];

    const rows = filteredAuditItems.map((item) => {
      const issuesText = item.issues.map((i) => `[${i.title}]`).join('; ') || 'None';
      return [
        `"${item.equipmentNo}"`,
        `"${item.type}"`,
        `"${item.status}"`,
        item.healthScore,
        item.totalTrips,
        item.totalCoalTonnes.toFixed(1),
        item.hrsRun.toFixed(1),
        item.kmsRun.toFixed(1),
        item.totalDieselConsumed.toFixed(1),
        item.fuelEfficiencyLHr > 0 ? item.fuelEfficiencyLHr.toFixed(2) : '0.00',
        item.mileageKmL > 0 ? item.mileageKmL.toFixed(2) : '0.00',
        item.tripsPerHr > 0 ? item.tripsPerHr.toFixed(2) : '0.00',
        `"${issuesText.replace(/"/g, '""')}"`,
        `"${item.recommendation.replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MineMS_Equipment_Performance_Audit_${activeStartDate}_to_${activeEndDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Stoppage Management Handlers
  const handleOpenAddStoppage = (
    equipmentNo: string,
    shiftName?: string,
    defaultCategory?: EquipmentStoppageLog['reasonCategory']
  ) => {
    setEditingStoppageId(null);
    setStoppageEquipmentNo(equipmentNo);
    setStoppageDate(selectedSingleDate || activeStartDate || getTodayStr());

    if (shiftName?.includes('1') || shiftName?.includes('A')) {
      setStoppageShift('1st Shift (A)');
    } else if (shiftName?.includes('2') || shiftName?.includes('B')) {
      setStoppageShift('2nd Shift (B)');
    } else if (shiftName?.includes('3') || shiftName?.includes('C')) {
      setStoppageShift('3rd Shift (C)');
    } else {
      setStoppageShift('3rd Shift (C)');
    }

    setStoppageCategory(defaultCategory || 'TYRE_PUNCTURE');
    setStoppageDowntimeHours(3.5);
    setStoppageTripsLost(5);
    setStoppageDetails('');
    setStoppageIncharge('Shift Incharge');
    setStoppageModalOpen(true);
  };

  const handleOpenEditStoppage = (log: EquipmentStoppageLog) => {
    setEditingStoppageId(log.id);
    setStoppageEquipmentNo(log.equipmentNo);
    setStoppageDate(log.date);
    setStoppageShift(log.shift);
    setStoppageCategory(log.reasonCategory);
    setStoppageDowntimeHours(log.downtimeHours);
    setStoppageTripsLost(log.tripsLostEstimate || 0);
    setStoppageDetails(log.reasonDetails);
    setStoppageIncharge(log.loggedBy || 'Shift Incharge');
    setStoppageModalOpen(true);
  };

  const handleSaveStoppageLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stoppageEquipmentNo) return;

    if (editingStoppageId) {
      setStoppageLogs((prev) =>
        prev.map((s) =>
          s.id === editingStoppageId
            ? {
                ...s,
                equipmentNo: stoppageEquipmentNo,
                date: stoppageDate,
                shift: stoppageShift,
                reasonCategory: stoppageCategory,
                downtimeHours: Number(stoppageDowntimeHours) || 0,
                tripsLostEstimate: Number(stoppageTripsLost) || 0,
                reasonDetails: stoppageDetails,
                loggedBy: stoppageIncharge,
              }
            : s
        )
      );
    } else {
      const newLog: EquipmentStoppageLog = {
        id: `stp_${Date.now()}`,
        equipmentNo: stoppageEquipmentNo,
        date: stoppageDate,
        shift: stoppageShift,
        reasonCategory: stoppageCategory,
        downtimeHours: Number(stoppageDowntimeHours) || 0,
        tripsLostEstimate: Number(stoppageTripsLost) || 0,
        reasonDetails: stoppageDetails,
        loggedBy: stoppageIncharge,
        createdAt: new Date().toISOString(),
      };
      setStoppageLogs((prev) => [newLog, ...prev]);
    }

    setStoppageModalOpen(false);
  };

  const handleDeleteStoppageLog = (id: string) => {
    setStoppageLogs((prev) => prev.filter((s) => s.id !== id));
  };

  // CSV Export Handler for Shift Performance Report
  const handleDownloadShiftCsv = () => {
    const headers = [
      'Equipment No',
      'Category',
      'Health Status',
      'Health Score (%)',
      'Shift 1 (6AM-2PM) Coal Trips',
      'Shift 1 OB Trips',
      'Shift 1 Total Trips',
      'Shift 1 Coal Tonnes',
      'Shift 1 Diesel (L)',
      'Shift 1 Stoppage / Idle Reason',
      'Shift 2 (2PM-10PM) Coal Trips',
      'Shift 2 OB Trips',
      'Shift 2 Total Trips',
      'Shift 2 Coal Tonnes',
      'Shift 2 Diesel (L)',
      'Shift 2 Stoppage / Idle Reason',
      'Shift 3 (10PM-6AM) Coal Trips',
      'Shift 3 OB Trips',
      'Shift 3 Total Trips',
      'Shift 3 Coal Tonnes',
      'Shift 3 Diesel (L)',
      'Shift 3 Stoppage / Idle Reason',
      'Total Trips',
      'Total Coal Tonnes',
      'Total Working Hrs',
      'Shift Capacity Target (8H)',
      'Total Diesel (L)',
      'Diesel / Trip (L)',
      'Weakest Shift',
      'Best Shift',
      'Total Downtime (Hrs)',
      'Primary Stoppage Reason / Root Cause',
      'Shift & Low Running Diagnostic',
    ];

    const rows = shiftAuditItems.map((item) => {
      const s = item.shifts;
      const issuesText = item.issues.map((i) => `[${i.title}]`).join('; ') || 'Normal';
      const s1Reason = s.shift1Stoppage ? `${s.shift1Stoppage.categoryLabel} (${s.shift1Stoppage.downtimeHours}h): ${s.shift1Stoppage.details}` : 'Normal';
      const s2Reason = s.shift2Stoppage ? `${s.shift2Stoppage.categoryLabel} (${s.shift2Stoppage.downtimeHours}h): ${s.shift2Stoppage.details}` : 'Normal';
      const s3Reason = s.shift3Stoppage ? `${s.shift3Stoppage.categoryLabel} (${s.shift3Stoppage.downtimeHours}h): ${s.shift3Stoppage.details}` : 'Normal';

      return [
        `"${item.equipmentNo}"`,
        `"${item.type}"`,
        `"${item.status}"`,
        item.healthScore,
        s.shift1CoalTrips,
        s.shift1ObTrips,
        s.shift1TotalTrips,
        s.shift1CoalTonnes.toFixed(1),
        s.shift1Diesel.toFixed(1),
        `"${s1Reason.replace(/"/g, '""')}"`,
        s.shift2CoalTrips,
        s.shift2ObTrips,
        s.shift2TotalTrips,
        s.shift2CoalTonnes.toFixed(1),
        s.shift2Diesel.toFixed(1),
        `"${s2Reason.replace(/"/g, '""')}"`,
        s.shift3CoalTrips,
        s.shift3ObTrips,
        s.shift3TotalTrips,
        s.shift3CoalTonnes.toFixed(1),
        s.shift3Diesel.toFixed(1),
        `"${s3Reason.replace(/"/g, '""')}"`,
        item.totalTrips,
        item.totalCoalTonnes.toFixed(1),
        item.hrsRun.toFixed(1),
        '8.0 Hrs/Shift',
        item.totalDieselConsumed.toFixed(1),
        item.dieselPerTrip > 0 ? item.dieselPerTrip.toFixed(1) : '0.0',
        `"${s.weakestShift || 'Balanced'}"`,
        `"${s.bestShift || 'N/A'}"`,
        s.totalDowntimeHours.toFixed(1),
        `"${(s.primaryStoppageReason || 'None').replace(/"/g, '""')}"`,
        `"${issuesText.replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MineMS_Shift_Wise_Performance_Audit_${activeStartDate}_to_${activeEndDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print Report Handler
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* 1. Header & Live Audit Badge */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span className="p-2 bg-rose-50 text-rose-600 rounded-xl border border-rose-100">
              <ShieldAlert className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                Equipment Performance & Weak Alerts
                <span className="text-xs bg-rose-100 text-rose-800 font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider border border-rose-200">
                  Auto-Audit Active
                </span>
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                उपकरण परफॉरमेंस, ट्रिप, डीजल खपत, वर्किंग ऑवर्स व माइलेज का स्वचालित मूल्यांकन एवं अलर्ट्स
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls: Boss Report, Export & Print */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setShowBossReportModal(true)}
            className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition shadow-sm"
            title="Open Executive Management Print Preview for Boss Reporting"
          >
            <FileText className="w-4 h-4 text-indigo-200" />
            <span>👑 Boss Report (मैनेजमेंट शीट)</span>
          </button>
          <button
            onClick={handleDownloadCsv}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
            title="Download Performance Audit as CSV/Excel"
          >
            <Download className="w-4 h-4" />
            <span>CSV Excel</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-xs"
            title="Print Formatted Performance Report"
          >
            <Printer className="w-4 h-4" />
            <span>Print View</span>
          </button>
        </div>
      </div>

      {/* 2. Mode Switcher (Fleet Overview vs Shift Analysis) & Timeframe Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        {/* Main View Mode Selector Tabs */}
        <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2 bg-slate-100 p-1.5 rounded-2xl flex-wrap gap-y-1">
            <button
              onClick={() => setActiveViewMode('fleet_audit')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-black transition ${
                activeViewMode === 'fleet_audit'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>📊 Fleet Performance & Alerts (समग्र फ्लीट)</span>
            </button>
            <button
              onClick={() => setActiveViewMode('shift_analysis')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-black transition ${
                activeViewMode === 'shift_analysis'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>⏱️ Shift-Wise (A/B/C) & Stoppage (शिफ्ट-वार विश्लेषण)</span>
              {summary.shiftSummary && summary.shiftSummary.shift3TotalTrips < summary.shiftSummary.shift1TotalTrips && (
                <span className="bg-amber-400 text-amber-950 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                  Shift C Weak
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveViewMode('tipper_idle_deduction')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-black transition ${
                activeViewMode === 'tipper_idle_deduction'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>🚛 Idle Tippers & Penalty Audit (खड़ी गाड़ियाँ व पेनाल्टी ऑडिट)</span>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                activeViewMode === 'tipper_idle_deduction'
                  ? 'bg-white text-rose-700'
                  : 'bg-rose-100 text-rose-800'
              }`}>
                Custom Days Filter
              </span>
            </button>
          </div>

          <div className="text-xs font-bold text-slate-700 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <span>Audit Dates: </span>
            <span className="font-mono text-indigo-900 font-extrabold">{activeStartDate} to {activeEndDate}</span>
          </div>
        </div>

        {/* Timeframe Mode Switcher */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-xl flex-wrap gap-y-1">
            <button
              onClick={() => setTimeframeMode('today')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                timeframeMode === 'today'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📌 Today (आज)
            </button>
            <button
              onClick={() => setTimeframeMode('daywise')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                timeframeMode === 'daywise'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📅 Day-Wise (दैनिक)
            </button>
            <button
              onClick={() => setTimeframeMode('biweekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                timeframeMode === 'biweekly'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ⚡ Bi-Weekly (हफ्ते में 2 बार)
            </button>
            <button
              onClick={() => setTimeframeMode('weekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                timeframeMode === 'weekly'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📊 Weekly (7 दिन)
            </button>
            <button
              onClick={() => setTimeframeMode('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                timeframeMode === 'monthly'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📆 Monthly (मासिक)
            </button>
            <button
              onClick={() => setTimeframeMode('custom')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                timeframeMode === 'custom'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              🗓️ Custom Range
            </button>
          </div>
        </div>

        {/* Dynamic Controls based on selected timeframe */}
        {(timeframeMode === 'daywise' || timeframeMode === 'biweekly' || timeframeMode === 'weekly') && (
          <div className="flex items-center gap-3 pt-2 border-t border-slate-100 flex-wrap">
            <button
              onClick={handlePrevDay}
              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
              title="Previous Available Day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center space-x-2">
              <label className="text-xs font-bold text-slate-600">
                {timeframeMode === 'daywise' ? 'Select Date:' : 'End/Base Date:'}
              </label>
              <input
                type="date"
                value={selectedSingleDate}
                onChange={(e) => setSelectedSingleDate(e.target.value)}
                className="px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
              />
            </div>
            <button
              onClick={handleNextDay}
              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
              title="Next Available Day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="text-[11px] text-slate-500 font-medium ml-2">
              {timeframeMode === 'biweekly' && '📌 Evaluates 3-4 days period for twice-a-week boss reporting'}
              {timeframeMode === 'weekly' && '📌 Evaluates full 7 days rolling period'}
            </span>
          </div>
        )}

        {timeframeMode === 'monthly' && (
          <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
            <label className="text-xs font-bold text-slate-600">Select Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
            />
          </div>
        )}

        {timeframeMode === 'custom' && (
          <div className="flex items-center gap-3 pt-2 border-t border-slate-100 flex-wrap">
            <div className="flex items-center space-x-2">
              <label className="text-xs font-bold text-slate-600">From:</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
              />
            </div>
            <div className="flex items-center space-x-2">
              <label className="text-xs font-bold text-slate-600">To:</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
              />
            </div>
          </div>
        )}
      </div>

      {/* 2.5 Mine Fleet Benchmarks & Performance Logic Explanation Card */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-indigo-600" />
            <span className="text-xs font-black text-slate-900 uppercase tracking-wider">
              Mine Fleet Average Limits & Evaluation Logic (तुलनात्मक विश्लेषण मानक)
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            मशीनों का मूल्यांकन वास्तविक माइन औसत (Fleet Average) के आधार पर होता है
          </span>
        </div>

        {/* Dynamic Category Benchmark Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {(Object.values(summary.categoryBenchmarks || {}) as CategoryBenchmarkData[])
            .sort((a, b) => a.priority - b.priority)
            .slice(0, 6)
            .map((b) => (
              <div key={b.shortName} className="p-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs text-xs">
                <div className="font-black text-slate-800 text-[11px] truncate flex items-center gap-1">
                  <span>{b.icon}</span> {b.shortName}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-600 space-y-0.5">
                  <div>Avg SFC: <b className="text-slate-900">{b.fleetAvgSfc} L/H</b></div>
                  {b.fleetAvgMileage > 0 && b.shortName === 'Tipper' && (
                    <div>Avg Mileage: <b className="text-teal-800">{b.fleetAvgMileage} KM/L</b></div>
                  )}
                  {b.fleetAvgDieselPerTrip > 0 && b.shortName === 'Tipper' && (
                    <div>Avg Fuel/Trip: <b className="text-indigo-800">{b.fleetAvgDieselPerTrip} L/T</b></div>
                  )}
                </div>
              </div>
            ))}
        </div>

        <p className="text-[11px] text-slate-600 pt-1 leading-relaxed">
          💡 <b>परफॉरमेंस नियम:</b> यदि किसी उपकरण में डीजल भरा गया है और वह उच्च ट्रिप, टनेज एवं सामान्य औसत दे रहा है, तो वह <b>Strong Performer</b> है। Weak Alert केवल तभी ट्रिगर होता है जब डीजल खपत के मुकाबले औसत कम हो (जैसे SFC लिमिट से बहुत अधिक, माइलेज बहुत कम, या बिना काम के डीजल बर्न)।
        </p>
      </div>

      {/* 3. High-Priority Red Alert Notice Board for Critical Weak Machines */}
      {criticalItems.length > 0 && (
        <div className="bg-rose-50 border-2 border-rose-400/80 rounded-2xl p-5 shadow-sm space-y-3 animate-in fade-in duration-300">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center space-x-2.5">
              <span className="w-3 h-3 rounded-full bg-rose-600 animate-ping" />
              <span className="text-sm font-black text-rose-950 uppercase tracking-wide flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                🚨 CRITICAL PERFORMANCE ALERT: {criticalItems.length} MACHINE(S) UNDERPERFORMING
              </span>
            </div>
            <button
              onClick={() => setStatusFilter(statusFilter === 'CRITICAL' ? 'ALL' : 'CRITICAL')}
              className="text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white px-3 py-1 rounded-lg transition shadow-xs"
            >
              {statusFilter === 'CRITICAL' ? 'Show All Machines' : 'Filter to Red Alerts Only'}
            </button>
          </div>

          <p className="text-xs text-rose-800 font-medium">
            नीचे दिए गए उपकरणों में अत्यधिक डीजल खपत, शून्य ट्रिप, या असामान्य SFC पाया गया है। तुरंत समीक्षा करें:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {criticalItems.slice(0, 6).map((item) => (
              <div
                key={item.equipmentNo}
                onClick={() => setSelectedEquipmentDetail(item)}
                className="bg-white/90 hover:bg-white p-3 rounded-xl border border-rose-200 hover:border-rose-400 transition cursor-pointer shadow-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-extrabold text-slate-900 text-xs">{item.equipmentNo}</span>
                    <span className="text-[10px] bg-slate-100 px-1.5 py-0.2 rounded font-bold text-slate-600">
                      {item.type}
                    </span>
                  </div>
                  <span className="text-[10px] font-black bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full border border-rose-200">
                    Health: {item.healthScore}%
                  </span>
                </div>
                <div className="text-[11px] font-bold text-rose-900 line-clamp-1">
                  ⚠️ {item.primaryIssue || 'Severe fuel/trip mismatch'}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-1 border-t border-slate-100">
                  <span>Trips: <b className="text-slate-900">{item.totalTrips}</b></span>
                  <span>Fuel: <b className="text-purple-700">{item.totalDieselConsumed.toFixed(0)}L</b></span>
                  <span>SFC: <b className="text-rose-700 font-bold">{item.fuelEfficiencyLHr.toFixed(1)} L/H</b></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW MODE 1: FLEET PERFORMANCE AUDIT */}
      {activeViewMode === 'fleet_audit' && (
        <div className="space-y-6">
          {/* 4. KPI Stat Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Critical Weak */}
        <div
          onClick={() => setStatusFilter('CRITICAL')}
          className={`p-4 rounded-2xl border transition cursor-pointer shadow-xs ${
            statusFilter === 'CRITICAL'
              ? 'bg-rose-100 border-rose-400 ring-2 ring-rose-400'
              : 'bg-rose-50/70 border-rose-200 hover:bg-rose-100/70'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-700">🔴 Critical Weak</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-rose-900">{summary.criticalCount}</div>
          <div className="text-[10px] text-rose-600 font-semibold mt-0.5">Urgent Action Req.</div>
        </div>

        {/* Watchlist */}
        <div
          onClick={() => setStatusFilter('WARNING')}
          className={`p-4 rounded-2xl border transition cursor-pointer shadow-xs ${
            statusFilter === 'WARNING'
              ? 'bg-amber-100 border-amber-400 ring-2 ring-amber-400'
              : 'bg-amber-50/70 border-amber-200 hover:bg-amber-100/70'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">⚠️ Watchlist</span>
            <AlertCircle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-amber-900">{summary.warningCount}</div>
          <div className="text-[10px] text-amber-600 font-semibold mt-0.5">Moderate Deficit</div>
        </div>

        {/* Optimal */}
        <div
          onClick={() => setStatusFilter('GOOD')}
          className={`p-4 rounded-2xl border transition cursor-pointer shadow-xs ${
            statusFilter === 'GOOD'
              ? 'bg-emerald-100 border-emerald-400 ring-2 ring-emerald-400'
              : 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-100/70'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">🟢 Optimal</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-900">{summary.goodCount}</div>
          <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">Healthy Output</div>
        </div>

        {/* Total Trips */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Total Trips</span>
            <Truck className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{summary.totalTrips.toLocaleString()}</div>
          <div className="text-[10px] text-slate-500 font-semibold mt-0.5">
            {summary.totalCoalTonnes > 0 ? `${Math.round(summary.totalCoalTonnes)} T Coal` : 'Coal + OB'}
          </div>
        </div>

        {/* Total Diesel */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Total Diesel</span>
            <Fuel className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-purple-950 font-mono">
            {Math.round(summary.totalDiesel).toLocaleString()} L
          </div>
          <div className="text-[10px] text-purple-700 font-semibold mt-0.5">
            Avg: {summary.overallAvgSfc.toFixed(1)} L/H
          </div>
        </div>

        {/* Est. Wasted Fuel */}
        <div className="p-4 rounded-2xl bg-rose-50/40 border border-rose-100 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-700">Est. Excess Fuel</span>
            <TrendingDown className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-rose-900 font-mono">
            ~{Math.round(summary.excessDieselWastedEstimate)} L
          </div>
          <div className="text-[10px] text-rose-600 font-semibold mt-0.5">Above Benchmark</div>
        </div>
      </div>

      {/* 5. Filter & Search Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between flex-wrap gap-4">
        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Filter:
          </span>
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1 rounded-xl text-xs font-extrabold transition ${
              statusFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All ({auditItems.length})
          </button>
          <button
            onClick={() => setStatusFilter('CRITICAL')}
            className={`px-3 py-1 rounded-xl text-xs font-extrabold transition flex items-center gap-1 ${
              statusFilter === 'CRITICAL'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            🔴 Critical Weak ({summary.criticalCount})
          </button>
          <button
            onClick={() => setStatusFilter('WARNING')}
            className={`px-3 py-1 rounded-xl text-xs font-extrabold transition flex items-center gap-1 ${
              statusFilter === 'WARNING'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
            }`}
          >
            ⚠️ Watchlist ({summary.warningCount})
          </button>
          <button
            onClick={() => setStatusFilter('GOOD')}
            className={`px-3 py-1 rounded-xl text-xs font-extrabold transition flex items-center gap-1 ${
              statusFilter === 'GOOD'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            🟢 Optimal ({summary.goodCount})
          </button>
        </div>

        {/* Category & Search */}
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
          >
            <option value="ALL">All Categories (सभी उपकरण)</option>
            <option value="Excavator">Excavators & Shovels</option>
            <option value="Dozer">Bull Dozers</option>
            <option value="Grader">Motor Graders</option>
            <option value="Drill Machine">Drill Machines & Compressors</option>
            <option value="JCB & Loader">JCB & Loaders / Payloaders</option>
            <option value="Tipper">Tippers & Dumpers (Hyva)</option>
            <option value="Water Tanker">Water Tankers (सहायक)</option>
            <option value="Diesel Bowser">Diesel Bowsers (सहायक)</option>
            <option value="Lmv & Utilities">LMV & Utilities (सहायक)</option>
            <option value="Roller">Rollers & Compactors (सहायक)</option>
            <option value="Crane">Cranes & Hydra (सहायक)</option>
            <option value="DG Set">DG Sets & Generators (सहायक)</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search machine no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-44 focus:w-60 transition-all"
            />
          </div>
        </div>
      </div>

      {/* 6. Detailed Performance Table with Sequential Category Groups */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <span className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">
              Diagnostic Audit Breakdown ({filteredAuditItems.length} Units Found)
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            Production Priority: Excavator &bull; Dozer &bull; Grader &bull; Drill &bull; JCB/Loader &bull; Tipper &bull; Supporting Fleet
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 uppercase font-black tracking-wider text-[10px] border-b border-slate-200">
                <th className="py-3 px-4">Health Status</th>
                <th className="py-3 px-4">Equipment No</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-center">Total Trips</th>
                <th className="py-3 px-4 text-center">Coal (T)</th>
                <th className="py-3 px-4 text-center">Hrs Run</th>
                <th className="py-3 px-4 text-center">KM Run</th>
                <th className="py-3 px-4 text-center">Diesel (L)</th>
                <th className="py-3 px-4 text-center bg-rose-50/50 text-rose-900">SFC (L/Hr)</th>
                <th className="py-3 px-4 text-center bg-teal-50/50 text-teal-900">Mileage (KM/L)</th>
                <th className="py-3 px-4 text-left">Diagnosed Issues & Alert Reason</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans">
              {groupedAuditItems.length > 0 ? (
                groupedAuditItems.map((group) => (
                  <React.Fragment key={group.categoryName}>
                    {/* Category Header Row */}
                    <tr className="bg-slate-100/90 border-t-2 border-b border-slate-300">
                      <td colSpan={12} className="py-2.5 px-4 text-left">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="text-base leading-none">{group.icon}</span>
                            <span className="font-extrabold font-sans text-xs text-slate-900 tracking-wider uppercase">
                              {group.categoryName}
                            </span>
                            <span className="bg-white text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-slate-300">
                              {group.items.length} units
                            </span>
                            {group.criticalCount > 0 && (
                              <span className="bg-rose-100 text-rose-800 text-[10px] font-black px-2 py-0.5 rounded-full border border-rose-300">
                                🚨 {group.criticalCount} Critical
                              </span>
                            )}
                          </div>
                          <div className="flex items-center space-x-4 text-[10px] text-slate-600 font-mono">
                            <span>Hrs: <b className="text-indigo-800 font-bold">{group.totalHrs.toFixed(1)}</b></span>
                            <span>KMs: <b className="text-emerald-800 font-bold">{group.totalKms.toFixed(1)}</b></span>
                            <span>Diesel: <b className="text-purple-800 font-bold">{Math.round(group.totalDiesel)} L</b></span>
                            {group.totalTrips > 0 && (
                              <span>Trips: <b className="text-slate-900 font-bold">{group.totalTrips}</b></span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>

                    {/* Machine Rows */}
                    {group.items.map((item) => {
                      const isCritical = item.status === 'CRITICAL';
                      const isWarning = item.status === 'WARNING';

                      return (
                        <tr
                          key={item.equipmentNo}
                          onClick={() => setSelectedEquipmentDetail(item)}
                          className={`hover:bg-slate-50 transition cursor-pointer ${
                            isCritical
                              ? 'bg-rose-50/40 border-l-4 border-rose-500'
                              : isWarning
                              ? 'bg-amber-50/30 border-l-4 border-amber-400'
                              : ''
                          }`}
                        >
                          {/* Health Status */}
                          <td className="py-3 px-4">
                            {item.status === 'CRITICAL' && (
                              <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 text-[10px] font-black px-2 py-0.5 rounded-full border border-rose-300">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                                🔴 CRITICAL ({item.healthScore}%)
                              </span>
                            )}
                            {item.status === 'WARNING' && (
                              <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-[10px] font-black px-2 py-0.5 rounded-full border border-amber-300">
                                ⚠️ WATCHLIST ({item.healthScore}%)
                              </span>
                            )}
                            {item.status === 'GOOD' && (
                              <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                                🟢 OPTIMAL ({item.healthScore}%)
                              </span>
                            )}
                            {item.status === 'IDLE' && (
                              <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-500 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                ⚪ IDLE
                              </span>
                            )}
                          </td>

                          {/* Equipment No */}
                          <td className="py-3 px-4 font-black text-slate-900 text-xs">
                            {item.equipmentNo}
                          </td>

                          {/* Category Short */}
                          <td className="py-3 px-4">
                            <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600">
                              {item.type}
                            </span>
                          </td>

                          {/* Total Trips */}
                          <td className="py-3 px-4 text-center font-mono font-bold text-slate-800">
                            {item.totalTrips > 0 ? item.totalTrips : '-'}
                          </td>

                          {/* Coal Tonnes */}
                          <td className="py-3 px-4 text-center font-mono font-bold text-cyan-700">
                            {item.totalCoalTonnes > 0 ? item.totalCoalTonnes.toFixed(1) : '-'}
                          </td>

                          {/* Hrs Run */}
                          <td className="py-3 px-4 text-center font-mono font-bold text-indigo-900 bg-indigo-50/20">
                            {item.hrsRun > 0 ? item.hrsRun.toFixed(1) : '-'}
                          </td>

                          {/* KM Run */}
                          <td className="py-3 px-4 text-center font-mono font-bold text-emerald-900 bg-emerald-50/20">
                            {item.kmsRun > 0 ? item.kmsRun.toFixed(1) : '-'}
                          </td>

                          {/* Diesel Consumed */}
                          <td className="py-3 px-4 text-center font-mono font-extrabold text-purple-900 bg-purple-50/20">
                            {item.totalDieselConsumed > 0 ? `${item.totalDieselConsumed.toFixed(0)} L` : '-'}
                          </td>

                          {/* SFC (L/Hr) */}
                          <td className="py-3 px-4 text-center font-mono font-black bg-rose-50/30">
                            {item.fuelEfficiencyLHr > 0 ? (
                              <span
                                className={
                                  item.fuelEfficiencyLHr > 35
                                    ? 'text-rose-700 font-black'
                                    : item.fuelEfficiencyLHr > 25
                                    ? 'text-amber-700 font-bold'
                                    : 'text-slate-800'
                                }
                              >
                                {item.fuelEfficiencyLHr.toFixed(2)}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>

                          {/* Mileage (KM/L) */}
                          <td className="py-3 px-4 text-center font-mono font-black bg-teal-50/30">
                            {item.mileageKmL > 0 ? (
                              <span
                                className={
                                  item.mileageKmL < 1.8
                                    ? 'text-rose-700 font-black'
                                    : item.mileageKmL < 2.6
                                    ? 'text-amber-700 font-bold'
                                    : 'text-teal-800'
                                }
                              >
                                {item.mileageKmL.toFixed(2)}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>

                          {/* Issues / Reason */}
                          <td className="py-3 px-4">
                            {item.issues.length > 0 ? (
                              <div className="space-y-1">
                                {item.issues.map((issue, idx) => (
                                  <div
                                    key={idx}
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block mr-1 ${
                                      issue.severity === 'CRITICAL'
                                        ? 'bg-rose-100 text-rose-900 border-rose-300'
                                        : 'bg-amber-100 text-amber-900 border-amber-300'
                                    }`}
                                  >
                                    ⚠️ {issue.title}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-emerald-700 font-medium">
                                ✓ Normal Performance
                              </span>
                            )}
                          </td>

                          {/* Action button */}
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEquipmentDetail(item);
                              }}
                              className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2.5 py-1 rounded-lg transition"
                            >
                              View Audit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))
              ) : (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-slate-400 font-medium">
                    No equipment performance records found matching the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )}

      {/* VIEW MODE 2: SHIFT-WISE (A / B / C) & LOW RUNNING ANALYSIS */}
      {activeViewMode === 'shift_analysis' && (
        <div className="space-y-6">
          {/* 3-Shift Fleet Production & Trip Distribution Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1st Shift / Shift A */}
            <div className="bg-amber-50/70 border border-amber-200/90 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-xl">🌅</span>
                  <div>
                    <h3 className="font-black text-amber-950 text-sm tracking-tight">
                      1st Shift / Shift A
                    </h3>
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                      6:00 AM – 2:00 PM (8 Hrs)
                    </span>
                  </div>
                </div>
                <span className="text-xs font-mono font-black text-amber-900 bg-amber-200/70 px-2.5 py-1 rounded-xl">
                  {summary.shiftSummary?.shift1TotalTrips || 0} Trips
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-amber-200/60 font-mono text-xs">
                <div className="bg-white/80 p-2 rounded-xl border border-amber-100">
                  <span className="text-[10px] font-sans font-bold text-slate-500 block">Coal Production</span>
                  <b className="text-cyan-800 text-sm">{(summary.shiftSummary?.shift1CoalTonnes || 0).toFixed(1)} T</b>
                  <span className="text-[10px] text-slate-400 block font-sans">
                    ({summary.shiftSummary?.shift1CoalTrips || 0} Coal Trips)
                  </span>
                </div>
                <div className="bg-white/80 p-2 rounded-xl border border-amber-100">
                  <span className="text-[10px] font-sans font-bold text-slate-500 block">OB Removal Trips</span>
                  <b className="text-amber-900 text-sm">{summary.shiftSummary?.shift1ObTrips || 0} Trips</b>
                  <span className="text-[10px] text-slate-400 block font-sans">Overburden</span>
                </div>
                <div className="bg-white/80 p-2 rounded-xl border border-amber-100 col-span-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-sans font-bold text-slate-500">Diesel Consumed:</span>
                    <b className="text-purple-900 ml-1.5">{(summary.shiftSummary?.shift1Diesel || 0).toFixed(0)} L</b>
                  </div>
                  <span className="text-[10px] font-sans text-amber-800 font-extrabold">
                    {summary.shiftSummary?.activeTippersCount || 0} Tippers Deployed
                  </span>
                </div>
              </div>
            </div>

            {/* 2nd Shift / Shift B */}
            <div className="bg-blue-50/70 border border-blue-200/90 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-xl">☀️</span>
                  <div>
                    <h3 className="font-black text-blue-950 text-sm tracking-tight">
                      2nd Shift / Shift B
                    </h3>
                    <span className="text-[10px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-full">
                      2:00 PM – 10:00 PM (8 Hrs)
                    </span>
                  </div>
                </div>
                <span className="text-xs font-mono font-black text-blue-900 bg-blue-200/70 px-2.5 py-1 rounded-xl">
                  {summary.shiftSummary?.shift2TotalTrips || 0} Trips
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-blue-200/60 font-mono text-xs">
                <div className="bg-white/80 p-2 rounded-xl border border-blue-100">
                  <span className="text-[10px] font-sans font-bold text-slate-500 block">Coal Production</span>
                  <b className="text-cyan-800 text-sm">{(summary.shiftSummary?.shift2CoalTonnes || 0).toFixed(1)} T</b>
                  <span className="text-[10px] text-slate-400 block font-sans">
                    ({summary.shiftSummary?.shift2CoalTrips || 0} Coal Trips)
                  </span>
                </div>
                <div className="bg-white/80 p-2 rounded-xl border border-blue-100">
                  <span className="text-[10px] font-sans font-bold text-slate-500 block">OB Removal Trips</span>
                  <b className="text-blue-900 text-sm">{summary.shiftSummary?.shift2ObTrips || 0} Trips</b>
                  <span className="text-[10px] text-slate-400 block font-sans">Overburden</span>
                </div>
                <div className="bg-white/80 p-2 rounded-xl border border-blue-100 col-span-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-sans font-bold text-slate-500">Diesel Consumed:</span>
                    <b className="text-purple-900 ml-1.5">{(summary.shiftSummary?.shift2Diesel || 0).toFixed(0)} L</b>
                  </div>
                  <span className="text-[10px] font-sans text-blue-800 font-extrabold">
                    {summary.shiftSummary?.activeTippersCount || 0} Tippers Deployed
                  </span>
                </div>
              </div>
            </div>

            {/* 3rd Shift / Shift C (Night) */}
            <div className="bg-indigo-50/70 border border-indigo-200/90 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-xl">🌙</span>
                  <div>
                    <h3 className="font-black text-indigo-950 text-sm tracking-tight">
                      3rd Shift / Shift C (Night)
                    </h3>
                    <span className="text-[10px] font-bold text-indigo-800 bg-indigo-100 px-2 py-0.5 rounded-full">
                      10:00 PM – 6:00 AM (8 Hrs)
                    </span>
                  </div>
                </div>
                <span className="text-xs font-mono font-black text-indigo-900 bg-indigo-200/70 px-2.5 py-1 rounded-xl">
                  {summary.shiftSummary?.shift3TotalTrips || 0} Trips
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-indigo-200/60 font-mono text-xs">
                <div className="bg-white/80 p-2 rounded-xl border border-indigo-100">
                  <span className="text-[10px] font-sans font-bold text-slate-500 block">Coal Production</span>
                  <b className="text-cyan-800 text-sm">{(summary.shiftSummary?.shift3CoalTonnes || 0).toFixed(1)} T</b>
                  <span className="text-[10px] text-slate-400 block font-sans">
                    ({summary.shiftSummary?.shift3CoalTrips || 0} Coal Trips)
                  </span>
                </div>
                <div className="bg-white/80 p-2 rounded-xl border border-indigo-100">
                  <span className="text-[10px] font-sans font-bold text-slate-500 block">OB Removal Trips</span>
                  <b className="text-indigo-900 text-sm">{summary.shiftSummary?.shift3ObTrips || 0} Trips</b>
                  <span className="text-[10px] text-slate-400 block font-sans">Overburden</span>
                </div>
                <div className="bg-white/80 p-2 rounded-xl border border-indigo-100 col-span-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-sans font-bold text-slate-500">Diesel Consumed:</span>
                    <b className="text-purple-900 ml-1.5">{(summary.shiftSummary?.shift3Diesel || 0).toFixed(0)} L</b>
                  </div>
                  <span className="text-[10px] font-sans text-indigo-800 font-extrabold">
                    {summary.shiftSummary?.activeTippersCount || 0} Tippers Deployed
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Shift Analysis Insights & Low Running Explanation */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                  <Clock className="w-4 h-4" />
                </span>
                <span className="text-xs font-black text-slate-900 uppercase tracking-wide">
                  8-Hour Shift Capacity & Low Running Diagnosis (कम चलने वाले उपकरण एवं कमजोर शिफ्ट)
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                प्रत्येक शिफ्ट 8 घंटे की होती है। यदि कोई टिप्पर या मशीन किसी शिफ्ट में <b>कम ट्रिप करती है या कम घंटे (Under-Utilized)</b> चलती है और डीजल की खपत अधिक रहती है, तो उसे <b>Shift Imbalance / Low Running</b> के रूप में फ्लैग किया जाता है।
              </p>
            </div>

            <button
              onClick={handleDownloadShiftCsv}
              className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shrink-0 shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Download Shift CSV</span>
            </button>
          </div>

          {/* Shift Filter Chips & Search Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" /> Filter:
              </span>
              <button
                onClick={() => setShiftFilter('ALL')}
                className={`px-3 py-1 rounded-xl text-xs font-extrabold transition ${
                  shiftFilter === 'ALL'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Machines ({auditItems.length})
              </button>
              <button
                onClick={() => setShiftFilter('STOPPAGE_LOGGED')}
                className={`px-3 py-1 rounded-xl text-xs font-extrabold transition flex items-center gap-1 ${
                  shiftFilter === 'STOPPAGE_LOGGED'
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'bg-purple-50 text-purple-800 hover:bg-purple-100'
                }`}
              >
                🛑 With Stoppage Reason ({auditItems.filter((i) => i.shifts.hasStoppageLog).length})
              </button>
              <button
                onClick={() => setShiftFilter('SHIFT_IMBALANCE')}
                className={`px-3 py-1 rounded-xl text-xs font-extrabold transition flex items-center gap-1 ${
                  shiftFilter === 'SHIFT_IMBALANCE'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                }`}
              >
                ⚡ Shift Imbalance (A vs B/C)
              </button>
              <button
                onClick={() => setShiftFilter('LOW_RUNNING')}
                className={`px-3 py-1 rounded-xl text-xs font-extrabold transition flex items-center gap-1 ${
                  shiftFilter === 'LOW_RUNNING'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                ⚠️ Low Running / Under-utilized
              </button>
              <button
                onClick={() => setShiftFilter('WEAK_SHIFT_3')}
                className={`px-3 py-1 rounded-xl text-xs font-extrabold transition flex items-center gap-1 ${
                  shiftFilter === 'WEAK_SHIFT_3'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                }`}
              >
                🌙 Weakest in Night Shift
              </button>
              <button
                onClick={() => setShiftFilter('TIPPERS_ONLY')}
                className={`px-3 py-1 rounded-xl text-xs font-extrabold transition flex items-center gap-1 ${
                  shiftFilter === 'TIPPERS_ONLY'
                    ? 'bg-cyan-700 text-white shadow-xs'
                    : 'bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                }`}
              >
                🚛 Only Tippers
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={() => handleOpenAddStoppage('', '3rd Shift (C)')}
                className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black transition shadow-xs"
                title="Log a delay, breakdown, or stoppage reason for any vehicle"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Log Stoppage / कारण दर्ज करें</span>
              </button>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search vehicle / reason..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 w-52"
                />
              </div>
            </div>
          </div>

          {/* Shift Performance Matrix Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-extrabold text-[11px] tracking-wider uppercase">
                    <th className="py-3.5 px-4">Equipment No</th>
                    <th className="py-3.5 px-4 text-center bg-amber-950/80">🌅 1st Shift (6AM-2PM)<br/><span className="text-[9px] text-amber-200 font-normal">Trips / Coal T / Reason</span></th>
                    <th className="py-3.5 px-4 text-center bg-blue-950/80">☀️ 2nd Shift (2PM-10PM)<br/><span className="text-[9px] text-blue-200 font-normal">Trips / Coal T / Reason</span></th>
                    <th className="py-3.5 px-4 text-center bg-indigo-950/80">🌙 3rd Shift (10PM-6AM)<br/><span className="text-[9px] text-indigo-200 font-normal">Trips / Coal T / Reason</span></th>
                    <th className="py-3.5 px-4 text-center">Total Output</th>
                    <th className="py-3.5 px-4 text-center">Hrs Run (8H Max)</th>
                    <th className="py-3.5 px-4 text-center">Total Fuel</th>
                    <th className="py-3.5 px-4 text-center">Shift Imbalance</th>
                    <th className="py-3.5 px-4">Stoppage Root Cause / गाड़ी रुकने का कारण</th>
                    <th className="py-3.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                  {shiftAuditItems.length > 0 ? (
                    shiftAuditItems.map((item) => {
                      const s = item.shifts;
                      return (
                        <tr
                          key={item.equipmentNo}
                          onClick={() => setSelectedEquipmentDetail(item)}
                          className={`hover:bg-slate-50/80 transition cursor-pointer ${
                            item.status === 'CRITICAL'
                              ? 'bg-rose-50/40'
                              : item.status === 'WARNING'
                              ? 'bg-amber-50/20'
                              : ''
                          }`}
                        >
                          {/* Equipment No & Category */}
                          <td className="py-3 px-4">
                            <div className="font-black text-slate-900 text-xs flex items-center gap-1.5">
                              <span>{item.categoryIcon}</span>
                              <span>{item.equipmentNo}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-bold mt-0.5 flex items-center gap-1">
                              <span>{item.type}</span>
                              <span
                                className={`px-1.5 py-0.2 rounded text-[9px] font-black ${
                                  item.status === 'CRITICAL'
                                    ? 'bg-rose-100 text-rose-800'
                                    : item.status === 'WARNING'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {item.healthScore}%
                              </span>
                            </div>
                          </td>

                          {/* 1st Shift Details */}
                          <td className="py-3 px-4 text-center font-mono bg-amber-50/30">
                            <div className="font-extrabold text-amber-950">
                              {s.shift1TotalTrips > 0 ? `${s.shift1TotalTrips} Trp` : '-'}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {s.shift1CoalTonnes > 0 ? `${s.shift1CoalTonnes.toFixed(1)}T` : '0T'} • {s.shift1Diesel > 0 ? `${s.shift1Diesel.toFixed(0)}L` : '0L'}
                            </div>
                            {s.shift1Stoppage && (
                              <span className="inline-block mt-1 text-[9px] bg-rose-100 text-rose-900 border border-rose-200 px-1.5 py-0.5 rounded font-sans font-bold">
                                {s.shift1Stoppage.categoryIcon} {s.shift1Stoppage.downtimeHours}h
                              </span>
                            )}
                          </td>

                          {/* 2nd Shift Details */}
                          <td className="py-3 px-4 text-center font-mono bg-blue-50/30">
                            <div className="font-extrabold text-blue-950">
                              {s.shift2TotalTrips > 0 ? `${s.shift2TotalTrips} Trp` : '-'}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {s.shift2CoalTonnes > 0 ? `${s.shift2CoalTonnes.toFixed(1)}T` : '0T'} • {s.shift2Diesel > 0 ? `${s.shift2Diesel.toFixed(0)}L` : '0L'}
                            </div>
                            {s.shift2Stoppage && (
                              <span className="inline-block mt-1 text-[9px] bg-rose-100 text-rose-900 border border-rose-200 px-1.5 py-0.5 rounded font-sans font-bold">
                                {s.shift2Stoppage.categoryIcon} {s.shift2Stoppage.downtimeHours}h
                              </span>
                            )}
                          </td>

                          {/* 3rd Shift Details */}
                          <td className="py-3 px-4 text-center font-mono bg-indigo-50/30">
                            <div className="font-extrabold text-indigo-950">
                              {s.shift3TotalTrips > 0 ? `${s.shift3TotalTrips} Trp` : '-'}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {s.shift3CoalTonnes > 0 ? `${s.shift3CoalTonnes.toFixed(1)}T` : '0T'} • {s.shift3Diesel > 0 ? `${s.shift3Diesel.toFixed(0)}L` : '0L'}
                            </div>
                            {s.shift3Stoppage && (
                              <span className="inline-block mt-1 text-[9px] bg-rose-100 text-rose-900 border border-rose-200 px-1.5 py-0.5 rounded font-sans font-bold">
                                {s.shift3Stoppage.categoryIcon} {s.shift3Stoppage.downtimeHours}h
                              </span>
                            )}
                          </td>

                          {/* Total Output */}
                          <td className="py-3 px-4 text-center font-mono">
                            <div className="font-black text-slate-900">{item.totalTrips} Trips</div>
                            <div className="text-[10px] text-cyan-700 font-bold">
                              {item.totalCoalTonnes > 0 ? `${item.totalCoalTonnes.toFixed(1)} T` : '-'}
                            </div>
                          </td>

                          {/* Working Hours vs 8H */}
                          <td className="py-3 px-4 text-center font-mono">
                            <div className={`font-bold ${item.hrsRun < 3.5 && item.hrsRun > 0 ? 'text-amber-700 font-black' : 'text-slate-800'}`}>
                              {item.hrsRun > 0 ? `${item.hrsRun.toFixed(1)} H` : '-'}
                            </div>
                            {item.hrsRun > 0 && item.hrsRun < 4 && (
                              <span className="text-[9px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.2 rounded block mt-0.5">
                                Low Running
                              </span>
                            )}
                          </td>

                          {/* Total Fuel */}
                          <td className="py-3 px-4 text-center font-mono font-extrabold text-purple-900">
                            {item.totalDieselConsumed > 0 ? `${item.totalDieselConsumed.toFixed(0)} L` : '-'}
                            {item.dieselPerTrip > 0 && item.type === 'Tipper' && (
                              <div className="text-[10px] text-slate-500 font-normal">
                                {item.dieselPerTrip.toFixed(1)} L/Trp
                              </div>
                            )}
                          </td>

                          {/* Shift Imbalance / Weakest Shift */}
                          <td className="py-3 px-4 text-center">
                            {s.weakestShift ? (
                              <div className="space-y-1">
                                <span className="inline-block bg-rose-100 text-rose-900 font-bold text-[10px] px-2 py-0.5 rounded-md border border-rose-300">
                                  🔴 {s.weakestShift}
                                </span>
                                {s.shiftTripVariance >= 4 && (
                                  <span className="block text-[9px] text-rose-700 font-mono font-bold">
                                    Drop: -{s.shiftTripVariance} Trips
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-emerald-700 font-bold">✓ Balanced</span>
                            )}
                          </td>

                          {/* Stoppage Root Cause / गाड़ी रुकने का कारण */}
                          <td className="py-3 px-4">
                            {s.hasStoppageLog ? (
                              <div className="space-y-1">
                                {s.stoppageLogs.map((st, idx) => (
                                  <div
                                    key={idx}
                                    className="bg-purple-50 border border-purple-200 p-1.5 rounded-lg text-[10px] flex items-center justify-between gap-1"
                                  >
                                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                      <span className="text-xs">{st.categoryIcon}</span>
                                      <div className="truncate">
                                        <b className="text-purple-950 font-bold">{st.shift}: {st.categoryLabel}</b>
                                        <span className="text-slate-600 block text-[9px] truncate">{st.details}</span>
                                      </div>
                                    </div>
                                    <span className="font-mono font-bold text-rose-700 text-[10px] shrink-0 bg-white px-1.5 py-0.5 rounded border border-purple-100">
                                      {st.downtimeHours}h
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : s.weakestShift && s.shiftTripVariance >= 4 ? (
                              <div className="flex items-center justify-between gap-1.5 bg-amber-50 border border-amber-200 p-1.5 rounded-lg">
                                <div className="text-[10px] text-amber-900 font-bold flex items-center gap-1">
                                  <span>⚠️</span>
                                  <span>{s.weakestShift} में {s.shiftTripVariance} ट्रिप कम (कारण दर्ज नहीं)</span>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenAddStoppage(item.equipmentNo, s.weakestShift || '3rd Shift (C)');
                                  }}
                                  className="text-[9px] font-black bg-rose-600 hover:bg-rose-700 text-white px-2 py-0.5 rounded transition shrink-0"
                                >
                                  + Add Reason
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] text-slate-500 font-medium">✓ कोई रुकावट दर्ज नहीं</span>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenAddStoppage(item.equipmentNo, '3rd Shift (C)');
                                  }}
                                  className="text-[9px] text-slate-400 hover:text-indigo-600 hover:bg-slate-100 p-1 rounded"
                                  title="Log Stoppage"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </td>

                          {/* Action button */}
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEquipmentDetail(item);
                              }}
                              className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2.5 py-1 rounded-lg transition"
                            >
                              Audit Detail
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-400 font-medium">
                        No equipment records found matching the shift criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 3: 10+ DAYS IDLE TIPPERS & MAINTENANCE DEDUCTION AUDIT */}
      {activeViewMode === 'tipper_idle_deduction' && (
        <TipperIdleDeductionAudit
          coalProduction={coalProduction}
          overburdenRemovals={overburdenRemovals}
          dieselConsumptions={dieselConsumptions}
          equipmentReadings={equipmentReadings}
          stoppageLogs={stoppageLogs}
          options={options}
          defaultStartDate={activeStartDate}
          defaultEndDate={activeEndDate}
        />
      )}

      {/* 7. Detailed Machine Audit Modal */}
      {selectedEquipmentDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center space-x-3">
                <span className="text-3xl">{selectedEquipmentDetail.categoryIcon}</span>
                <div>
                  <h3 className="text-xl font-black text-slate-900 tracking-tight">
                    {selectedEquipmentDetail.equipmentNo}
                  </h3>
                  <span className="text-xs text-slate-500 font-bold">
                    {selectedEquipmentDetail.categoryName} ({selectedEquipmentDetail.type})
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedEquipmentDetail(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Health Status & Score */}
            <div
              className={`p-4 rounded-2xl border flex items-center justify-between ${
                selectedEquipmentDetail.status === 'CRITICAL'
                  ? 'bg-rose-50 border-rose-300 text-rose-950'
                  : selectedEquipmentDetail.status === 'WARNING'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950'
              }`}
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider block">
                  Overall Health Assessment
                </span>
                <span className="text-lg font-black mt-0.5 block">
                  {selectedEquipmentDetail.status === 'CRITICAL'
                    ? '🔴 CRITICAL DEFICIT / WEAK'
                    : selectedEquipmentDetail.status === 'WARNING'
                    ? '⚠️ WATCHLIST / MONITOR'
                    : '🟢 OPTIMAL OPERATION'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black">{selectedEquipmentDetail.healthScore}%</span>
                <span className="text-[10px] block font-bold">Health Score</span>
              </div>
            </div>

            {/* Metrics Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center font-mono">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 font-sans font-bold block uppercase">Total Trips</span>
                <span className="text-lg font-bold text-slate-900">{selectedEquipmentDetail.totalTrips}</span>
              </div>
              <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-100">
                <span className="text-[10px] text-indigo-700 font-sans font-bold block uppercase">Working Hrs</span>
                <span className="text-lg font-bold text-indigo-950">{selectedEquipmentDetail.hrsRun.toFixed(1)} H</span>
              </div>
              <div className="bg-emerald-50/50 p-3 rounded-xl border border-emerald-100">
                <span className="text-[10px] text-emerald-700 font-sans font-bold block uppercase">Distance Run</span>
                <span className="text-lg font-bold text-emerald-950">{selectedEquipmentDetail.kmsRun.toFixed(1)} KM</span>
              </div>
              <div className="bg-purple-50/50 p-3 rounded-xl border border-purple-100">
                <span className="text-[10px] text-purple-700 font-sans font-bold block uppercase">Diesel Used</span>
                <span className="text-lg font-bold text-purple-950">{selectedEquipmentDetail.totalDieselConsumed.toFixed(0)} L</span>
              </div>
            </div>

            {/* 3-Shift Operational Breakdown */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-600" />
                  3-Shift Performance Breakdown (8 Hrs / Shift):
                </span>
                {selectedEquipmentDetail.shifts?.weakestShift && (
                  <span className="text-[10px] font-bold bg-rose-100 text-rose-900 border border-rose-200 px-2 py-0.5 rounded-full">
                    Weakest: {selectedEquipmentDetail.shifts.weakestShift}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                {/* Shift 1 */}
                <div className="bg-amber-50/70 p-2.5 rounded-xl border border-amber-200/80">
                  <div className="text-[10px] font-sans font-bold text-amber-900">🌅 1st Shift (A)</div>
                  <div className="text-[9px] text-amber-700 font-sans">6 AM - 2 PM</div>
                  <div className="mt-1.5 font-bold text-slate-900">
                    {selectedEquipmentDetail.shifts?.shift1TotalTrips || 0} Trips
                  </div>
                  <div className="text-[10px] text-cyan-800">
                    {(selectedEquipmentDetail.shifts?.shift1CoalTonnes || 0).toFixed(1)} T Coal
                  </div>
                  <div className="text-[10px] text-purple-900">
                    {(selectedEquipmentDetail.shifts?.shift1Diesel || 0).toFixed(0)} L Fuel
                  </div>
                </div>

                {/* Shift 2 */}
                <div className="bg-blue-50/70 p-2.5 rounded-xl border border-blue-200/80">
                  <div className="text-[10px] font-sans font-bold text-blue-900">☀️ 2nd Shift (B)</div>
                  <div className="text-[9px] text-blue-700 font-sans">2 PM - 10 PM</div>
                  <div className="mt-1.5 font-bold text-slate-900">
                    {selectedEquipmentDetail.shifts?.shift2TotalTrips || 0} Trips
                  </div>
                  <div className="text-[10px] text-cyan-800">
                    {(selectedEquipmentDetail.shifts?.shift2CoalTonnes || 0).toFixed(1)} T Coal
                  </div>
                  <div className="text-[10px] text-purple-900">
                    {(selectedEquipmentDetail.shifts?.shift2Diesel || 0).toFixed(0)} L Fuel
                  </div>
                </div>

                {/* Shift 3 */}
                <div className="bg-indigo-50/70 p-2.5 rounded-xl border border-indigo-200/80">
                  <div className="text-[10px] font-sans font-bold text-indigo-900">🌙 3rd Shift (C)</div>
                  <div className="text-[9px] text-indigo-700 font-sans">10 PM - 6 AM</div>
                  <div className="mt-1.5 font-bold text-slate-900">
                    {selectedEquipmentDetail.shifts?.shift3TotalTrips || 0} Trips
                  </div>
                  <div className="text-[10px] text-cyan-800">
                    {(selectedEquipmentDetail.shifts?.shift3CoalTonnes || 0).toFixed(1)} T Coal
                  </div>
                  <div className="text-[10px] text-purple-900">
                    {(selectedEquipmentDetail.shifts?.shift3Diesel || 0).toFixed(0)} L Fuel
                  </div>
                </div>
              </div>
            </div>

            {/* Stoppage, Breakdowns & Delay Log History */}
            <div className="bg-purple-50/60 border border-purple-200 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-purple-950 uppercase tracking-wide flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-purple-700" />
                  Vehicle Stoppage & Delay History (गाड़ी रुकने का विवरण):
                </span>
                <button
                  onClick={() => handleOpenAddStoppage(selectedEquipmentDetail.equipmentNo, selectedEquipmentDetail.shifts?.weakestShift || '3rd Shift (C)')}
                  className="flex items-center gap-1 text-[10px] font-black bg-purple-700 hover:bg-purple-800 text-white px-2.5 py-1 rounded-lg transition shadow-2xs"
                >
                  <Plus className="w-3 h-3" /> + Add Stoppage
                </button>
              </div>

              {selectedEquipmentDetail.shifts?.stoppageLogs && selectedEquipmentDetail.shifts.stoppageLogs.length > 0 ? (
                <div className="space-y-2">
                  {selectedEquipmentDetail.shifts.stoppageLogs.map((st, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-purple-100 p-3 rounded-xl text-xs space-y-1 shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-bold text-purple-950">
                          <span className="text-base">{st.categoryIcon}</span>
                          <span>{st.shift} - {st.categoryLabel}</span>
                        </div>
                        <span className="font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-[10px]">
                          {st.downtimeHours} Hrs Downtime
                        </span>
                      </div>
                      <p className="text-slate-600 text-[11px] leading-relaxed">
                        <b>कारण / Description:</b> {st.details}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white/80 border border-dashed border-purple-200 p-3 rounded-xl text-center text-xs text-slate-500">
                  इस समय सीमा में कोई खराबी या रुकावट दर्ज नहीं है। (No active downtime logged)
                </div>
              )}
            </div>

            {/* Efficiency Diagnostics */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide block">
                Efficiency Diagnostics:
              </span>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="flex justify-between border-b border-slate-200 pb-1">
                  <span className="text-slate-500">SFC (L/Hour):</span>
                  <span className="font-bold text-slate-900">{selectedEquipmentDetail.fuelEfficiencyLHr.toFixed(2)} L/H</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1">
                  <span className="text-slate-500">Mileage (KM/L):</span>
                  <span className="font-bold text-slate-900">{selectedEquipmentDetail.mileageKmL.toFixed(2)} KM/L</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1">
                  <span className="text-slate-500">Trips / Hour:</span>
                  <span className="font-bold text-slate-900">{selectedEquipmentDetail.tripsPerHr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1">
                  <span className="text-slate-500">Active Days:</span>
                  <span className="font-bold text-slate-900">{selectedEquipmentDetail.activeDaysCount} Days</span>
                </div>
              </div>
            </div>

            {/* Identified Issues */}
            {selectedEquipmentDetail.issues.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-black text-rose-900 uppercase tracking-wide flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  Identified Mechanical / Operational Deficits:
                </span>
                <div className="space-y-2">
                  {selectedEquipmentDetail.issues.map((issue, idx) => (
                    <div
                      key={idx}
                      className="bg-rose-50/80 border border-rose-200 p-3 rounded-xl text-xs space-y-1"
                    >
                      <div className="font-bold text-rose-900 flex items-center justify-between">
                        <span>{issue.title}</span>
                        <span className="font-mono bg-rose-200/70 text-rose-950 px-2 py-0.5 rounded text-[10px]">
                          {issue.metricValue} ({issue.benchmarkLabel})
                        </span>
                      </div>
                      <p className="text-rose-700 text-[11px]">{issue.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommendation */}
            <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-2xl text-xs space-y-1">
              <span className="font-black text-indigo-900 block uppercase">
                Supervisor Recommendation (सुझाव):
              </span>
              <p className="text-indigo-800">{selectedEquipmentDetail.recommendation}</p>
            </div>

            {/* Modal Close Button */}
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedEquipmentDetail(null)}
                className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Quick Stoppage / Delay Log Modal */}
      {stoppageModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2.5">
                <span className="p-2 bg-rose-100 text-rose-700 rounded-xl">
                  <Wrench className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">
                    {editingStoppageId ? 'Edit Vehicle Stoppage Reason' : 'Log Vehicle Stoppage / Delay Reason'}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    गाड़ी रुकने / ट्रिप कम होने का वास्तविक कारण दर्ज करें
                  </p>
                </div>
              </div>
              <button
                onClick={() => setStoppageModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStoppageLog} className="space-y-4 text-xs font-medium">
              <div className="grid grid-cols-2 gap-3">
                {/* Equipment No */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Vehicle / Equipment No *</label>
                  <input
                    type="text"
                    required
                    value={stoppageEquipmentNo}
                    onChange={(e) => setStoppageEquipmentNo(e.target.value)}
                    placeholder="e.g. 1No Tipper / T-01"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                {/* Date */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={stoppageDate}
                    onChange={(e) => setStoppageDate(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              {/* Shift */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Shift Timing *</label>
                  <select
                    value={stoppageShift}
                    onChange={(e) => setStoppageShift(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="1st Shift (A)">🌅 1st Shift (A) [6:00 AM - 2:00 PM]</option>
                    <option value="2nd Shift (B)">☀️ 2nd Shift (B) [2:00 PM - 10:00 PM]</option>
                    <option value="3rd Shift (C)">🌙 3rd Shift (C) [10:00 PM - 6:00 AM]</option>
                    <option value="Full Day">⏰ Full Day Stoppage</option>
                  </select>
                </div>

                {/* Stoppage Category */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Reason Category *</label>
                  <select
                    value={stoppageCategory}
                    onChange={(e) => setStoppageCategory(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="TYRE_PUNCTURE">🛞 Tyre Puncture / Cut</option>
                    <option value="MECHANICAL_BREAKDOWN">🔧 Mechanical / Engine Breakdown</option>
                    <option value="ELECTRICAL_ISSUE">⚡ Electrical / Sensor Issue</option>
                    <option value="DRIVER_ABSENT">👤 Driver Absent / Operator Shortage</option>
                    <option value="SHOVEL_WAITING">🚜 Shovel Breakdown / Bunching</option>
                    <option value="ROAD_PIT_JAM">🚧 Haul Road Block / Pit Jam</option>
                    <option value="RAIN_WEATHER">🌧️ Rain / Muddy Road / Weather</option>
                    <option value="BLASTING_DELAY">💥 Blasting Clearance / Safety</option>
                    <option value="MAINTENANCE_FUELING">⛽ Preventive Service / Fueling</option>
                    <option value="OTHER">📋 Other Operational Reason</option>
                  </select>
                </div>
              </div>

              {/* Downtime & Trips Lost */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Downtime (Hours) *</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="24"
                    required
                    value={stoppageDowntimeHours}
                    onChange={(e) => setStoppageDowntimeHours(parseFloat(e.target.value) || 0)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Trips Lost Estimate</label>
                  <input
                    type="number"
                    min="0"
                    value={stoppageTripsLost}
                    onChange={(e) => setStoppageTripsLost(parseInt(e.target.value) || 0)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              {/* Detailed Reason Notes */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Root Cause & Details (कारण का विवरण) *</label>
                <textarea
                  required
                  rows={3}
                  value={stoppageDetails}
                  onChange={(e) => setStoppageDetails(e.target.value)}
                  placeholder="e.g., Rear tyre burst during dumping at bench-2, tyre changed in 3.5 hrs / Shovel hydraulic leakage"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Incharge */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Logged By / Shift Incharge</label>
                <input
                  type="text"
                  value={stoppageIncharge}
                  onChange={(e) => setStoppageIncharge(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                {editingStoppageId ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleDeleteStoppageLog(editingStoppageId);
                      setStoppageModalOpen(false);
                    }}
                    className="flex items-center gap-1 text-rose-600 hover:text-rose-700 font-bold text-xs"
                  >
                    <Trash2 className="w-4 h-4" /> Delete Log
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStoppageModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black transition shadow-xs"
                  >
                    Save Stoppage Reason
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 9. Boss / Executive Management Print Report Modal */}
      {showBossReportModal && (
        <ExecutiveBossPerformanceReport
          auditItems={filteredAuditItems}
          summary={summary}
          startDate={activeStartDate}
          endDate={activeEndDate}
          timeframeTitle={timeframeTitle}
          onClose={() => setShowBossReportModal(false)}
        />
      )}
    </div>
  );
}

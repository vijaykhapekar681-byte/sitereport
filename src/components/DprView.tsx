import React, { useState, useMemo, useEffect } from 'react';
import { 
  TrendingUp, 
  Calendar, 
  Search, 
  Download, 
  Printer, 
  Filter, 
  Gauge, 
  Droplet, 
  Truck, 
  Layers, 
  Flame, 
  Clock, 
  HelpCircle,
  FileSpreadsheet,
  Settings,
  BarChart3,
  Sparkles,
  Activity,
  Wrench,
  Hash,
  Check,
  X,
  Plus,
  Receipt,
  AlertTriangle,
  ChevronRight,
  FileText
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Line,
  Cell
} from 'recharts';
import { motion } from 'motion/react';
import { 
  DieselPurchase, 
  EquipmentReading, 
  DieselConsumption, 
  CoalProduction, 
  OverburdenRemoval, 
  ProductionTrip, 
  DropdownOptions,
  EquipmentMaster,
  RERecord,
  HindranceRecord,
  EscalationRecord,
  TabType,
  formatNumber 
} from '../types';
import { isEquipmentMatch } from '../utils/sheets';

interface DprViewProps {
  dieselPurchases: DieselPurchase[];
  equipmentReadings: EquipmentReading[];
  dieselConsumptions: DieselConsumption[];
  coalProduction: CoalProduction[];
  overburdenRemovals: OverburdenRemoval[];
  productionTrips: ProductionTrip[];
  options: DropdownOptions;
  equipmentMaster?: EquipmentMaster[];
  onNavigateToEquipmentMaster?: () => void;
  onUpdateEquipmentMaster?: (list: EquipmentMaster[]) => void;
  reRecords?: RERecord[];
  hindranceRecords?: HindranceRecord[];
  escalationRecords?: EscalationRecord[];
  onNavigateToTab?: (tab: TabType) => void;
}

type DprMode = 'daywise' | 'monthly';

// Category Priority Order for perfect Excel-style alignment
const CATEGORY_PRIORITY: Record<string, number> = {
  'Excavator': 1,
  'Dozer': 2,
  'Grader': 3,
  'JCB & Loader': 4,
  'Drill Machine': 5,
  'Tipper': 6,
  'Lmv': 7,
  'Diesel Tanker': 8,
  'Water Tanker': 9,
  'Diesel Transfer': 10,
  'Other': 11
};

// Safe date subtraction helper to get previous day (YYYY-MM-DD)
const getPreviousDate = (dateStr: string): string => {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 0-indexed
  const day = parseInt(parts[2], 10);
  const d = new Date(year, month, day);
  d.setDate(d.getDate() - 1);
  
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const rDay = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${rDay}`;
};

export default function DprView({
  dieselPurchases,
  equipmentReadings,
  dieselConsumptions,
  coalProduction,
  overburdenRemovals,
  productionTrips,
  options,
  equipmentMaster = [],
  onNavigateToEquipmentMaster,
  onUpdateEquipmentMaster,
  reRecords = [],
  hindranceRecords = [],
  escalationRecords = [],
  onNavigateToTab,
}: DprViewProps) {
  const [mode, setMode] = useState<DprMode>('daywise');
  const [activeTab, setActiveTab] = useState<'detailed' | 'summary'>('detailed');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('All');

  // Quick Serial Number Edit Modal
  const [quickModal, setQuickModal] = useState<{
    isOpen: boolean;
    equipmentNo: string;
    type: string;
    serialNo: string;
    model: string;
    make: string;
    owner: string;
  } | null>(null);

  // Daywise Selectors
  const [daywiseRangeType, setDaywiseRangeType] = useState<'single' | 'range'>('single');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Monthly Selectors
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = new Date();
    return today.getMonth() + 1; // 1-12
  });
  const [selectedYear, setSelectedYear] = useState(() => {
    return new Date().getFullYear();
  });

  // Automatically sync default selector date/month to the latest recorded data in dataset
  useEffect(() => {
    const dates = new Set<string>();
    equipmentReadings.forEach(r => { if (r.date) dates.add(r.date); });
    dieselConsumptions.forEach(c => { if (c.date) dates.add(c.date); });
    const sorted = Array.from(dates).sort().reverse();
    if (sorted.length > 0) {
      const latest = sorted[0];
      setStartDate(latest);
      setEndDate(latest);
      const [y, m] = latest.split('-');
      if (y && m) {
        setSelectedYear(parseInt(y, 10));
        setSelectedMonth(parseInt(m, 10));
      }
    }
  }, [equipmentReadings.length, dieselConsumptions.length]);

  const months = [
    { value: 1, label: 'January (जनवरी)' },
    { value: 2, label: 'February (फ़रवरी)' },
    { value: 3, label: 'March (मार्च)' },
    { value: 4, label: 'April (अप्रैल)' },
    { value: 5, label: 'May (मई)' },
    { value: 6, label: 'June (जून)' },
    { value: 7, label: 'July (जुलाई)' },
    { value: 8, label: 'August (अगस्त)' },
    { value: 9, label: 'September (सितंबर)' },
    { value: 10, label: 'October (अक्टूबर)' },
    { value: 11, label: 'November (नवंबर)' },
    { value: 12, label: 'December (दिसंबर)' },
  ];

  const years = [2024, 2025, 2026, 2027, 2028];

  // Compute active date range
  const dateRange = useMemo(() => {
    if (mode === 'daywise') {
      if (daywiseRangeType === 'single') {
        return { start: startDate, end: startDate };
      } else {
        return { start: startDate, end: endDate };
      }
    } else {
      const paddedMonth = String(selectedMonth).padStart(2, '0');
      const start = `${selectedYear}-${paddedMonth}-01`;
      const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
      const end = `${selectedYear}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`;
      return { start, end };
    }
  }, [mode, daywiseRangeType, startDate, endDate, selectedMonth, selectedYear]);

  // Robust case-insensitive and fleet-normalized equipment matching helper
  const matchesEquipment = (a: string, b: string) => {
    return isEquipmentMatch(a, b);
  };

  // Guess equipment type intelligently and dynamically mapping to specified categories
  const getEquipmentType = (equipNo: string): string => {
    // 0. Check equipmentMaster first if defined
    if (equipmentMaster && equipmentMaster.length > 0) {
      const match = equipmentMaster.find(m => matchesEquipment(m.equipmentNo, equipNo));
      if (match && match.type) {
        return match.type;
      }
    }

    // 1. Check direct list matches from options if available
    for (const [type, list] of Object.entries(options.equipmentNos)) {
      if (list.some(item => matchesEquipment(item, equipNo))) {
        if (type.toLowerCase().includes('jcb') || type.toLowerCase().includes('loader')) return 'JCB & Loader';
        return type;
      }
    }

    const lower = equipNo.toLowerCase();

    // 1st: Check Drill Machines & Compressors FIRST so Volvo-mounted drills (e.g. DM-1 Volvo 210 Compressor / Drill) are correctly classified as Drill Machine
    if (lower.startsWith('dm') || lower.startsWith('dr-') || lower.startsWith('dr ') || lower.includes('drill') || lower.includes('compressor')) {
      return 'Drill Machine';
    }

    // 2. Dozer
    if (lower.startsWith('dz') || lower.startsWith('bd-') || lower.includes('doz') || lower.includes('dozer') || lower.includes('sem')) {
      return 'Dozer';
    }

    // 3. JCB & Loader
    if (lower.includes('jcb') || lower.includes('loader') || lower.includes('backhoe') || lower.startsWith('wl-') || lower.startsWith('wl ') || lower.startsWith('ld-')) {
      return 'JCB & Loader';
    }

    // 4. Grader
    if (lower.startsWith('mg-') || lower.startsWith('gr-') || lower.startsWith('gr ') || lower.includes('grader') || lower.includes('sdlg')) {
      return 'Grader';
    }

    // 5. Excavator (Excludes drill machines)
    if (lower.includes('exc') || lower.includes('sany') || lower.includes('kob') || lower.includes('zaxis') || lower.includes('volvo') || lower.includes('poclain') || lower.includes('hitachi') || lower.startsWith('ex-') || lower.startsWith('pc-') || lower.startsWith('sh-')) {
      return 'Excavator';
    }

    // 2nd: Check transport fleet categories
    // 6. Water Tanker
    if (lower.includes('water') || lower.includes('wt-') || (lower.includes('tanker') && lower.includes('water'))) {
      return 'Water Tanker';
    }

    // 7. Diesel Tanker
    if (lower.includes('diesel tanker') || lower.includes('dt-') || lower.includes('bowser') || (lower.includes('tanker') && (lower.includes('diesel') || lower.includes('hsd') || lower.includes('fuel')))) {
      return 'Diesel Tanker';
    }

    // 7.5 Diesel Transfer
    if (lower.includes('transfer') || lower.includes('trf') || lower.includes('pump')) {
      return 'Diesel Transfer';
    }

    // 8. Lmv (Light Motor Vehicles)
    if (lower.includes('lmv') || lower.includes('bolero') || lower.includes('camper') || lower.includes('thar') || lower.includes('jeep') || lower.includes('car') || lower.includes('scorpio')) {
      return 'Lmv';
    }

    // 9. Tipper
    if (lower.includes('door') || lower.includes('tipper') || lower.includes('dmp') || lower.startsWith('tp') || lower.includes('dumper')) {
      return 'Tipper';
    }

    return 'Other';
  };

  // Compile full list of unique equipment numbers dynamically
  const equipmentList = useMemo(() => {
    const uniques = new Set<string>();

    Object.values(options.equipmentNos).flat().forEach(eq => {
      if (eq && eq.trim()) uniques.add(eq.trim());
    });

    if (equipmentMaster && equipmentMaster.length > 0) {
      equipmentMaster.forEach(eq => {
        if (eq.equipmentNo && eq.equipmentNo.trim()) uniques.add(eq.equipmentNo.trim());
      });
    }

    dieselConsumptions.forEach(x => { if (x.equipmentNo) uniques.add(x.equipmentNo.trim()); });
    equipmentReadings.forEach(x => { if (x.equipmentNo) uniques.add(x.equipmentNo.trim()); });
    coalProduction.forEach(x => { if (x.doorNo) uniques.add(x.doorNo.trim()); });
    overburdenRemovals.forEach(x => { if (x.doorNo) uniques.add(x.doorNo.trim()); });

    // Deduplicate the list using normalized keys so we don't have casing or spacing duplicates
    const normalizedUniques = new Map<string, string>();
    Array.from(uniques).forEach(raw => {
      const norm = raw.toLowerCase().replace(/\s+/g, ' ');
      if (!normalizedUniques.has(norm)) {
        normalizedUniques.set(norm, raw);
      }
    });

    return Array.from(normalizedUniques.values()).sort((a, b) => a.localeCompare(b));
  }, [options, dieselConsumptions, equipmentReadings, coalProduction, overburdenRemovals]);

  // Pre-index collections for DPR calculations
  const dprIndex = useMemo(() => {
    const dieselByEquip = new Map<string, DieselConsumption[]>();
    const readingsByEquip = new Map<string, EquipmentReading[]>();
    const obByEquip = new Map<string, OverburdenRemoval[]>();
    const coalByEquip = new Map<string, CoalProduction[]>();

    equipmentList.forEach(eq => {
      dieselByEquip.set(eq, []);
      readingsByEquip.set(eq, []);
      obByEquip.set(eq, []);
      coalByEquip.set(eq, []);
    });

    dieselConsumptions.forEach(c => {
      if (!c.equipmentNo) return;
      for (const eq of equipmentList) {
        if (matchesEquipment(c.equipmentNo, eq)) {
          dieselByEquip.get(eq)!.push(c);
          break;
        }
      }
    });

    equipmentReadings.forEach(r => {
      if (!r.equipmentNo) return;
      for (const eq of equipmentList) {
        if (matchesEquipment(r.equipmentNo, eq)) {
          readingsByEquip.get(eq)!.push(r);
          break;
        }
      }
    });

    overburdenRemovals.forEach(o => {
      if (!o.doorNo) return;
      for (const eq of equipmentList) {
        if (matchesEquipment(o.doorNo, eq)) {
          obByEquip.get(eq)!.push(o);
          break;
        }
      }
    });

    coalProduction.forEach(cp => {
      if (!cp.doorNo) return;
      for (const eq of equipmentList) {
        if (matchesEquipment(cp.doorNo, eq)) {
          coalByEquip.get(eq)!.push(cp);
          break;
        }
      }
    });

    equipmentList.forEach(eq => {
      readingsByEquip.get(eq)!.sort((a, b) => a.date.localeCompare(b.date));
      dieselByEquip.get(eq)!.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    });

    return { dieselByEquip, readingsByEquip, obByEquip, coalByEquip };
  }, [equipmentList, dieselConsumptions, equipmentReadings, overburdenRemovals, coalProduction]);

  // Calculate DPR rows for selected period
  const dprRows = useMemo(() => {
    const { start, end } = dateRange;

    return equipmentList.map(equipNo => {
      const type = getEquipmentType(equipNo);

      // A. Sum Diesel consumed during this period
      const allConsumptions = dprIndex.dieselByEquip.get(equipNo) || [];
      const periodConsumptions = allConsumptions.filter(x => x.date >= start && x.date <= end);
      const diesel = periodConsumptions.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

      // Gather all sorted readings for this equipment
      const equipReadings = dprIndex.readingsByEquip.get(equipNo) || [];

      // B. Determine Hour Readings (Op Hr, Cl Hrs) for visual display
      const hReadings = equipReadings
        .filter(x => (x.hrs || 0) > 0)
        .map(x => ({ date: x.date, value: x.hrs, isMeterReset: x.isMeterReset, manualHrs: x.manualHrs }));

      const closingHrEntry = hReadings.filter(r => r.date === end).pop() || hReadings.filter(r => r.date <= end).pop();
      const clHrs = closingHrEntry ? closingHrEntry.value : 0;

      // Find opening hour reading (reading before start date)
      const prevHrEntries = hReadings.filter(r => r.date < start);
      let opHr = 0;
      if (prevHrEntries.length > 0) {
        opHr = prevHrEntries[prevHrEntries.length - 1].value;
      } else {
        const inRange = hReadings.filter(r => r.date >= start && r.date <= end);
        if (inRange.length > 1) {
          opHr = inRange[0].value;
        } else if (inRange.length === 1 && inRange[0].date !== end) {
          opHr = inRange[0].value;
        } else {
          // If only 1 reading exists on closing date or none before, check diesel consumption HMR
          const prevDieselHmr = allConsumptions.filter(c => c.date < start && c.hmr && c.hmr > 0);
          if (prevDieselHmr.length > 0) {
            opHr = prevDieselHmr[prevDieselHmr.length - 1].hmr || 0;
          } else {
            opHr = inRange[0] ? inRange[0].value : 0;
          }
        }
      }

      // C. Determine KM Readings (Op Km, Cl Kms) for visual display
      const kReadings = equipReadings
        .filter(x => (x.kms || 0) > 0)
        .map(x => ({ date: x.date, value: x.kms, isMeterReset: x.isMeterReset, manualKms: x.manualKms }));

      const closingKmEntry = kReadings.filter(r => r.date === end).pop() || kReadings.filter(r => r.date <= end).pop();
      const clKms = closingKmEntry ? closingKmEntry.value : 0;

      // Find opening KM reading
      const prevKmEntries = kReadings.filter(r => r.date < start);
      let opKm = 0;
      if (prevKmEntries.length > 0) {
        opKm = prevKmEntries[prevKmEntries.length - 1].value;
      } else {
        const inRangeKm = kReadings.filter(r => r.date >= start && r.date <= end);
        if (inRangeKm.length > 1) {
          opKm = inRangeKm[0].value;
        } else if (inRangeKm.length === 1 && inRangeKm[0].date !== end) {
          opKm = inRangeKm[0].value;
        } else {
          const prevDieselKm = allConsumptions.filter(c => c.date < start && c.kmr && c.kmr > 0);
          if (prevDieselKm.length > 0) {
            opKm = prevDieselKm[prevDieselKm.length - 1].kmr || 0;
          } else {
            opKm = inRangeKm[0] ? inRangeKm[0].value : 0;
          }
        }
      }

      // Calculate total work (hours run) and diff (kms run) in the selected range start to end
      let work = 0;
      if (closingHrEntry?.isMeterReset && closingHrEntry.manualHrs !== undefined) {
        work = closingHrEntry.manualHrs;
      } else if (clHrs > 0 && opHr > 0) {
        work = Math.max(0, clHrs - opHr);
      }

      let diff = 0;
      if (closingKmEntry?.isMeterReset && closingKmEntry.manualKms !== undefined) {
        diff = closingKmEntry.manualKms;
      } else if (clKms > 0 && opKm > 0) {
        diff = Math.max(0, clKms - opKm);
      }

      // D. Sum OB and Coal Trips
      const allOB = dprIndex.obByEquip.get(equipNo) || [];
      const periodOB = allOB.filter(x => x.date >= start && x.date <= end);
      const obTrips = periodOB.reduce((acc, curr) => acc + (curr.tripCount || 0), 0);

      const allCoal = dprIndex.coalByEquip.get(equipNo) || [];
      const periodCoal = allCoal.filter(x => x.date >= start && x.date <= end);
      const coalTrips = periodCoal.reduce((acc, curr) => acc + (curr.tripCount || 0), 0);

      const totalTrips = obTrips + coalTrips;

      // E. Calculate Averages
      const dieselPerHrs = work > 0 ? diesel / work : 0;
      const dieselPerTrip = totalTrips > 0 ? diesel / totalTrips : 0;
      const tripPerHrs = work > 0 ? totalTrips / work : 0;
      const kmsPerTrip = totalTrips > 0 ? diff / totalTrips : 0;
      const kmsPerDiesel = diesel > 0 ? diff / diesel : 0;

      // Lookup Equipment Master details (Serial No, Model, Make, Owner)
      const masterInfo = equipmentMaster?.find(m => matchesEquipment(m.equipmentNo, equipNo));
      const serialNo = masterInfo?.serialNo || '';
      const model = masterInfo?.model || '';
      const make = masterInfo?.make || '';
      const owner = masterInfo?.owner || '';

      return {
        equipmentNo: equipNo,
        type,
        serialNo,
        model,
        make,
        owner,
        diesel,
        opHr,
        clHrs,
        work,
        opKm,
        clKms,
        diff,
        dieselPerHrs,
        dieselPerTrip,
        tripPerHrs,
        kmsPerTrip,
        kmsPerDiesel,
        obTrips,
        coalTrips,
        totalTrips,
      };
    });
  }, [equipmentList, dateRange, dprIndex, equipmentMaster]);

  // Sort helper using precise hierarchy & natural sorting for numbers
  const sortDprRows = (rows: typeof dprRows) => {
    return [...rows].sort((a, b) => {
      const priorityA = CATEGORY_PRIORITY[a.type] || 10;
      const priorityB = CATEGORY_PRIORITY[b.type] || 10;
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }
      return a.equipmentNo.localeCompare(b.equipmentNo, undefined, { numeric: true, sensitivity: 'base' });
    });
  };

  // Filter, search, and sort rows
  const sortedAndFilteredRows = useMemo(() => {
    const filtered = dprRows.filter(row => {
      const matchesSearch = row.equipmentNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            row.type.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = selectedTypeFilter === 'All' || row.type === selectedTypeFilter;
      return matchesSearch && matchesType;
    });
    return sortDprRows(filtered);
  }, [dprRows, searchQuery, selectedTypeFilter]);

  // Split into Heavy Machinery vs Tipper/Transport Fleet precisely
  const heavyMachineryRows = useMemo(() => {
    const heavyTypes = ['Excavator', 'Dozer', 'Grader', 'JCB & Loader', 'Drill Machine'];
    return sortedAndFilteredRows.filter(r => heavyTypes.includes(r.type));
  }, [sortedAndFilteredRows]);

  const transportFleetRows = useMemo(() => {
    const transportTypes = ['Tipper', 'Lmv', 'Diesel Tanker', 'Water Tanker', 'Diesel Transfer', 'Other'];
    return sortedAndFilteredRows.filter(r => transportTypes.includes(r.type));
  }, [sortedAndFilteredRows]);

  // Totals for Heavy Machinery
  const heavyTotals = useMemo(() => {
    let diesel = 0;
    let work = 0;
    heavyMachineryRows.forEach(row => {
      diesel += row.diesel;
      work += row.work;
    });
    return {
      diesel,
      work,
      dieselPerHrs: work > 0 ? diesel / work : 0,
    };
  }, [heavyMachineryRows]);

  // Totals for Transport Fleet (Tippers, Lmv, Tankers)
  const transportTotals = useMemo(() => {
    let diesel = 0;
    let work = 0;
    let diff = 0;
    let obTrips = 0;
    let coalTrips = 0;
    let totalTrips = 0;

    transportFleetRows.forEach(row => {
      diesel += row.diesel;
      work += row.work;
      diff += row.diff;
      obTrips += row.obTrips;
      coalTrips += row.coalTrips;
      totalTrips += row.totalTrips;
    });

    return {
      diesel,
      work,
      diff,
      obTrips,
      coalTrips,
      totalTrips,
      dieselPerTrip: totalTrips > 0 ? diesel / totalTrips : 0,
      kmsPerTrip: totalTrips > 0 ? diff / totalTrips : 0,
      kmsPerDiesel: diesel > 0 ? diff / diesel : 0,
      dieselPerHrs: work > 0 ? diesel / work : 0,
      tripPerHrs: work > 0 ? totalTrips / work : 0,
    };
  }, [transportFleetRows]);

  // Overall KPIs
  const overallTotals = useMemo(() => {
    let totalDiesel = 0;
    let totalWork = 0;
    let totalDiff = 0;
    let totalTrips = 0;

    sortedAndFilteredRows.forEach(row => {
      totalDiesel += row.diesel;
      totalWork += row.work;
      totalDiff += row.diff;
      totalTrips += row.totalTrips;
    });

    return {
      diesel: totalDiesel,
      work: totalWork,
      diff: totalDiff,
      trips: totalTrips,
    };
  }, [sortedAndFilteredRows]);

  // Dynamic Grouping of Equipment categories requested by user (Daily & Monthly totals)
  const categorySummaryData = useMemo(() => {
    const categories = ['Excavator', 'Dozer', 'Grader', 'Drill Machine', 'JCB & Loader', 'Tipper'];
    
    return categories.map(cat => {
      const rows = dprRows.filter(r => r.type === cat);
      
      const totalWork = rows.reduce((acc, curr) => acc + curr.work, 0);
      const totalKms = rows.reduce((acc, curr) => acc + curr.diff, 0);
      const totalDiesel = rows.reduce((acc, curr) => acc + curr.diesel, 0);
      const totalTrips = rows.reduce((acc, curr) => acc + curr.totalTrips, 0);
      
      const dieselPerHr = totalWork > 0 ? totalDiesel / totalWork : 0;
      const tripPerHrs = totalWork > 0 ? totalTrips / totalWork : 0;
      const kmsPerTrip = totalTrips > 0 ? totalKms / totalTrips : 0;
      const kmsPerDiesel = totalDiesel > 0 ? totalKms / totalDiesel : 0;
      
      return {
        category: cat,
        count: rows.length,
        work: totalWork,
        kms: totalKms,
        diesel: totalDiesel,
        trips: totalTrips,
        dieselPerHr,
        tripPerHrs,
        kmsPerTrip,
        kmsPerDiesel
      };
    });
  }, [dprRows]);

  // Export to CSV Functionality
  const handleExportCSV = () => {
    const { start, end } = dateRange;
    let csvRows: string[][] = [];

    // Section 1: Heavy Machinery
    csvRows.push(['1. HEAVY MACHINERY PERFORMANCE (HMR & FUEL)']);
    csvRows.push(['Equipment No', 'Serial No', 'Type', 'Diesel (Ltr)', 'Op Hr', 'Cl Hrs', 'Work (Hrs)', 'Diesel/Work (L/H)']);
    heavyMachineryRows.forEach(row => {
      csvRows.push([
        row.equipmentNo,
        row.serialNo || '',
        row.type,
        row.diesel.toFixed(1),
        row.opHr.toFixed(1),
        row.clHrs.toFixed(1),
        row.work.toFixed(1),
        row.dieselPerHrs.toFixed(2)
      ]);
    });
    csvRows.push([
      'Heavy Machinery Grand Total',
      '',
      '',
      heavyTotals.diesel.toFixed(1),
      '',
      '',
      heavyTotals.work.toFixed(1),
      heavyTotals.dieselPerHrs.toFixed(2)
    ]);
    
    csvRows.push([]); // blank spacing row

    // Section 2: Transport Fleet
    csvRows.push(['2. TRANSPORT & TIPPER FLEET PERFORMANCE (KMS & TRIPS)']);
    csvRows.push([
      'Vehicle / Tipper No', 'Serial No', 'Type', 'Diesel (Ltr)', 
      'Op Hr', 'Cl Hr', 'Work (Hrs)', 
      'Op Km', 'Cl Kms', 'Run (Kms)', 
      'OB Trips', 'Coal Trips', 'Total Trips', 
      'Diesel/Trip', 'Kms/Trip', 'Kms/Diesel', 'Diesel/Hr', 'Trip/Hr'
    ]);
    transportFleetRows.forEach(row => {
      csvRows.push([
        row.equipmentNo,
        row.serialNo || '',
        row.type,
        row.diesel.toFixed(1),
        row.opHr.toFixed(1),
        row.clHrs.toFixed(1),
        row.work.toFixed(1),
        row.opKm.toFixed(1),
        row.clKms.toFixed(1),
        row.diff.toFixed(1),
        row.obTrips.toString(),
        row.coalTrips.toString(),
        row.totalTrips.toString(),
        row.dieselPerTrip.toFixed(2),
        row.kmsPerTrip.toFixed(2),
        row.kmsPerDiesel.toFixed(2),
        row.dieselPerHrs.toFixed(2),
        row.tripPerHrs.toFixed(2)
      ]);
    });
    csvRows.push([
      'Transport Fleet Grand Total / Average',
      '',
      '',
      transportTotals.diesel.toFixed(1),
      '',
      '',
      transportTotals.work.toFixed(1),
      '',
      '',
      transportTotals.diff.toFixed(1),
      transportTotals.obTrips.toString(),
      transportTotals.coalTrips.toString(),
      transportTotals.totalTrips.toString(),
      transportTotals.dieselPerTrip.toFixed(2),
      transportTotals.kmsPerTrip.toFixed(2),
      transportTotals.kmsPerDiesel.toFixed(2),
      transportTotals.dieselPerHrs.toFixed(2),
      transportTotals.tripPerHrs.toFixed(2)
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + csvRows.map(e => e.join(',')).join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const filename = `MineMS_DPR_Categorized_${mode === 'daywise' ? start : selectedYear + '_' + selectedMonth}.csv`;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveQuickSerial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickModal || !onUpdateEquipmentMaster) return;

    const trimmedSerial = (quickModal.serialNo || '').trim();
    const existingIndex = equipmentMaster.findIndex(x => matchesEquipment(x.equipmentNo, quickModal.equipmentNo));

    let updatedList: EquipmentMaster[];
    if (existingIndex >= 0) {
      updatedList = equipmentMaster.map((item, idx) => {
        if (idx === existingIndex) {
          return {
            ...item,
            serialNo: trimmedSerial,
            model: quickModal.model.trim() || item.model,
            make: quickModal.make.trim() || item.make,
            owner: quickModal.owner.trim() || item.owner,
            updatedAt: new Date().toISOString(),
          };
        }
        return item;
      });
    } else {
      const newItem: EquipmentMaster = {
        id: `eq_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        equipmentNo: quickModal.equipmentNo,
        type: quickModal.type,
        serialNo: trimmedSerial,
        model: quickModal.model.trim(),
        make: quickModal.make.trim(),
        owner: quickModal.owner.trim(),
        updatedAt: new Date().toISOString(),
      };
      updatedList = [...equipmentMaster, newItem];
    }

    onUpdateEquipmentMaster(updatedList);
    setQuickModal(null);
  };

  return (
    <div className="space-y-6">
      {/* Title Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs print:hidden">
        <div>
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800 tracking-tight">DPR - Fleet & Machinery Performance</h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Clean ordered layout grouping: Excavators, Dozers, Graders, JCBs, Drills, followed by Tippers, Lmvs, Tankers
              </p>
            </div>
          </div>
        </div>
        
        {/* Switchers */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl shrink-0">
          <button
            onClick={() => setMode('daywise')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              mode === 'daywise' 
                ? 'bg-white text-slate-800 shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Daywise DPR
          </button>
          <button
            onClick={() => setMode('monthly')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              mode === 'monthly' 
                ? 'bg-white text-slate-800 shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Monthly DPR
          </button>
        </div>
      </div>

      {/* Date / Month Filter Bar */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs print:hidden">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          
          {mode === 'daywise' ? (
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center bg-slate-50 border border-slate-200 p-1 rounded-xl">
                <button
                  onClick={() => setDaywiseRangeType('single')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    daywiseRangeType === 'single' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Single Day
                </button>
                <button
                  onClick={() => setDaywiseRangeType('range')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    daywiseRangeType === 'range' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Custom Range
                </button>
              </div>

              {daywiseRangeType === 'single' ? (
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Date:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              ) : (
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">From:</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">To:</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Month:</span>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none bg-white font-sans"
                >
                  {months.map(m => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Year:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none bg-white"
                >
                  {years.map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex items-center space-x-2 self-end md:self-auto">
            <button
              onClick={() => window.print()}
              className="px-3 py-2 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 transition-all flex items-center space-x-1.5 text-xs font-bold"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Print</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-all flex items-center space-x-1.5 text-xs font-bold shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center space-x-2 text-xs text-indigo-600 font-semibold">
          <Calendar className="w-4 h-4" />
          <span>
            Active Period Range: <strong className="text-slate-800 font-bold">{dateRange.start}</strong> to <strong className="text-slate-800 font-bold">{dateRange.end}</strong>
          </span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4 print:gap-2">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center space-x-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Droplet className="w-6 h-6" />
          </div>
          <div>
            <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Fuel Issued</span>
            <strong className="block text-lg font-bold text-slate-800 mt-0.5">{formatNumber(overallTotals.diesel, 0)} Ltr</strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center space-x-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Heavy Machinery Hrs</span>
            <strong className="block text-lg font-bold text-slate-800 mt-0.5">{formatNumber(overallTotals.work, 1)} Hrs</strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center space-x-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Gauge className="w-6 h-6" />
          </div>
          <div>
            <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Transport Run Kms</span>
            <strong className="block text-lg font-bold text-slate-800 mt-0.5">{formatNumber(overallTotals.diff, 1)} Kms</strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center space-x-4">
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Trips Loaded</span>
            <strong className="block text-lg font-bold text-slate-800 mt-0.5">{overallTotals.trips} Trips</strong>
          </div>
        </div>
      </div>

      {/* Tab Switcher for Detailed vs Category Summary & Analytics */}
      <div className="bg-white p-2.5 rounded-2xl border border-slate-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('detailed')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center space-x-2 ${
              activeTab === 'detailed'
                ? 'bg-white text-indigo-600 shadow-xs border border-indigo-100'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 text-indigo-500" />
            <span>Detailed Table (विस्तृत तालिका)</span>
          </button>
          
          <button
            onClick={() => setActiveTab('summary')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center space-x-2 relative ${
              activeTab === 'summary'
                ? 'bg-white text-emerald-600 shadow-xs border border-emerald-100'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-emerald-500" />
            <span>Category Summary & Charts (श्रेणी सारांश और चार्ट)</span>
            <span className="absolute -top-1 -right-1 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
          </button>
        </div>
        
        <div className="flex items-center space-x-2 text-[11px] text-slate-500 font-medium px-2">
          <Sparkles className="w-4 h-4 text-emerald-500 animate-pulse" />
          <span>Category aggregates are computed instantly for both Daywise & Monthly reports!</span>
        </div>
      </div>

      {activeTab === 'detailed' ? (
        <>
          {/* Global Filter Bar */}
      <div className="bg-white px-6 py-4 rounded-xl border border-slate-100 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
        <div className="relative flex-1 max-w-sm w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search machinery or vehicle no..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>
        <p className="text-xs text-slate-400 font-semibold">
          Showing <strong className="text-slate-700">{heavyMachineryRows.length} Heavy Machines</strong> and <strong className="text-slate-700">{transportFleetRows.length} Transport/Tipper Fleet</strong>
        </p>
      </div>

      {/* SECTION 1: HEAVY MACHINERY REPORT (EXCAVATORS, DOZERS, GRADERS, JCBs, DRILLS) */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-emerald-50/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Clock className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-black text-slate-800">1. Heavy Machinery Performance (HMR / Working Hours)</h3>
          </div>
          <div className="flex items-center space-x-2">
            {onNavigateToEquipmentMaster && (
              <button
                onClick={onNavigateToEquipmentMaster}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold transition shadow-2xs print:hidden"
                title="Open Machinery & Serial Number Master"
              >
                <Wrench className="w-3.5 h-3.5 text-emerald-600" />
                <span>Manage Serial Nos (सीरियल नंबर सेट करें)</span>
              </button>
            )}
            <span className="text-[10px] px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full font-extrabold uppercase tracking-wider">
              Excavator, Dozer, Grader, JCB, Drill
            </span>
          </div>
        </div>

        <div className="overflow-auto max-h-[650px] print:max-h-none print:overflow-visible max-w-full border border-slate-200 rounded-xl relative">
          <table className="w-full text-left border-collapse separate border-spacing-0 font-sans text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 text-[10px] font-bold uppercase text-center">
                <th className="px-4 py-3 text-left w-12 border-r border-slate-200 sticky top-0 left-0 bg-slate-100 z-30">S.No.</th>
                <th className="px-4 py-3 text-left border-r border-slate-200 sticky top-0 left-12 bg-slate-100 z-30 min-w-[140px]">Machinery No</th>
                <th className="px-4 py-3 text-left border-r border-slate-200 sticky top-0 bg-slate-100 z-20">Category</th>
                <th className="px-4 py-3 text-left border-r border-slate-200 sticky top-0 bg-slate-100 z-20 min-w-[130px]">Serial No (सीरियल नं.)</th>
                <th className="px-4 py-3 text-right bg-amber-50/50 border-r border-slate-200 sticky top-0 z-20">Diesel (Ltr)</th>
                <th className="px-4 py-3 text-right border-r border-slate-100 sticky top-0 bg-slate-100 z-20">Opening Hr (Op)</th>
                <th className="px-4 py-3 text-right border-r border-slate-100 sticky top-0 bg-slate-100 z-20">Closing Hr (Cl)</th>
                <th className="px-4 py-3 text-right bg-emerald-50 text-emerald-950 font-black border-r border-slate-200 sticky top-0 z-20">Working Hours</th>
                <th className="px-4 py-3 text-right bg-indigo-50/50 text-indigo-950 font-black sticky top-0 z-20">Avg Diesel/Hr (L/H)</th>
              </tr>
            </thead>
            <tbody>
              {heavyMachineryRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-slate-400 italic font-semibold">
                    No active Heavy Machinery records found for this period.
                  </td>
                </tr>
              ) : (
                heavyMachineryRows.map((row, index) => (
                  <tr key={row.equipmentNo} className="group border-b border-slate-100 hover:bg-slate-50/30 transition-colors font-mono text-slate-800">
                    <td className="px-4 py-2.5 text-slate-400 font-sans text-center border-r border-slate-100 sticky left-0 bg-white group-hover:bg-slate-50/80 z-10">{index + 1}</td>
                    <td className="px-4 py-2.5 text-left font-black text-slate-900 border-r-2 border-slate-300 font-sans sticky left-12 bg-white group-hover:bg-slate-50/80 z-10">{row.equipmentNo}</td>
                    <td className="px-4 py-2.5 text-left font-sans text-slate-500 font-bold uppercase text-[9px] border-r border-slate-100">{row.type}</td>
                    <td className="px-4 py-2.5 text-left font-sans border-r border-slate-100">
                      {row.serialNo ? (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 bg-emerald-50 text-emerald-850 border border-emerald-200 rounded font-mono font-bold text-[11px]">
                          <Hash className="w-2.5 h-2.5 text-emerald-600" />
                          <span>{row.serialNo}</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => setQuickModal({
                            isOpen: true,
                            equipmentNo: row.equipmentNo,
                            type: row.type,
                            serialNo: '',
                            model: row.model || '',
                            make: row.make || '',
                            owner: row.owner || '',
                          })}
                          className="text-[10px] text-amber-700 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-300 border-dashed font-sans font-bold transition print:hidden"
                          title="Click to add serial number"
                        >
                          + Add Sr No
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right bg-amber-50/20 font-bold text-amber-800 border-r border-slate-100">
                      {row.diesel > 0 ? formatNumber(row.diesel, 1) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-600 border-r border-slate-100">
                      {row.opHr > 0 ? formatNumber(row.opHr, 1) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-600 border-r border-slate-100">
                      {row.clHrs > 0 ? formatNumber(row.clHrs, 1) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right bg-emerald-50/30 font-bold text-emerald-850 text-xs border-r border-slate-100">
                      {row.work > 0 ? formatNumber(row.work, 1) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right bg-indigo-50/10 font-bold text-indigo-900 text-xs border-r border-slate-100">
                      {row.dieselPerHrs > 0 ? row.dieselPerHrs.toFixed(2) : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {heavyMachineryRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 text-slate-900 font-mono font-black text-xs">
                  <td colSpan={1} className="px-4 py-3 font-sans uppercase text-slate-500 font-black text-[10px] border-r border-slate-200 sticky left-0 bg-slate-100 z-10">
                    Total
                  </td>
                  <td colSpan={3} className="px-4 py-3 font-sans uppercase text-slate-500 font-black text-[10px] border-r-2 border-slate-300 sticky left-12 bg-slate-100 z-10">
                    Heavy Machinery Total
                  </td>
                  <td className="px-4 py-3 text-right bg-amber-100/50 text-amber-950 font-black border-r border-slate-200">
                    {formatNumber(heavyTotals.diesel, 1)} L
                  </td>
                  <td colSpan={2} className="bg-slate-100 border-r border-slate-100"></td>
                  <td className="px-4 py-3 text-right bg-emerald-100 text-emerald-950 font-black border-r border-slate-200">
                    {formatNumber(heavyTotals.work, 1)} Hrs
                  </td>
                  <td className="px-4 py-3 text-right bg-indigo-100 text-indigo-950 font-black border-r border-slate-100">
                    {heavyTotals.dieselPerHrs > 0 ? heavyTotals.dieselPerHrs.toFixed(2) : '-'} L/H
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* SECTION 2: TRANSPORT FLEET REPORT (TIPPERS, LMVs, DIESEL TANKER, WATER TANKER) */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-indigo-50/20 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Truck className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-black text-slate-800">2. Transport & Dumper Fleet Performance (Trips, Kilometers & Hours)</h3>
          </div>
          <span className="text-[10px] px-2.5 py-1 bg-indigo-100 text-indigo-800 rounded-full font-extrabold uppercase tracking-wider">
            Tipper, Lmv, Diesel & Water Tanker
          </span>
        </div>

        <div className="overflow-auto max-h-[650px] print:max-h-none print:overflow-visible max-w-full border border-slate-200 rounded-xl relative">
          <table className="w-full text-left border-collapse separate border-spacing-0 font-sans text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 text-[10px] font-bold uppercase text-center h-11">
                <th className="px-3 py-3 border-b border-r border-slate-200 sticky top-0 left-0 bg-slate-100 z-30 text-left">S.No.</th>
                <th className="px-3 py-3 border-b border-r-2 border-slate-300 sticky top-0 left-12 bg-slate-100 z-30 min-w-[140px] text-left">Vehicle No</th>
                <th className="px-3 py-3 border-b border-r border-slate-200 sticky top-0 bg-slate-100 z-20 text-left">Type</th>
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-amber-50 sticky top-0 z-20 text-right">Diesel (L)</th>
                
                {/* Hour meter */}
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-emerald-50/20 sticky top-0 z-20 text-right">Op Hr</th>
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-emerald-50/20 sticky top-0 z-20 text-right">Cl Hr</th>
                <th className="px-3 py-3 border-b border-r border-slate-300 font-black bg-emerald-100 text-emerald-950 sticky top-0 z-20 text-right">Work (Hr)</th>
                
                {/* Odometer */}
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-sky-50/20 sticky top-0 z-20 text-right">Op Km</th>
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-sky-50/20 sticky top-0 z-20 text-right">Cl Km</th>
                <th className="px-3 py-3 border-b border-r border-slate-300 font-black bg-sky-100 text-sky-950 sticky top-0 z-20 text-right">Run (Km)</th>
                
                {/* Trips */}
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-rose-50/20 sticky top-0 z-20 text-right">OB Trips</th>
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-rose-50/20 sticky top-0 z-20 text-right">Coal Trips</th>
                <th className="px-3 py-3 border-b border-r border-slate-300 font-black bg-rose-100 text-rose-950 sticky top-0 z-20 text-right">Total Trips</th>
                
                {/* Averages */}
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-indigo-50/20 sticky top-0 z-20 text-right">Diesel/Trip</th>
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-indigo-50/20 sticky top-0 z-20 text-right">Km/Trip</th>
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-indigo-50/20 sticky top-0 z-20 text-right">Km/Diesel</th>
                <th className="px-3 py-3 border-b border-r border-slate-200 bg-indigo-50/20 sticky top-0 z-20 text-right">Diesel/Hr</th>
                <th className="px-3 py-3 border-b bg-indigo-100 font-black sticky top-0 z-20 text-right text-indigo-950">Trip/Hr</th>
              </tr>
            </thead>
            <tbody>
              {transportFleetRows.length === 0 ? (
                <tr>
                  <td colSpan={18} className="px-6 py-8 text-center text-slate-400 italic font-semibold">
                    No active Transport/Tipper Fleet records found for this period.
                  </td>
                </tr>
              ) : (
                transportFleetRows.map((row, index) => (
                  <tr key={row.equipmentNo} className="group border-b border-slate-100 hover:bg-slate-50/30 transition-colors font-mono text-slate-800">
                    <td className="px-3 py-2.5 text-slate-400 font-sans text-center border-r border-slate-100 sticky left-0 bg-white group-hover:bg-slate-50/80 z-10">{index + 1}</td>
                    <td className="px-3 py-2.5 text-left font-black text-slate-900 border-r-2 border-slate-300 font-sans sticky left-12 bg-white group-hover:bg-slate-50/80 z-10">{row.equipmentNo}</td>
                    <td className="px-3 py-2.5 text-left font-sans text-slate-500 font-bold uppercase text-[9px] border-r border-slate-100">{row.type}</td>
                    <td className="px-3 py-2.5 text-right bg-amber-50/10 font-bold text-amber-800 border-r border-slate-100">
                      {row.diesel > 0 ? formatNumber(row.diesel, 1) : '-'}
                    </td>
                    {/* Hour columns */}
                    <td className="px-3 py-2.5 text-right text-slate-600 border-r border-slate-100">
                      {row.opHr > 0 ? formatNumber(row.opHr, 1) : '-'}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-600 border-r border-slate-100">
                      {row.clHrs > 0 ? formatNumber(row.clHrs, 1) : '-'}
                    </td>
                    <td className="px-3 py-2.5 text-right bg-emerald-50/30 font-bold text-emerald-850 border-r border-slate-300">
                      {row.work > 0 ? formatNumber(row.work, 1) : '-'}
                    </td>
                    {/* Odometer columns */}
                    <td className="px-3 py-2.5 text-right text-slate-600 border-r border-slate-100">
                      {row.opKm > 0 ? formatNumber(row.opKm, 1) : '-'}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-600 border-r border-slate-100">
                      {row.clKms > 0 ? formatNumber(row.clKms, 1) : '-'}
                    </td>
                    <td className="px-3 py-2.5 text-right bg-sky-50/30 font-bold text-sky-850 border-r border-slate-300">
                      {row.diff > 0 ? formatNumber(row.diff, 1) : '-'}
                    </td>
                    {/* Trips */}
                    <td className="px-3 py-2.5 text-right text-slate-500 border-r border-slate-100">{row.obTrips > 0 ? row.obTrips : '-'}</td>
                    <td className="px-3 py-2.5 text-right text-slate-500 border-r border-slate-100">{row.coalTrips > 0 ? row.coalTrips : '-'}</td>
                    <td className="px-3 py-2.5 text-right bg-rose-50/30 font-bold text-rose-850 border-r border-slate-300 text-xs">
                      {row.totalTrips > 0 ? row.totalTrips : '-'}
                    </td>
                    {/* Averages */}
                    <td className="px-3 py-2.5 text-right text-slate-600 font-bold border-r border-slate-100">{row.dieselPerTrip > 0 ? row.dieselPerTrip.toFixed(2) : '-'}</td>
                    <td className="px-3 py-2.5 text-right text-slate-600 font-bold border-r border-slate-100">{row.kmsPerTrip > 0 ? row.kmsPerTrip.toFixed(2) : '-'}</td>
                    <td className="px-3 py-2.5 text-right text-slate-600 font-bold border-r border-slate-100">{row.kmsPerDiesel > 0 ? row.kmsPerDiesel.toFixed(2) : '-'}</td>
                    <td className="px-3 py-2.5 text-right text-slate-600 font-bold border-r border-slate-100">{row.dieselPerHrs > 0 ? row.dieselPerHrs.toFixed(2) : '-'}</td>
                    <td className="px-3 py-2.5 text-right bg-indigo-50/20 font-black text-indigo-950 text-xs border-r border-slate-100">
                      {row.tripPerHrs > 0 ? row.tripPerHrs.toFixed(2) : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {transportFleetRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 text-slate-900 font-mono font-black text-xs">
                  <td colSpan={1} className="px-3 py-3 font-sans uppercase text-slate-500 font-black text-[10px] border-r border-slate-200 sticky left-0 bg-slate-100 z-10">
                    Total
                  </td>
                  <td colSpan={2} className="px-3 py-3 font-sans uppercase text-slate-500 font-black text-[10px] border-r-2 border-slate-300 sticky left-12 bg-slate-100 z-10">
                    Transport Grand Total
                  </td>
                  <td className="px-3 py-3 text-right bg-amber-100/50 text-amber-950 font-black border-r border-slate-200">
                    {formatNumber(transportTotals.diesel, 1)} L
                  </td>
                  {/* Hour totals */}
                  <td colSpan={2} className="bg-slate-100 border-r border-slate-100"></td>
                  <td className="px-3 py-3 text-right bg-emerald-100 text-emerald-950 font-black border-r border-slate-300">
                    {formatNumber(transportTotals.work, 1)} Hrs
                  </td>
                  {/* Odometer totals */}
                  <td colSpan={2} className="bg-slate-100 border-r border-slate-100"></td>
                  <td className="px-3 py-3 text-right bg-sky-100 text-sky-950 font-black border-r border-slate-300">
                    {formatNumber(transportTotals.diff, 1)} Km
                  </td>
                  {/* Trips & Averages */}
                  <td className="px-3 py-3 text-right text-slate-600 font-bold border-r border-slate-100">{transportTotals.obTrips}</td>
                  <td className="px-3 py-3 text-right text-slate-600 font-bold border-r border-slate-100">{transportTotals.coalTrips}</td>
                  <td className="px-3 py-3 text-right bg-rose-100 text-rose-950 font-black border-r border-slate-300">
                    {transportTotals.totalTrips}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-slate-700 border-r border-slate-100">{transportTotals.dieselPerTrip > 0 ? transportTotals.dieselPerTrip.toFixed(2) : '-'}</td>
                  <td className="px-3 py-3 text-right font-bold text-slate-700 border-r border-slate-100">{transportTotals.kmsPerTrip > 0 ? transportTotals.kmsPerTrip.toFixed(2) : '-'}</td>
                  <td className="px-3 py-3 text-right font-bold text-slate-700 border-r border-slate-100">{transportTotals.kmsPerDiesel > 0 ? transportTotals.kmsPerDiesel.toFixed(2) : '-'}</td>
                  <td className="px-3 py-3 text-right font-bold text-slate-700 border-r border-slate-100">{transportTotals.dieselPerHrs > 0 ? transportTotals.dieselPerHrs.toFixed(2) : '-'}</td>
                  <td className="px-3 py-3 text-right bg-indigo-100 text-indigo-950 font-black border-r border-slate-100">
                    {transportTotals.tripPerHrs > 0 ? transportTotals.tripPerHrs.toFixed(2) : '-'}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
        </>
      ) : (
        <div className="space-y-6">
          {/* Dynamic Category Analytics Section */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 pb-4 mb-6 gap-2">
              <div>
                <h3 className="text-base font-black text-slate-800 flex items-center space-x-2">
                  <Activity className="w-5 h-5 text-emerald-600" />
                  <span>Equipment-wise Summary (उपकरण वर्ग डायनेमिक कुल योग)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 font-semibold">
                  Dynamic working hours and kilometer aggregates grouped by core machine category (Excluding LMVs & Tankers)
                </p>
              </div>
              <span className="text-[10px] px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full font-black uppercase tracking-wider border border-emerald-100">
                {mode === 'daywise' ? 'Active Range' : 'Active Month'}
              </span>
            </div>

            {/* Category Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {categorySummaryData.map((data) => {
                let themeClass = "border-amber-100 bg-amber-50/20 text-amber-800";
                let textBadge = "text-amber-800";
                
                if (data.category === 'Dozer') {
                  themeClass = "border-orange-100 bg-orange-50/20 text-orange-800";
                  textBadge = "text-orange-800";
                } else if (data.category === 'Grader') {
                  themeClass = "border-teal-100 bg-teal-50/20 text-teal-800";
                  textBadge = "text-teal-800";
                } else if (data.category === 'Drill Machine') {
                  themeClass = "border-purple-100 bg-purple-50/20 text-purple-800";
                  textBadge = "text-purple-800";
                } else if (data.category === 'JCB & Loader') {
                  themeClass = "border-yellow-100 bg-yellow-50/20 text-yellow-800";
                  textBadge = "text-yellow-800";
                } else if (data.category === 'Tipper') {
                  themeClass = "border-sky-100 bg-sky-50/20 text-sky-800";
                  textBadge = "text-sky-800";
                }
                
                return (
                  <div key={data.category} className="border border-slate-100 p-5 rounded-2xl bg-white hover:shadow-lg hover:border-slate-200 transition-all">
                    <div className="flex items-center justify-between mb-4">
                      <span className={`text-xs font-black uppercase px-2.5 py-1 rounded-full border ${themeClass}`}>
                        {data.category}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        {data.count} Active Units
                      </span>
                    </div>
                    
                    <div className="space-y-4 font-sans">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-slate-50/60 p-3 rounded-xl border border-slate-100/50">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Working Hrs</span>
                          <strong className="text-base font-black text-slate-800 mt-1 block font-mono">
                            {formatNumber(data.work, 1)} Hrs
                          </strong>
                        </div>
                        <div className="bg-slate-50/60 p-3 rounded-xl border border-slate-100/50">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Diesel Issued</span>
                          <strong className="text-base font-black text-slate-800 mt-1 block font-mono">
                            {formatNumber(data.diesel, 1)} Ltr
                          </strong>
                        </div>
                      </div>

                      {data.category === 'Tipper' ? (
                        <div className="grid grid-cols-2 gap-3 font-sans">
                          <div className="bg-slate-50/60 p-3 rounded-xl border border-slate-100/50">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Run Distance</span>
                            <strong className="text-sm font-bold text-slate-700 mt-0.5 block font-mono">
                              {formatNumber(data.kms, 1)} Kms
                            </strong>
                          </div>
                          <div className="bg-slate-50/60 p-3 rounded-xl border border-slate-100/50">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total Trips</span>
                            <strong className="text-sm font-bold text-slate-700 mt-0.5 block font-mono">
                              {data.trips} Trips
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-slate-50/30 p-3 rounded-xl border border-slate-100/30 flex items-center justify-between font-sans">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Distance (Kms)</span>
                          <strong className="text-sm font-bold text-slate-700 font-mono">
                            {data.kms > 0 ? `${formatNumber(data.kms, 1)} Km` : '-'}
                          </strong>
                        </div>
                      )}

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-400 font-semibold uppercase text-[9px] tracking-wider">Avg Fuel Rate</span>
                        <span className={`font-black font-mono ${textBadge}`}>
                          {data.dieselPerHr > 0 ? `${data.dieselPerHr.toFixed(2)} L/H` : '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Category Summary Comparison Table */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 bg-emerald-50/10">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Summary Table (श्रेणी-वार सारांश सारणी)</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100 uppercase tracking-wider text-[10px]">
                    <th className="px-5 py-3 text-center w-16">S.No.</th>
                    <th className="px-5 py-3">Equipment Category</th>
                    <th className="px-5 py-3 text-center">Active Units</th>
                    <th className="px-5 py-3 text-right">Total Working Hrs</th>
                    <th className="px-5 py-3 text-right">Total Run (Kms)</th>
                    <th className="px-5 py-3 text-right">Total Fuel (Ltrs)</th>
                    <th className="px-5 py-3 text-right">Fuel Consumption (L/H)</th>
                    <th className="px-5 py-3 text-right">Total Trips</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                  {categorySummaryData.map((data, index) => (
                    <tr key={data.category} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-3 text-center text-slate-400 font-sans">{index + 1}</td>
                      <td className="px-5 py-3 font-sans font-black text-slate-800">{data.category}</td>
                      <td className="px-5 py-3 text-center text-slate-600 font-bold font-sans">{data.count}</td>
                      <td className="px-5 py-3 text-right text-slate-800 font-bold">{data.work > 0 ? formatNumber(data.work, 1) : '-'}</td>
                      <td className="px-5 py-3 text-right text-slate-800 font-bold">{data.kms > 0 ? formatNumber(data.kms, 1) : '-'}</td>
                      <td className="px-5 py-3 text-right text-amber-800 font-bold">{data.diesel > 0 ? formatNumber(data.diesel, 1) : '-'}</td>
                      <td className="px-5 py-3 text-right text-emerald-800 font-bold">{data.dieselPerHr > 0 ? data.dieselPerHr.toFixed(2) : '-'}</td>
                      <td className="px-5 py-3 text-right text-rose-800 font-bold">{data.trips > 0 ? data.trips : '-'}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100/70 font-sans font-black text-slate-900 border-t-2 border-slate-300">
                    <td colSpan={2} className="px-5 py-3 text-left uppercase text-[10px] text-slate-500 font-black">
                      Total Summary
                    </td>
                    <td className="px-5 py-3 text-center text-slate-800">
                      {categorySummaryData.reduce((acc, curr) => acc + curr.count, 0)}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-900 font-mono">
                      {formatNumber(categorySummaryData.reduce((acc, curr) => acc + curr.work, 0), 1)} Hrs
                    </td>
                    <td className="px-5 py-3 text-right text-slate-900 font-mono">
                      {formatNumber(categorySummaryData.reduce((acc, curr) => acc + curr.kms, 0), 1)} Kms
                    </td>
                    <td className="px-5 py-3 text-right text-amber-950 font-mono">
                      {formatNumber(categorySummaryData.reduce((acc, curr) => acc + curr.diesel, 0), 0)} L
                    </td>
                    <td className="px-5 py-3 text-right text-emerald-950 font-mono">
                      {(
                        categorySummaryData.reduce((acc, curr) => acc + curr.diesel, 0) / 
                        (categorySummaryData.reduce((acc, curr) => acc + curr.work, 0) || 1)
                      ).toFixed(2)} L/H
                    </td>
                    <td className="px-5 py-3 text-right text-rose-950 font-mono">
                      {categorySummaryData.reduce((acc, curr) => acc + curr.trips, 0)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive Recharts Analytics Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print:hidden">
            
            {/* Chart 1: Working Hours & Run Distance (Dual Axis Composed Chart) */}
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
              <div className="border-b border-slate-100 pb-3 mb-4 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Working Hours vs Run Distance</h4>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Dual-axis category performance overview</p>
                </div>
                <Clock className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={categorySummaryData}
                    margin={{ top: 20, right: 20, bottom: 20, left: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="category" 
                      tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis 
                      yAxisId="left"
                      label={{ value: 'Working Hours (Hrs)', angle: -90, position: 'insideLeft', offset: 0, fill: '#64748b', fontSize: 10, fontWeight: 'bold' }}
                      tick={{ fill: '#64748b', fontSize: 10 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis 
                      yAxisId="right"
                      orientation="right"
                      label={{ value: 'Run Distance (Km)', angle: 90, position: 'insideRight', offset: 0, fill: '#64748b', fontSize: 10, fontWeight: 'bold' }}
                      tick={{ fill: '#64748b', fontSize: 10 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      labelStyle={{ fontWeight: 'bold', color: '#1e293b', fontSize: '11px' }}
                      itemStyle={{ fontSize: '11px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                    <Bar 
                      yAxisId="left" 
                      dataKey="work" 
                      name="Working Hours (Hrs)" 
                      fill="#10b981" 
                      radius={[4, 4, 0, 0]} 
                      maxBarSize={45}
                    />
                    <Line 
                      yAxisId="right" 
                      type="monotone" 
                      dataKey="kms" 
                      name="Run Distance (Km)" 
                      stroke="#0284c7" 
                      strokeWidth={3} 
                      activeDot={{ r: 6 }} 
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Fuel Consumption & L/Hr Rate (Dual Axis Composed Chart) */}
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
              <div className="border-b border-slate-100 pb-3 mb-4 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Fuel Consumption & Efficiency Rate</h4>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Comparing total diesel consumed vs average rate (L/Hr)</p>
                </div>
                <Droplet className="w-4 h-4 text-amber-500" />
              </div>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={categorySummaryData}
                    margin={{ top: 20, right: 20, bottom: 20, left: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="category" 
                      tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis 
                      yAxisId="left"
                      label={{ value: 'Diesel Issued (Ltr)', angle: -90, position: 'insideLeft', offset: 0, fill: '#64748b', fontSize: 10, fontWeight: 'bold' }}
                      tick={{ fill: '#64748b', fontSize: 10 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <YAxis 
                      yAxisId="right"
                      orientation="right"
                      label={{ value: 'Avg Fuel Rate (L/H)', angle: 90, position: 'insideRight', offset: 0, fill: '#64748b', fontSize: 10, fontWeight: 'bold' }}
                      tick={{ fill: '#64748b', fontSize: 10 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      labelStyle={{ fontWeight: 'bold', color: '#1e293b', fontSize: '11px' }}
                      itemStyle={{ fontSize: '11px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                    <Bar 
                      yAxisId="left" 
                      dataKey="diesel" 
                      name="Fuel Issued (Ltr)" 
                      fill="#f59e0b" 
                      radius={[4, 4, 0, 0]} 
                      maxBarSize={45}
                    />
                    <Line 
                      yAxisId="right" 
                      type="monotone" 
                      dataKey="dieselPerHr" 
                      name="Fuel Rate (L/Hr)" 
                      stroke="#8b5cf6" 
                      strokeWidth={3} 
                      activeDot={{ r: 6 }} 
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Contract, RE, Hindrance & Escalation Summary Section */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center space-x-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              <span>Contract, Billing & Site Hindrance Status (अनुबंध, बिलिंग एवं बाधा स्थिति)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              DPR के साथ रनिंग बिल (RE), साइट बाधा (Hindrance Register) और मूल्य वृद्धि (Escalation) का विवरण
            </p>
          </div>
          {onNavigateToTab && (
            <div className="flex items-center space-x-2 print:hidden">
              <button
                type="button"
                onClick={() => onNavigateToTab('re')}
                className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold transition flex items-center space-x-1"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>RE Bills</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateToTab('hindrance')}
                className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-xs font-bold transition flex items-center space-x-1"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Hindrance</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateToTab('escalation')}
                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold transition flex items-center space-x-1"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Escalation</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: RE Running Bill */}
          <div className="bg-slate-50/70 rounded-xl p-4 border border-slate-200/70 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-black tracking-wider uppercase text-indigo-600">Running Estimate (RE)</span>
                <h4 className="text-xs font-bold text-slate-800 mt-0.5">
                  {reRecords.length > 0 ? reRecords[0].billNo : 'No RE Bill'}
                </h4>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                reRecords.length > 0 && reRecords[0].status === 'Paid'
                  ? 'bg-emerald-100 text-emerald-800'
                  : reRecords.length > 0 && reRecords[0].status === 'Certified'
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {reRecords.length > 0 ? reRecords[0].status : 'N/A'}
              </span>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-baseline justify-between">
              <span className="text-xs text-slate-500">Net Payable:</span>
              <span className="text-sm font-black text-slate-900 font-mono">
                {reRecords.length > 0 ? `₹${(reRecords[0].netPayableAmount || 0).toLocaleString('en-IN')}` : '₹0'}
              </span>
            </div>
            {reRecords.length > 0 && (
              <p className="text-[10px] text-slate-400 mt-1">
                Period: {reRecords[0].periodFrom} to {reRecords[0].periodTo}
              </p>
            )}
          </div>

          {/* Card 2: Hindrance Register */}
          <div className="bg-slate-50/70 rounded-xl p-4 border border-slate-200/70 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-black tracking-wider uppercase text-amber-600">Hindrance Register (बाधा पंजी)</span>
                <h4 className="text-xs font-bold text-slate-800 mt-0.5">
                  {hindranceRecords.filter(h => h.status === 'Active').length} Active / Ongoing
                </h4>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                hindranceRecords.some(h => h.status === 'Active' && h.isOngoing)
                  ? 'bg-rose-100 text-rose-800 animate-pulse'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {hindranceRecords.length} Logged
              </span>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-baseline justify-between">
              <span className="text-xs text-slate-500">Latest Category:</span>
              <span className="text-xs font-bold text-slate-800 truncate max-w-[150px]">
                {hindranceRecords.length > 0 ? hindranceRecords[0].category.replace('_', ' ') : 'None'}
              </span>
            </div>
            {hindranceRecords.length > 0 && (
              <p className="text-[10px] text-slate-400 mt-1 truncate">
                {hindranceRecords[0].title} ({hindranceRecords[0].durationDays || 0} days delay)
              </p>
            )}
          </div>

          {/* Card 3: Price Escalation */}
          <div className="bg-slate-50/70 rounded-xl p-4 border border-slate-200/70 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-black tracking-wider uppercase text-emerald-600">Diesel & Price Escalation</span>
                <h4 className="text-xs font-bold text-slate-800 mt-0.5">
                  {escalationRecords.length > 0 ? escalationRecords[0].month : 'No Claims'}
                </h4>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                escalationRecords.length > 0 && escalationRecords[0].status === 'Paid'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-blue-100 text-blue-800'
              }`}>
                {escalationRecords.length > 0 ? escalationRecords[0].status : 'Draft'}
              </span>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-baseline justify-between">
              <span className="text-xs text-slate-500">Claim Amount:</span>
              <span className="text-sm font-black text-slate-900 font-mono">
                {escalationRecords.length > 0 ? `₹${(escalationRecords[0].totalEscalationClaimed || 0).toLocaleString('en-IN')}` : '₹0'}
              </span>
            </div>
            {escalationRecords.length > 0 && (
              <p className="text-[10px] text-slate-400 mt-1">
                Formula: {escalationRecords[0].calculationType === 'CIL_STANDARD_FORMULA' ? 'CIL Formula (R x (D-D0)/D0)' : 'Diesel Factor (Qty x Norm x Diff)'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Explanatory Guide Box */}
      <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/60 shadow-inner flex flex-col md:flex-row items-start justify-between gap-4 print:hidden">
        <div className="space-y-1.5 max-w-xl">
          <h4 className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
            <HelpCircle className="w-4 h-4 text-slate-400" />
            <span>Calculation Rules & Glossary (गणना नियम और शब्दावली)</span>
          </h4>
          <ul className="list-disc pl-5 text-[11px] text-slate-500 space-y-1 font-sans">
            <li><strong>Heavy Machinery (भारी मशीनरी):</strong> Tracks working hours (HMR) and diesel consumed per hour. Ordered: Excavators → Dozers → Graders → JCBs → Drills.</li>
            <li><strong>Transport Fleet (ट्रांसपोर्ट बेड़ा):</strong> Tracks kilometers run, OB/Coal trips, and diesel benchmark averages. Ordered: Tippers → Lmvs → Diesel Tankers → Water Tankers.</li>
            <li><strong>Natural Sorting Enabled:</strong> Equipment and vehicle codes are naturally ordered (e.g., Door-1, Door-2... up to Door-15) for absolute sheet correspondence.</li>
          </ul>
        </div>
      </div>

      {/* Quick Serial Number Edit Modal */}
      {quickModal?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in print:hidden">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-scale-in">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                  <Hash className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    Set Serial Number (सीरियल नंबर दर्ज करें)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-semibold">{quickModal.equipmentNo} ({quickModal.type})</p>
                </div>
              </div>
              <button
                onClick={() => setQuickModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickSerial} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">
                  Machine Serial No. / Chassis No. (सीरियल नंबर) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g. HCM123456, SEM818F202301"
                  value={quickModal.serialNo}
                  onChange={e => setQuickModal({ ...quickModal, serialNo: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-emerald-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                <p className="text-[10px] text-slate-400 mt-1 font-medium">
                  * यह सीरियल नंबर इस DPR और सभी रिपोर्टों में दिखेगा और ऐप के सुरक्षित डेटाबेस में सुरक्षित रहेगा।
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Model (मॉडल)</label>
                  <input
                    type="text"
                    placeholder="e.g. ZAXIS 470"
                    value={quickModal.model}
                    onChange={e => setQuickModal({ ...quickModal, model: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Make (निर्माता)</label>
                  <input
                    type="text"
                    placeholder="e.g. Tata Hitachi"
                    value={quickModal.make}
                    onChange={e => setQuickModal({ ...quickModal, make: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuickModal(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center space-x-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Serial No (सेव करें)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

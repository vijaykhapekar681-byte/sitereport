import React, { useState, useMemo, useEffect } from 'react';
import {
  Fuel,
  TrendingUp,
  Layers,
  Search,
  Wrench,
  Clock,
  Milestone,
  RefreshCw,
  Database,
  Calendar,
  CalendarDays,
  Activity,
  Info,
  Truck,
  Download,
  Printer,
  RotateCcw,
  Filter,
  FileSpreadsheet,
} from 'lucide-react';
import {
  DieselPurchase,
  DieselConsumption,
  EquipmentReading,
  formatNumber,
  DropdownOptions,
} from '../types';
import { normalizeDateToYYYYMMDD } from '../utils/sheets';

// Helper to categorize diesel purchase source into Adasa (SVP), LIPL, Excess, or Other
export const classifyPurchaseSource = (p: DieselPurchase): 'adasa' | 'excess' | 'lipl' | 'other' => {
  const v = (p.vendor || '').trim().toLowerCase();
  
  // 1. Adasa / SVP
  if (v === 'adasa' || v === 'adasa (svp)' || v === 'svp' || v.includes('adasa') || v.includes('(svp)')) {
    return 'adasa';
  }
  
  // 2. Excess stock adjustment
  if (v === 'excess' || v.includes('excess')) {
    return 'excess';
  }
  
  // 3. Explicit LIPL
  if (v === 'lipl' || v.includes('lipl')) {
    return 'lipl';
  }

  // 4. Any purchase from 21 June onwards (or default project site procurement from start) is LIPL
  const rawDate = (p.date || '').trim();
  const normDate = normalizeDateToYYYYMMDD(rawDate) || rawDate;
  if (normDate >= '2026-06-21' || !normDate) {
    return 'lipl';
  }

  // 5. Prior to 21 June: if explicitly marked other/others
  if (v === 'other' || v === 'others') {
    return 'other';
  }

  // Default to LIPL
  return 'lipl';
};

interface FuelAnalyticsViewProps {
  dieselPurchases: DieselPurchase[];
  dieselConsumptions: DieselConsumption[];
  equipmentReadings: EquipmentReading[];
  options?: DropdownOptions;
  sheetsConnected: boolean;
  onRefresh: () => void;
  isSyncing: boolean;
  openingBalance?: number;
  onUpdateOpeningBalance?: (newBalance: number) => void;
}

export default function FuelAnalyticsView({
  dieselPurchases,
  dieselConsumptions,
  equipmentReadings,
  options,
  sheetsConnected,
  onRefresh,
  isSyncing,
  openingBalance,
  onUpdateOpeningBalance,
}: FuelAnalyticsViewProps) {
  // Sub-tabs in the operational breakdown section
  const [activeSubTab, setActiveSubTab] = useState<'diesel_cons' | 'readings' | 'ledger' | 'equip_hsd'>('diesel_cons');

  // Equip HSD Matrix filters
  const [equipHsdPeriod, setEquipHsdPeriod] = useState<'day' | 'month'>('day');
  const [equipHsdMonth, setEquipHsdMonth] = useState<number>(7); // Default: July
  const [equipHsdYear, setEquipHsdYear] = useState<number>(2026); // Default: 2026
  const [equipHsdSearch, setEquipHsdSearch] = useState<string>('');
  const [equipHsdTypeFilter, setEquipHsdTypeFilter] = useState<string>('ALL');

  // Diesel Consumption filters
  const [dieselGroupBy, setDieselGroupBy] = useState<'type' | 'no'>('type');
  const [dieselPeriod, setDieselPeriod] = useState<'day' | 'month'>('day');
  const [dieselSearch, setDieselSearch] = useState<string>('');
  const [dieselDateMode, setDieselDateMode] = useState<'all' | 'range' | 'single' | 'month'>('all');
  const [dieselStartDate, setDieselStartDate] = useState<string>('');
  const [dieselEndDate, setDieselEndDate] = useState<string>('');
  const [dieselSelectedDate, setDieselSelectedDate] = useState<string>('');
  const [dieselSelectedMonth, setDieselSelectedMonth] = useState<string>('');

  // Equipment Readings filters
  const [readingsGroupBy, setReadingsGroupBy] = useState<'type' | 'no'>('type');
  const [readingsPeriod, setReadingsPeriod] = useState<'day' | 'month' | 'total'>('total');
  const [readingsSearch, setReadingsSearch] = useState<string>('');
  const [readingsDateMode, setReadingsDateMode] = useState<'all' | 'range' | 'single' | 'month'>('all');
  const [readingsStartDate, setReadingsStartDate] = useState<string>('');
  const [readingsEndDate, setReadingsEndDate] = useState<string>('');
  const [readingsSelectedDate, setReadingsSelectedDate] = useState<string>('');
  const [readingsSelectedMonth, setReadingsSelectedMonth] = useState<string>('');

  // HSD Daily & Monthly Ledger states and configs
  const defaultOpeningBalance = 17352;
  const [workOpeningBalance, setWorkOpeningBalance] = useState<number>(() => {
    if (openingBalance !== undefined) return openingBalance;
    return defaultOpeningBalance;
  });

  useEffect(() => {
    if (openingBalance !== undefined) {
      setWorkOpeningBalance(openingBalance);
    } else {
      setWorkOpeningBalance(defaultOpeningBalance);
    }
  }, [openingBalance, defaultOpeningBalance]);
  const [ledgerPeriod, setLedgerPeriod] = useState<'day' | 'month'>('day');
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState<string>('');
  const [ledgerDateMode, setLedgerDateMode] = useState<'all' | 'range' | 'month'>('all');
  const [ledgerStartDate, setLedgerStartDate] = useState<string>('');
  const [ledgerEndDate, setLedgerEndDate] = useState<string>('');
  const [ledgerSelectedMonth, setLedgerSelectedMonth] = useState<string>('');

  // Universal CSV Export Helper
  const downloadCSV = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const sanitize = (val: string | number | undefined | null) => {
      if (val === undefined || val === null) return '""';
      const s = String(val).replace(/"/g, '""');
      return `"${s}"`;
    };
    const csvContent = '\uFEFF' + [headers.map(sanitize).join(','), ...rows.map(r => r.map(sanitize).join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Preset Date Calculator
  const getPresetRange = (preset: 'today' | '7days' | '30days' | 'this_month' | 'last_month') => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    if (preset === 'today') {
      return { start: todayStr, end: todayStr };
    } else if (preset === '7days') {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      return { start: d.toISOString().split('T')[0], end: todayStr };
    } else if (preset === '30days') {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      return { start: d.toISOString().split('T')[0], end: todayStr };
    } else if (preset === 'this_month') {
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
      return { start: `${y}-${m}-01`, end: `${y}-${m}-${String(lastDay).padStart(2, '0')}` };
    } else if (preset === 'last_month') {
      const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const y = prevMonthDate.getFullYear();
      const m = String(prevMonthDate.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(y, prevMonthDate.getMonth() + 1, 0).getDate();
      return { start: `${y}-${m}-01`, end: `${y}-${m}-${String(lastDay).padStart(2, '0')}` };
    }
    return { start: '', end: '' };
  };

  // 1. Core Diesel Stock Calculations
  const DIESEL_OPENING_BALANCE = workOpeningBalance;
  const totalDiesel = useMemo(() => dieselPurchases.reduce((acc, curr) => acc + curr.quantity, 0), [dieselPurchases]);
  const totalDieselConsumed = useMemo(() => dieselConsumptions.reduce((acc, curr) => acc + (curr.quantity || 0), 0), [dieselConsumptions]);
  const currentDieselStock = DIESEL_OPENING_BALANCE + totalDiesel - totalDieselConsumed;
  const totalDieselAmount = useMemo(() => dieselPurchases.reduce((acc, curr) => acc + (curr.totalAmount || (curr.quantity * (curr.rate || 0))), 0), [dieselPurchases]);

  // 2. Equipment Type Mapping lookup
  const equipmentTypeMap = useMemo(() => {
    const map = new Map<string, string>();
    equipmentReadings.forEach(r => {
      if (r.equipmentNo) {
        map.set(r.equipmentNo.toLowerCase().trim(), r.type);
      }
    });
    // Add dynamically mapped types from diesel consumption logs to capture
    // vehicles that don't have recorded readings but do consume diesel
    dieselConsumptions.forEach(c => {
      if (c.equipmentNo && c.equipmentType && c.equipmentType !== 'Other') {
        map.set(c.equipmentNo.toLowerCase().trim(), c.equipmentType);
      }
    });
    return map;
  }, [equipmentReadings, dieselConsumptions]);

  const getEquipmentType = (equipmentNo: string, loggedType?: string) => {
    if (loggedType && loggedType.trim()) {
      const normalizedLogged = loggedType.trim().toLowerCase();
      if (normalizedLogged === 'excavator') return 'Excavator';
      if (normalizedLogged === 'dozer') return 'Dozer';
      if (normalizedLogged === 'grader') return 'Grader';
      if (normalizedLogged === 'jcb & loader' || normalizedLogged === 'jcb' || normalizedLogged === 'loader') return 'JCB & Loader';
      if (normalizedLogged === 'drill machine' || normalizedLogged === 'drill') return 'Drill Machine';
      if (normalizedLogged === 'water tanker' || normalizedLogged === 'water_tanker' || normalizedLogged === 'watertanker') return 'Water Tanker';
      if (normalizedLogged === 'diesel tanker' || normalizedLogged === 'diesel_tanker' || normalizedLogged === 'dieseltanker' || normalizedLogged === 'bowser') return 'Diesel Tanker';
      if (normalizedLogged === 'diesel transfer' || normalizedLogged === 'diesel_transfer' || normalizedLogged === 'dieseltransfer') return 'Diesel Transfer';
      if (normalizedLogged === 'lmv') return 'Lmv';
      if (normalizedLogged === 'tipper' || normalizedLogged === 'dumper') return 'Tipper';
      if (normalizedLogged !== 'other') {
        return loggedType.trim().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      }
    }

    const key = equipmentNo.toLowerCase().trim();

    if (options && options.equipmentNos) {
      const norm = (s: string) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      for (const [type, list] of Object.entries(options.equipmentNos)) {
        if (list.some(item => norm(item) === norm(equipmentNo))) {
          if (type.toLowerCase().includes('jcb') || type.toLowerCase().includes('loader')) return 'JCB & Loader';
          const normalizedType = type.trim().toLowerCase();
          if (normalizedType === 'diesel tanker') return 'Diesel Tanker';
          if (normalizedType === 'water tanker') return 'Water Tanker';
          if (normalizedType === 'diesel transfer') return 'Diesel Transfer';
          return type;
        }
      }
    }

    if (equipmentTypeMap.has(key)) {
      const mapped = equipmentTypeMap.get(key)!;
      const normalizedMapped = mapped.trim().toLowerCase();
      if (normalizedMapped === 'excavator') return 'Excavator';
      if (normalizedMapped === 'dozer') return 'Dozer';
      if (normalizedMapped === 'grader') return 'Grader';
      if (normalizedMapped === 'jcb & loader' || normalizedMapped === 'jcb' || normalizedMapped === 'loader') return 'JCB & Loader';
      if (normalizedMapped === 'drill machine' || normalizedMapped === 'drill') return 'Drill Machine';
      if (normalizedMapped === 'water tanker' || normalizedMapped === 'water_tanker' || normalizedMapped === 'watertanker') return 'Water Tanker';
      if (normalizedMapped === 'diesel tanker' || normalizedMapped === 'diesel_tanker' || normalizedMapped === 'dieseltanker' || normalizedMapped === 'bowser') return 'Diesel Tanker';
      if (normalizedMapped === 'diesel transfer' || normalizedMapped === 'diesel_transfer' || normalizedMapped === 'dieseltransfer') return 'Diesel Transfer';
      if (normalizedMapped === 'lmv') return 'Lmv';
      if (normalizedMapped === 'tipper' || normalizedMapped === 'dumper') return 'Tipper';
      return mapped;
    }

    if (key.startsWith('dm') || key.startsWith('dr-') || key.startsWith('dr ') || key.includes('drill') || key.includes('compressor')) return 'Drill Machine';
    if (key.startsWith('dz') || key.startsWith('bd-') || key.includes('dozer') || key.includes('sem')) return 'Dozer';
    if (key.includes('ld') || key.includes('loader') || key.startsWith('wl') || key.includes('jcb') || key.includes('backhoe')) return 'JCB & Loader';
    if (key.startsWith('mg') || key.startsWith('gr') || key.includes('grader') || key.includes('sdlg')) return 'Grader';
    if (key.startsWith('exc') || key.startsWith('poc') || key.includes('ex-') || key.includes('sany') || key.includes('kob') || key.includes('zaxis') || key.includes('volvo') || key.includes('hitachi') || key.includes('poclain')) return 'Excavator';
    if (key.includes('water') || key.includes('wt-') || (key.includes('tanker') && key.includes('water'))) return 'Water Tanker';
    if (key.includes('diesel tanker') || key.includes('dt-') || key.includes('bowser') || (key.includes('tanker') && (key.includes('diesel') || key.includes('hsd') || key.includes('fuel')))) return 'Diesel Tanker';
    if (key.includes('transfer') || key.includes('trf') || key.includes('pump')) return 'Diesel Transfer';
    if (key.includes('lmv') || key.includes('bolero') || key.includes('camper') || key.includes('thar') || key.includes('jeep') || key.includes('car') || key.includes('scorpio')) return 'Lmv';
    if (key.startsWith('dmp') || key.startsWith('tp') || key.startsWith('tipper') || key.includes('door') || key.includes('dumper')) return 'Tipper';

    return 'Other';
  };

  const allEquipmentsForHsd = useMemo(() => {
    const set = new Set<string>();
    dieselConsumptions.forEach(c => {
      if (c.equipmentNo) set.add(c.equipmentNo.trim());
    });
    equipmentReadings.forEach(r => {
      if (r.equipmentNo) set.add(r.equipmentNo.trim());
    });
    return Array.from(set).filter(eq => eq && eq.toLowerCase() !== 'unknown' && eq.toLowerCase() !== 'other');
  }, [dieselConsumptions, equipmentReadings]);

  const processedEquipmentsForHsd = useMemo(() => {
    const query = equipHsdSearch.toLowerCase().trim();
    let list = allEquipmentsForHsd;
    if (query) {
      list = allEquipmentsForHsd.filter(eq => {
        const type = getEquipmentType(eq);
        return eq.toLowerCase().includes(query) || type.toLowerCase().includes(query);
      });
    }

    return [...list].sort((a, b) => {
      const typeA = getEquipmentType(a);
      const typeB = getEquipmentType(b);
      if (typeA !== typeB) {
        return typeA.localeCompare(typeB);
      }
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [allEquipmentsForHsd, equipHsdSearch]);

  const daysInSelectedMonth = useMemo(() => {
    return new Date(equipHsdYear, equipHsdMonth, 0).getDate();
  }, [equipHsdMonth, equipHsdYear]);

  const hsdDaysArray = useMemo(() => {
    const arr = [];
    for (let d = 1; d <= daysInSelectedMonth; d++) {
      arr.push(d);
    }
    return arr;
  }, [daysInSelectedMonth]);

  const hsdDailyConsumptionMap = useMemo(() => {
    const map: Record<string, Record<number, number>> = {};
    
    dieselConsumptions.forEach(c => {
      if (!c.date || !c.equipmentNo) return;
      const parts = c.date.split('-');
      if (parts.length === 3) {
        const cYear = parseInt(parts[0], 10);
        const cMonth = parseInt(parts[1], 10);
        const cDay = parseInt(parts[2], 10);
        
        if (cYear === equipHsdYear && cMonth === equipHsdMonth) {
          const eqKey = c.equipmentNo.trim();
          if (!map[eqKey]) map[eqKey] = {};
          map[eqKey][cDay] = (map[eqKey][cDay] || 0) + (c.quantity || 0);
        }
      } else {
        const d = new Date(c.date);
        if (!isNaN(d.getTime())) {
          const cYear = d.getFullYear();
          const cMonth = d.getMonth() + 1;
          const cDay = d.getDate();
          
          if (cYear === equipHsdYear && cMonth === equipHsdMonth) {
            const eqKey = c.equipmentNo.trim();
            if (!map[eqKey]) map[eqKey] = {};
            map[eqKey][cDay] = (map[eqKey][cDay] || 0) + (c.quantity || 0);
          }
        }
      }
    });
    
    return map;
  }, [dieselConsumptions, equipHsdMonth, equipHsdYear]);

  const hsdMonthlyConsumptionMap = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    dieselConsumptions.forEach(c => {
      if (!c.date || !c.equipmentNo) return;
      const mKey = c.date.substring(0, 7);
      const eqKey = c.equipmentNo.trim();
      if (!map[eqKey]) map[eqKey] = {};
      map[eqKey][mKey] = (map[eqKey][mKey] || 0) + (c.quantity || 0);
    });
    return map;
  }, [dieselConsumptions]);

  const hsdMonthsColumns = useMemo(() => {
    const monthsSet = new Set<string>();
    dieselConsumptions.forEach(c => {
      if (c.date && c.date.length >= 7) {
        monthsSet.add(c.date.substring(0, 7));
      }
    });
    
    if (monthsSet.size === 0) {
      const year = equipHsdYear;
      for (let m = 4; m <= 12; m++) {
        monthsSet.add(`${year}-${String(m).padStart(2, '0')}`);
      }
      for (let m = 1; m <= 3; m++) {
        monthsSet.add(`${year + 1}-${String(m).padStart(2, '0')}`);
      }
    }
    
    return Array.from(monthsSet).sort();
  }, [dieselConsumptions, equipHsdYear]);

  const dailyStockStats = useMemo(() => {
    const statsMap: Record<string, { opening: number; purchased: number; consumed: number; closing: number }> = {};
    const startOfWorkStr = '2026-06-01';
    const dates: string[] = [];
    let current = new Date(startOfWorkStr);
    
    const endOfSelectedMonth = new Date(equipHsdYear, equipHsdMonth, 0);
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 31);
    
    const targetEnd = endOfSelectedMonth > maxDate ? endOfSelectedMonth : maxDate;
    
    while (current <= targetEnd) {
      const yyyy = current.getFullYear();
      const mm = String(current.getMonth() + 1).padStart(2, '0');
      const dd = String(current.getDate()).padStart(2, '0');
      dates.push(`${yyyy}-${mm}-${dd}`);
      current.setDate(current.getDate() + 1);
    }
    
    let runningBalance = workOpeningBalance;
    
    dates.forEach(date => {
      const dailyPurchases = dieselPurchases.filter(p => p.date === date);
      const dailyConsumptions = dieselConsumptions.filter(c => c.date === date);
      
      const totalPurchased = dailyPurchases.reduce((acc, curr) => acc + (curr.quantity || 0), 0);
      const totalConsumed = dailyConsumptions.reduce((acc, curr) => acc + (curr.quantity || 0), 0);
      
      const opening = runningBalance;
      const closing = opening + totalPurchased - totalConsumed;
      
      statsMap[date] = {
        opening,
        purchased: totalPurchased,
        consumed: totalConsumed,
        closing
      };
      
      runningBalance = closing;
    });
    
    return statsMap;
  }, [dieselPurchases, dieselConsumptions, workOpeningBalance, equipHsdMonth, equipHsdYear]);

  const monthlyStockStats = useMemo(() => {
    const statsMap: Record<string, { opening: number; purchased: number; consumed: number; closing: number }> = {};
    
    hsdMonthsColumns.forEach(m => {
      const year = parseInt(m.split('-')[0], 10);
      const month = parseInt(m.split('-')[1], 10);
      const lastDay = new Date(year, month, 0).getDate();
      
      const firstDayDateStr = `${m}-01`;
      const lastDayDateStr = `${m}-${String(lastDay).padStart(2, '0')}`;
      
      const firstDayStats = dailyStockStats[firstDayDateStr] || { opening: workOpeningBalance, purchased: 0, consumed: 0, closing: workOpeningBalance };
      const lastDayStats = dailyStockStats[lastDayDateStr] || { opening: workOpeningBalance, purchased: 0, consumed: 0, closing: workOpeningBalance };
      
      const monthlyPurchases = dieselPurchases.filter(p => p.date && p.date.substring(0, 7) === m);
      const totalPurchased = monthlyPurchases.reduce((acc, curr) => acc + (curr.quantity || 0), 0);
      
      const monthlyConsumptions = dieselConsumptions.filter(c => c.date && c.date.substring(0, 7) === m);
      const totalConsumed = monthlyConsumptions.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

      statsMap[m] = {
        opening: firstDayStats.opening,
        purchased: totalPurchased,
        consumed: totalConsumed,
        closing: lastDayStats.closing
      };
    });
    
    return statsMap;
  }, [hsdMonthsColumns, dailyStockStats, dieselPurchases, dieselConsumptions, workOpeningBalance]);

  const rowTotalsDaily = useMemo(() => {
    const totals: Record<string, number> = {};
    processedEquipmentsForHsd.forEach(eq => {
      let sum = 0;
      hsdDaysArray.forEach(d => {
        sum += hsdDailyConsumptionMap[eq]?.[d] || 0;
      });
      totals[eq] = sum;
    });
    return totals;
  }, [processedEquipmentsForHsd, hsdDaysArray, hsdDailyConsumptionMap]);

  const colTotalsDaily = useMemo(() => {
    const totals: Record<number, number> = {};
    hsdDaysArray.forEach(d => {
      let sum = 0;
      processedEquipmentsForHsd.forEach(eq => {
        sum += hsdDailyConsumptionMap[eq]?.[d] || 0;
      });
      totals[d] = sum;
    });
    return totals;
  }, [processedEquipmentsForHsd, hsdDaysArray, hsdDailyConsumptionMap]);

  const grandTotalDaily = useMemo(() => {
    let sum = 0;
    Object.values(rowTotalsDaily).forEach(v => { sum += (v as number) || 0; });
    return sum;
  }, [rowTotalsDaily]);

  const activeMachinesDaily = useMemo(() => {
    let count = 0;
    Object.values(rowTotalsDaily).forEach(v => { if ((v as number) > 0) count++; });
    return count;
  }, [rowTotalsDaily]);

  const rowTotalsMonthly = useMemo(() => {
    const totals: Record<string, number> = {};
    processedEquipmentsForHsd.forEach(eq => {
      let sum = 0;
      hsdMonthsColumns.forEach(m => {
        sum += hsdMonthlyConsumptionMap[eq]?.[m] || 0;
      });
      totals[eq] = sum;
    });
    return totals;
  }, [processedEquipmentsForHsd, hsdMonthsColumns, hsdMonthlyConsumptionMap]);

  const colTotalsMonthly = useMemo(() => {
    const totals: Record<string, number> = {};
    hsdMonthsColumns.forEach(m => {
      let sum = 0;
      processedEquipmentsForHsd.forEach(eq => {
        sum += hsdMonthlyConsumptionMap[eq]?.[m] || 0;
      });
      totals[m] = sum;
    });
    return totals;
  }, [processedEquipmentsForHsd, hsdMonthsColumns, hsdMonthlyConsumptionMap]);

  const grandTotalMonthly = useMemo(() => {
    let sum = 0;
    Object.values(rowTotalsMonthly).forEach(v => { sum += (v as number) || 0; });
    return sum;
  }, [rowTotalsMonthly]);

  const activeMachinesMonthly = useMemo(() => {
    let count = 0;
    Object.values(rowTotalsMonthly).forEach(v => { if ((v as number) > 0) count++; });
    return count;
  }, [rowTotalsMonthly]);

  const formatMonthKey = (mKey: string) => {
    const parts = mKey.split('-');
    if (parts.length !== 2) return mKey;
    const yearShort = parts[0].substring(2);
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const mIndex = parseInt(parts[1], 10) - 1;
    return `${monthNames[mIndex] || parts[1]}-${yearShort}`;
  };

  const formatDateString = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const formatMonthString = (monthStr: string) => {
    try {
      const [year, month] = monthStr.split('-');
      const d = new Date(parseInt(year), parseInt(month) - 1, 1);
      return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    } catch {
      return monthStr;
    }
  };

  const readingsCalculatedDeltas = useMemo(() => {
    const deltas = new Map<string, { hrsRun: number; kmsRun: number }>();
    const readingsByEquip: { [eqNo: string]: EquipmentReading[] } = {};
    equipmentReadings.forEach(r => {
      if (r.equipmentNo) {
        const key = r.equipmentNo.trim().toLowerCase();
        if (!readingsByEquip[key]) readingsByEquip[key] = [];
        readingsByEquip[key].push(r);
      }
    });

    Object.keys(readingsByEquip).forEach(eqKey => {
      const sorted = [...readingsByEquip[eqKey]].sort((a, b) => a.date.localeCompare(b.date));
      sorted.forEach((curr, idx) => {
        let hrsRun = 0;
        let kmsRun = 0;
        if (curr.isMeterReset) {
          hrsRun = curr.manualHrs !== undefined ? curr.manualHrs : curr.hrs;
          kmsRun = curr.manualKms !== undefined ? curr.manualKms : curr.kms;
        } else if (idx > 0) {
          const prev = sorted[idx - 1];
          const d1 = new Date(prev.date);
          const d2 = new Date(curr.date);
          const gapDays = (d2.getTime() - d1.getTime()) / (1000 * 3600 * 24);
          if (gapDays <= 5) {
            hrsRun = Math.max(0, curr.hrs - prev.hrs);
            kmsRun = Math.max(0, curr.kms - prev.kms);
          }
        }
        const deltaKey = `${curr.date}_${eqKey}`;
        deltas.set(deltaKey, { hrsRun, kmsRun });
      });
    });

    return deltas;
  }, [equipmentReadings]);

  const equipmentDailyStats = useMemo(() => {
    const uniqueEquipSet = new Set<string>();
    equipmentReadings.forEach(r => { if (r.equipmentNo) uniqueEquipSet.add(r.equipmentNo.trim().toLowerCase()); });
    dieselConsumptions.forEach(c => { if (c.equipmentNo) uniqueEquipSet.add(c.equipmentNo.trim().toLowerCase()); });
    
    const uniqueEquipList = Array.from(uniqueEquipSet).map(no => ({
      equipmentNo: no,
      type: getEquipmentType(no)
    }));

    const datesSet = new Set<string>();
    equipmentReadings.forEach(r => { if (r.date) datesSet.add(r.date); });
    dieselConsumptions.forEach(c => { if (c.date) datesSet.add(c.date); });
    const sortedDates = Array.from(datesSet).sort((a, b) => b.localeCompare(a));

    const list: Array<{
      date: string;
      equipmentNo: string;
      type: string;
      hrsRun: number;
      kmsRun: number;
      dieselConsumed: number;
    }> = [];

    sortedDates.forEach(date => {
      uniqueEquipList.forEach(({ equipmentNo, type }) => {
        const key = `${date}_${equipmentNo}`;
        const delta = readingsCalculatedDeltas.get(key) || { hrsRun: 0, kmsRun: 0 };
        const dailyDiesel = dieselConsumptions.filter(c => c.date === date && c.equipmentNo.trim().toLowerCase() === equipmentNo);
        const dieselConsumed = dailyDiesel.reduce((sum, curr) => sum + (curr.quantity || 0), 0);

        if (delta.hrsRun > 0 || delta.kmsRun > 0 || dieselConsumed > 0) {
          list.push({
            date,
            equipmentNo: equipmentNo.toUpperCase(),
            type,
            hrsRun: delta.hrsRun,
            kmsRun: delta.kmsRun,
            dieselConsumed
          });
        }
      });
    });

    return list;
  }, [equipmentReadings, dieselConsumptions, readingsCalculatedDeltas]);

  const dieselByTypeAndDay = useMemo(() => {
    const grouped: { [key: string]: { date: string; type: string; quantity: number } } = {};
    dieselConsumptions.forEach(c => {
      const type = getEquipmentType(c.equipmentNo, c.equipmentType);
      const key = `${c.date}_${type}`;
      if (!grouped[key]) {
        grouped[key] = { date: c.date, type, quantity: 0 };
      }
      grouped[key].quantity += (c.quantity || 0);
    });
    return Object.values(grouped).sort((a, b) => b.date.localeCompare(a.date));
  }, [dieselConsumptions, equipmentTypeMap]);

  const dieselByTypeAndMonth = useMemo(() => {
    const grouped: { [key: string]: { month: string; type: string; quantity: number } } = {};
    dieselConsumptions.forEach(c => {
      const type = getEquipmentType(c.equipmentNo, c.equipmentType);
      const mKey = c.date ? c.date.substring(0, 7) : '2026-07';
      const key = `${mKey}_${type}`;
      if (!grouped[key]) {
        grouped[key] = { month: mKey, type, quantity: 0 };
      }
      grouped[key].quantity += (c.quantity || 0);
    });
    return Object.values(grouped).sort((a, b) => b.month.localeCompare(a.month));
  }, [dieselConsumptions, equipmentTypeMap]);

  const dieselByNoAndDay = useMemo(() => {
    const grouped: { [key: string]: { date: string; equipmentNo: string; type: string; quantity: number } } = {};
    dieselConsumptions.forEach(c => {
      if (!c.equipmentNo) return;
      const key = `${c.date}_${c.equipmentNo.trim().toLowerCase()}`;
      if (!grouped[key]) {
        grouped[key] = {
          date: c.date,
          equipmentNo: c.equipmentNo.trim().toUpperCase(),
          type: getEquipmentType(c.equipmentNo, c.equipmentType),
          quantity: 0
        };
      }
      grouped[key].quantity += (c.quantity || 0);
    });
    return Object.values(grouped).sort((a, b) => b.date.localeCompare(a.date));
  }, [dieselConsumptions, equipmentTypeMap]);

  const dieselByNoAndMonth = useMemo(() => {
    const grouped: { [key: string]: { month: string; equipmentNo: string; type: string; quantity: number } } = {};
    dieselConsumptions.forEach(c => {
      if (!c.equipmentNo) return;
      const mKey = c.date ? c.date.substring(0, 7) : '2026-07';
      const key = `${mKey}_${c.equipmentNo.trim().toLowerCase()}`;
      if (!grouped[key]) {
        grouped[key] = {
          month: mKey,
          equipmentNo: c.equipmentNo.trim().toUpperCase(),
          type: getEquipmentType(c.equipmentNo, c.equipmentType),
          quantity: 0
        };
      }
      grouped[key].quantity += (c.quantity || 0);
    });
    return Object.values(grouped).sort((a, b) => b.month.localeCompare(a.month));
  }, [dieselConsumptions, equipmentTypeMap]);

  const readingsByTypeAndDay = useMemo(() => {
    const grouped: { [key: string]: { date: string; type: string; hrsRun: number; kmsRun: number; dieselConsumed: number } } = {};
    equipmentDailyStats.forEach(s => {
      const key = `${s.date}_${s.type}`;
      if (!grouped[key]) {
        grouped[key] = { date: s.date, type: s.type, hrsRun: 0, kmsRun: 0, dieselConsumed: 0 };
      }
      grouped[key].hrsRun += s.hrsRun;
      grouped[key].kmsRun += s.kmsRun;
      grouped[key].dieselConsumed += s.dieselConsumed;
    });
    return Object.values(grouped).sort((a, b) => b.date.localeCompare(a.date));
  }, [equipmentDailyStats]);

  const readingsByTypeAndMonth = useMemo(() => {
    const grouped: { [key: string]: { month: string; type: string; hrsRun: number; kmsRun: number; dieselConsumed: number } } = {};
    equipmentDailyStats.forEach(s => {
      const mKey = s.date.substring(0, 7);
      const key = `${mKey}_${s.type}`;
      if (!grouped[key]) {
        grouped[key] = { month: mKey, type: s.type, hrsRun: 0, kmsRun: 0, dieselConsumed: 0 };
      }
      grouped[key].hrsRun += s.hrsRun;
      grouped[key].kmsRun += s.kmsRun;
      grouped[key].dieselConsumed += s.dieselConsumed;
    });
    return Object.values(grouped).sort((a, b) => b.month.localeCompare(a.month));
  }, [equipmentDailyStats]);

  const readingsByTypeAllTotal = useMemo(() => {
    const grouped: { [key: string]: { type: string; hrsRun: number; kmsRun: number; dieselConsumed: number } } = {};
    equipmentDailyStats.forEach(s => {
      const key = s.type;
      if (!grouped[key]) {
        grouped[key] = { type: s.type, hrsRun: 0, kmsRun: 0, dieselConsumed: 0 };
      }
      grouped[key].hrsRun += s.hrsRun;
      grouped[key].kmsRun += s.kmsRun;
      grouped[key].dieselConsumed += s.dieselConsumed;
    });
    return Object.values(grouped).sort((a, b) => b.dieselConsumed - a.dieselConsumed);
  }, [equipmentDailyStats]);

  const readingsByNoAndDay = useMemo(() => {
    return equipmentDailyStats.map(s => ({
      date: s.date,
      equipmentNo: s.equipmentNo,
      type: s.type,
      hrsRun: s.hrsRun,
      kmsRun: s.kmsRun,
      dieselConsumed: s.dieselConsumed
    })).sort((a, b) => b.date.localeCompare(a.date));
  }, [equipmentDailyStats]);

  const readingsByNoAndMonth = useMemo(() => {
    const grouped: { [key: string]: { month: string; equipmentNo: string; type: string; hrsRun: number; kmsRun: number; dieselConsumed: number } } = {};
    equipmentDailyStats.forEach(s => {
      const mKey = s.date.substring(0, 7);
      const key = `${mKey}_${s.equipmentNo}`;
      if (!grouped[key]) {
        grouped[key] = { month: mKey, equipmentNo: s.equipmentNo, type: s.type, hrsRun: 0, kmsRun: 0, dieselConsumed: 0 };
      }
      grouped[key].hrsRun += s.hrsRun;
      grouped[key].kmsRun += s.kmsRun;
      grouped[key].dieselConsumed += s.dieselConsumed;
    });
    return Object.values(grouped).sort((a, b) => b.month.localeCompare(a.month));
  }, [equipmentDailyStats]);

  const readingsByNoAllTotal = useMemo(() => {
    const grouped: { [key: string]: { equipmentNo: string; type: string; hrsRun: number; kmsRun: number; dieselConsumed: number } } = {};
    equipmentDailyStats.forEach(s => {
      const key = s.equipmentNo;
      if (!grouped[key]) {
        grouped[key] = { equipmentNo: s.equipmentNo, type: s.type, hrsRun: 0, kmsRun: 0, dieselConsumed: 0 };
      }
      grouped[key].hrsRun += s.hrsRun;
      grouped[key].kmsRun += s.kmsRun;
      grouped[key].dieselConsumed += s.dieselConsumed;
    });
    return Object.values(grouped).sort((a, b) => b.dieselConsumed - a.dieselConsumed);
  }, [equipmentDailyStats]);

  const ledgerDailyData = useMemo(() => {
    const datesSet = new Set<string>();
    dieselPurchases.forEach(p => { if (p.date) datesSet.add(p.date); });
    dieselConsumptions.forEach(c => { if (c.date) datesSet.add(c.date); });
    
    const sortedDates = Array.from(datesSet).sort((a, b) => a.localeCompare(b));
    let runningBalance = workOpeningBalance;
    
    return sortedDates.map(date => {
      const dailyPurchases = dieselPurchases.filter(p => p.date === date);
      const dailyConsumptions = dieselConsumptions.filter(c => c.date === date);
      
      const adasaPurchase = dailyPurchases.filter(p => classifyPurchaseSource(p) === 'adasa').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const liplPurchase = dailyPurchases.filter(p => classifyPurchaseSource(p) === 'lipl').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const excessPurchase = dailyPurchases.filter(p => classifyPurchaseSource(p) === 'excess').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const otherPurchase = dailyPurchases.filter(p => classifyPurchaseSource(p) === 'other').reduce((s, curr) => s + (curr.quantity || 0), 0);
      
      const svpConsume = dailyConsumptions.filter(c => (c.ownerName || '').trim().toUpperCase() === 'SVP').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const rktConsume = dailyConsumptions.filter(c => (c.ownerName || '').trim().toUpperCase() === 'RKT').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const otherConsume = dailyConsumptions.filter(c => {
        const o = (c.ownerName || '').trim().toUpperCase();
        return o !== 'SVP' && o !== 'RKT' && o !== 'OTHERS';
      }).reduce((s, curr) => s + (curr.quantity || 0), 0);
      const othersConsume = dailyConsumptions.filter(c => (c.ownerName || '').trim().toUpperCase() === 'OTHERS').reduce((s, curr) => s + (curr.quantity || 0), 0);
      
      const totalPurchase = adasaPurchase + liplPurchase + excessPurchase + otherPurchase;
      const totalConsume = svpConsume + rktConsume + otherConsume + othersConsume;
      
      const balance = runningBalance + totalPurchase - totalConsume;
      runningBalance = balance;
      
      return {
        date,
        adasaPurchase,
        liplPurchase,
        excessPurchase,
        otherPurchase,
        totalPurchase,
        svpConsume,
        rktConsume,
        otherConsume,
        othersConsume,
        totalConsume,
        balance
      };
    }).reverse();
  }, [dieselPurchases, dieselConsumptions, workOpeningBalance]);

  const ledgerMonthlyData = useMemo(() => {
    let runningBalance = workOpeningBalance;
    return hsdMonthsColumns.map(m => {
      const monthlyPurchases = dieselPurchases.filter(p => p.date && p.date.substring(0, 7) === m);
      const monthlyConsumptions = dieselConsumptions.filter(c => c.date && c.date.substring(0, 7) === m);
      
      const adasaPurchase = monthlyPurchases.filter(p => classifyPurchaseSource(p) === 'adasa').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const liplPurchase = monthlyPurchases.filter(p => classifyPurchaseSource(p) === 'lipl').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const excessPurchase = monthlyPurchases.filter(p => classifyPurchaseSource(p) === 'excess').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const otherPurchase = monthlyPurchases.filter(p => classifyPurchaseSource(p) === 'other').reduce((s, curr) => s + (curr.quantity || 0), 0);
      
      const svpConsume = monthlyConsumptions.filter(c => (c.ownerName || '').trim().toUpperCase() === 'SVP').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const rktConsume = monthlyConsumptions.filter(c => (c.ownerName || '').trim().toUpperCase() === 'RKT').reduce((s, curr) => s + (curr.quantity || 0), 0);
      const otherConsume = monthlyConsumptions.filter(c => {
        const o = (c.ownerName || '').trim().toUpperCase();
        return o !== 'SVP' && o !== 'RKT' && o !== 'OTHERS';
      }).reduce((s, curr) => s + (curr.quantity || 0), 0);
      const othersConsume = monthlyConsumptions.filter(c => (c.ownerName || '').trim().toUpperCase() === 'OTHERS').reduce((s, curr) => s + (curr.quantity || 0), 0);
      
      const totalPurchase = adasaPurchase + liplPurchase + excessPurchase + otherPurchase;
      const totalConsume = svpConsume + rktConsume + otherConsume + othersConsume;
      
      const balance = runningBalance + totalPurchase - totalConsume;
      runningBalance = balance;
      
      return {
        month: m,
        adasaPurchase,
        liplPurchase,
        excessPurchase,
        otherPurchase,
        totalPurchase,
        svpConsume,
        rktConsume,
        otherConsume,
        othersConsume,
        totalConsume,
        balance
      };
    }).reverse();
  }, [hsdMonthsColumns, dieselPurchases, dieselConsumptions, workOpeningBalance]);

  const filteredDieselList = useMemo(() => {
    const q = dieselSearch.toLowerCase().trim();
    let src = dieselGroupBy === 'type'
      ? (dieselPeriod === 'day' ? dieselByTypeAndDay : dieselByTypeAndMonth)
      : (dieselPeriod === 'day' ? dieselByNoAndDay : dieselByNoAndMonth);

    if (dieselPeriod === 'day') {
      if (dieselDateMode === 'single' && dieselSelectedDate) {
        src = src.filter(row => 'date' in row && row.date === dieselSelectedDate);
      } else if (dieselDateMode === 'range' || (dieselStartDate || dieselEndDate)) {
        if (dieselStartDate) {
          src = src.filter(row => 'date' in row && row.date >= dieselStartDate);
        }
        if (dieselEndDate) {
          src = src.filter(row => 'date' in row && row.date <= dieselEndDate);
        }
      } else if (dieselSelectedDate) {
        src = src.filter(row => 'date' in row && row.date === dieselSelectedDate);
      }
    } else if (dieselPeriod === 'month' && dieselSelectedMonth) {
      src = src.filter(row => 'month' in row && row.month === dieselSelectedMonth);
    }

    if (q) {
      src = src.filter(row => {
        const timeframe = 'date' in row ? row.date : row.month;
        const mainLabel = 'equipmentNo' in row ? row.equipmentNo : row.type;
        const subLabel = 'type' in row ? row.type : '';
        return timeframe.toLowerCase().includes(q) || mainLabel.toLowerCase().includes(q) || subLabel.toLowerCase().includes(q);
      });
    }

    return src;
  }, [dieselGroupBy, dieselPeriod, dieselSearch, dieselDateMode, dieselStartDate, dieselEndDate, dieselSelectedDate, dieselSelectedMonth, dieselByTypeAndDay, dieselByTypeAndMonth, dieselByNoAndDay, dieselByNoAndMonth]);

  const filteredDieselTotal = useMemo(() => {
    return filteredDieselList.reduce((sum, curr) => sum + curr.quantity, 0);
  }, [filteredDieselList]);

  const filteredDieselPurchasedTotal = useMemo(() => {
    let purchases = dieselPurchases;
    if (dieselPeriod === 'day') {
      if (dieselDateMode === 'single' && dieselSelectedDate) {
        purchases = purchases.filter(p => p.date === dieselSelectedDate);
      } else if (dieselDateMode === 'range' || (dieselStartDate || dieselEndDate)) {
        if (dieselStartDate) purchases = purchases.filter(p => p.date >= dieselStartDate);
        if (dieselEndDate) purchases = purchases.filter(p => p.date <= dieselEndDate);
      } else if (dieselSelectedDate) {
        purchases = purchases.filter(p => p.date === dieselSelectedDate);
      }
    } else if (dieselPeriod === 'month' && dieselSelectedMonth) {
      purchases = purchases.filter(p => p.date && p.date.substring(0, 7) === dieselSelectedMonth);
    }
    return purchases.reduce((sum, p) => sum + (p.quantity || 0), 0);
  }, [dieselPeriod, dieselDateMode, dieselStartDate, dieselEndDate, dieselSelectedDate, dieselSelectedMonth, dieselPurchases]);

  const supplierBreakdownInAnalytics = useMemo(() => {
    let purchases = dieselPurchases;
    if (dieselPeriod === 'day') {
      if (dieselDateMode === 'single' && dieselSelectedDate) {
        purchases = purchases.filter(p => p.date === dieselSelectedDate);
      } else if (dieselDateMode === 'range' || (dieselStartDate || dieselEndDate)) {
        if (dieselStartDate) purchases = purchases.filter(p => p.date >= dieselStartDate);
        if (dieselEndDate) purchases = purchases.filter(p => p.date <= dieselEndDate);
      } else if (dieselSelectedDate) {
        purchases = purchases.filter(p => p.date === dieselSelectedDate);
      }
    } else if (dieselPeriod === 'month' && dieselSelectedMonth) {
      purchases = purchases.filter(p => p.date && p.date.substring(0, 7) === dieselSelectedMonth);
    }
    const map: Record<string, { vendor: string; liters: number; cost: number; count: number }> = {};
    purchases.forEach(p => {
      const v = (p.vendor || (p as any).vendorName || (p as any).supplier || 'Other').trim();
      if (!map[v]) map[v] = { vendor: v, liters: 0, cost: 0, count: 0 };
      map[v].liters += Number(p.quantity) || 0;
      map[v].cost += Number(p.totalAmount) || 0;
      map[v].count += 1;
    });
    const total = Object.values(map).reduce((sum, item) => sum + item.liters, 0);
    return Object.values(map).map(item => ({
      ...item,
      percentage: total > 0 ? (item.liters / total) * 100 : 0
    })).sort((a, b) => b.liters - a.liters);
  }, [dieselPurchases, dieselPeriod, dieselDateMode, dieselStartDate, dieselEndDate, dieselSelectedDate, dieselSelectedMonth]);

  const filteredNetDieselDiff = filteredDieselPurchasedTotal - filteredDieselTotal;

  const filteredLedgerData = useMemo(() => {
    const data = ledgerPeriod === 'day' ? ledgerDailyData : ledgerMonthlyData;
    let result = data;
    if (ledgerPeriod === 'day') {
      if (ledgerStartDate) {
        result = result.filter(row => 'date' in row && row.date >= ledgerStartDate);
      }
      if (ledgerEndDate) {
        result = result.filter(row => 'date' in row && row.date <= ledgerEndDate);
      }
      if (ledgerSelectedMonth) {
        result = result.filter(row => 'date' in row && row.date.substring(0, 7) === ledgerSelectedMonth);
      }
    } else {
      if (ledgerSelectedMonth) {
        result = result.filter(row => 'month' in row && row.month === ledgerSelectedMonth);
      }
    }

    if (ledgerSearchQuery.trim()) {
      const q = ledgerSearchQuery.toLowerCase().trim();
      result = result.filter(row => {
        const timeframe = 'date' in row ? row.date : row.month;
        return timeframe.toLowerCase().includes(q);
      });
    }
    return result;
  }, [ledgerPeriod, ledgerDailyData, ledgerMonthlyData, ledgerStartDate, ledgerEndDate, ledgerSelectedMonth, ledgerSearchQuery]);

  const ledgerFilteredTotals = useMemo(() => {
    const totalPurchased = filteredLedgerData.reduce((s, r) => s + (r.totalPurchase || 0), 0);
    const totalConsumed = filteredLedgerData.reduce((s, r) => s + (r.totalConsume || 0), 0);
    const netDiff = totalPurchased - totalConsumed;

    const adasaPurchased = filteredLedgerData.reduce((s, r) => s + (r.adasaPurchase || 0), 0);
    const liplPurchased = filteredLedgerData.reduce((s, r) => s + (r.liplPurchase || 0), 0);
    const excessPurchased = filteredLedgerData.reduce((s, r) => s + (r.excessPurchase || 0), 0);
    const otherPurchased = filteredLedgerData.reduce((s, r) => s + (r.otherPurchase || 0), 0);

    const svpConsumed = filteredLedgerData.reduce((s, r) => s + (r.svpConsume || 0), 0);
    const rktConsumed = filteredLedgerData.reduce((s, r) => s + (r.rktConsume || 0), 0);
    const otherConsumed = filteredLedgerData.reduce((s, r) => s + (r.otherConsume || 0), 0);
    const othersConsumed = filteredLedgerData.reduce((s, r) => s + (r.othersConsume || 0), 0);

    return {
      totalPurchased,
      totalConsumed,
      netDiff,
      adasaPurchased,
      liplPurchased,
      excessPurchased,
      otherPurchased,
      svpConsumed,
      rktConsumed,
      otherConsumed,
      othersConsumed,
      count: filteredLedgerData.length
    };
  }, [filteredLedgerData]);

  const filteredDieselAvg = useMemo(() => {
    if (filteredDieselList.length === 0) return 0;
    return filteredDieselTotal / filteredDieselList.length;
  }, [filteredDieselList, filteredDieselTotal]);

  const maxDieselVal = useMemo(() => {
    if (filteredDieselList.length === 0) return 1;
    return Math.max(...filteredDieselList.map(r => r.quantity), 1);
  }, [filteredDieselList]);

  const filteredReadingsList = useMemo(() => {
    const q = readingsSearch.toLowerCase().trim();
    let src = readingsGroupBy === 'type'
      ? (readingsPeriod === 'day' ? readingsByTypeAndDay : readingsPeriod === 'month' ? readingsByTypeAndMonth : readingsByTypeAllTotal)
      : (readingsPeriod === 'day' ? readingsByNoAndDay : readingsPeriod === 'month' ? readingsByNoAndMonth : readingsByNoAllTotal);

    if (readingsPeriod === 'day') {
      if (readingsDateMode === 'single' && readingsSelectedDate) {
        src = src.filter(row => 'date' in row && row.date === readingsSelectedDate);
      } else if (readingsDateMode === 'range' || (readingsStartDate || readingsEndDate)) {
        if (readingsStartDate) src = src.filter(row => 'date' in row && row.date >= readingsStartDate);
        if (readingsEndDate) src = src.filter(row => 'date' in row && row.date <= readingsEndDate);
      } else if (readingsSelectedDate) {
        src = src.filter(row => 'date' in row && row.date === readingsSelectedDate);
      }
    } else if (readingsPeriod === 'month') {
      if (readingsSelectedMonth) {
        src = src.filter(row => 'month' in row && row.month === readingsSelectedMonth);
      }
      if (readingsStartDate || readingsEndDate) {
        if (readingsStartDate) src = src.filter(row => 'month' in row && row.month >= readingsStartDate.substring(0, 7));
        if (readingsEndDate) src = src.filter(row => 'month' in row && row.month <= readingsEndDate.substring(0, 7));
      }
    }

    if (q) {
      src = src.filter(row => {
        const timeframe = 'date' in row ? row.date : ('month' in row ? row.month : 'cumulative');
        const mainLabel = 'equipmentNo' in row ? row.equipmentNo : row.type;
        const subLabel = 'type' in row ? row.type : '';
        return timeframe.toLowerCase().includes(q) || mainLabel.toLowerCase().includes(q) || subLabel.toLowerCase().includes(q);
      });
    }

    return src;
  }, [readingsGroupBy, readingsPeriod, readingsSearch, readingsDateMode, readingsStartDate, readingsEndDate, readingsSelectedDate, readingsSelectedMonth, readingsByTypeAndDay, readingsByTypeAndMonth, readingsByTypeAllTotal, readingsByNoAndDay, readingsByNoAndMonth, readingsByNoAllTotal]);

  // Export handlers
  const handleExportDieselConsumption = () => {
    const isType = dieselGroupBy === 'type';
    const isDay = dieselPeriod === 'day';
    const headers = [
      isDay ? 'Date (तारीख)' : 'Month (महीना)',
      isType ? 'Equipment Type (मशीन प्रकार)' : 'Machine / Vehicle No (गाड़ी नंबर)',
      ...(isType ? [] : ['Machine Type (प्रकार)']),
      'Diesel Consumed (Liters / डीजल खपत)',
      'Share / Total %'
    ];

    const rows = filteredDieselList.map(item => {
      const timeframe = 'date' in item ? item.date : item.month;
      const mainLabel = 'equipmentNo' in item ? item.equipmentNo : item.type;
      const pct = filteredDieselTotal > 0 ? ((item.quantity / filteredDieselTotal) * 100).toFixed(1) + '%' : '0%';
      if (isType) {
        return [timeframe, mainLabel, item.quantity, pct];
      } else {
        const subType = 'type' in item ? item.type : '';
        return [timeframe, mainLabel, subType, item.quantity, pct];
      }
    });

    rows.push([
      'TOTAL / कुल',
      `${filteredDieselList.length} Entries`,
      ...(isType ? [] : ['']),
      filteredDieselTotal,
      '100%'
    ]);
    rows.push([
      'PURCHASED / आवक',
      '',
      ...(isType ? [] : ['']),
      filteredDieselPurchasedTotal,
      ''
    ]);
    rows.push([
      'NET BALANCE DIFF',
      '',
      ...(isType ? [] : ['']),
      filteredNetDieselDiff,
      ''
    ]);

    downloadCSV(`MineMS_Diesel_Consumption_${dieselPeriod}_${dieselGroupBy}`, headers, rows);
  };

  const handleExportReadings = () => {
    const isType = readingsGroupBy === 'type';
    const isDay = readingsPeriod === 'day';
    const isMonth = readingsPeriod === 'month';
    const headers = [
      isDay ? 'Date (तारीख)' : isMonth ? 'Month (महीना)' : 'Timeframe (अवधि)',
      isType ? 'Equipment Type (मशीन प्रकार)' : 'Machine No (गाड़ी नंबर)',
      'Type (प्रकार)',
      'Hours Run (Hrs / कार्य घंटे)',
      'Distance Run (KM / किलोमीटर)',
      'Diesel Consumed (Liters / डीजल खपत)',
      'Avg Rate (L/Hr or L/KM)'
    ];

    const rows = filteredReadingsList.map(item => {
      const timeframe = 'date' in item ? item.date : ('month' in item ? item.month : 'Cumulative Total');
      const mainLabel = 'equipmentNo' in item ? item.equipmentNo : item.type;
      const subType = 'type' in item ? item.type : item.type;
      const rate = item.hrsRun > 0 
        ? `${(item.dieselConsumed / item.hrsRun).toFixed(2)} L/Hr` 
        : item.kmsRun > 0 
          ? `${(item.dieselConsumed / item.kmsRun).toFixed(2)} L/KM` 
          : '-';
      return [timeframe, mainLabel, subType, item.hrsRun, item.kmsRun, item.dieselConsumed, rate];
    });

    const totHrs = filteredReadingsList.reduce((s, i) => s + (i.hrsRun || 0), 0);
    const totKms = filteredReadingsList.reduce((s, i) => s + (i.kmsRun || 0), 0);
    const totDiesel = filteredReadingsList.reduce((s, i) => s + (i.dieselConsumed || 0), 0);
    const avgRate = totHrs > 0 ? (totDiesel / totHrs).toFixed(2) + ' L/Hr' : '-';
    rows.push([
      'TOTAL / कुल',
      `${filteredReadingsList.length} Items`,
      '',
      totHrs.toFixed(1),
      totKms.toFixed(1),
      totDiesel,
      avgRate
    ]);

    downloadCSV(`MineMS_Machine_Readings_Performance_${readingsPeriod}_${readingsGroupBy}`, headers, rows);
  };

  const handleExportLedger = () => {
    const isDay = ledgerPeriod === 'day';
    const headers = [
      isDay ? 'Date (तारीख)' : 'Month (महीना)',
      'Purchase - Adasa (SVP) (L)',
      'Purchase - LIPL (L)',
      'Purchase - Excess (L)',
      'Purchase - Other (L)',
      'Total Purchase (L / कुल आवक)',
      'Consume - SVP (L)',
      'Consume - RKT (L)',
      'Consume - Other (L)',
      'Consume - Others (L)',
      'Total Consume (L / कुल खपत)',
      'Closing Stock Balance (L / शेष स्टॉक)'
    ];

    const rows = filteredLedgerData.map(row => {
      const timeframe = 'date' in row ? row.date : row.month;
      return [
        timeframe,
        row.adasaPurchase || 0,
        row.liplPurchase || 0,
        row.excessPurchase || 0,
        row.otherPurchase || 0,
        row.totalPurchase || 0,
        row.svpConsume || 0,
        row.rktConsume || 0,
        row.otherConsume || 0,
        row.othersConsume || 0,
        row.totalConsume || 0,
        row.balance || 0
      ];
    });

    rows.push([
      'TOTAL SUMMARY',
      '', '', '', '',
      ledgerFilteredTotals.totalPurchased,
      '', '', '', '',
      ledgerFilteredTotals.totalConsumed,
      `Net Diff: ${ledgerFilteredTotals.netDiff}`
    ]);

    downloadCSV(`MineMS_HSD_Stock_Ledger_${ledgerPeriod}`, headers, rows);
  };

  const handleExportEquipHsd = () => {
    if (equipHsdPeriod === 'day') {
      const headers = [
        'Equipment / Row Description',
        'Type (प्रकार)',
        'Total (Liters)',
        ...hsdDaysArray.map(d => `Day ${String(d).padStart(2, '0')}`)
      ];

      const rows: (string | number)[][] = [];

      rows.push([
        'OPENING BALANCE (प्रारंभिक स्टॉक)',
        'Ledger Stock',
        workOpeningBalance,
        ...hsdDaysArray.map(d => dailyStockStats[`${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`]?.opening || 0)
      ]);
      rows.push([
        'HSD RECEIVED / PURCHASE (डीजल आवक)',
        'Purchase Inflow',
        dieselPurchases.filter(p => p.date && p.date.substring(0, 7) === `${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}`).reduce((s, p) => s + (p.quantity || 0), 0),
        ...hsdDaysArray.map(d => dailyStockStats[`${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`]?.purchased || 0)
      ]);
      rows.push([
        'HSD ISSUED / CONSUMPTION (डीजल खपत)',
        'Total Issued',
        grandTotalDaily,
        ...hsdDaysArray.map(d => colTotalsDaily[d] || 0)
      ]);
      rows.push([
        'CLOSING BALANCE (अंतिम स्टॉक)',
        'Closing Stock',
        dailyStockStats[`${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-${String(hsdDaysArray[hsdDaysArray.length - 1]).padStart(2, '0')}`]?.closing || 0,
        ...hsdDaysArray.map(d => dailyStockStats[`${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`]?.closing || 0)
      ]);

      rows.push(['--- EQUIPMENT WISE DIESEL ISSUED (LITERS) ---', '', '', ...hsdDaysArray.map(() => '')]);

      processedEquipmentsForHsd.forEach(eq => {
        rows.push([
          eq,
          getEquipmentType(eq),
          rowTotalsDaily[eq] || 0,
          ...hsdDaysArray.map(d => hsdDailyConsumptionMap[eq]?.[d] || 0)
        ]);
      });

      downloadCSV(`MineMS_Equip_HSD_Grid_${equipHsdYear}_${String(equipHsdMonth).padStart(2, '0')}`, headers, rows);
    } else {
      const headers = [
        'Equipment / Row Description',
        'Type (प्रकार)',
        'Total (Liters)',
        ...hsdMonthsColumns.map(m => formatMonthKey(m))
      ];

      const rows: (string | number)[][] = [];

      rows.push([
        'OPENING BALANCE (प्रारंभिक स्टॉक)',
        'Ledger Stock',
        workOpeningBalance,
        ...hsdMonthsColumns.map(m => monthlyStockStats[m]?.opening || 0)
      ]);
      rows.push([
        'HSD RECEIVED / PURCHASE (डीजल आवक)',
        'Purchase Inflow',
        dieselPurchases.reduce((s, p) => s + (p.quantity || 0), 0),
        ...hsdMonthsColumns.map(m => monthlyStockStats[m]?.purchased || 0)
      ]);
      rows.push([
        'HSD ISSUED / CONSUMPTION (डीजल खपत)',
        'Total Issued',
        grandTotalMonthly,
        ...hsdMonthsColumns.map(m => colTotalsMonthly[m] || 0)
      ]);
      rows.push([
        'CLOSING BALANCE (अंतिम स्टॉक)',
        'Closing Stock',
        monthlyStockStats[hsdMonthsColumns[hsdMonthsColumns.length - 1]]?.closing || 0,
        ...hsdMonthsColumns.map(m => monthlyStockStats[m]?.closing || 0)
      ]);

      rows.push(['--- EQUIPMENT WISE DIESEL ISSUED (LITERS) ---', '', '', ...hsdMonthsColumns.map(() => '')]);

      processedEquipmentsForHsd.forEach(eq => {
        rows.push([
          eq,
          getEquipmentType(eq),
          rowTotalsMonthly[eq] || 0,
          ...hsdMonthsColumns.map(m => hsdMonthlyConsumptionMap[eq]?.[m] || 0)
        ]);
      });

      downloadCSV(`MineMS_Equip_HSD_Grid_Yearly_Monthwise`, headers, rows);
    }
  };

  const handleExportActiveTab = () => {
    if (activeSubTab === 'diesel_cons') handleExportDieselConsumption();
    else if (activeSubTab === 'readings') handleExportReadings();
    else if (activeSubTab === 'ledger') handleExportLedger();
    else if (activeSubTab === 'equip_hsd') handleExportEquipHsd();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold font-sans text-slate-800 flex items-center gap-2">
            <Fuel className="w-7 h-7 text-indigo-600" />
            <span>Fuel & Operational Analytics (ईंधन एवं परिचालन विश्लेषण)</span>
          </h1>
          <p className="text-slate-400 text-xs font-semibold mt-1">
            Real-time HSD balances, daywise equipment consumption patterns, and working hour logs synced from Google Sheets.
          </p>
        </div>

        {sheetsConnected && (
          <button
            onClick={onRefresh}
            disabled={isSyncing}
            className={`px-4 py-2 bg-indigo-50 hover:bg-indigo-100/80 active:bg-indigo-100 border border-indigo-200/50 hover:border-indigo-300 text-indigo-700 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all cursor-pointer shadow-2xs ${
              isSyncing ? 'opacity-70 cursor-not-allowed' : ''
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Sheet Data'}</span>
          </button>
        )}
      </div>

      {/* Quick Summary Section */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">Current HSD Stock</span>
            <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg"><Fuel className="w-4 h-4" /></span>
          </div>
          <div className="text-2xl font-black text-slate-800 font-sans">
            {formatNumber(Math.round(currentDieselStock))} L
          </div>
          <div className="text-[10px] text-slate-400 mt-1 font-semibold">
            Based on {formatNumber(Math.round(workOpeningBalance))} L Opening + purchases
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">Total HSD Consumed</span>
            <span className="p-1.5 bg-rose-50 text-rose-600 rounded-lg"><TrendingUp className="w-4 h-4" /></span>
          </div>
          <div className="text-2xl font-black text-rose-700 font-sans">
            {formatNumber(Math.round(totalDieselConsumed))} L
          </div>
          <div className="text-[10px] text-slate-400 mt-1 font-semibold">
            Cumulative across all active equipment logs
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">Total HSD Received</span>
            <span className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg"><Layers className="w-4 h-4" /></span>
          </div>
          <div className="text-2xl font-black text-emerald-700 font-sans">
            {formatNumber(Math.round(totalDiesel))} L
          </div>
          <div className="text-[10px] text-slate-400 mt-1 font-semibold">
            Value: ₹ {formatNumber(Math.round(totalDieselAmount))}
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">Active Equipments</span>
            <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg"><Activity className="w-4 h-4" /></span>
          </div>
          <div className="text-2xl font-black text-amber-800 font-sans">
            {allEquipmentsForHsd.length} Units
          </div>
          <div className="text-[10px] text-slate-400 mt-1 font-semibold">
            Logged in consumption & reading files
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="bg-slate-50/50 p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveSubTab('diesel_cons')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'diesel_cons'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Fuel className="w-4 h-4" />
              <span>Diesel Consumption (डीजल खपत)</span>
            </button>

            <button
              onClick={() => setActiveSubTab('readings')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'readings'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Machine Readings & Hrs (मशीन कार्य घंटे)</span>
            </button>

            <button
              onClick={() => setActiveSubTab('ledger')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'ledger'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Database className="w-4 h-4" />
              <span>HSD Ledger (स्टॉक बही)</span>
            </button>

            <button
              onClick={() => setActiveSubTab('equip_hsd')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeSubTab === 'equip_hsd'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Equip HSD Grid (मशीन खपत ग्रिड)</span>
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleExportActiveTab}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
              title="Export Current Tab Data as CSV"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
              title="Print Current Tab Report"
            >
              <Printer className="w-4 h-4" />
              <span>Print Tab</span>
            </button>
          </div>
        </div>

        {/* SUB TAB 1: DIESEL CONSUMPTION REPORT BOARD */}
        {activeSubTab === 'diesel_cons' && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Group By (वर्गीकरण)</label>
                  <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      onClick={() => setDieselGroupBy('type')}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        dieselGroupBy === 'type' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Machine Type
                    </button>
                    <button
                      onClick={() => setDieselGroupBy('no')}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        dieselGroupBy === 'no' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Machine No
                    </button>
                  </div>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Period (अवधि)</label>
                  <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      onClick={() => {
                        setDieselPeriod('day');
                        setDieselSelectedMonth('');
                      }}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        dieselPeriod === 'day' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Daywise (दैनिक)
                    </button>
                    <button
                      onClick={() => {
                        setDieselPeriod('month');
                        setDieselSelectedDate('');
                      }}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        dieselPeriod === 'month' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Monthwise (मासिक)
                    </button>
                  </div>
                </div>

                {dieselPeriod === 'day' ? (
                  <div className="md:col-span-6">
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Date Filter (दिनांक चयन)
                      </label>
                      <div className="flex gap-1 text-[10px]">
                        <button
                          onClick={() => setDieselDateMode('range')}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                            dieselDateMode === 'range' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          Date Range
                        </button>
                        <button
                          onClick={() => setDieselDateMode('single')}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                            dieselDateMode === 'single' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          Single Date
                        </button>
                        <button
                          onClick={() => {
                            setDieselDateMode('all');
                            setDieselStartDate('');
                            setDieselEndDate('');
                            setDieselSelectedDate('');
                          }}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                            dieselDateMode === 'all' && !dieselStartDate && !dieselEndDate && !dieselSelectedDate
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          All Dates
                        </button>
                      </div>
                    </div>

                    {dieselDateMode === 'range' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <span className="text-[9px] text-slate-400 font-bold uppercase absolute left-2.5 top-1">From</span>
                          <input
                            type="date"
                            value={dieselStartDate}
                            onChange={(e) => setDieselStartDate(e.target.value)}
                            className="pt-4 pb-1 px-2.5 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                          />
                        </div>
                        <div className="relative">
                          <span className="text-[9px] text-slate-400 font-bold uppercase absolute left-2.5 top-1">To</span>
                          <input
                            type="date"
                            value={dieselEndDate}
                            onChange={(e) => setDieselEndDate(e.target.value)}
                            className="pt-4 pb-1 px-2.5 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                          />
                        </div>
                      </div>
                    ) : dieselDateMode === 'single' ? (
                      <div className="flex gap-2">
                        <input
                          type="date"
                          value={dieselSelectedDate}
                          onChange={(e) => setDieselSelectedDate(e.target.value)}
                          className="px-3 py-2 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                        />
                      </div>
                    ) : (
                      <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 font-medium text-center">
                        Showing all recorded dates (सारे दिनांक शामिल हैं)
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="md:col-span-6">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Select Month (महीना चुनें)
                    </label>
                    <input
                      type="month"
                      value={dieselSelectedMonth}
                      onChange={(e) => setDieselSelectedMonth(e.target.value)}
                      className="px-3 py-2 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Quick Presets, Search & Action Buttons */}
              <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Quick Range:</span>
                  <button
                    onClick={() => {
                      const r = getPresetRange('today');
                      setDieselDateMode('range');
                      setDieselStartDate(r.start);
                      setDieselEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('7days');
                      setDieselDateMode('range');
                      setDieselStartDate(r.start);
                      setDieselEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Last 7 Days
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('30days');
                      setDieselDateMode('range');
                      setDieselStartDate(r.start);
                      setDieselEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Last 30 Days
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('this_month');
                      setDieselDateMode('range');
                      setDieselStartDate(r.start);
                      setDieselEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    This Month
                  </button>
                  <button
                    onClick={() => {
                      setDieselDateMode('all');
                      setDieselStartDate('');
                      setDieselEndDate('');
                      setDieselSelectedDate('');
                      setDieselSelectedMonth('');
                      setDieselSearch('');
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold text-slate-600 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-60">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={dieselSearch}
                      onChange={(e) => setDieselSearch(e.target.value)}
                      placeholder={dieselGroupBy === 'type' ? "Search Type..." : "Search Machine..."}
                      className="pl-8.5 pr-3 py-1.5 w-full border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <button
                    onClick={handleExportDieselConsumption}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Download CSV Report"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>

                  <button
                    onClick={() => window.print()}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Print or Save as PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-emerald-950 text-white p-5 rounded-2xl border border-emerald-900 shadow-sm relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-200 bg-emerald-900/80 px-2 py-0.5 rounded-md">
                    डीजल खरीद (Sourced)
                  </span>
                  <Layers className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="text-[10px] font-bold text-emerald-300 uppercase">Selected Diesel Purchased</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-2xl font-black tracking-tight font-sans text-white">{formatNumber(filteredDieselPurchasedTotal)}</span>
                  <span className="text-xs font-bold text-emerald-300">Liters</span>
                </div>
                <p className="text-[10px] text-emerald-200/85 font-medium mt-1.5 italic">
                  {dieselSelectedDate ? `For Date: ${formatDateString(dieselSelectedDate)}` : dieselSelectedMonth ? `For Month: ${formatMonthString(dieselSelectedMonth)}` : 'All-time Diesel Received'}
                </p>
              </div>

              <div className="bg-gradient-to-br from-indigo-900 to-indigo-950 text-white p-5 rounded-2xl border border-indigo-950 shadow-sm relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-200 bg-indigo-800/60 px-2 py-0.5 rounded-md">
                    डीजल खपत (Consumed)
                  </span>
                  <Fuel className="w-4 h-4 text-indigo-200" />
                </div>
                <div className="text-[10px] font-bold text-indigo-300 uppercase">Selected Diesel Consumed</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-2xl font-black tracking-tight font-sans text-white">{formatNumber(filteredDieselTotal)}</span>
                  <span className="text-xs font-bold text-indigo-300">Liters</span>
                </div>
                <p className="text-[10px] text-indigo-200/85 font-medium mt-1.5 italic">
                  {dieselSelectedDate ? `For Date: ${formatDateString(dieselSelectedDate)}` : dieselSelectedMonth ? `For Month: ${formatMonthString(dieselSelectedMonth)}` : 'All-time Diesel Consumed'}
                </p>
              </div>

              <div className={`p-5 rounded-2xl border shadow-sm relative overflow-hidden ${
                filteredNetDieselDiff >= 0 
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}>
                <div className="flex justify-between items-center mb-3">
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                    filteredNetDieselDiff >= 0 ? 'bg-emerald-200/70 text-emerald-900' : 'bg-rose-200/70 text-rose-900'
                  }`}>
                    {filteredNetDieselDiff >= 0 ? 'निवल वृद्धि (+ Excess)' : 'निवल कमी (- Used)'}
                  </span>
                  <Activity className={`w-4 h-4 ${filteredNetDieselDiff >= 0 ? 'text-emerald-700' : 'text-rose-700'}`} />
                </div>
                <div className="text-[10px] font-bold uppercase opacity-80">Net Day Stock Difference</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-2xl font-black tracking-tight font-sans">
                    {filteredNetDieselDiff >= 0 ? '+' : ''}{formatNumber(filteredNetDieselDiff)}
                  </span>
                  <span className="text-xs font-bold opacity-80">Liters</span>
                </div>
                <p className="text-[10px] font-medium mt-1.5 opacity-90">
                  (Purchased {formatNumber(filteredDieselPurchasedTotal)} L - Consumed {formatNumber(filteredDieselTotal)} L)
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                    Average & Entries
                  </span>
                  <TrendingUp className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-[10px] font-bold text-slate-400 uppercase">Avg per Grouped Row</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-2xl font-bold font-sans text-slate-800">{formatNumber(Math.round(filteredDieselAvg))}</span>
                  <span className="text-xs font-bold text-slate-400">L / unit</span>
                </div>
                <p className="text-[10px] text-slate-500 font-medium mt-1.5">
                  Across <span className="font-bold text-indigo-600">{filteredDieselList.length}</span> active records
                </p>
              </div>
            </div>

            {/* Supplier Sourced Breakdown */}
            {supplierBreakdownInAnalytics.length > 0 && (
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-emerald-600" />
                    <span>सप्लायर अनुसार डीजल खरीद (Supplier-Wise Sourced Fuel)</span>
                  </span>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2.5 py-0.5 rounded-full">
                    {supplierBreakdownInAnalytics.length} Supplier{supplierBreakdownInAnalytics.length > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {supplierBreakdownInAnalytics.map((s, i) => (
                    <div key={i} className="p-3 bg-slate-50/80 rounded-xl border border-slate-200 flex flex-col justify-between space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-extrabold text-slate-900 truncate" title={s.vendor}>{s.vendor}</span>
                        <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md text-[10px]">
                          {s.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex justify-between items-baseline">
                        <span className="text-base font-black text-slate-900 font-sans">
                          {formatNumber(s.liters)} <span className="text-xs font-semibold text-slate-500">L</span>
                        </span>
                        <span className="text-xs font-bold text-slate-600 font-sans">
                          ₹{formatNumber(s.cost)} <span className="text-[10px] text-slate-400 font-normal">({s.count} bills)</span>
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-emerald-600 h-full rounded-full transition-all duration-300" 
                          style={{ width: `${Math.min(100, Math.max(3, s.percentage))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-700">
                  Diesel Consumption List ({filteredDieselList.length} Entries)
                </span>
              </div>

              <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      <th className="px-6 py-3">Timeframe / Date</th>
                      <th className="px-6 py-3">{dieselGroupBy === 'type' ? 'Machine Type' : 'Machine Number'}</th>
                      {dieselGroupBy === 'no' && <th className="px-6 py-3">Machine Type</th>}
                      <th className="px-6 py-3 text-right">Consumed Quantity</th>
                      <th className="px-6 py-3 w-48">Consumption Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 text-xs">
                    {filteredDieselList.length > 0 ? (
                      filteredDieselList.map((row, i) => {
                        const isDay = 'date' in row;
                        const formattedTimeframe = isDay ? formatDateString(row.date) : formatMonthString(row.month);
                        const displayLabel = 'equipmentNo' in row ? row.equipmentNo : row.type;
                        
                        return (
                          <tr key={i} className="hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-3 font-semibold font-mono text-indigo-950 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              <span>{formattedTimeframe}</span>
                            </td>
                            <td className="px-6 py-3 font-medium">
                              <span className={`px-2 py-1 rounded-md text-[11px] font-semibold ${
                                displayLabel.toLowerCase().includes('exc') || displayLabel.toLowerCase().includes('poclain')
                                  ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                  : displayLabel.toLowerCase().includes('dmp') || displayLabel.toLowerCase().includes('dumper')
                                  ? 'bg-amber-50 text-amber-700 border border-amber-100'
                                  : 'bg-slate-100 text-slate-700'
                              }`}>
                                {displayLabel}
                              </span>
                            </td>
                            {dieselGroupBy === 'no' && (
                              <td className="px-6 py-3 text-slate-500 font-medium">{row.type}</td>
                            )}
                            <td className="px-6 py-3 text-right font-bold text-indigo-900 font-mono">
                              {formatNumber(row.quantity)} L
                            </td>
                            <td className="px-6 py-3">
                              <div className="flex items-center gap-2">
                                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      row.quantity / maxDieselVal > 0.75
                                        ? 'bg-rose-500'
                                        : row.quantity / maxDieselVal > 0.4
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-500'
                                    }`}
                                    style={{ width: `${(row.quantity / maxDieselVal) * 100}%` }}
                                  />
                                </div>
                                <span className="text-[10px] text-slate-400 font-bold font-mono">
                                  {Math.round((row.quantity / maxDieselVal) * 100)}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={dieselGroupBy === 'no' ? 5 : 4} className="px-6 py-8 text-center text-slate-400">
                          Specified diesel consumption records not found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUB TAB 2: EQUIPMENT READING ANALYSIS */}
        {activeSubTab === 'readings' && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Group By (वर्गीकरण)</label>
                  <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      onClick={() => setReadingsGroupBy('type')}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        readingsGroupBy === 'type' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Machine Type
                    </button>
                    <button
                      onClick={() => setReadingsGroupBy('no')}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        readingsGroupBy === 'no' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Machine No
                    </button>
                  </div>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Analysis Period (अवधि)</label>
                  <div className="grid grid-cols-3 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      onClick={() => setReadingsPeriod('day')}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        readingsPeriod === 'day' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Daywise
                    </button>
                    <button
                      onClick={() => setReadingsPeriod('month')}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        readingsPeriod === 'month' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Monthwise
                    </button>
                    <button
                      onClick={() => setReadingsPeriod('total')}
                      className={`py-1 text-xs font-semibold rounded-md transition-all ${
                        readingsPeriod === 'total' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      All Total
                    </button>
                  </div>
                </div>

                {readingsPeriod === 'day' ? (
                  <div className="md:col-span-6">
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Date Filter (दिनांक चयन)
                      </label>
                      <div className="flex gap-1 text-[10px]">
                        <button
                          onClick={() => setReadingsDateMode('range')}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                            readingsDateMode === 'range' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          Date Range
                        </button>
                        <button
                          onClick={() => setReadingsDateMode('single')}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                            readingsDateMode === 'single' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          Single Date
                        </button>
                        <button
                          onClick={() => {
                            setReadingsDateMode('all');
                            setReadingsStartDate('');
                            setReadingsEndDate('');
                            setReadingsSelectedDate('');
                          }}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                            readingsDateMode === 'all' && !readingsStartDate && !readingsEndDate && !readingsSelectedDate
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          All Dates
                        </button>
                      </div>
                    </div>

                    {readingsDateMode === 'range' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <span className="text-[9px] text-slate-400 font-bold uppercase absolute left-2.5 top-1">From</span>
                          <input
                            type="date"
                            value={readingsStartDate}
                            onChange={(e) => setReadingsStartDate(e.target.value)}
                            className="pt-4 pb-1 px-2.5 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                          />
                        </div>
                        <div className="relative">
                          <span className="text-[9px] text-slate-400 font-bold uppercase absolute left-2.5 top-1">To</span>
                          <input
                            type="date"
                            value={readingsEndDate}
                            onChange={(e) => setReadingsEndDate(e.target.value)}
                            className="pt-4 pb-1 px-2.5 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                          />
                        </div>
                      </div>
                    ) : readingsDateMode === 'single' ? (
                      <div className="flex gap-2">
                        <input
                          type="date"
                          value={readingsSelectedDate}
                          onChange={(e) => setReadingsSelectedDate(e.target.value)}
                          className="px-3 py-2 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                        />
                      </div>
                    ) : (
                      <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 font-medium text-center">
                        Showing all recorded dates (सारे दिनांक शामिल हैं)
                      </div>
                    )}
                  </div>
                ) : readingsPeriod === 'month' ? (
                  <div className="md:col-span-6">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Select Month (महीना चुनें)
                    </label>
                    <input
                      type="month"
                      value={readingsSelectedMonth}
                      onChange={(e) => setReadingsSelectedMonth(e.target.value)}
                      className="px-3 py-2 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                  </div>
                ) : (
                  <div className="md:col-span-6">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Cumulative Summary Mode
                    </label>
                    <div className="px-3 py-2 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-700 font-semibold text-center">
                      Showing cumulative all-time totals and overall efficiency metrics
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Presets, Search & Action Buttons */}
              <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Quick Range:</span>
                  <button
                    onClick={() => {
                      const r = getPresetRange('today');
                      setReadingsPeriod('day');
                      setReadingsDateMode('range');
                      setReadingsStartDate(r.start);
                      setReadingsEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('7days');
                      setReadingsPeriod('day');
                      setReadingsDateMode('range');
                      setReadingsStartDate(r.start);
                      setReadingsEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Last 7 Days
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('30days');
                      setReadingsPeriod('day');
                      setReadingsDateMode('range');
                      setReadingsStartDate(r.start);
                      setReadingsEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Last 30 Days
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('this_month');
                      setReadingsPeriod('day');
                      setReadingsDateMode('range');
                      setReadingsStartDate(r.start);
                      setReadingsEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    This Month
                  </button>
                  <button
                    onClick={() => {
                      setReadingsDateMode('all');
                      setReadingsStartDate('');
                      setReadingsEndDate('');
                      setReadingsSelectedDate('');
                      setReadingsSelectedMonth('');
                      setReadingsSearch('');
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold text-slate-600 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-60">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={readingsSearch}
                      onChange={(e) => setReadingsSearch(e.target.value)}
                      placeholder={readingsGroupBy === 'type' ? "Search Type or Date..." : "Search No, Type, Date..."}
                      className="pl-8.5 pr-3 py-1.5 w-full border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <button
                    onClick={handleExportReadings}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Download CSV Report"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>

                  <button
                    onClick={() => window.print()}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Print or Save as PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {(readingsGroupBy === 'type' ? readingsByTypeAllTotal : readingsByNoAllTotal).slice(0, 8).map((item, i) => {
                const totalHrs = item.hrsRun;
                const totalKms = item.kmsRun;
                const totalFuel = item.dieselConsumed;
                const efficiencyH = totalHrs > 0 ? totalFuel / totalHrs : 0;
                const efficiencyK = totalKms > 0 ? totalFuel / totalKms : 0;
                const titleLabel = 'equipmentNo' in item ? item.equipmentNo : item.type;

                return (
                  <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden group hover:shadow-sm hover:-translate-y-0.5 transition-all">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-2.5 mb-3">
                      <span className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                        <Wrench className="w-4 h-4 text-indigo-500" />
                        {titleLabel}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                        {'equipmentNo' in item ? item.type : 'Summary'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400 font-medium flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-indigo-400" />
                          Hours Working:
                        </span>
                        <span className="font-bold text-slate-800 font-mono">{formatNumber(totalHrs)} Hrs</span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400 font-medium flex items-center gap-1">
                          <Milestone className="w-3.5 h-3.5 text-emerald-400" />
                          Distance Run:
                        </span>
                        <span className="font-bold text-slate-800 font-mono">{formatNumber(totalKms)} KM</span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400 font-medium flex items-center gap-1">
                          <Fuel className="w-3.5 h-3.5 text-rose-400" />
                          Diesel Consumed:
                        </span>
                        <span className="font-bold text-rose-700 font-mono">{formatNumber(totalFuel)} L</span>
                      </div>

                      <div className="border-t border-slate-100 pt-2 mt-2 flex flex-col gap-1 text-[10px] text-slate-400 font-medium">
                        {totalHrs > 0 && (
                          <div className="flex justify-between">
                            <span>Avg Consumption (L/Hr):</span>
                            <span className="font-bold text-indigo-600 font-mono">{efficiencyH.toFixed(2)} L/Hr</span>
                          </div>
                        )}
                        {totalKms > 0 && (
                          <div className="flex justify-between">
                            <span>Avg Consumption (L/KM):</span>
                            <span className="font-bold text-emerald-600 font-mono">{efficiencyK.toFixed(2)} L/KM</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-700">
                  Readings & Working Metrics Table ({filteredReadingsList.length} Rows)
                </span>
              </div>

              <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs text-slate-700">
                  <thead>
                    <tr className="bg-slate-100 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      {readingsPeriod !== 'total' && <th className="px-6 py-3">Period / Date</th>}
                      <th className="px-6 py-3">{readingsGroupBy === 'type' ? 'Machine Type' : 'Machine Number'}</th>
                      {readingsGroupBy === 'no' && <th className="px-6 py-3">Machine Type</th>}
                      <th className="px-6 py-3 text-right">Hours Run</th>
                      <th className="px-6 py-3 text-right">Distance Run</th>
                      <th className="px-6 py-3 text-right">Fuel Consumed</th>
                      <th className="px-6 py-3 text-right">Avg Consumption Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReadingsList.length > 0 ? (
                      filteredReadingsList.map((row, i) => {
                        const formattedTimeframe = 'date' in row
                          ? formatDateString(row.date)
                          : ('month' in row ? formatMonthString(row.month) : 'All Cumulative');
                        const displayLabel = 'equipmentNo' in row ? row.equipmentNo : row.type;

                        return (
                          <tr key={i} className="hover:bg-slate-50 transition-colors">
                            {readingsPeriod !== 'total' && (
                              <td className="px-6 py-3 font-semibold font-mono text-slate-900 flex items-center gap-1.5">
                                <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                                <span>{formattedTimeframe}</span>
                              </td>
                            )}
                            <td className="px-6 py-3 font-bold text-indigo-900">
                              {displayLabel}
                            </td>
                            {readingsGroupBy === 'no' && (
                              <td className="px-6 py-3 text-slate-500 font-medium">{row.type}</td>
                            )}
                            <td className="px-6 py-3 text-right font-mono font-bold text-slate-800">
                              {formatNumber(row.hrsRun)} Hrs
                            </td>
                            <td className="px-6 py-3 text-right font-mono font-bold text-slate-800">
                              {formatNumber(row.kmsRun)} KM
                            </td>
                            <td className="px-6 py-3 text-right font-mono text-rose-600 font-bold">
                              {formatNumber(row.dieselConsumed)} L
                            </td>
                            <td className="px-6 py-3 text-right font-mono text-indigo-600 font-semibold">
                              {row.hrsRun > 0 ? (row.dieselConsumed / row.hrsRun).toFixed(1) + ' L/Hr' : row.kmsRun > 0 ? (row.dieselConsumed / row.kmsRun).toFixed(1) + ' L/KM' : '0 L/Unit'}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={readingsPeriod === 'total' ? (readingsGroupBy === 'no' ? 6 : 5) : (readingsGroupBy === 'no' ? 7 : 6)} className="px-6 py-8 text-center text-slate-400">
                          Specified equipment working metrics not found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUB TAB 3: HSD LEDGER BOX */}
        {activeSubTab === 'ledger' && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Ledger Period (अवधि)</label>
                  <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      onClick={() => setLedgerPeriod('day')}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        ledgerPeriod === 'day' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Daywise (दैनिक बही)
                    </button>
                    <button
                      onClick={() => setLedgerPeriod('month')}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        ledgerPeriod === 'month' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Monthwise (मासिक बही)
                    </button>
                  </div>
                </div>

                <div className="md:col-span-5">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Date / Range Filter (दिनांक फ़िल्टर)
                    </label>
                    <div className="flex gap-1 text-[10px]">
                      <button
                        onClick={() => setLedgerDateMode('range')}
                        className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                          ledgerDateMode === 'range' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        Range
                      </button>
                      <button
                        onClick={() => {
                          setLedgerDateMode('all');
                          setLedgerStartDate('');
                          setLedgerEndDate('');
                          setLedgerSearchQuery('');
                        }}
                        className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                          ledgerDateMode === 'all' && !ledgerStartDate && !ledgerEndDate && !ledgerSearchQuery
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        All
                      </button>
                    </div>
                  </div>

                  {ledgerDateMode === 'range' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="relative">
                        <span className="text-[9px] text-slate-400 font-bold uppercase absolute left-2.5 top-1">From</span>
                        <input
                          type="date"
                          value={ledgerStartDate}
                          onChange={(e) => setLedgerStartDate(e.target.value)}
                          className="pt-4 pb-1 px-2.5 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div className="relative">
                        <span className="text-[9px] text-slate-400 font-bold uppercase absolute left-2.5 top-1">To</span>
                        <input
                          type="date"
                          value={ledgerEndDate}
                          onChange={(e) => setLedgerEndDate(e.target.value)}
                          className="pt-4 pb-1 px-2.5 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={ledgerSearchQuery}
                        onChange={(e) => setLedgerSearchQuery(e.target.value)}
                        placeholder="Search date (e.g. 2026-07-01)..."
                        className="pl-8 pr-3 py-2 w-full border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      />
                      {ledgerSearchQuery && (
                        <button
                          onClick={() => setLedgerSearchQuery('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 hover:text-slate-600 bg-slate-100 px-1 rounded"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="md:col-span-4">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Opening Balance (प्रारंभिक स्टॉक - 17,352 L)
                    </label>
                    <button
                      onClick={() => {
                        setWorkOpeningBalance(defaultOpeningBalance);
                        onUpdateOpeningBalance?.(defaultOpeningBalance);
                      }}
                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer"
                      title={`Reset to ${defaultOpeningBalance} L`}
                    >
                      <RefreshCw className="w-2.5 h-2.5" />
                      <span>Reset ({defaultOpeningBalance} L)</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      value={workOpeningBalance}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setWorkOpeningBalance(val);
                        onUpdateOpeningBalance?.(val);
                      }}
                      className="pl-4 pr-14 py-2 w-full border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                    <span className="absolute right-3 top-2.5 text-[10px] font-bold text-slate-400 uppercase">Liters</span>
                  </div>
                </div>
              </div>

              {/* Quick Presets, Search & Action Buttons */}
              <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Quick Range:</span>
                  <button
                    onClick={() => {
                      const r = getPresetRange('today');
                      setLedgerDateMode('range');
                      setLedgerStartDate(r.start);
                      setLedgerEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('7days');
                      setLedgerDateMode('range');
                      setLedgerStartDate(r.start);
                      setLedgerEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Last 7 Days
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('30days');
                      setLedgerDateMode('range');
                      setLedgerStartDate(r.start);
                      setLedgerEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    Last 30 Days
                  </button>
                  <button
                    onClick={() => {
                      const r = getPresetRange('this_month');
                      setLedgerDateMode('range');
                      setLedgerStartDate(r.start);
                      setLedgerEndDate(r.end);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                  >
                    This Month
                  </button>
                  <button
                    onClick={() => {
                      setLedgerDateMode('all');
                      setLedgerStartDate('');
                      setLedgerEndDate('');
                      setLedgerSearchQuery('');
                      setWorkOpeningBalance(defaultOpeningBalance);
                      onUpdateOpeningBalance?.(defaultOpeningBalance);
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold text-slate-600 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleExportLedger}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Download CSV Ledger"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>

                  <button
                    onClick={() => window.print()}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Print or Save as PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Ledger</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Ledger Summary Calculation Box */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
                <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Selected Diesel Purchase</span>
                  <span className="text-lg font-extrabold text-rose-700 font-sans">{formatNumber(ledgerFilteredTotals.totalPurchased)} <span className="text-xs font-medium text-slate-400">Liters</span></span>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
                <div className="p-2.5 bg-sky-50 text-sky-600 rounded-xl">
                  <Fuel className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Selected Diesel Consume</span>
                  <span className="text-lg font-extrabold text-sky-700 font-sans">{formatNumber(ledgerFilteredTotals.totalConsumed)} <span className="text-xs font-medium text-slate-400">Liters</span></span>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
                <div className={`p-2.5 rounded-xl ${ledgerFilteredTotals.netDiff >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Net Stock Difference</span>
                  <span className={`text-lg font-extrabold font-sans ${ledgerFilteredTotals.netDiff >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {ledgerFilteredTotals.netDiff >= 0 ? '+' : ''}{formatNumber(ledgerFilteredTotals.netDiff)} <span className="text-xs font-medium text-slate-400">Liters</span>
                  </span>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Current Live HSD Stock</span>
                  <span className="text-lg font-extrabold text-slate-900 font-sans">{formatNumber(Math.round(currentDieselStock))} <span className="text-xs font-medium text-slate-400">Liters</span></span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-600" />
                  <span>HSD Ledger Report ({filteredLedgerData.length} entries)</span>
                </span>
                <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2 py-1 rounded-full uppercase">
                  Opening Balance: {formatNumber(workOpeningBalance)} Liters
                </span>
              </div>

              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-left border-collapse min-w-[1000px] text-xs text-slate-700">
                  <thead>
                    <tr className="text-center font-bold text-xs border-b border-slate-200 bg-slate-100">
                      <th className="px-4 py-2.5 border-r border-slate-200 text-slate-600 w-[120px]" rowSpan={2}>
                        Timeframe
                      </th>
                      <th className="px-4 py-2 bg-rose-50 text-rose-800 border-r border-slate-200" colSpan={5}>
                        Diesel Purchase (डीजल आवक - खरीद)
                      </th>
                      <th className="px-4 py-2 bg-sky-50 text-sky-800 border-r border-slate-200" colSpan={5}>
                        Diesel Consume (डीजल जावक - खपत)
                      </th>
                      <th className="px-4 py-2 bg-emerald-50 text-emerald-800" rowSpan={2}>
                        Closing Stock (बैलेंस)
                      </th>
                    </tr>
                    <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      <th className="px-3 py-2 border-r border-slate-100 text-right text-rose-700 bg-rose-50/30">Adasa (SVP)</th>
                      <th className="px-3 py-2 border-r border-slate-100 text-right text-rose-700 bg-rose-50/30">LIPL</th>
                      <th className="px-3 py-2 border-r border-slate-100 text-right text-rose-700 bg-rose-50/30">Excess</th>
                      <th className="px-3 py-2 border-r border-slate-100 text-right text-rose-700 bg-rose-50/30">Other</th>
                      <th className="px-4 py-2 border-r border-slate-200 text-right text-rose-900 bg-rose-100/50 font-extrabold">Total Purchase</th>
                      <th className="px-3 py-2 border-r border-slate-100 text-right text-sky-700 bg-sky-50/30">SVP</th>
                      <th className="px-3 py-2 border-r border-slate-100 text-right text-sky-700 bg-sky-50/30">RKT</th>
                      <th className="px-3 py-2 border-r border-slate-100 text-right text-sky-700 bg-sky-50/30">Other</th>
                      <th className="px-3 py-2 border-r border-slate-100 text-right text-sky-700 bg-sky-50/30">Others</th>
                      <th className="px-4 py-2 border-r border-slate-200 text-right text-sky-900 bg-sky-100/50 font-extrabold">Total Consume</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-slate-50/60 font-medium italic text-slate-500">
                      <td className="px-4 py-2 font-mono border-r border-slate-200">
                        Opening Balance
                      </td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right bg-rose-50/10">-</td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right bg-rose-50/10">-</td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right bg-rose-50/10">-</td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right bg-rose-50/10">-</td>
                      <td className="px-4 py-2 border-r border-slate-200 text-right bg-rose-100/20 font-bold">-</td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right bg-sky-50/10">-</td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right bg-sky-50/10">-</td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right bg-sky-50/10">-</td>
                      <td className="px-3 py-2 border-r border-slate-100 text-right bg-sky-50/10">-</td>
                      <td className="px-4 py-2 border-r border-slate-200 text-right bg-sky-100/20 font-bold">-</td>
                      <td className="px-4 py-2 text-right bg-emerald-50/30 font-bold font-mono text-emerald-800">
                        {formatNumber(workOpeningBalance)} L
                      </td>
                    </tr>

                    {filteredLedgerData.length > 0 ? (
                      filteredLedgerData.map((row: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-2.5 font-bold font-mono text-slate-900 border-r border-slate-200 bg-slate-50/30">
                            {'date' in row ? formatDateString(row.date) : formatMonthString(row.month)}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono text-slate-600 bg-rose-50/10">
                            {row.adasaPurchase > 0 ? formatNumber(row.adasaPurchase) : '-'}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono text-slate-600 bg-rose-50/10">
                            {row.liplPurchase > 0 ? formatNumber(row.liplPurchase) : '-'}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono text-slate-600 bg-rose-50/10">
                            {row.excessPurchase > 0 ? formatNumber(row.excessPurchase) : '-'}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono text-slate-600 bg-rose-50/10">
                            {row.otherPurchase > 0 ? formatNumber(row.otherPurchase) : '-'}
                          </td>
                          <td className="px-4 py-2.5 border-r border-slate-200 text-right font-mono font-extrabold text-rose-700 bg-rose-50/40">
                            {row.totalPurchase > 0 ? formatNumber(row.totalPurchase) + ' L' : '-'}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono text-slate-600 bg-sky-50/10">
                            {row.svpConsume > 0 ? formatNumber(row.svpConsume) : '-'}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono text-slate-600 bg-sky-50/10">
                            {row.rktConsume > 0 ? formatNumber(row.rktConsume) : '-'}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono text-slate-600 bg-sky-50/10">
                            {row.otherConsume > 0 ? formatNumber(row.otherConsume) : '-'}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono text-slate-600 bg-sky-50/10">
                            {row.othersConsume > 0 ? formatNumber(row.othersConsume) : '-'}
                          </td>
                          <td className="px-4 py-2.5 border-r border-slate-200 text-right font-mono font-extrabold text-sky-700 bg-sky-50/40">
                            {row.totalConsume > 0 ? formatNumber(row.totalConsume) + ' L' : '-'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-extrabold text-slate-900 bg-emerald-50/20">
                            {formatNumber(row.balance)} L
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={12} className="px-4 py-8 text-center text-slate-400 font-medium">
                          No ledger entries found matching filter "{ledgerSearchQuery}".
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot className="bg-slate-100/90 font-bold border-t-2 border-slate-300 text-xs">
                    <tr>
                      <td className="px-4 py-3 font-extrabold text-slate-800 border-r border-slate-200">
                        Total / कुल
                      </td>
                      <td className="px-3 py-3 border-r border-slate-200 text-right font-mono text-rose-700 bg-rose-50/30">
                        {ledgerFilteredTotals.adasaPurchased > 0 ? formatNumber(ledgerFilteredTotals.adasaPurchased) : '-'}
                      </td>
                      <td className="px-3 py-3 border-r border-slate-200 text-right font-mono text-rose-700 bg-rose-50/30 font-extrabold">
                        {ledgerFilteredTotals.liplPurchased > 0 ? formatNumber(ledgerFilteredTotals.liplPurchased) : '-'}
                      </td>
                      <td className="px-3 py-3 border-r border-slate-200 text-right font-mono text-rose-700 bg-rose-50/30">
                        {ledgerFilteredTotals.excessPurchased > 0 ? formatNumber(ledgerFilteredTotals.excessPurchased) : '-'}
                      </td>
                      <td className="px-3 py-3 border-r border-slate-200 text-right font-mono text-rose-700 bg-rose-50/30">
                        {ledgerFilteredTotals.otherPurchased > 0 ? formatNumber(ledgerFilteredTotals.otherPurchased) : '-'}
                      </td>
                      <td className="px-4 py-3 border-r border-slate-200 text-right font-mono font-black text-rose-800 bg-rose-100/50">
                        {formatNumber(ledgerFilteredTotals.totalPurchased)} L
                      </td>
                      <td className="px-3 py-3 border-r border-slate-200 text-right font-mono text-sky-700 bg-sky-50/30">
                        {ledgerFilteredTotals.svpConsumed > 0 ? formatNumber(ledgerFilteredTotals.svpConsumed) : '-'}
                      </td>
                      <td className="px-3 py-3 border-r border-slate-200 text-right font-mono text-sky-700 bg-sky-50/30">
                        {ledgerFilteredTotals.rktConsumed > 0 ? formatNumber(ledgerFilteredTotals.rktConsumed) : '-'}
                      </td>
                      <td className="px-3 py-3 border-r border-slate-200 text-right font-mono text-sky-700 bg-sky-50/30">
                        {ledgerFilteredTotals.otherConsumed > 0 ? formatNumber(ledgerFilteredTotals.otherConsumed) : '-'}
                      </td>
                      <td className="px-3 py-3 border-r border-slate-200 text-right font-mono text-sky-700 bg-sky-50/30">
                        {ledgerFilteredTotals.othersConsumed > 0 ? formatNumber(ledgerFilteredTotals.othersConsumed) : '-'}
                      </td>
                      <td className="px-4 py-3 border-r border-slate-200 text-right font-mono font-black text-sky-800 bg-sky-100/50">
                        {formatNumber(ledgerFilteredTotals.totalConsumed)} L
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-black text-emerald-900 bg-emerald-100/40">
                        {filteredLedgerData.length > 0 ? `${formatNumber(filteredLedgerData[0].balance)} L` : '-'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUB TAB 4: EQUIP HSD MATRIX GRID */}
        {activeSubTab === 'equip_hsd' && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">View Type (प्रकार)</label>
                  <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      onClick={() => setEquipHsdPeriod('day')}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        equipHsdPeriod === 'day' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Daywise (दैनिक)
                    </button>
                    <button
                      onClick={() => setEquipHsdPeriod('month')}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        equipHsdPeriod === 'month' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Monthwise (मासिक)
                    </button>
                  </div>
                </div>

                {equipHsdPeriod === 'day' && (
                  <div className="lg:col-span-3">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Select Month (महीना)</label>
                    <select
                      value={equipHsdMonth}
                      onChange={(e) => setEquipHsdMonth(parseInt(e.target.value, 10))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    >
                      <option value={1}>January (जनवरी)</option>
                      <option value={2}>February (फरवरी)</option>
                      <option value={3}>March (मार्च)</option>
                      <option value={4}>April (अप्रैल)</option>
                      <option value={5}>May (मई)</option>
                      <option value={6}>June (जून)</option>
                      <option value={7}>July (जुलाई)</option>
                      <option value={8}>August (अगस्त)</option>
                      <option value={9}>September (सितंबर)</option>
                      <option value={10}>October (अक्टूबर)</option>
                      <option value={11}>November (नवंबर)</option>
                      <option value={12}>December (दिसंबर)</option>
                    </select>
                  </div>
                )}

                {equipHsdPeriod === 'day' && (
                  <div className="lg:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Select Year (वर्ष)</label>
                    <select
                      value={equipHsdYear}
                      onChange={(e) => setEquipHsdYear(parseInt(e.target.value, 10))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    >
                      <option value={2025}>2025</option>
                      <option value={2026}>2026</option>
                      <option value={2027}>2027</option>
                      <option value={2028}>2028</option>
                    </select>
                  </div>
                )}

                <div className={equipHsdPeriod === 'day' ? "lg:col-span-4" : "lg:col-span-9"}>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Search Equipment (मशीन खोजें)</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={equipHsdSearch}
                      onChange={(e) => setEquipHsdSearch(e.target.value)}
                      placeholder="Search by Equipment Name or Type..."
                      className="pl-8.5 pr-3 py-1.5 w-full border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-3 border-t border-slate-100">
                <div className="text-xs text-slate-500 font-medium">
                  {equipHsdPeriod === 'day'
                    ? `Showing matrix for ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][equipHsdMonth - 1]} ${equipHsdYear}`
                    : 'Showing 12-month summary matrix'}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportEquipHsd}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Download CSV Matrix"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>

                  <button
                    onClick={() => window.print()}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Print or Save as PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Matrix</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gradient-to-br from-indigo-900 to-indigo-950 text-white p-5 rounded-2xl border border-indigo-950 shadow-xs relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-200 bg-indigo-800/60 px-2 py-0.5 rounded-md">
                    Total HSD Quantity
                  </span>
                  <Fuel className="w-4 h-4 text-indigo-200" />
                </div>
                <div className="text-[10px] font-bold text-indigo-300 uppercase">Selected Diesel Consumed</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-2xl font-black tracking-tight font-sans text-white">
                    {equipHsdPeriod === 'day' ? formatNumber(grandTotalDaily) : formatNumber(grandTotalMonthly)}
                  </span>
                  <span className="text-xs font-bold text-indigo-300">Liters</span>
                </div>
                <p className="text-[10px] text-indigo-200/85 font-medium mt-1.5 italic">
                  {equipHsdPeriod === 'day' ? `For month: ${equipHsdMonth}/${equipHsdYear}` : 'All Months Total'}
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                    Active Machines
                  </span>
                  <Activity className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-[10px] font-bold text-slate-400 uppercase">Machines with consumption</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-2xl font-bold font-sans text-emerald-600">
                    {equipHsdPeriod === 'day' ? activeMachinesDaily : activeMachinesMonthly}
                  </span>
                  <span className="text-xs font-bold text-slate-400">Machines</span>
                </div>
                <p className="text-[10px] text-slate-500 font-medium mt-1.5">
                  Out of {processedEquipmentsForHsd.length} listed machines
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                    Average / Machine
                  </span>
                  <TrendingUp className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-[10px] font-bold text-slate-400 uppercase">Avg consumption rate</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-2xl font-bold font-sans text-slate-800">
                    {equipHsdPeriod === 'day' 
                      ? formatNumber(activeMachinesDaily > 0 ? Math.round(grandTotalDaily / activeMachinesDaily) : 0)
                      : formatNumber(activeMachinesMonthly > 0 ? Math.round(grandTotalMonthly / activeMachinesMonthly) : 0)}
                  </span>
                  <span className="text-xs font-bold text-slate-400">Liters / Unit</span>
                </div>
                <p className="text-[10px] text-slate-500 font-medium mt-1.5">
                  Average per active machine in timeframe
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden flex flex-col">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                  <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-indigo-600" />
                    <span>Equip HSD Sheet Matrix (डीजल खपत ग्रिड बही)</span>
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto max-w-full overflow-y-auto max-h-[600px] border-b border-slate-100 custom-scrollbar">
                {equipHsdPeriod === 'day' ? (
                  <table className="w-full text-left border-collapse table-fixed select-text">
                    <thead>
                      <tr className="bg-slate-100 text-[10px] uppercase font-extrabold text-slate-500 border-b border-slate-200">
                        <th className="px-4 py-3 text-left w-64 min-w-[240px] sticky left-0 bg-slate-100 border-r border-slate-200 z-30 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                          Equipment Name (मशीन नंबर)
                        </th>
                        <th className="px-4 py-3 text-right w-24 min-w-[96px] sticky left-64 bg-slate-100 border-r border-slate-200 z-30 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                          Total (लिटर)
                        </th>
                        {hsdDaysArray.map(d => (
                          <th key={d} className="px-2 py-3 text-center w-14 min-w-[56px] border-r border-slate-200 font-mono">
                            {String(d).padStart(2, '0')}/{String(equipHsdMonth).padStart(2, '0')}
                          </th>
                        ))}
                      </tr>

                      <tr className="bg-slate-50 text-[11px] text-slate-700 border-b border-slate-200">
                        <td className="px-4 py-2.5 text-left sticky left-0 bg-slate-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase tracking-wider font-semibold">
                          Opening Balance (प्रारंभिक स्टॉक)
                        </td>
                        <td className="px-4 py-2.5 text-right sticky left-64 bg-slate-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] font-mono font-bold text-slate-800">
                          {formatNumber(dailyStockStats[`${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-01`]?.opening || 0)} L
                        </td>
                        {hsdDaysArray.map(d => {
                          const dateStr = `${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                          const dayOpening = dailyStockStats[dateStr]?.opening || 0;
                          return (
                            <td key={d} className="px-1 py-2.5 text-center border-r border-slate-200 font-mono text-[11px] text-slate-600 font-medium">
                              {dayOpening > 0 ? formatNumber(dayOpening) : '0'}
                            </td>
                          );
                        })}
                      </tr>

                      <tr className="bg-emerald-50/70 text-[11px] text-emerald-950 border-b border-slate-200">
                        <td className="px-4 py-2.5 text-left sticky left-0 bg-emerald-50/70 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase tracking-wider font-bold">
                          HSD Received / Purchase (प्राप्त डीजल)
                        </td>
                        <td className="px-4 py-2.5 text-right sticky left-64 bg-emerald-50/70 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] font-mono font-extrabold text-emerald-800">
                          {formatNumber(
                            dieselPurchases
                              .filter(p => p.date && parseInt(p.date.split('-')[1], 10) === equipHsdMonth && parseInt(p.date.split('-')[0], 10) === equipHsdYear)
                              .reduce((acc, curr) => acc + curr.quantity, 0)
                          )} L
                        </td>
                        {hsdDaysArray.map(d => {
                          const dateStr = `${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                          const dayPurchased = dailyStockStats[dateStr]?.purchased || 0;
                          return (
                            <td key={d} className={`px-1 py-2.5 text-center border-r border-slate-200 font-mono text-[11px] ${
                              dayPurchased > 0 ? 'bg-emerald-100/50 text-emerald-950 font-bold' : 'text-slate-400 font-normal'
                            }`}>
                              {dayPurchased > 0 ? formatNumber(dayPurchased) : '-'}
                            </td>
                          );
                        })}
                      </tr>

                      <tr className="bg-indigo-50/90 text-xs font-black text-indigo-950 border-b border-slate-200">
                        <td className="px-4 py-3 text-left sticky left-0 bg-indigo-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase tracking-wider font-bold">
                          HSD Issued / Consumed (कुल डीजल खपत)
                        </td>
                        <td className="px-4 py-3 text-right sticky left-64 bg-indigo-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] font-mono text-indigo-700">
                          {formatNumber(grandTotalDaily)} L
                        </td>
                        {hsdDaysArray.map(d => {
                          const dayVal = colTotalsDaily[d] || 0;
                          return (
                            <td key={d} className={`px-1 py-3 text-center border-r border-slate-200 font-mono text-[11px] ${
                              dayVal > 0 ? 'bg-indigo-100 text-indigo-950 font-extrabold' : 'text-slate-400 font-medium'
                            }`}>
                              {dayVal > 0 ? formatNumber(dayVal) : '0'}
                            </td>
                          );
                        })}
                      </tr>

                      <tr className="bg-amber-50 text-[11px] text-amber-950 border-b border-slate-300">
                        <td className="px-4 py-2.5 text-left sticky left-0 bg-amber-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase tracking-wider font-bold">
                          Closing Balance / Stock (शेष स्टॉक बही)
                        </td>
                        <td className="px-4 py-2.5 text-right sticky left-64 bg-amber-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] font-mono font-extrabold text-amber-800">
                          {formatNumber(dailyStockStats[`${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-${String(daysInSelectedMonth).padStart(2, '0')}`]?.closing || 0)} L
                        </td>
                        {hsdDaysArray.map(d => {
                          const dateStr = `${equipHsdYear}-${String(equipHsdMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                          const dayClosing = dailyStockStats[dateStr]?.closing || 0;
                          return (
                            <td key={d} className="px-1 py-2.5 text-center border-r border-slate-200 font-mono text-[11px] text-amber-900 font-extrabold">
                              {dayClosing > 0 ? formatNumber(dayClosing) : '0'}
                            </td>
                          );
                        })}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                      {processedEquipmentsForHsd.length > 0 ? (
                        processedEquipmentsForHsd.map((eq, i) => {
                          const machineType = getEquipmentType(eq);
                          const totalConsumedForEquip = rowTotalsDaily[eq] || 0;
                          
                          return (
                            <tr key={eq} className="hover:bg-slate-50/80 transition-colors group">
                              <td className="px-4 py-2.5 text-left sticky left-0 bg-white group-hover:bg-slate-50 border-r border-slate-200 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.02)] flex flex-col justify-center">
                                <span className="font-bold text-slate-800 leading-tight">{eq}</span>
                                <span className="text-[9px] text-slate-400 font-extrabold uppercase mt-0.5 tracking-wider">{machineType}</span>
                              </td>
                              
                              <td className="px-4 py-2.5 text-right font-mono font-extrabold text-indigo-900 sticky left-64 bg-white group-hover:bg-slate-50 border-r border-slate-200 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.02)]">
                                {totalConsumedForEquip > 0 ? `${formatNumber(totalConsumedForEquip)}` : '-'}
                              </td>

                              {hsdDaysArray.map(d => {
                                const val = hsdDailyConsumptionMap[eq]?.[d] || 0;
                                return (
                                  <td key={d} className={`px-1 py-2.5 text-center border-r border-slate-100 font-mono transition-colors ${
                                    val > 0 
                                      ? 'bg-emerald-50/70 text-emerald-800 font-bold border border-emerald-100/40' 
                                      : 'text-slate-300 font-normal'
                                  }`}>
                                    {val > 0 ? formatNumber(val) : '0'}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={hsdDaysArray.length + 2} className="px-6 py-12 text-center text-slate-400 font-medium">
                            No equipment found matching criteria.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left border-collapse table-fixed select-text">
                    <thead>
                      <tr className="bg-slate-100 text-[10px] uppercase font-extrabold text-slate-500 border-b border-slate-200">
                        <th className="px-4 py-3 text-left w-64 min-w-[240px] sticky left-0 bg-slate-100 border-r border-slate-200 z-30 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                          Equipment Name (मशीन नंबर)
                        </th>
                        <th className="px-4 py-3 text-right w-24 min-w-[96px] sticky left-64 bg-slate-100 border-r border-slate-200 z-30 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                          Total (लिटर)
                        </th>
                        {hsdMonthsColumns.map(m => (
                          <th key={m} className="px-3 py-3 text-center w-28 min-w-[112px] border-r border-slate-200 font-mono">
                            {formatMonthKey(m)}
                          </th>
                        ))}
                      </tr>

                      <tr className="bg-slate-50 text-[11px] text-slate-700 border-b border-slate-200">
                        <td className="px-4 py-2.5 text-left sticky left-0 bg-slate-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase tracking-wider font-semibold">
                          Opening Balance (प्रारंभिक स्टॉक)
                        </td>
                        <td className="px-4 py-2.5 text-right sticky left-64 bg-slate-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] font-mono font-bold text-slate-800">
                          {formatNumber(monthlyStockStats[hsdMonthsColumns[0]]?.opening || 0)} L
                        </td>
                        {hsdMonthsColumns.map(m => {
                          const mOpening = monthlyStockStats[m]?.opening || 0;
                          return (
                            <td key={m} className="px-3 py-2.5 text-center border-r border-slate-200 font-mono text-[11px] text-slate-600 font-medium">
                              {mOpening > 0 ? formatNumber(mOpening) : '0'}
                            </td>
                          );
                        })}
                      </tr>

                      <tr className="bg-emerald-50/70 text-[11px] text-emerald-950 border-b border-slate-200">
                        <td className="px-4 py-2.5 text-left sticky left-0 bg-emerald-50/70 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase tracking-wider font-bold">
                          HSD Received / Purchase (प्राप्त डीजल)
                        </td>
                        <td className="px-4 py-2.5 text-right sticky left-64 bg-emerald-50/70 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] font-mono font-extrabold text-emerald-800">
                          {formatNumber(
                            dieselPurchases.reduce((acc, curr) => acc + curr.quantity, 0)
                          )} L
                        </td>
                        {hsdMonthsColumns.map(m => {
                          const mPurchased = monthlyStockStats[m]?.purchased || 0;
                          return (
                            <td key={m} className={`px-3 py-2.5 text-center border-r border-slate-200 font-mono text-[11px] ${
                              mPurchased > 0 ? 'bg-emerald-100/50 text-emerald-950 font-bold' : 'text-slate-400 font-normal'
                            }`}>
                              {mPurchased > 0 ? formatNumber(mPurchased) : '-'}
                            </td>
                          );
                        })}
                      </tr>

                      <tr className="bg-indigo-50/90 text-xs font-black text-indigo-950 border-b border-slate-200">
                        <td className="px-4 py-3 text-left sticky left-0 bg-indigo-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase tracking-wider font-bold">
                          HSD Issued / Consumed (कुल डीजल खपत)
                        </td>
                        <td className="px-4 py-3 text-right sticky left-64 bg-indigo-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] font-mono text-indigo-700">
                          {formatNumber(grandTotalMonthly)} L
                        </td>
                        {hsdMonthsColumns.map(m => {
                          const mConsumed = colTotalsMonthly[m] || 0;
                          return (
                            <td key={m} className={`px-3 py-3 text-center border-r border-slate-200 font-mono text-[11px] ${
                              mConsumed > 0 ? 'bg-indigo-100 text-indigo-950 font-extrabold' : 'text-slate-400'
                            }`}>
                              {mConsumed > 0 ? formatNumber(mConsumed) : '0'}
                            </td>
                          );
                        })}
                      </tr>

                      <tr className="bg-amber-50 text-[11px] text-amber-950 border-b border-slate-300">
                        <td className="px-4 py-2.5 text-left sticky left-0 bg-amber-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] uppercase tracking-wider font-bold">
                          Closing Balance / Stock (शेष स्टॉक बही)
                        </td>
                        <td className="px-4 py-2.5 text-right sticky left-64 bg-amber-50 border-r border-slate-200 z-20 shadow-[2px_0_5px_rgba(0,0,0,0.05)] font-mono font-extrabold text-amber-800">
                          {formatNumber(monthlyStockStats[hsdMonthsColumns[hsdMonthsColumns.length - 1]]?.closing || 0)} L
                        </td>
                        {hsdMonthsColumns.map(m => {
                          const mClosing = monthlyStockStats[m]?.closing || 0;
                          return (
                            <td key={m} className="px-3 py-2.5 text-center border-r border-slate-200 font-mono text-xs text-amber-900 font-extrabold">
                              {mClosing > 0 ? formatNumber(mClosing) : '0'}
                            </td>
                          );
                        })}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                      {processedEquipmentsForHsd.length > 0 ? (
                        processedEquipmentsForHsd.map((eq, i) => {
                          const machineType = getEquipmentType(eq);
                          const totalConsumedForEquip = rowTotalsMonthly[eq] || 0;
                          
                          return (
                            <tr key={eq} className="hover:bg-slate-50/80 transition-colors group">
                              <td className="px-4 py-2.5 text-left sticky left-0 bg-white group-hover:bg-slate-50 border-r border-slate-200 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.02)] flex flex-col justify-center">
                                <span className="font-bold text-slate-800 leading-tight">{eq}</span>
                                <span className="text-[9px] text-slate-400 font-extrabold uppercase mt-0.5 tracking-wider">{machineType}</span>
                              </td>
                              
                              <td className="px-4 py-2.5 text-right font-mono font-extrabold text-indigo-900 sticky left-64 bg-white group-hover:bg-slate-50 border-r border-slate-200 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.02)]">
                                {totalConsumedForEquip > 0 ? `${formatNumber(totalConsumedForEquip)}` : '-'}
                              </td>

                              {hsdMonthsColumns.map(m => {
                                const val = hsdMonthlyConsumptionMap[eq]?.[m] || 0;
                                return (
                                  <td key={m} className={`px-3 py-2.5 text-center border-r border-slate-100 font-mono transition-colors ${
                                    val > 0 
                                      ? 'bg-emerald-50/70 text-emerald-800 font-bold border border-emerald-100/40' 
                                      : 'text-slate-300 font-normal'
                                  }`}>
                                    {val > 0 ? formatNumber(val) : '0'}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={hsdMonthsColumns.length + 2} className="px-6 py-12 text-center text-slate-400 font-medium">
                            No equipment found matching criteria.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

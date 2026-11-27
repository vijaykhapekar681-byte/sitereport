import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Search,
  Download,
  Printer,
  CheckCircle2,
  AlertCircle,
  Clock,
  Fuel,
  Truck,
  Building2,
  RotateCcw,
  Receipt,
  FileCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Calculator,
  ArrowRight,
  Sparkles,
  Info,
} from 'lucide-react';
import { EquipmentReading, DieselConsumption, DropdownOptions } from '../types';
import { getEquipmentCategoryInfo } from '../utils/performanceAudit';

interface HiringBillingViewProps {
  equipmentReadings: EquipmentReading[];
  dieselConsumptions: DieselConsumption[];
  options?: DropdownOptions;
  sheetsConnected?: boolean;
}

// Number to Words Converter for Indian Rupee (with Decimal Paise Support)
function numberToWordsINR(amount: number): string {
  if (isNaN(amount) || amount === 0) return 'Rupees Zero Only';
  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  const rupees = Math.floor(absAmount);
  const paise = Math.round((absAmount - rupees) * 100);
  
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n: number): string {
    if (n < 20) return a[n];
    const digit = n % 10;
    return b[Math.floor(n / 10)] + (digit ? ' ' + a[digit] : '');
  }

  function convertGroup(n: number, unit: string): string {
    if (n === 0) return '';
    let res = '';
    if (n >= 100) {
      res += a[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n > 0) {
      res += inWords(n) + ' ';
    }
    return res + unit + ' ';
  }

  let words = '';
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const hundred = rupees % 1000;

  if (crore > 0) words += convertGroup(crore, 'Crore');
  if (lakh > 0) words += convertGroup(lakh, 'Lakh');
  if (thousand > 0) words += convertGroup(thousand, 'Thousand');
  if (hundred > 0) words += convertGroup(hundred, '');

  let result = (isNegative ? 'Minus ' : '') + 'Rupees ' + (words.trim() || 'Zero');
  if (paise > 0) {
    result += ' and ' + convertGroup(paise, '').trim() + ' Paise';
  }
  return result + ' Only';
}

// Available Standard Categories
const CATEGORY_TABS = [
  { id: 'all', label: 'All Categories (सभी)', icon: '⚙️' },
  { id: 'Excavator', label: 'Excavator (उत्खनन)', icon: '🏗️' },
  { id: 'Tipper', label: 'Tipper / Hyva (टिपर)', icon: '🚛' },
  { id: 'Dozer', label: 'Dozer (डोज़र)', icon: '🚜' },
  { id: 'Grader', label: 'Grader (ग्रेडर)', icon: '🚜' },
  { id: 'Drill Machine', label: 'Drill / Comp. (ड्रिल)', icon: '⛏️' },
  { id: 'JCB & Loader', label: 'JCB & Loader (लोडर)', icon: '🚜' },
  { id: 'Water Tanker', label: 'Water Tanker (टैंकर)', icon: '💧' },
  { id: 'Other', label: 'Other Fleet (अन्य)', icon: '🚚' },
] as const;

// Default Hourly / Unit Rates for Hiring
const DEFAULT_RATES: Record<string, { rate: number; unit: 'hr' | 'km' | 'trip' | 'shift' }> = {
  'Excavator': { rate: 2600, unit: 'hr' },
  'Tipper': { rate: 85, unit: 'km' },
  'Dozer': { rate: 2800, unit: 'hr' },
  'Grader': { rate: 2400, unit: 'hr' },
  'Drill Machine': { rate: 3200, unit: 'hr' },
  'JCB & Loader': { rate: 1200, unit: 'hr' },
  'Water Tanker': { rate: 800, unit: 'shift' },
  'Other': { rate: 1000, unit: 'hr' },
};

export default function HiringBillingView({
  equipmentReadings,
  dieselConsumptions,
  options,
}: HiringBillingViewProps) {
  // Main Sub Tab State:
  // 'total_hours_bill' -> Consolidated Total Hours × Rate Bill (As explicitly requested by user)
  // 'billing' -> Itemized Machine-by-Machine Invoice
  // 'matching' -> Working Reconciliation & Verification Table
  const [activeSubTab, setActiveSubTab] = useState<'total_hours_bill' | 'billing' | 'matching'>('total_hours_bill');

  // Date Filtering Mode: 'range' | 'month' | 'all'
  const [dateMode, setDateMode] = useState<'range' | 'month' | 'all'>('range');
  const [startDate, setStartDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  // Category Multi-Selection Filter State
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['all']);

  // Selected Machinery Multi-Selection Filter State
  const [selectedEquipments, setSelectedEquipments] = useState<string[]>([]);
  const [equipmentSearchQuery, setEquipmentSearchQuery] = useState<string>('');

  // Selected Vendor / Owner Filter State
  const [selectedOwner, setSelectedOwner] = useState<string>('all');

  // Vendor Claimed Readings / Hours for Reconciliation Matching (Machine -> claimed hours/km)
  const [vendorClaims, setVendorClaims] = useState<Record<string, { claimedWork: number; remarks: string }>>({});

  // Expanded machine for detailed day-by-day logs drilldown
  const [expandedMachine, setExpandedMachine] = useState<string | null>(null);

  // --- 1. TOTAL HOURS BILLING SPECIFIC STATES ---
  const [combinedHourlyRate, setCombinedHourlyRate] = useState<number>(2600); // Manual rate for total hours
  const [rateTypeUnit, setRateTypeUnit] = useState<'hr' | 'km' | 'shift'>('hr');
  const [categoryRates, setCategoryRates] = useState<Record<string, number>>({
    'Excavator': 2600,
    'Tipper': 85,
    'Dozer': 2800,
    'Grader': 2400,
    'Drill Machine': 3200,
    'JCB & Loader': 1200,
    'Water Tanker': 800,
    'Other': 1000,
  });
  const [useCategoryWiseRates, setUseCategoryWiseRates] = useState<boolean>(false);

  // --- 2. BILLING / INVOICE COMMON STATES ---
  const [invoiceNo, setInvoiceNo] = useState<string>(() => `HB-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-001`);
  const [invoiceDate, setInvoiceDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [vendorName, setVendorName] = useState<string>('M/s. Equipment Hiring & Transport Partners');
  const [vendorGst, setVendorGst] = useState<string>('');
  const [clientName, setClientName] = useState<string>('Adasa 3.0 Coal Mine Project (SVP / LIPL)');
  const [siteLocation, setSiteLocation] = useState<string>('Adasa Open Cast Mine, Nagpur Area');
  const [workOrderNo, setWorkOrderNo] = useState<string>('WO/MINEMS/2026/042');
  const [paymentTerms, setPaymentTerms] = useState<string>('Within 15 days of invoice submission');
  const [bankDetails, setBankDetails] = useState<string>('State Bank of India, A/C: 38920194821, IFSC: SBIN0004128');

  // Custom Itemized Machinery Rates state (Machine -> { rate, unit, manualWork, isCustomWork })
  const [itemRates, setItemRates] = useState<Record<string, { rate: number; unit: 'hr' | 'km' | 'trip' | 'shift'; customWork?: number }>>({});

  // Deductions & Additions
  const [deductDiesel, setDeductDiesel] = useState<boolean>(true);
  const [dieselRecoveryRate, setDieselRecoveryRate] = useState<number>(92.50); // ₹/Litre
  const [idleDeduction, setIdleDeduction] = useState<number>(0);
  const [penaltyDeduction, setPenaltyDeduction] = useState<number>(0);
  const [otherDeduction, setOtherDeduction] = useState<number>(0);
  const [otherDeductionRemarks, setOtherDeductionRemarks] = useState<string>('Breakdown / Delay deduction');
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [mobilizationAddition, setMobilizationAddition] = useState<number>(0);
  const [gstPercentage, setGstPercentage] = useState<number>(18); // 0%, 5%, 12%, 18%, 28%
  const [isReverseCharge, setIsReverseCharge] = useState<boolean>(false);

  // 1. Extract All Unique Machinery across Readings and Consumptions
  const masterEquipmentsList = useMemo(() => {
    const equipMap = new Map<string, { name: string; category: string; owner: string }>();

    // From Dropdown options if available
    if (options?.equipmentNos) {
      Object.entries(options.equipmentNos).forEach(([category, list]) => {
        list.forEach(eq => {
          const trimmed = eq.trim();
          if (trimmed && !equipMap.has(trimmed)) {
            const catInfo = getEquipmentCategoryInfo(category, trimmed);
            equipMap.set(trimmed, { name: trimmed, category: catInfo.shortName, owner: 'Hired / Partner' });
          }
        });
      });
    }

    // From Equipment Readings
    equipmentReadings.forEach(r => {
      if (r.equipmentNo) {
        const trimmed = r.equipmentNo.trim();
        const catInfo = getEquipmentCategoryInfo(r.type, trimmed);
        const existing = equipMap.get(trimmed);
        equipMap.set(trimmed, {
          name: trimmed,
          category: existing?.category || catInfo.shortName,
          owner: existing?.owner || 'Hired Fleet',
        });
      }
    });

    // From Diesel Consumptions
    dieselConsumptions.forEach(c => {
      if (c.equipmentNo) {
        const trimmed = c.equipmentNo.trim();
        const catInfo = getEquipmentCategoryInfo(c.equipmentType, trimmed);
        const existing = equipMap.get(trimmed);
        equipMap.set(trimmed, {
          name: trimmed,
          category: existing?.category || catInfo.shortName,
          owner: c.ownerName || existing?.owner || 'Hired Fleet',
        });
      }
    });

    return Array.from(equipMap.values()).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [equipmentReadings, dieselConsumptions, options]);

  // Unique Owners List
  const uniqueOwners = useMemo(() => {
    const owners = new Set<string>();
    masterEquipmentsList.forEach(eq => {
      if (eq.owner) owners.add(eq.owner);
    });
    dieselConsumptions.forEach(c => {
      if (c.ownerName) owners.add(c.ownerName.trim());
    });
    return Array.from(owners).filter(Boolean);
  }, [masterEquipmentsList, dieselConsumptions]);

  // Handle Preset Ranges
  const handlePresetRange = (preset: 'today' | '7days' | '30days' | 'this_month' | 'last_month') => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const toStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    setDateMode('range');
    if (preset === 'today') {
      const todayStr = toStr(now);
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === '7days') {
      const past = new Date(now);
      past.setDate(past.getDate() - 6);
      setStartDate(toStr(past));
      setEndDate(toStr(now));
    } else if (preset === '30days') {
      const past = new Date(now);
      past.setDate(past.getDate() - 29);
      setStartDate(toStr(past));
      setEndDate(toStr(now));
    } else if (preset === 'this_month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setStartDate(toStr(first));
      setEndDate(toStr(last));
    } else if (preset === 'last_month') {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(toStr(first));
      setEndDate(toStr(last));
    }
  };

  // Case-insensitive & normalized equipment matching helper (Identical to DPR)
  const matchesEquipment = (a: string, b: string) => {
    const norm = (s: string) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return norm(a) === norm(b);
  };

  // Compute active date range (Identical to DPR)
  const activeDateRange = useMemo(() => {
    if (dateMode === 'month') {
      const paddedMonth = String(selectedMonth).padStart(2, '0');
      const start = `${selectedYear}-${paddedMonth}-01`;
      const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
      const end = `${selectedYear}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`;
      return { start, end };
    } else if (dateMode === 'range') {
      const todayStr = new Date().toISOString().split('T')[0];
      const s = startDate || todayStr;
      const e = endDate || startDate || todayStr;
      return {
        start: s <= e ? s : e,
        end: s <= e ? e : s,
      };
    } else {
      // All dates: find min and max date from readings/consumptions
      let minD = '2099-12-31';
      let maxD = '1970-01-01';
      equipmentReadings.forEach(r => {
        if (r.date) {
          if (r.date < minD) minD = r.date;
          if (r.date > maxD) maxD = r.date;
        }
      });
      dieselConsumptions.forEach(c => {
        if (c.date) {
          if (c.date < minD) minD = c.date;
          if (c.date > maxD) maxD = c.date;
        }
      });
      if (minD > maxD) {
        const todayStr = new Date().toISOString().split('T')[0];
        return { start: todayStr, end: todayStr };
      }
      return { start: minD, end: maxD };
    }
  }, [dateMode, startDate, endDate, selectedMonth, selectedYear, equipmentReadings, dieselConsumptions]);

  // Helper to test if a date string falls inside the active filter
  const isDateInFilter = (dateStr?: string): boolean => {
    if (!dateStr) return false;
    const cleanDate = dateStr.trim().split('T')[0];
    const { start, end } = activeDateRange;
    return cleanDate >= start && cleanDate <= end;
  };

  // Filtered Equipment List based on Category and Search
  const visibleEquipments = useMemo(() => {
    return masterEquipmentsList.filter(eq => {
      // Category Match
      const categoryMatch =
        selectedCategories.includes('all') ||
        selectedCategories.includes(eq.category) ||
        (selectedCategories.includes('Other') && !['Excavator', 'Tipper', 'Dozer', 'Grader', 'Drill Machine', 'JCB & Loader', 'Water Tanker'].includes(eq.category));

      if (!categoryMatch) return false;

      // Owner Match
      if (selectedOwner !== 'all' && eq.owner !== selectedOwner) {
        return false;
      }

      // Search Match
      if (equipmentSearchQuery) {
        const q = equipmentSearchQuery.toLowerCase();
        const matchName = eq.name.toLowerCase().includes(q);
        const matchCat = eq.category.toLowerCase().includes(q);
        if (!matchName && !matchCat) return false;
      }

      return true;
    });
  }, [masterEquipmentsList, selectedCategories, selectedOwner, equipmentSearchQuery]);

  // Toggle Category Filter Selection
  const handleToggleCategory = (catId: string) => {
    if (catId === 'all') {
      setSelectedCategories(['all']);
      return;
    }

    let next: string[];
    if (selectedCategories.includes('all')) {
      next = [catId];
    } else if (selectedCategories.includes(catId)) {
      next = selectedCategories.filter(c => c !== catId);
      if (next.length === 0) next = ['all'];
    } else {
      next = [...selectedCategories, catId];
    }
    setSelectedCategories(next);
  };

  // Toggle Machine Selection
  const handleToggleEquipment = (eqName: string) => {
    setSelectedEquipments(prev => {
      if (prev.includes(eqName)) {
        return prev.filter(e => e !== eqName);
      } else {
        return [...prev, eqName];
      }
    });
  };

  // Select / Deselect All Visible Machines
  const handleSelectAllVisible = () => {
    const visibleNames = visibleEquipments.map(e => e.name);
    const allSelected = visibleNames.every(name => selectedEquipments.includes(name));
    if (allSelected) {
      setSelectedEquipments(prev => prev.filter(name => !visibleNames.includes(name)));
    } else {
      const merged = Array.from(new Set([...selectedEquipments, ...visibleNames]));
      setSelectedEquipments(merged);
    }
  };

  // 2. Compute Machine Working, Readings (OP/CL), Diesel Consumption, and Verification EXACTLY as DPR
  const machineReconciliationData = useMemo(() => {
    const { start, end } = activeDateRange;

    return visibleEquipments.map((eq, idx) => {
      // A. Sum Diesel consumed during this period
      const periodConsumptions = dieselConsumptions.filter(x =>
        matchesEquipment(x.equipmentNo, eq.name) &&
        x.date >= start &&
        x.date <= end
      );
      const totalDieselLiters = periodConsumptions.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

      // Gather all sorted readings for this equipment (ALL DATES so we can find previous opening reading before start!)
      const equipReadings = equipmentReadings
        .filter(x => matchesEquipment(x.equipmentNo, eq.name))
        .sort((a, b) => a.date.localeCompare(b.date));

      // B. Determine Hour Readings (Op Hr, Cl Hrs) - Exactly as DPR
      const hReadings = equipReadings
        .filter(x => (x.hrs || 0) > 0)
        .map(x => ({ date: x.date, value: x.hrs, isMeterReset: x.isMeterReset, manualHrs: x.manualHrs }));

      const closingHrEntry = hReadings.filter(r => r.date === end).pop() || hReadings.filter(r => r.date <= end).pop();
      let clHrs = closingHrEntry ? closingHrEntry.value : 0;

      // Find opening hour reading (DPR logic: previous reading within 5 days before start, or earliest in range)
      const prevHrEntries = hReadings.filter(r => r.date < start);
      let opHr = 0;
      let usedPrevHr = false;
      if (prevHrEntries.length > 0) {
        const candidate = prevHrEntries[prevHrEntries.length - 1];
        const startD = new Date(start);
        const candD = new Date(candidate.date);
        const gapDays = (startD.getTime() - candD.getTime()) / (1000 * 3600 * 24);
        if (gapDays <= 5) {
          opHr = candidate.value;
          usedPrevHr = true;
        }
      }

      if (!usedPrevHr) {
        const earliestInRange = hReadings.filter(r => r.date >= start && r.date <= end)[0];
        opHr = earliestInRange ? earliestInRange.value : 0;
      }

      // C. Determine KM Readings (Op Km, Cl Kms) - Exactly as DPR
      const kReadings = equipReadings
        .filter(x => (x.kms || 0) > 0)
        .map(x => ({ date: x.date, value: x.kms, isMeterReset: x.isMeterReset, manualKms: x.manualKms }));

      const closingKmEntry = kReadings.filter(r => r.date === end).pop() || kReadings.filter(r => r.date <= end).pop();
      let clKms = closingKmEntry ? closingKmEntry.value : 0;

      // Find opening KM reading
      const prevKmEntries = kReadings.filter(r => r.date < start);
      let opKm = 0;
      let usedPrevKm = false;
      if (prevKmEntries.length > 0) {
        const candidate = prevKmEntries[prevKmEntries.length - 1];
        const startD = new Date(start);
        const candD = new Date(candidate.date);
        const gapDays = (startD.getTime() - candD.getTime()) / (1000 * 3600 * 24);
        if (gapDays <= 5) {
          opKm = candidate.value;
          usedPrevKm = true;
        }
      }

      if (!usedPrevKm) {
        const earliestInRange = kReadings.filter(r => r.date >= start && r.date <= end)[0];
        opKm = earliestInRange ? earliestInRange.value : 0;
      }

      // D. Calculate total work (hours run) and diff (kms run) in the selected range start to end - Exactly as DPR
      let work = 0;
      if (clHrs > 0 && opHr > 0) {
        work = Math.max(0, clHrs - opHr);
      }

      let diff = 0;
      if (clKms > 0 && opKm > 0) {
        diff = Math.max(0, clKms - opKm);
      }

      // Check diesel consumption initial / final readings fallback if no readings found
      if (work === 0 && diff === 0 && periodConsumptions.length > 0) {
        const validHmr = periodConsumptions.map(c => c.hmr || 0).filter(v => v > 0);
        const validKmr = periodConsumptions.map(c => c.kmr || 0).filter(v => v > 0);
        if (validHmr.length > 1) {
          work = Math.max(0, Math.max(...validHmr) - Math.min(...validHmr));
          opHr = Math.min(...validHmr);
          clHrs = Math.max(...validHmr);
        }
        if (validKmr.length > 1) {
          diff = Math.max(0, Math.max(...validKmr) - Math.min(...validKmr));
          opKm = Math.min(...validKmr);
          clKms = Math.max(...validKmr);
        }
      }

      const isTipperOrKM = eq.category === 'Tipper' || eq.category === 'Water Tanker' || eq.category === 'Lmv';
      const openingReading = isTipperOrKM ? opKm : opHr;
      const closingReading = isTipperOrKM ? clKms : clHrs;
      const totalCalculatedWork = isTipperOrKM ? diff : work;

      // Active days calculation
      const activeDaysCount = new Set<string>();
      equipReadings.filter(r => r.date >= start && r.date <= end).forEach(r => { if (r.date) activeDaysCount.add(r.date); });
      periodConsumptions.forEach(c => { if (c.date) activeDaysCount.add(c.date); });

      // Default rate config
      const defaultRateConf = DEFAULT_RATES[eq.category] || { rate: 1500, unit: isTipperOrKM ? 'km' : 'hr' };
      const currentItemRate = itemRates[eq.name] || {
        rate: defaultRateConf.rate,
        unit: defaultRateConf.unit,
      };

      // Custom work override if specified by user
      const effectiveWork = currentItemRate.customWork !== undefined ? currentItemRate.customWork : totalCalculatedWork;
      const grossAmount = effectiveWork * currentItemRate.rate;

      // Vendor claim comparison
      const claim = vendorClaims[eq.name] || { claimedWork: effectiveWork, remarks: '' };
      const variance = claim.claimedWork - effectiveWork;
      const isMatched = Math.abs(variance) < 0.1;

      const inPeriodReadings = equipReadings.filter(r => r.date >= start && r.date <= end);

      return {
        sNo: idx + 1,
        equipmentNo: eq.name,
        category: eq.category,
        owner: eq.owner,
        isTipperOrKM,
        unit: currentItemRate.unit,
        rate: currentItemRate.rate,
        openingReading,
        closingReading,
        opHr,
        clHrs,
        opKm,
        clKms,
        workHrs: work,
        diffKms: diff,
        siteWork: totalCalculatedWork,
        effectiveWork,
        grossAmount,
        dieselLiters: totalDieselLiters,
        activeDays: activeDaysCount.size,
        claimedWork: claim.claimedWork,
        claimRemarks: claim.remarks,
        variance,
        isMatched,
        isSelected: selectedEquipments.length === 0 || selectedEquipments.includes(eq.name),
        readingsLogs: inPeriodReadings,
        dieselLogs: periodConsumptions,
      };
    });
  }, [
    visibleEquipments,
    equipmentReadings,
    dieselConsumptions,
    itemRates,
    vendorClaims,
    selectedEquipments,
    activeDateRange,
  ]);

  // Selected Machinery currently participating in billing
  const selectedMachinesList = useMemo(() => {
    return machineReconciliationData.filter(m => m.isSelected);
  }, [machineReconciliationData]);

  // --- 3. TOTAL HOURS BILLING CALCULATIONS (User's Exact Requested Mode) ---
  const totalHoursBillingData = useMemo(() => {
    // Total Combined Hours of all selected machines
    const totalWorkingHours = selectedMachinesList.reduce((sum, item) => sum + item.effectiveWork, 0);
    const totalDieselLiters = selectedMachinesList.reduce((sum, item) => sum + item.dieselLiters, 0);

    // Grouping by Category if user prefers category rates
    const categoryBreakdownMap: Record<string, { category: string; machines: string[]; totalHours: number; rate: number; amount: number; totalDiesel: number }> = {};

    selectedMachinesList.forEach(m => {
      if (!categoryBreakdownMap[m.category]) {
        const catRate = categoryRates[m.category] || DEFAULT_RATES[m.category]?.rate || 2000;
        categoryBreakdownMap[m.category] = {
          category: m.category,
          machines: [],
          totalHours: 0,
          rate: catRate,
          amount: 0,
          totalDiesel: 0,
        };
      }
      categoryBreakdownMap[m.category].machines.push(m.equipmentNo);
      categoryBreakdownMap[m.category].totalHours += m.effectiveWork;
      categoryBreakdownMap[m.category].totalDiesel += m.dieselLiters;
    });

    Object.values(categoryBreakdownMap).forEach(cat => {
      cat.amount = cat.totalHours * cat.rate;
    });

    const categoryBreakdownList = Object.values(categoryBreakdownMap);

    // Calculate Gross Amount
    let grossAmount = 0;
    if (useCategoryWiseRates) {
      grossAmount = categoryBreakdownList.reduce((sum, c) => sum + c.amount, 0);
    } else {
      grossAmount = totalWorkingHours * (combinedHourlyRate || 0);
    }

    // Diesel Deduction Amount
    const dieselDeductionAmount = deductDiesel ? totalDieselLiters * (dieselRecoveryRate || 0) : 0;

    // Total Deductions
    const totalDeductions = dieselDeductionAmount + (idleDeduction || 0) + (penaltyDeduction || 0) + (otherDeduction || 0);

    // Taxable Amount (Gross - Deductions + Mobilization)
    const taxableAmount = Math.max(0, grossAmount - totalDeductions + (mobilizationAddition || 0));

    // GST
    const gstAmount = isReverseCharge ? 0 : (taxableAmount * (gstPercentage || 0)) / 100;
    const cgst = gstAmount / 2;
    const sgst = gstAmount / 2;

    // Net Payable Amount (Precise to 2 decimals)
    const netPayable = Math.max(0, taxableAmount + gstAmount - (advancePaid || 0));

    return {
      selectedCount: selectedMachinesList.length,
      totalWorkingHours,
      totalDieselLiters,
      categoryBreakdownList,
      grossAmount,
      dieselDeductionAmount,
      totalDeductions,
      taxableAmount,
      gstAmount,
      cgst,
      sgst,
      netPayable,
      amountInWords: numberToWordsINR(netPayable),
    };
  }, [
    selectedMachinesList,
    combinedHourlyRate,
    useCategoryWiseRates,
    categoryRates,
    deductDiesel,
    dieselRecoveryRate,
    idleDeduction,
    penaltyDeduction,
    otherDeduction,
    mobilizationAddition,
    gstPercentage,
    isReverseCharge,
    advancePaid,
  ]);

  // --- 4. DETAILED ITEMIZED INVOICE BILLING DATA ---
  const billingItems = useMemo(() => {
    return machineReconciliationData.filter(m => m.isSelected && (m.effectiveWork > 0 || selectedEquipments.includes(m.equipmentNo)));
  }, [machineReconciliationData, selectedEquipments]);

  const itemizedBillingSummary = useMemo(() => {
    const totalGross = billingItems.reduce((sum, item) => sum + item.grossAmount, 0);
    const totalWorkingUnits = billingItems.reduce((sum, item) => sum + item.effectiveWork, 0);
    const totalDieselLiters = billingItems.reduce((sum, item) => sum + item.dieselLiters, 0);

    const dieselDeductionAmount = deductDiesel ? totalDieselLiters * dieselRecoveryRate : 0;
    const totalDeductions = dieselDeductionAmount + idleDeduction + penaltyDeduction + otherDeduction;
    const taxableAmount = Math.max(0, totalGross - totalDeductions + mobilizationAddition);
    const gstAmount = isReverseCharge ? 0 : (taxableAmount * gstPercentage) / 100;
    const cgst = gstAmount / 2;
    const sgst = gstAmount / 2;
    const netPayable = Math.max(0, taxableAmount + gstAmount - advancePaid);
    const roundedNetPayable = Math.round(netPayable);

    return {
      totalMachines: billingItems.length,
      totalWorkingUnits,
      totalDieselLiters,
      totalGross,
      dieselDeductionAmount,
      totalDeductions,
      taxableAmount,
      gstAmount,
      cgst,
      sgst,
      advancePaid,
      netPayable: roundedNetPayable,
      amountInWords: numberToWordsINR(roundedNetPayable),
    };
  }, [
    billingItems,
    deductDiesel,
    dieselRecoveryRate,
    idleDeduction,
    penaltyDeduction,
    otherDeduction,
    mobilizationAddition,
    gstPercentage,
    isReverseCharge,
    advancePaid,
  ]);

  // Handle Update Individual Item Rate
  const handleUpdateItemRate = (eqName: string, rate: number) => {
    setItemRates(prev => ({
      ...prev,
      [eqName]: {
        ...(prev[eqName] || { unit: 'hr' }),
        rate: isNaN(rate) ? 0 : rate,
      },
    }));
  };

  // Handle Update Unit Type for a Machine
  const handleUpdateItemUnit = (eqName: string, unit: 'hr' | 'km' | 'trip' | 'shift') => {
    setItemRates(prev => ({
      ...prev,
      [eqName]: {
        ...(prev[eqName] || { rate: 0 }),
        unit,
      },
    }));
  };

  // Handle Update Manual Custom Work for a Machine
  const handleUpdateItemWork = (eqName: string, work: number) => {
    setItemRates(prev => ({
      ...prev,
      [eqName]: {
        ...(prev[eqName] || { rate: 0, unit: 'hr' }),
        customWork: isNaN(work) ? 0 : work,
      },
    }));
  };

  // Handle Update Vendor Claim for a Machine
  const handleUpdateVendorClaim = (eqName: string, claimedWork: number, remarks?: string) => {
    setVendorClaims(prev => ({
      ...prev,
      [eqName]: {
        claimedWork: isNaN(claimedWork) ? 0 : claimedWork,
        remarks: remarks !== undefined ? remarks : (prev[eqName]?.remarks || ''),
      },
    }));
  };

  // Export Total Hours Bill to CSV
  const handleExportTotalHoursCSV = () => {
    const headers = [
      'Bill No',
      'Bill Date',
      'Vendor / Contractor Name',
      'Selected Machinery',
      'Category',
      'Opening Reading (OP)',
      'Closing Reading (CL)',
      'Working Hours (Hrs)',
      'Diesel Consumed (Ltrs)',
    ];

    const rows = selectedMachinesList.map(m => [
      `"${invoiceNo}"`,
      `"${invoiceDate}"`,
      `"${vendorName}"`,
      `"${m.equipmentNo}"`,
      `"${m.category}"`,
      m.openingReading.toFixed(1),
      m.closingReading.toFixed(1),
      m.effectiveWork.toFixed(1),
      m.dieselLiters.toFixed(1),
    ]);

    rows.push([]);
    rows.push(['TOTAL WORKING HOURS', '', '', '', '', '', '', totalHoursBillingData.totalWorkingHours.toFixed(2), totalHoursBillingData.totalDieselLiters.toFixed(1)]);
    rows.push(['HOURLY RATE (INR)', '', '', '', '', '', '', combinedHourlyRate.toFixed(2), '']);
    rows.push(['GROSS AMOUNT (Total Hrs x Rate)', '', '', '', '', '', '', totalHoursBillingData.grossAmount.toFixed(2), '']);
    if (deductDiesel) {
      rows.push(['DIESEL DEDUCTION', `Rate: Rs.${dieselRecoveryRate}/L`, '', '', '', '', '', `-${totalHoursBillingData.dieselDeductionAmount.toFixed(2)}`, '']);
    }
    if (idleDeduction > 0) rows.push(['IDLE DEDUCTION', '', '', '', '', '', '', `-${idleDeduction.toFixed(2)}`, '']);
    if (penaltyDeduction > 0) rows.push(['PENALTY DEDUCTION', '', '', '', '', '', '', `-${penaltyDeduction.toFixed(2)}`, '']);
    if (otherDeduction > 0) rows.push([`OTHER DEDUCTION (${otherDeductionRemarks})`, '', '', '', '', '', '', `-${otherDeduction.toFixed(2)}`, '']);
    if (mobilizationAddition > 0) rows.push(['MOBILIZATION CHARGES', '', '', '', '', '', '', `+${mobilizationAddition.toFixed(2)}`, '']);
    rows.push([`GST (${gstPercentage}%)`, '', '', '', '', '', '', totalHoursBillingData.gstAmount.toFixed(2), '']);
    if (advancePaid > 0) rows.push(['LESS ADVANCE PAID', '', '', '', '', '', '', `-${advancePaid.toFixed(2)}`, '']);
    rows.push(['FINAL NET PAYABLE AMOUNT', '', '', '', '', '', '', totalHoursBillingData.netPayable.toFixed(2), '']);
    rows.push(['AMOUNT IN WORDS', `"${totalHoursBillingData.amountInWords}"`, '', '', '', '', '', '', '']);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Total_Hours_Hiring_Bill_${invoiceNo}_${invoiceDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Matching Reconciliation to CSV
  const handleExportReconciliationCSV = () => {
    const headers = [
      'S.No',
      'Machinery No',
      'Category',
      'Owner/Vendor',
      'Opening Reading (OP)',
      'Closing Reading (CL)',
      'Site Working Units',
      'Unit',
      'Rate (INR)',
      'Gross Amount (INR)',
      'Diesel Consumed (L)',
      'Vendor Claimed Work',
      'Variance (Diff)',
      'Match Status',
    ];

    const rows = machineReconciliationData.map(m => [
      m.sNo,
      `"${m.equipmentNo}"`,
      `"${m.category}"`,
      `"${m.owner}"`,
      m.openingReading.toFixed(1),
      m.closingReading.toFixed(1),
      m.effectiveWork.toFixed(1),
      m.unit.toUpperCase(),
      m.rate.toFixed(2),
      m.grossAmount.toFixed(2),
      m.dieselLiters.toFixed(1),
      m.claimedWork.toFixed(1),
      m.variance.toFixed(1),
      m.isMatched ? 'MATCHED' : 'DISCREPANCY',
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Hiring_Matching_Reconciliation_${invoiceDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Top Header & Sub-Tab Switcher */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 bg-indigo-600 text-white rounded-2xl flex items-center justify-center shadow-md shadow-indigo-100">
              <Receipt className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-slate-900 tracking-tight">Equipment Hiring & Billing</h1>
                <span className="bg-indigo-100 text-indigo-700 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  किराया एवं बिलिंग
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Hired Excavators, Tippers, Dozers & Fleet Working Reconciliation, Rate Configuration & Billing Calculator
              </p>
            </div>
          </div>
        </div>

        {/* 3 Dedicated Sub-Tabs */}
        <div className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80 shrink-0">
          <button
            id="subtab-total-hours"
            onClick={() => setActiveSubTab('total_hours_bill')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === 'total_hours_bill'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/50'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calculator className="w-4 h-4 text-indigo-600" />
            <span>1. Total Hours × Rate Bill (कुल घंटे बिल)</span>
          </button>
          <button
            id="subtab-billing"
            onClick={() => setActiveSubTab('billing')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === 'billing'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/50'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt className="w-4 h-4 text-indigo-600" />
            <span>2. Itemized Machinery Bill (मशीनवार बिल)</span>
          </button>
          <button
            id="subtab-matching"
            onClick={() => setActiveSubTab('matching')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === 'matching'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/50'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCheck className="w-4 h-4 text-indigo-600" />
            <span>3. Working Match Sheet (काम मिलान)</span>
          </button>
        </div>
      </div>

      {/* FILTER & SELECTION CONTROL BAR */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        {/* Row 1: Date Range, Month Selector & Presets */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          {/* Date Filter Mode */}
          <div className="lg:col-span-3">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Period Filter Mode (अवधि प्रकार)
            </label>
            <div className="grid grid-cols-3 bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setDateMode('range')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  dateMode === 'range' ? 'bg-white text-indigo-700 shadow-xs font-bold' : 'text-slate-500'
                }`}
              >
                Date Range
              </button>
              <button
                onClick={() => setDateMode('month')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  dateMode === 'month' ? 'bg-white text-indigo-700 shadow-xs font-bold' : 'text-slate-500'
                }`}
              >
                Monthwise
              </button>
              <button
                onClick={() => {
                  setDateMode('all');
                  setStartDate('');
                  setEndDate('');
                }}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  dateMode === 'all' ? 'bg-white text-indigo-700 shadow-xs font-bold' : 'text-slate-500'
                }`}
              >
                All Dates
              </button>
            </div>
          </div>

          {/* Date Range Inputs */}
          {dateMode === 'range' && (
            <div className="lg:col-span-5 grid grid-cols-2 gap-2">
              <div className="relative">
                <span className="text-[9px] text-slate-400 font-bold uppercase absolute left-2.5 top-1">From Date</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="pt-4 pb-1 px-2.5 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                />
              </div>
              <div className="relative">
                <span className="text-[9px] text-slate-400 font-bold uppercase absolute left-2.5 top-1">To Date</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="pt-4 pb-1 px-2.5 w-full border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                />
              </div>
            </div>
          )}

          {/* Monthwise Inputs */}
          {dateMode === 'month' && (
            <div className="lg:col-span-5 grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Select Month</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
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
              <div>
                <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Select Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                >
                  <option value={2025}>2025</option>
                  <option value={2026}>2026</option>
                  <option value={2027}>2027</option>
                  <option value={2028}>2028</option>
                </select>
              </div>
            </div>
          )}

          {/* All Dates placeholder */}
          {dateMode === 'all' && (
            <div className="lg:col-span-5 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-2 flex items-center gap-2 text-xs text-slate-500 font-medium">
              <Calendar className="w-4 h-4 text-indigo-500" />
              <span>Analyzing all historical equipment entries without date constraints</span>
            </div>
          )}

          {/* Owner / Vendor Filter */}
          <div className="lg:col-span-4">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Hiring Vendor / Owner Filter
            </label>
            <select
              value={selectedOwner}
              onChange={(e) => setSelectedOwner(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
            >
              <option value="all">All Vendors & Owners (सभी मालिक/पार्टनर)</option>
              {uniqueOwners.map(owner => (
                <option key={owner} value={owner}>{owner}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Date Presets Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Quick Range:</span>
            <button
              onClick={() => handlePresetRange('today')}
              className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors"
            >
              Today
            </button>
            <button
              onClick={() => handlePresetRange('7days')}
              className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors"
            >
              Last 7 Days
            </button>
            <button
              onClick={() => handlePresetRange('30days')}
              className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors"
            >
              Last 30 Days
            </button>
            <button
              onClick={() => handlePresetRange('this_month')}
              className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors"
            >
              This Month
            </button>
            <button
              onClick={() => handlePresetRange('last_month')}
              className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg text-xs font-semibold text-slate-600 transition-colors"
            >
              Last Month
            </button>
            <button
              onClick={() => {
                setDateMode('all');
                setStartDate('');
                setEndDate('');
                setSelectedOwner('all');
                setSelectedCategories(['all']);
                setSelectedEquipments([]);
              }}
              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold text-slate-600 transition-colors flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={activeSubTab === 'matching' ? handleExportReconciliationCSV : handleExportTotalHoursCSV}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Bill</span>
            </button>
          </div>
        </div>

        {/* Row 2: Category Multi-Select Chips */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              1. Select Category (श्रेणी चुनें - Multiple Selectable):
            </label>
            <span className="text-[10px] text-indigo-600 font-bold">
              {selectedCategories.includes('all') ? 'All Categories Active' : `${selectedCategories.length} Categories Selected`}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORY_TABS.map(cat => {
              const isSelected = selectedCategories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  onClick={() => handleToggleCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                  {isSelected && cat.id !== 'all' && (
                    <Check className="w-3 h-3 text-indigo-200 ml-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 3: Machinery Search & Multi-Select Tags */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                2. Select Machinery ({visibleEquipments.length} Available):
              </label>
              <button
                onClick={handleSelectAllVisible}
                className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold underline cursor-pointer"
              >
                {visibleEquipments.every(e => selectedEquipments.includes(e.name)) && visibleEquipments.length > 0
                  ? 'Deselect All'
                  : 'Select All Visible'}
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={equipmentSearchQuery}
                onChange={(e) => setEquipmentSearchQuery(e.target.value)}
                placeholder="Search machine name..."
                className="pl-8 pr-3 py-1.5 w-full bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
              />
            </div>
          </div>

          {/* Machine Quick Chips */}
          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1.5 bg-slate-50/70 rounded-2xl border border-slate-200/60 custom-scrollbar">
            {visibleEquipments.length === 0 ? (
              <span className="text-xs text-slate-400 italic px-2 py-1">No machines matching the category filter</span>
            ) : (
              visibleEquipments.map(eq => {
                const isSelected = selectedEquipments.length === 0 || selectedEquipments.includes(eq.name);
                return (
                  <button
                    key={eq.name}
                    onClick={() => handleToggleEquipment(eq.name)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      isSelected
                        ? 'bg-white text-indigo-900 border border-indigo-200 shadow-2xs'
                        : 'bg-slate-200/60 text-slate-400 hover:bg-slate-200 border border-transparent'
                    }`}
                  >
                    <span>{eq.name}</span>
                    <span className="text-[9px] text-slate-400 font-medium">({eq.category})</span>
                    {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 1: TOTAL WORKING HOURS × RATE BILL (USER'S REQUESTED SIMPLE DESIGN) */}
      {/* ========================================================================= */}
      {activeSubTab === 'total_hours_bill' && (
        <div className="space-y-6">
          {/* Top Big Highlights Card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Total Working Hours Highlight Card */}
            <div className="bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 text-white p-6 rounded-3xl shadow-md space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-200">
                  Total Combined Working
                </span>
                <span className="bg-indigo-500/30 text-indigo-200 text-[10px] font-bold px-2 py-0.5 rounded-full border border-indigo-400/30">
                  {totalHoursBillingData.selectedCount} Machines Selected
                </span>
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-4xl font-mono font-black text-white tracking-tight">
                  {totalHoursBillingData.totalWorkingHours.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </span>
                <span className="text-base font-bold text-indigo-200">Hours / KMs</span>
              </div>
              <p className="text-xs text-indigo-200/80 font-medium">
                Sum of (Closing - Opening) readings of all selected machines
              </p>
            </div>

            {/* Hourly Rate & Gross Amount Box */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Hourly Rate (दर प्रति घंटा)
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                  <button
                    onClick={() => setRateTypeUnit('hr')}
                    className={`px-2 py-0.5 rounded ${rateTypeUnit === 'hr' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'}`}
                  >
                    ₹/Hr
                  </button>
                  <button
                    onClick={() => setRateTypeUnit('km')}
                    className={`px-2 py-0.5 rounded ${rateTypeUnit === 'km' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'}`}
                  >
                    ₹/KM
                  </button>
                  <button
                    onClick={() => setRateTypeUnit('shift')}
                    className={`px-2 py-0.5 rounded ${rateTypeUnit === 'shift' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'}`}
                  >
                    ₹/Shift
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-2xl font-black text-slate-400">₹</span>
                <input
                  type="number"
                  step="any"
                  value={combinedHourlyRate || ''}
                  onChange={(e) => setCombinedHourlyRate(parseFloat(e.target.value) || 0)}
                  placeholder="Enter Rate (e.g. 2600.50)..."
                  className="text-3xl font-mono font-black text-indigo-600 w-full border-b-2 border-indigo-400 focus:border-indigo-600 outline-none pb-1 bg-transparent"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-500">Gross Amount (कुल राशि):</span>
                <span className="font-mono font-black text-slate-900 text-sm">
                  ₹ {totalHoursBillingData.grossAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Final Net Payable Card */}
            <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-6 rounded-3xl shadow-md flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-100">
                  Net Payable Amount
                </span>
                <span className="bg-emerald-500/40 text-white text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-400/30">
                  After Deductions & GST
                </span>
              </div>

              <div>
                <div className="flex items-baseline space-x-1.5">
                  <span className="text-3xl font-mono font-black text-white">
                    ₹ {totalHoursBillingData.netPayable.toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-[11px] text-emerald-100 font-medium line-clamp-1 mt-1">
                  {totalHoursBillingData.amountInWords}
                </p>
              </div>

              <div className="pt-2 border-t border-emerald-500/40 flex items-center justify-between text-[11px] text-emerald-100">
                <span>Diesel Recovery: ₹{totalHoursBillingData.dieselDeductionAmount.toLocaleString('en-IN')}</span>
                <span>GST: ₹{totalHoursBillingData.gstAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Machine-by-Machine Readings & Working Hours Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <span>Selected Machinery Working & Readings Breakdown</span>
                  <span className="bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {selectedMachinesList.length} Units
                  </span>
                </h2>
                <p className="text-xs text-slate-500">
                  Each machine's Opening Reading (OP), Closing Reading (CL), Individual Working, and Diesel Issued
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportTotalHoursCSV}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Bill Excel/CSV</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Formal Bill</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-3 w-12 text-center">S.N.</th>
                    <th className="py-3 px-4">Equipment / Machine No</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Hiring Owner / Partner</th>
                    <th className="py-3 px-3 text-right">Opening Reading (OP)</th>
                    <th className="py-3 px-3 text-right">Closing Reading (CL)</th>
                    <th className="py-3 px-4 text-right bg-indigo-50/50 text-indigo-900 font-extrabold">
                      Working ({rateTypeUnit.toUpperCase()})
                    </th>
                    <th className="py-3 px-3 text-right">Diesel Consumed (L)</th>
                    <th className="py-3 px-3 text-center">Active Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {selectedMachinesList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400 italic">
                        No machinery selected. Please select categories or equipment above.
                      </td>
                    </tr>
                  ) : (
                    selectedMachinesList.map((m, idx) => (
                      <tr key={m.equipmentNo} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 text-center text-slate-400 font-mono font-bold">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                          <span>{m.equipmentNo}</span>
                        </td>
                        <td className="py-3 px-3 text-slate-600 font-semibold">
                          <span className="bg-slate-100 px-2 py-0.5 rounded-md text-[11px]">{m.category}</span>
                        </td>
                        <td className="py-3 px-3 text-slate-500">{m.owner}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">
                          {m.openingReading.toFixed(1)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">
                          {m.closingReading.toFixed(1)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-indigo-700 bg-indigo-50/30 text-sm">
                          {m.effectiveWork.toFixed(1)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-amber-700">
                          {m.dieselLiters.toFixed(1)} L
                        </td>
                        <td className="py-3 px-3 text-center text-slate-600 font-semibold">
                          {m.activeDays} Days
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100/90 font-bold text-slate-900 border-t-2 border-slate-300">
                    <td colSpan={4} className="py-3.5 px-4 text-slate-700 uppercase tracking-wider text-xs">
                      GRAND TOTAL (कुल योग):
                    </td>
                    <td className="py-3.5 px-3 text-right text-slate-500 font-mono text-xs">-</td>
                    <td className="py-3.5 px-3 text-right text-slate-500 font-mono text-xs">-</td>
                    <td className="py-3.5 px-4 text-right font-mono font-black text-indigo-900 bg-indigo-100/70 text-base">
                      {totalHoursBillingData.totalWorkingHours.toFixed(1)} {rateTypeUnit.toUpperCase()}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-black text-amber-800 text-sm">
                      {totalHoursBillingData.totalDieselLiters.toFixed(1)} L
                    </td>
                    <td className="py-3.5 px-3 text-center text-slate-500">-</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Rate, Deductions & Bill Generation Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Bill Details & Vendor Metadata Form */}
            <div className="lg:col-span-6 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-indigo-600" />
                <span>Vendor & Billing Information (बिल की जानकारी)</span>
              </h3>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Invoice / Bill No
                  </label>
                  <input
                    type="text"
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Bill Date
                  </label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Vendor / Equipment Owner Name (मालिक का नाम)
                  </label>
                  <input
                    type="text"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Vendor GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    value={vendorGst}
                    onChange={(e) => setVendorGst(e.target.value)}
                    placeholder="27AAAAA0000A1Z5"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Work Order / Agreement No
                  </label>
                  <input
                    type="text"
                    value={workOrderNo}
                    onChange={(e) => setWorkOrderNo(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Site Location & Project Name
                  </label>
                  <input
                    type="text"
                    value={siteLocation}
                    onChange={(e) => setSiteLocation(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Bank Account / Payment Details
                  </label>
                  <input
                    type="text"
                    value={bankDetails}
                    onChange={(e) => setBankDetails(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Deductions, Diesel Recovery & Tax Summary */}
            <div className="lg:col-span-6 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="text-sm font-black text-slate-900 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-indigo-600" />
                  <span>Deductions & Adjustments (कटौतियां)</span>
                </span>
                <span className="text-[11px] text-slate-400 font-medium">Auto Computed</span>
              </h3>

              <div className="space-y-3 text-xs">
                {/* Diesel Recovery */}
                <div className="p-3.5 bg-amber-50/60 rounded-2xl border border-amber-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center space-x-2 font-bold text-amber-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deductDiesel}
                        onChange={(e) => setDeductDiesel(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                      />
                      <span>Diesel Recovery Deduction (कंपनी डीजल कटौती)</span>
                    </label>
                    <span className="font-mono font-bold text-amber-900">
                      - ₹ {totalHoursBillingData.dieselDeductionAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  {deductDiesel && (
                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-amber-200/60 items-center">
                      <div>
                        <span className="text-[10px] text-amber-700 block font-semibold">Total Diesel Consumed:</span>
                        <span className="font-mono font-black text-amber-900 text-sm">
                          {totalHoursBillingData.totalDieselLiters.toFixed(1)} Liters
                        </span>
                      </div>
                      <div>
                        <label className="text-[10px] text-amber-700 block font-semibold mb-0.5">
                          Diesel Rate (₹/Litre):
                        </label>
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-amber-900">₹</span>
                          <input
                            type="number"
                            step="any"
                            value={dieselRecoveryRate || ''}
                            onChange={(e) => setDieselRecoveryRate(parseFloat(e.target.value) || 0)}
                            className="w-full bg-white border border-amber-300 rounded-lg px-2 py-1 font-mono font-bold text-amber-900 text-xs focus:ring-1 focus:ring-amber-500 outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Additional Deductions Grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Idle / Breakdown Deduction (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={idleDeduction || ''}
                      onChange={(e) => setIdleDeduction(parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Penalty / Other Deduction (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={penaltyDeduction || ''}
                      onChange={(e) => setPenaltyDeduction(parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Mobilization (+) / Additions (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={mobilizationAddition || ''}
                      onChange={(e) => setMobilizationAddition(parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Advance Paid Earlier (-) (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={advancePaid || ''}
                      onChange={(e) => setAdvancePaid(parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    />
                  </div>
                </div>

                {/* GST Settings */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-slate-600">GST Rate:</span>
                    <select
                      value={gstPercentage}
                      onChange={(e) => setGstPercentage(parseFloat(e.target.value))}
                      className="bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 font-bold text-slate-800 outline-none"
                    >
                      <option value={0}>0% (Exempt)</option>
                      <option value={5}>5% GST</option>
                      <option value={12}>12% GST</option>
                      <option value={18}>18% GST (Standard)</option>
                      <option value={28}>28% GST</option>
                    </select>
                  </div>

                  <span className="font-mono font-bold text-slate-800">
                    + ₹ {totalHoursBillingData.gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                {/* Final Net Payable Summary in Form */}
                <div className="p-4 bg-slate-900 text-white rounded-2xl flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                      Net Payable Amount (शुद्ध देय राशि)
                    </span>
                    <span className="text-xl font-mono font-black text-emerald-400">
                      ₹ {totalHoursBillingData.netPayable.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer text-xs"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Bill Voucher</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* PRINTABLE OFFICIAL BILL VOUCHER (Formal Mining Tax Invoice & Hiring Bill Design) */}
          <div id="printable-hiring-invoice" className="bg-white p-8 rounded-3xl border border-slate-300 shadow-sm space-y-6 print:m-0 print:p-0 print:border-none print:shadow-none print:text-black">
            {/* Formal Header with Double-Line Frame */}
            <div className="border-b-2 border-slate-900 pb-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-black tracking-widest uppercase bg-slate-900 text-white px-2.5 py-0.5 rounded print:border print:border-black">
                    OFFICIAL TAX INVOICE / HIRING BILL VOUCHER
                  </span>
                  <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight mt-1.5 font-serif">
                    EQUIPMENT & FLEET HIRING BILL
                  </h2>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">
                    {clientName} • <span className="font-normal text-slate-600">Site Location: {siteLocation}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    Billing Period (कार्य अवधि): <span className="font-bold text-slate-800">{dateMode === 'range' && startDate ? `${startDate} to ${endDate}` : dateMode === 'month' ? `Month: ${selectedMonth}/${selectedYear}` : 'All Recorded Mine Dates'}</span>
                  </p>
                </div>

                <div className="text-right space-y-1">
                  <div className="inline-block bg-slate-100 border border-slate-300 px-3 py-1 rounded-lg text-right">
                    <span className="text-[9px] font-bold text-slate-500 uppercase block">Invoice / Bill No</span>
                    <span className="text-xs font-mono font-black text-slate-900">{invoiceNo}</span>
                  </div>
                  <p className="text-xs text-slate-600 font-medium">Date: <span className="font-bold text-slate-900">{invoiceDate}</span></p>
                  <p className="text-xs text-slate-600 font-medium">Work Order / PO: <span className="font-bold text-slate-900">{workOrderNo}</span></p>
                  <p className="text-[11px] text-slate-500 font-medium">GST Status: <span className="font-bold text-slate-800">{gstPercentage > 0 ? `Taxable (${gstPercentage}%)` : 'Non-GST / Exempt'}</span></p>
                </div>
              </div>
            </div>

            {/* Two-Column Party Details (Vendor vs Client) */}
            <div className="grid grid-cols-2 gap-4 text-xs border border-slate-300 rounded-xl p-4 bg-slate-50/50 print:bg-transparent">
              <div className="space-y-1">
                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block border-b border-slate-200 pb-1">
                  BILLED BY (HIRING CONTRACTOR / VENDOR):
                </span>
                <p className="font-black text-slate-900 text-sm">{vendorName}</p>
                {vendorGst ? (
                  <p className="text-slate-700 font-mono"><strong>GSTIN:</strong> {vendorGst}</p>
                ) : (
                  <p className="text-slate-500 italic">GSTIN: Unregistered / Hired Fleet</p>
                )}
                <p className="text-slate-700"><strong>Bank Details:</strong> {bankDetails}</p>
              </div>

              <div className="space-y-1 border-l border-slate-200 pl-4">
                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block border-b border-slate-200 pb-1">
                  BILLED TO (PRINCIPAL EMPLOYER / PROJECT):
                </span>
                <p className="font-black text-slate-900 text-sm">{clientName}</p>
                <p className="text-slate-700"><strong>Mine Site:</strong> {siteLocation}</p>
                <p className="text-slate-700"><strong>Contract Ref:</strong> {workOrderNo}</p>
                <p className="text-slate-700"><strong>Total Fleet Hired:</strong> {totalHoursBillingData.selectedCount} Units</p>
              </div>
            </div>

            {/* Detailed Machine-by-Machine Log Table on the Bill */}
            <div className="border border-slate-300 rounded-xl overflow-hidden">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300 print:bg-slate-200">
                  <tr>
                    <th className="py-2 px-2 text-center w-8 border-r border-slate-300">#</th>
                    <th className="py-2 px-3 border-r border-slate-300">Equipment / Vehicle No</th>
                    <th className="py-2 px-2 border-r border-slate-300">Category</th>
                    <th className="py-2 px-2 text-right border-r border-slate-300">OP Reading</th>
                    <th className="py-2 px-2 text-right border-r border-slate-300">CL Reading</th>
                    <th className="py-2 px-2 text-right border-r border-slate-300 bg-slate-50 font-black">
                      Work ({rateTypeUnit.toUpperCase()})
                    </th>
                    <th className="py-2 px-2 text-right border-r border-slate-300">Rate (₹)</th>
                    <th className="py-2 px-3 text-right border-r border-slate-300 font-bold">Gross (₹)</th>
                    {deductDiesel && (
                      <>
                        <th className="py-2 px-2 text-right border-r border-slate-300">Diesel (L)</th>
                        <th className="py-2 px-2 text-right border-r border-slate-300">Diesel Ded. (₹)</th>
                      </>
                    )}
                    <th className="py-2 px-3 text-right font-black">Net Machine (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                  {selectedMachinesList.map((m, idx) => {
                    const unitRate = useCategoryWiseRates
                      ? (categoryRates[m.category] || DEFAULT_RATES[m.category]?.rate || combinedHourlyRate)
                      : combinedHourlyRate;
                    const machineGross = m.effectiveWork * unitRate;
                    const machineDieselDed = deductDiesel ? m.dieselLiters * dieselRecoveryRate : 0;
                    const machineNet = Math.max(0, machineGross - machineDieselDed);

                    return (
                      <tr key={m.equipmentNo} className="hover:bg-slate-50/60">
                        <td className="py-2 px-2 text-center font-mono text-slate-500 border-r border-slate-200">{idx + 1}</td>
                        <td className="py-2 px-3 font-bold text-slate-900 border-r border-slate-200">
                          {m.equipmentNo}
                        </td>
                        <td className="py-2 px-2 text-slate-600 border-r border-slate-200">{m.category}</td>
                        <td className="py-2 px-2 text-right font-mono text-slate-600 border-r border-slate-200">{m.openingReading.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right font-mono text-slate-600 border-r border-slate-200">{m.closingReading.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right font-mono font-black text-indigo-950 bg-slate-50/50 border-r border-slate-200">
                          {m.effectiveWork.toFixed(1)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono border-r border-slate-200">
                          ₹ {unitRate.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 border-r border-slate-200">
                          ₹ {machineGross.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        {deductDiesel && (
                          <>
                            <td className="py-2 px-2 text-right font-mono text-amber-900 border-r border-slate-200">
                              {m.dieselLiters.toFixed(1)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono text-rose-700 border-r border-slate-200">
                              - ₹ {machineDieselDed.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </>
                        )}
                        <td className="py-2 px-3 text-right font-mono font-black text-slate-900">
                          ₹ {machineNet.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-400">
                  <tr>
                    <td colSpan={5} className="py-2 px-3 uppercase text-right border-r border-slate-300">
                      Total Working & Performance:
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-indigo-950 border-r border-slate-300">
                      {totalHoursBillingData.totalWorkingHours.toFixed(1)} {rateTypeUnit.toUpperCase()}
                    </td>
                    <td className="py-2 px-2 border-r border-slate-300"></td>
                    <td className="py-2 px-3 text-right font-mono border-r border-slate-300">
                      ₹ {totalHoursBillingData.grossAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    {deductDiesel && (
                      <>
                        <td className="py-2 px-2 text-right font-mono text-amber-950 border-r border-slate-300">
                          {totalHoursBillingData.totalDieselLiters.toFixed(1)} L
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-rose-700 border-r border-slate-300">
                          - ₹ {totalHoursBillingData.dieselDeductionAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </>
                    )}
                    <td className="py-2 px-3 text-right font-mono font-black">
                      ₹ {Math.max(0, totalHoursBillingData.grossAmount - totalHoursBillingData.dieselDeductionAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Financial Computation & Summary Statement Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* Left Column: Bank Info & Declarations */}
              <div className="md:col-span-7 space-y-3 text-xs">
                <div className="p-3 border border-slate-200 rounded-xl bg-slate-50/60 space-y-1.5">
                  <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Terms & Verification Notes (नियम एवं सत्यापन विवरण):
                  </span>
                  <ul className="list-disc list-inside text-[11px] text-slate-700 space-y-1 font-medium">
                    <li>Hours and odometer readings are verified with Daily Mine Production Registers (DPR).</li>
                    <li>Diesel issue quantities reconciled with site fuel bowser logbook.</li>
                    <li>Payment to be released via RTGS / NEFT as per approved hiring agreement.</li>
                  </ul>
                </div>

                <div className="p-3 border border-slate-200 rounded-xl bg-slate-50/60">
                  <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">
                    Amount in Words (शब्दों में राशि):
                  </span>
                  <p className="font-bold text-slate-950 font-serif text-sm">
                    {totalHoursBillingData.amountInWords}
                  </p>
                </div>
              </div>

              {/* Right Column: Formal Tax & Deductions Breakdown Box */}
              <div className="md:col-span-5 border-2 border-slate-900 rounded-2xl overflow-hidden bg-white">
                <div className="bg-slate-900 text-white px-4 py-2 font-black text-xs uppercase tracking-wider flex justify-between">
                  <span>Billing Statement</span>
                  <span>Amount (₹)</span>
                </div>
                <div className="p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-700">
                    <span>Gross Equipment Hiring Amount:</span>
                    <span className="font-mono font-bold text-slate-900">
                      ₹ {totalHoursBillingData.grossAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  {deductDiesel && (
                    <div className="flex justify-between text-rose-700">
                      <span>Less: Diesel Recovery ({totalHoursBillingData.totalDieselLiters.toFixed(1)} L @ ₹{dieselRecoveryRate.toFixed(2)}):</span>
                      <span className="font-mono font-bold">
                        - ₹ {totalHoursBillingData.dieselDeductionAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}

                  {idleDeduction > 0 && (
                    <div className="flex justify-between text-rose-700">
                      <span>Less: Idle / Breakdown Deductions:</span>
                      <span className="font-mono font-bold">- ₹ {idleDeduction.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  )}

                  {penaltyDeduction > 0 && (
                    <div className="flex justify-between text-rose-700">
                      <span>Less: Penalty / Safety Deductions:</span>
                      <span className="font-mono font-bold">- ₹ {penaltyDeduction.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  )}

                  {mobilizationAddition > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Add: Mobilization / Shifting Charges:</span>
                      <span className="font-mono font-bold">+ ₹ {mobilizationAddition.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  )}

                  <div className="pt-1.5 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                    <span>Taxable Subtotal (शुद्ध राशि):</span>
                    <span className="font-mono">
                      ₹ {totalHoursBillingData.taxableAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  {gstPercentage > 0 && (
                    <div className="flex justify-between text-slate-700">
                      <span>Add: GST @ {gstPercentage}%:</span>
                      <span className="font-mono font-bold text-slate-900">
                        + ₹ {totalHoursBillingData.gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}

                  {advancePaid > 0 && (
                    <div className="flex justify-between text-rose-700">
                      <span>Less: Advance Paid Earlier:</span>
                      <span className="font-mono font-bold">- ₹ {advancePaid.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  )}

                  <div className="pt-2 border-t-2 border-slate-900 bg-slate-50 p-2 rounded-xl flex justify-between items-center text-sm font-black text-slate-950">
                    <span className="uppercase tracking-tight">NET PAYABLE:</span>
                    <span className="font-mono text-base text-emerald-700">
                      ₹ {totalHoursBillingData.netPayable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Official 3-Column Signatory & Stamp Section */}
            <div className="grid grid-cols-3 gap-6 pt-10 text-center text-xs font-bold text-slate-800 border-t border-slate-300">
              <div className="space-y-1">
                <div className="h-10"></div>
                <div className="border-t border-slate-600 pt-1.5">
                  <p className="font-extrabold uppercase">Prepared By</p>
                  <p className="text-[10px] text-slate-500 font-normal">Site Supervisor / Timekeeper</p>
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-10"></div>
                <div className="border-t border-slate-600 pt-1.5">
                  <p className="font-extrabold uppercase">Checked & Verified By</p>
                  <p className="text-[10px] text-slate-500 font-normal">Mining Engineer / Billing Incharge</p>
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-10"></div>
                <div className="border-t border-slate-600 pt-1.5">
                  <p className="font-extrabold uppercase">Authorized Signatory</p>
                  <p className="text-[10px] text-slate-500 font-normal">Hiring Contractor / Project Manager</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: ITEMIZED MACHINERY BILL (PREVIOUS INDIVIDUAL RATES INVOICE) */}
      {/* ========================================================================= */}
      {activeSubTab === 'billing' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-base font-black text-slate-900">
                  Itemized Machine-by-Machine Invoice (मशीनवार विस्तृत बिल)
                </h2>
                <p className="text-xs text-slate-500">
                  Configure individual hiring rates (₹/Hr or ₹/KM) for each specific machinery unit
                </p>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3 w-12 text-center">S.N.</th>
                    <th className="py-3 px-4">Machinery</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3 text-right">OP Reading</th>
                    <th className="py-3 px-3 text-right">CL Reading</th>
                    <th className="py-3 px-3 text-right">Working</th>
                    <th className="py-3 px-3 text-center">Unit</th>
                    <th className="py-3 px-4 text-right">Rate (₹)</th>
                    <th className="py-3 px-4 text-right font-black">Gross (₹)</th>
                    <th className="py-3 px-3 text-right">Diesel (L)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {billingItems.map((item, idx) => (
                    <tr key={item.equipmentNo} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3 text-center text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{item.equipmentNo}</td>
                      <td className="py-3 px-3 text-slate-600">{item.category}</td>
                      <td className="py-3 px-3 text-right font-mono">{item.openingReading.toFixed(1)}</td>
                      <td className="py-3 px-3 text-right font-mono">{item.closingReading.toFixed(1)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-indigo-700">
                        {item.effectiveWork.toFixed(1)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <select
                          value={item.unit}
                          onChange={(e) => handleUpdateItemUnit(item.equipmentNo, e.target.value as any)}
                          className="bg-slate-100 rounded px-1.5 py-0.5 font-bold text-slate-700 outline-none text-[11px]"
                        >
                          <option value="hr">Hr</option>
                          <option value="km">KM</option>
                          <option value="trip">Trip</option>
                          <option value="shift">Shift</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          step="any"
                          value={item.rate || ''}
                          onChange={(e) => handleUpdateItemRate(item.equipmentNo, parseFloat(e.target.value) || 0)}
                          className="w-24 text-right font-mono font-bold border border-slate-200 rounded-lg px-2 py-1 text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
                        />
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-slate-900">
                        ₹ {item.grossAmount.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-amber-700">
                        {item.dieselLiters.toFixed(1)} L
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
                    <td colSpan={5} className="py-3 px-4 uppercase">Itemized Total:</td>
                    <td className="py-3 px-3 text-right font-mono text-indigo-900">{itemizedBillingSummary.totalWorkingUnits.toFixed(1)}</td>
                    <td colSpan={2}></td>
                    <td className="py-3 px-4 text-right font-mono text-slate-900">₹ {itemizedBillingSummary.totalGross.toFixed(2)}</td>
                    <td className="py-3 px-3 text-right font-mono text-amber-800">{itemizedBillingSummary.totalDieselLiters.toFixed(1)} L</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Total Itemized Summary Box */}
            <div className="p-5 bg-slate-900 text-white rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                  Net Payable Amount
                </span>
                <span className="text-2xl font-mono font-black text-emerald-400">
                  ₹ {itemizedBillingSummary.netPayable.toLocaleString('en-IN')}
                </span>
                <p className="text-xs text-slate-400 mt-0.5">{itemizedBillingSummary.amountInWords}</p>
              </div>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer text-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: WORKING MATCH & RECONCILIATION SHEET (काम मिलान) */}
      {/* ========================================================================= */}
      {activeSubTab === 'matching' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h2 className="text-base font-black text-slate-900">
                  Working Reconciliation & Verification Sheet (काम मिलान तालिका)
                </h2>
                <p className="text-xs text-slate-500">
                  Compare Site Recorded Hours vs Vendor Claimed Hours to detect variances before generating final bill
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportReconciliationCSV}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Reconciliation CSV</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-3 w-10 text-center">S.N.</th>
                    <th className="py-3 px-4">Machinery</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3 text-right">Site OP</th>
                    <th className="py-3 px-3 text-right">Site CL</th>
                    <th className="py-3 px-3 text-right bg-indigo-50 text-indigo-900 font-extrabold">Site Work</th>
                    <th className="py-3 px-3 text-right bg-amber-50 text-amber-900 font-extrabold">Vendor Claimed</th>
                    <th className="py-3 px-3 text-right font-extrabold">Variance (Diff)</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3">Claim Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {machineReconciliationData.map((m, idx) => (
                    <tr key={m.equipmentNo} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{m.equipmentNo}</td>
                      <td className="py-3 px-3 text-slate-600">{m.category}</td>
                      <td className="py-3 px-3 text-right font-mono">{m.openingReading.toFixed(1)}</td>
                      <td className="py-3 px-3 text-right font-mono">{m.closingReading.toFixed(1)}</td>
                      <td className="py-3 px-3 text-right font-mono font-black text-indigo-700 bg-indigo-50/30">
                        {m.effectiveWork.toFixed(1)}
                      </td>
                      <td className="py-3 px-3 text-right bg-amber-50/30">
                        <input
                          type="number"
                          step="any"
                          value={m.claimedWork || ''}
                          onChange={(e) => handleUpdateVendorClaim(m.equipmentNo, parseFloat(e.target.value) || 0)}
                          className="w-20 text-right font-mono font-bold border border-amber-300 rounded px-1.5 py-0.5 text-xs text-amber-900 outline-none"
                        />
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold">
                        <span className={m.variance > 0.1 ? 'text-rose-600' : m.variance < -0.1 ? 'text-blue-600' : 'text-emerald-600'}>
                          {m.variance > 0 ? `+${m.variance.toFixed(1)}` : m.variance.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {m.isMatched ? (
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Matched</span>
                          </span>
                        ) : (
                          <span className="bg-rose-100 text-rose-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            <span>Diff ({m.variance.toFixed(1)})</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          value={m.claimRemarks || ''}
                          onChange={(e) => handleUpdateVendorClaim(m.equipmentNo, m.claimedWork, e.target.value)}
                          placeholder="Add note..."
                          className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-xs text-slate-700 outline-none"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

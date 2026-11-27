import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  CalendarDays,
  Download,
  Filter,
  RefreshCw,
  Search,
  ChevronDown,
  Info,
  Layers,
  Fuel,
  Flame,
  Truck,
  TrendingUp,
  FileText,
  Activity,
  Printer,
  ArrowUpDown,
  SlidersHorizontal,
  RotateCcw,
  Check,
} from 'lucide-react';
import {
  DieselPurchase,
  DieselConsumption,
  CoalProduction,
  OverburdenRemoval,
  ProductionTrip,
  EquipmentReading,
  formatNumber,
} from '../types';
import { isEquipmentMatch } from '../utils/sheets';

interface DailyReportViewProps {
  dieselPurchases: DieselPurchase[];
  dieselConsumptions: DieselConsumption[];
  coalProduction: CoalProduction[];
  overburdenRemovals: OverburdenRemoval[];
  productionTrips: ProductionTrip[];
  equipmentReadings: EquipmentReading[];
  sheetsConnected: boolean;
  onRefresh?: () => void;
  isSyncing?: boolean;
  openingBalance?: number;
}

interface DailyRow {
  date: string;
  // Volumes
  obCur: number;       // (Total OB trips) * 14
  coalCur: number;     // Tones Coal
  obPlusCoal: number;  // obCur + coalCur
  // Factors
  fuelFactor: number;  // Consume / obCur (or obPlusCoal)
  avgTonTrip: number;  // Tones Coal / Coal Trips
  ratio: number;       // obCur / coalCur
  // Trip details
  hardTrip: number;
  softTrip: number;
  rhTrip: number;
  nallahTrip: number;
  coalTrip: number;
  tonesCoal: number;
  // Total trips
  totalOBTrips: number;
  totalOBPlusCoalTrips: number;
  // Diesel
  dieselPurchase: number;
  dieselConsume: number;
  // Qty details (Volumes)
  hardVol: number;
  softVol: number;
  rhVol: number;
  nallahVol: number;
}

export default function DailyReportView({
  dieselPurchases,
  dieselConsumptions,
  coalProduction,
  overburdenRemovals,
  productionTrips,
  equipmentReadings,
  sheetsConnected,
  onRefresh,
  isSyncing = false,
  openingBalance,
}: DailyReportViewProps) {
  // Filters
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('');
  const [dieselDateMode, setDieselDateMode] = useState<'range' | 'single'>('range');
  const [singleDate, setSingleDate] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'production' | 'equipment' | 'diesel'>('production');
  const [equipmentReportType, setEquipmentReportType] = useState<'summary' | 'daily_breakdown' | 'daywise' | 'monthwise'>('daily_breakdown');
  const [equipSearchQuery, setEquipSearchQuery] = useState<string>('');
  const [equipTypeFilter, setEquipTypeFilter] = useState<string>('ALL');
  const [equipDateSortOrder, setEquipDateSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showDieselExportDropdown, setShowDieselExportDropdown] = useState<boolean>(false);

  // Diesel Inventory calculations
  const DIESEL_OPENING_BALANCE = openingBalance !== undefined ? openingBalance : 17352;
  const totalDieselPurchasedAllTime = useMemo(() => dieselPurchases.reduce((sum, p) => sum + (p.quantity || 0), 0), [dieselPurchases]);
  const totalDieselConsumedAllTime = useMemo(() => dieselConsumptions.reduce((sum, c) => sum + (c.quantity || 0), 0), [dieselConsumptions]);
  const currentDieselStockAllTime = DIESEL_OPENING_BALANCE + totalDieselPurchasedAllTime - totalDieselConsumedAllTime;

  // Gather all unique dates in all logs
  const allDates = useMemo(() => {
    const datesSet = new Set<string>();
    
    productionTrips.forEach(t => { if (t.date) datesSet.add(t.date); });
    coalProduction.forEach(c => { if (c.date) datesSet.add(c.date); });
    dieselPurchases.forEach(p => { if (p.date) datesSet.add(p.date); });
    dieselConsumptions.forEach(c => { if (c.date) datesSet.add(c.date); });
    overburdenRemovals.forEach(o => { if (o.date) datesSet.add(o.date); });

    return Array.from(datesSet).sort((a, b) => b.localeCompare(a)); // Latest first
  }, [productionTrips, coalProduction, dieselPurchases, dieselConsumptions, overburdenRemovals]);

  // Generate rows for each date
  const reportRows = useMemo<DailyRow[]>(() => {
    return allDates.map(date => {
      // 1. Production Trips on this date
      const tripsOnDate = productionTrips.filter(t => t.date === date);
      const hard = tripsOnDate.reduce((acc, curr) => acc + (curr.hardTrip || 0), 0);
      const soft = tripsOnDate.reduce((acc, curr) => acc + (curr.softTrip || 0), 0);
      const rh = tripsOnDate.reduce((acc, curr) => acc + (curr.rhTrip || 0), 0);
      const nallah = tripsOnDate.reduce((acc, curr) => acc + (curr.nallahTrip || 0), 0);
      
      let coalT = tripsOnDate.reduce((acc, curr) => acc + (curr.coalTrip || 0), 0);
      let tones = tripsOnDate.reduce((acc, curr) => acc + (curr.tonesCoal || 0), 0);

      // Combine sources cleanly
      const finalHardTrips = hard;
      const finalSoftTrips = soft;
      const finalRhTrips = rh;
      const finalNallahTrips = nallah;
      
      // Calculate total OB trips (from productionTrips, or fallback to overburdenRemovals on this date)
      let totalOB = finalHardTrips + finalSoftTrips + finalRhTrips + finalNallahTrips;
      const obFromTP = tripsOnDate.reduce((acc, curr) => acc + (curr.totalOB || 0), 0);
      if (totalOB === 0 && obFromTP > 0) {
        totalOB = obFromTP;
      }
      if (totalOB === 0) {
        const obOnDate = overburdenRemovals.filter(o => o.date === date);
        totalOB = obOnDate.reduce((acc, curr) => acc + (curr.tripCount || (curr.trip1st || 0) + (curr.trip2nd || 0) + (curr.trip3rd || 0)), 0);
      }

      // If productionTrips had 0 Coal Trips / Tones on this date, check coalProduction
      if (coalT === 0 && tones === 0) {
        const coalOnDate = coalProduction.filter(c => c.date === date);
        coalT = coalOnDate.reduce((acc, curr) => acc + (curr.tripCount || (curr.trip1st || 0) + (curr.trip2nd || 0) + (curr.trip3rd || 0)), 0);
        tones = coalOnDate.reduce((acc, curr) => acc + (curr.quantity || (curr.tones1st || 0) + (curr.tones2nd || 0) + (curr.tones3rd || 0)), 0);
      }

      const finalCoalTrips = coalT;
      const finalCoalTonnes = tones;

      const totalOBPlusCoal = totalOB + finalCoalTrips;

      // Volumes (Qty. Details) - Capacity is 14 m3 per trip
      const hardVolume = finalHardTrips * 14;
      const softVolume = finalSoftTrips * 14;
      const rhVolume = finalRhTrips * 14;
      const nallahVolume = finalNallahTrips * 14;
      const obCurVolume = totalOB * 14;

      const coalCurWeight = finalCoalTonnes;
      const obPlusCoalTotal = obCurVolume + coalCurWeight;

      // Diesel Purchases & Consumptions
      const purchases = dieselPurchases.filter(p => p.date === date);
      const totalPurchased = purchases.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

      const consumptions = dieselConsumptions.filter(c => c.date === date);
      const totalConsumed = consumptions.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

      // Calculations
      const avgTonPerTrip = finalCoalTrips > 0 ? finalCoalTonnes / finalCoalTrips : 0;
      
      // Fuel factor = Consume / obCur (or obPlusCoal if coal is parsed).
      // Let's use obCur as the primary divisor, fall back to obPlusCoal
      const fuelFactorValue = obCurVolume > 0 ? totalConsumed / obCurVolume : 0;

      const strippingRatio = coalCurWeight > 0 ? obCurVolume / coalCurWeight : 0;

      return {
        date,
        obCur: obCurVolume,
        coalCur: coalCurWeight,
        obPlusCoal: obPlusCoalTotal,
        fuelFactor: fuelFactorValue,
        avgTonTrip: avgTonPerTrip,
        ratio: strippingRatio,
        hardTrip: finalHardTrips,
        softTrip: finalSoftTrips,
        rhTrip: finalRhTrips,
        nallahTrip: finalNallahTrips,
        coalTrip: finalCoalTrips,
        tonesCoal: finalCoalTonnes,
        totalOBTrips: totalOB,
        totalOBPlusCoalTrips: totalOBPlusCoal,
        dieselPurchase: totalPurchased,
        dieselConsume: totalConsumed,
        hardVol: hardVolume,
        softVol: softVolume,
        rhVol: rhVolume,
        nallahVol: nallahVolume,
      };
    });
  }, [allDates, productionTrips, coalProduction, overburdenRemovals, dieselPurchases, dieselConsumptions]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    return reportRows.filter(row => {
      // Date bounds
      if (startDate && row.date < startDate) return false;
      if (endDate && row.date > endDate) return false;

      // Search match
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const formattedDate = new Date(row.date).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });
        return row.date.includes(query) || formattedDate.includes(query);
      }

      return true;
    });
  }, [reportRows, startDate, endDate, searchQuery]);

  // Overall totals for bottom row
  const grandTotals = useMemo(() => {
    const init = {
      obCur: 0,
      coalCur: 0,
      obPlusCoal: 0,
      hardTrip: 0,
      softTrip: 0,
      rhTrip: 0,
      nallahTrip: 0,
      coalTrip: 0,
      tonesCoal: 0,
      totalOBTrips: 0,
      totalOBPlusCoalTrips: 0,
      dieselPurchase: 0,
      dieselConsume: 0,
      hardVol: 0,
      softVol: 0,
      rhVol: 0,
      nallahVol: 0,
    };

    const sums = filteredRows.reduce((acc, curr) => {
      acc.obCur += curr.obCur;
      acc.coalCur += curr.coalCur;
      acc.obPlusCoal += curr.obPlusCoal;
      acc.hardTrip += curr.hardTrip;
      acc.softTrip += curr.softTrip;
      acc.rhTrip += curr.rhTrip;
      acc.nallahTrip += curr.nallahTrip;
      acc.coalTrip += curr.coalTrip;
      acc.tonesCoal += curr.tonesCoal;
      acc.totalOBTrips += curr.totalOBTrips;
      acc.totalOBPlusCoalTrips += curr.totalOBPlusCoalTrips;
      acc.dieselPurchase += curr.dieselPurchase;
      acc.dieselConsume += curr.dieselConsume;
      acc.hardVol += curr.hardVol;
      acc.softVol += curr.softVol;
      acc.rhVol += curr.rhVol;
      acc.nallahVol += curr.nallahVol;
      return acc;
    }, init);

    // Calculated averages
    const avgFuelFactor = sums.obCur > 0 ? sums.dieselConsume / sums.obCur : 0;
    const avgTonPerTrip = sums.coalTrip > 0 ? sums.tonesCoal / sums.coalTrip : 0;
    const avgRatio = sums.coalCur > 0 ? sums.obCur / sums.coalCur : 0;

    return {
      ...sums,
      fuelFactor: avgFuelFactor,
      avgTonTrip: avgTonPerTrip,
      ratio: avgRatio,
    };
  }, [filteredRows]);

  // Equipment category metadata and priority hierarchy
  // Standard Sequence: Excavator (1) -> Dozer (2) -> Grader (3) -> JCB & Loader (4) -> Drill (5) -> Water Tanker (6) -> Diesel Tanker (7) -> Roller (8) -> Crane (9) -> Tractor (10) -> LMV & Utilities (11) -> DG (12) -> Other (13) -> Tipper & Dumpers (20, LAST)
  const getEquipmentCategoryInfo = (type?: string, equipNo?: string) => {
    const t = (type || '').toLowerCase().trim();
    const n = (equipNo || '').toLowerCase().trim();

    // 1. Drill Machines & Compressors (Priority 5 - Evaluated first to prevent Volvo drills from being misclassified as Excavators)
    if (
      t.includes('drill') || t.includes('compressor') ||
      n.startsWith('dm-') || n.startsWith('dm ') || n.startsWith('dr-') || n.includes('drill') || n.includes('compressor')
    ) {
      return { priority: 5, icon: '⛏️', categoryName: 'DRILL MACHINES & COMPRESSORS', shortName: 'Drill Machine' };
    }

    // 2. Excavators / Shovels / Poclain (Priority 1)
    if (
      (t.includes('excavat') || t.includes('shovel') || t.includes('poclain') ||
      n.startsWith('ex-') || n.startsWith('ex ') || n.startsWith('pc-') || n.startsWith('sh-') ||
      n.includes('zaxis') || n.includes('sany 215') || n.includes('sany 380') || n.includes('sany 480') ||
      n.includes('kobelco') || n.includes('komatsu') || n.includes('volvo 210') || n.includes('volvo 300') ||
      n.includes('volvo 480') || n.includes('hyundai 210') || n.includes('hyundai 380') || n.includes('volvo')) &&
      !n.startsWith('dm-') && !n.includes('drill') && !n.includes('compressor')
    ) {
      return { priority: 1, icon: '🏗️', categoryName: 'EXCAVATORS & SHOVELS', shortName: 'Excavator' };
    }

    // 3. Bull Dozers (Priority 2)
    if (
      t.includes('dozer') ||
      n.startsWith('doz') || n.startsWith('dz-') || n.startsWith('dz ') || n.startsWith('bd-') ||
      n.includes('sem 818') || n.includes('sem 816') || n.includes('d6g') || n.includes('d8r')
    ) {
      return { priority: 2, icon: '🚜', categoryName: 'BULL DOZERS', shortName: 'Dozer' };
    }

    // 4. Motor Graders (Priority 3) - Only Graders (MG-, GR-, Grader), NOT Wheel Loaders even if SDLG!
    if (
      t.includes('grader') ||
      n.startsWith('mg-') || n.startsWith('mg ') || n.startsWith('gr-') || n.startsWith('gr ') ||
      n.includes('motor grader') || (n.includes('grader') && !n.includes('loader'))
    ) {
      return { priority: 3, icon: '🚜', categoryName: 'MOTOR GRADERS', shortName: 'Grader' };
    }

    // 5. JCB & Loaders (Priority 4) - Single unified group for JCB, Wheel Loaders (WL-1, WL-2, WL-3, WL-4), SDLG Loaders, Payloaders!
    if (
      t.includes('jcb') || t.includes('loader') || t.includes('backhoe') ||
      n.startsWith('wl-') || n.startsWith('wl ') || n.startsWith('ld-') || n.startsWith('ld ') ||
      n.includes('jcb') || n.includes('loader') || n.includes('payloader') || n.includes('backhoe')
    ) {
      return { priority: 4, icon: '🚜', categoryName: 'JCB & LOADERS', shortName: 'JCB & Loader' };
    }

    // 6. Water Tankers & Sprinklers (Priority 6)
    if (
      t.includes('water') ||
      n.startsWith('wt-') || n.startsWith('wt ') || n.includes('water tanker') || n.includes('sprinkler')
    ) {
      return { priority: 6, icon: '💧', categoryName: 'WATER TANKERS & SPRINKLERS', shortName: 'Water Tanker' };
    }

    // 7. Diesel Bowsers & Fuel Tankers (Priority 7)
    if (
      t.includes('diesel') || t.includes('bowser') ||
      n.startsWith('db-') || n.startsWith('dt-') || n.includes('bowser') || n.includes('diesel tanker')
    ) {
      return { priority: 7, icon: '⛽', categoryName: 'DIESEL BOWSERS & TANKERS', shortName: 'Diesel Bowser' };
    }

    // 8. Soil Compactors & Rollers (Priority 8)
    if (
      t.includes('roller') || t.includes('compactor') ||
      n.startsWith('rl-') || n.includes('roller') || n.includes('compactor')
    ) {
      return { priority: 8, icon: '🚜', categoryName: 'SOIL COMPACTORS & ROLLERS', shortName: 'Roller' };
    }

    // 9. Cranes & Hydra (Priority 9)
    if (
      t.includes('crane') || t.includes('hydra') ||
      n.includes('crane') || n.includes('hydra')
    ) {
      return { priority: 9, icon: '🏗️', categoryName: 'CRANES & HYDRA', shortName: 'Crane' };
    }

    // 10. Tractors & Trailers (Priority 10)
    if (
      t.includes('tractor') || t.includes('trailer') ||
      n.includes('tractor') || n.includes('trailer')
    ) {
      return { priority: 10, icon: '🚜', categoryName: 'TRACTORS & TRAILERS', shortName: 'Tractor' };
    }

    // 11. Light Motor Vehicles & Utilities (Priority 11) - Bolero, Campers, MH31CQ9699, MH40Y499, Scorpio, LMV
    if (
      t.includes('lmv') || t.includes('utilit') || t.includes('bolero') || t.includes('camper') || t.includes('jeep') || t.includes('car') || t.includes('light') ||
      n.includes('9699') || n.includes('499') || n.includes('bolero') || n.includes('camper') || n.includes('scorpio') || n.includes('jeep') || n.includes('lmv')
    ) {
      return { priority: 11, icon: '🚙', categoryName: 'LIGHT MOTOR VEHICLES (LMV & UTILITIES)', shortName: 'Lmv & Utilities' };
    }

    // 12. DG Sets & Generators (Priority 12)
    if (
      t.includes('dg') || t.includes('generator') ||
      n.startsWith('dg-') || n.includes('generator') || n.includes('dg set')
    ) {
      return { priority: 12, icon: '⚡', categoryName: 'DG SETS & GENERATORS', shortName: 'DG Set' };
    }

    // 13. Other Equipments (Priority 13)
    if (t.includes('other') || t.includes('misc') || t.includes('unspecified')) {
      return { priority: 13, icon: '⚙️', categoryName: 'OTHER EQUIPMENTS', shortName: 'Other' };
    }

    // 20. Tippers & Dumpers (Hyva) - Placed at the very LAST as requested!
    if (
      t.includes('tipper') || t.includes('dumper') || t.includes('hyva') || t.includes('truck') ||
      n.startsWith('door-') || n.startsWith('door ') || n.startsWith('tp-') || n.startsWith('dp-') ||
      n.startsWith('dmp') || n.startsWith('hyva') || n.startsWith('dumper') || n.startsWith('tipper')
    ) {
      return { priority: 20, icon: '🚛', categoryName: 'TIPPERS & DUMPERS (HYVA)', shortName: 'Tipper' };
    }

    // Default fallback
    return { priority: 13, icon: '⚙️', categoryName: 'OTHER EQUIPMENTS', shortName: type || 'Other' };
  };

  // Helper to infer equipment type based on number/prefix
  const inferEquipmentType = (equipmentNo: string): string => {
    return getEquipmentCategoryInfo('', equipmentNo).shortName;
  };

  // Sequential sorting comparator: Sequence by Type first (Excavator -> Dozer -> Grader -> JCB & Loader -> Drill ... -> Tipper LAST)
  const compareEquipmentSequential = (
    a: { equipmentNo: string; type?: string },
    b: { equipmentNo: string; type?: string }
  ): number => {
    const catA = getEquipmentCategoryInfo(a.type, a.equipmentNo);
    const catB = getEquipmentCategoryInfo(b.type, b.equipmentNo);

    if (catA.priority !== catB.priority) {
      return catA.priority - catB.priority;
    }

    return (a.equipmentNo || '').localeCompare(b.equipmentNo || '', undefined, {
      numeric: true,
      sensitivity: 'base'
    });
  };

  // 1. Gather all unique active equipments present across different logs (Sequentially sorted & deduplicated by door/machine match)
  const uniqueEquipments = useMemo(() => {
    const canonicalEquipMap = new Map<string, { equipmentNo: string; type: string }>();

    const addEquip = (rawNo?: string, rawType?: string) => {
      if (!rawNo) return;
      const cleanNo = rawNo.trim();
      if (!cleanNo || cleanNo.toLowerCase() === 'na' || cleanNo === '-' || cleanNo.toLowerCase() === 'unspecified gadi') return;
      const type = rawType || inferEquipmentType(cleanNo);

      // Check if this equipment already exists under an alias
      for (const [key, existing] of canonicalEquipMap.entries()) {
        if (isEquipmentMatch(key, cleanNo)) {
          // If the new name is more descriptive (e.g. contains registration like MH40CD5144), prefer it
          if (cleanNo.length > existing.equipmentNo.length) {
            existing.equipmentNo = cleanNo;
          }
          if (type && type !== 'Other' && (!existing.type || existing.type === 'Other')) {
            existing.type = type;
          }
          return;
        }
      }

      canonicalEquipMap.set(cleanNo, { equipmentNo: cleanNo, type });
    };

    equipmentReadings.forEach(r => addEquip(r.equipmentNo, r.type));
    dieselConsumptions.forEach(c => addEquip(c.equipmentNo, c.equipmentType));
    coalProduction.forEach(cp => addEquip(cp.doorNo, 'Tipper'));
    overburdenRemovals.forEach(ob => addEquip(ob.doorNo, 'Tipper'));

    return Array.from(canonicalEquipMap.values())
      .map(({ equipmentNo, type }) => ({
        equipmentNo,
        type: getEquipmentCategoryInfo(type, equipmentNo).shortName
      }))
      .sort(compareEquipmentSequential);
  }, [equipmentReadings, dieselConsumptions, coalProduction, overburdenRemovals]);

  // Pre-index collections by equipment to convert heavy scans into instant O(1) lookups
  const equipIndex = useMemo(() => {
    const readingsByEquip = new Map<string, EquipmentReading[]>();
    const dieselByEquip = new Map<string, DieselConsumption[]>();
    const coalByEquip = new Map<string, CoalProduction[]>();
    const obByEquip = new Map<string, OverburdenRemoval[]>();

    uniqueEquipments.forEach(({ equipmentNo }) => {
      readingsByEquip.set(equipmentNo, []);
      dieselByEquip.set(equipmentNo, []);
      coalByEquip.set(equipmentNo, []);
      obByEquip.set(equipmentNo, []);
    });

    equipmentReadings.forEach(r => {
      if (!r.equipmentNo) return;
      for (const { equipmentNo } of uniqueEquipments) {
        if (r.equipmentNo.trim().toLowerCase() === equipmentNo.trim().toLowerCase() || isEquipmentMatch(r.equipmentNo, equipmentNo)) {
          readingsByEquip.get(equipmentNo)!.push(r);
          break;
        }
      }
    });

    dieselConsumptions.forEach(c => {
      if (!c.equipmentNo) return;
      for (const { equipmentNo } of uniqueEquipments) {
        if (c.equipmentNo.trim().toLowerCase() === equipmentNo.trim().toLowerCase() || isEquipmentMatch(c.equipmentNo, equipmentNo)) {
          dieselByEquip.get(equipmentNo)!.push(c);
          break;
        }
      }
    });

    coalProduction.forEach(cp => {
      if (!cp.doorNo) return;
      for (const { equipmentNo } of uniqueEquipments) {
        if (cp.doorNo.trim().toLowerCase() === equipmentNo.trim().toLowerCase() || isEquipmentMatch(cp.doorNo, equipmentNo)) {
          coalByEquip.get(equipmentNo)!.push(cp);
          break;
        }
      }
    });

    overburdenRemovals.forEach(ob => {
      if (!ob.doorNo) return;
      for (const { equipmentNo } of uniqueEquipments) {
        if (ob.doorNo.trim().toLowerCase() === equipmentNo.trim().toLowerCase() || isEquipmentMatch(ob.doorNo, equipmentNo)) {
          obByEquip.get(equipmentNo)!.push(ob);
          break;
        }
      }
    });

    // Sort each equipment's readings and diesel logs once
    uniqueEquipments.forEach(({ equipmentNo }) => {
      readingsByEquip.get(equipmentNo)!.sort((a, b) => a.date.localeCompare(b.date));
      dieselByEquip.get(equipmentNo)!.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    });

    return { readingsByEquip, dieselByEquip, coalByEquip, obByEquip };
  }, [uniqueEquipments, equipmentReadings, dieselConsumptions, coalProduction, overburdenRemovals]);

  // 2. Compute performance data of active equipment in the filtered date range
  const equipmentPerformanceData = useMemo(() => {
    return uniqueEquipments.map(({ equipmentNo, type }) => {
      const allReadingsSorted = equipIndex.readingsByEquip.get(equipmentNo) || [];
      const readingsInRange = allReadingsSorted.filter(r => {
        if (startDate && r.date < startDate) return false;
        if (endDate && r.date > endDate) return false;
        return true;
      });

      let hrsRun = 0;
      let kmsRun = 0;
      let initialHrs = 0;
      let finalHrs = 0;
      let initialKms = 0;
      let finalKms = 0;

      if (readingsInRange.length >= 1) {
        const firstIndex = allReadingsSorted.findIndex(r => r.id === readingsInRange[0].id);
        const prevReading = firstIndex > 0 ? allReadingsSorted[firstIndex - 1] : null;

        initialHrs = prevReading ? prevReading.hrs : readingsInRange[0].hrs;
        finalHrs = readingsInRange[readingsInRange.length - 1].hrs;
        hrsRun = finalHrs - initialHrs;

        initialKms = prevReading ? prevReading.kms : readingsInRange[0].kms;
        finalKms = readingsInRange[readingsInRange.length - 1].kms;
        kmsRun = finalKms - initialKms;
        
        if (hrsRun < 0) hrsRun = 0;
        if (kmsRun < 0) kmsRun = 0;
      }

      const allDieselSorted = equipIndex.dieselByEquip.get(equipmentNo) || [];
      const dieselLogsInRange = allDieselSorted.filter(c => {
        if (startDate && c.date < startDate) return false;
        if (endDate && c.date > endDate) return false;
        return true;
      });

      // Fallback: If equipment reading was not entered, calculate run distance/hours from diesel log
      if (readingsInRange.length === 0 && dieselLogsInRange.length > 0) {
        const withHmr = dieselLogsInRange.filter(c => c.hmr && c.hmr > 0);
        const withKmr = dieselLogsInRange.filter(c => c.kmr && c.kmr > 0);

        if (withHmr.length > 0) {
          initialHrs = withHmr[0].hmr || 0;
          finalHrs = withHmr[withHmr.length - 1].hmr || 0;
          hrsRun = Math.min(24 * 31, Math.max(0, finalHrs - initialHrs));
        }
        if (withKmr.length > 0) {
          initialKms = withKmr[0].kmr || 0;
          finalKms = withKmr[withKmr.length - 1].kmr || 0;
          kmsRun = Math.min(1000 * 31, Math.max(0, finalKms - initialKms));
        }
      }

      const totalDieselConsumed = dieselLogsInRange.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

      // Trips completed
      const allCoal = equipIndex.coalByEquip.get(equipmentNo) || [];
      const coalTrips = allCoal.filter(cp => {
        if (startDate && cp.date < startDate) return false;
        if (endDate && cp.date > endDate) return false;
        return true;
      });
      
      const totalCoalTrips = coalTrips.reduce((acc, curr) => acc + (curr.tripCount || 0), 0);
      const totalCoalTonnes = coalTrips.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

      const allOb = equipIndex.obByEquip.get(equipmentNo) || [];
      const obTrips = allOb.filter(ob => {
        if (startDate && ob.date < startDate) return false;
        if (endDate && ob.date > endDate) return false;
        return true;
      });
      
      const totalObTrips = obTrips.reduce((acc, curr) => acc + (curr.tripCount || 0), 0);
      const totalTrips = totalCoalTrips + totalObTrips;

      const fuelEfficiencyLHr = hrsRun > 0 ? totalDieselConsumed / hrsRun : 0;
      const fuelEfficiencyLKm = kmsRun > 0 ? totalDieselConsumed / kmsRun : 0;

      // Estimated Lead
      let estimatedLead = 0;
      if (totalTrips > 0) {
        estimatedLead = ((totalCoalTrips * 2.5) + (totalObTrips * 1.5)) / totalTrips;
      }

      return {
        equipmentNo,
        type,
        hrsRun,
        kmsRun,
        initialHrs,
        finalHrs,
        initialKms,
        finalKms,
        totalCoalTrips,
        totalCoalTonnes,
        totalObTrips,
        totalTrips,
        totalDieselConsumed,
        fuelEfficiencyLHr,
        fuelEfficiencyLKm,
        estimatedLead,
        isActive: readingsInRange.length > 0 || dieselLogsInRange.length > 0 || totalTrips > 0
      };
    }).filter(e => e.isActive);
  }, [uniqueEquipments, equipmentReadings, dieselConsumptions, coalProduction, overburdenRemovals, startDate, endDate]);

  // Grouped Summary Equipment Performance by Sequential Category
  const summaryTypeGroups = useMemo(() => {
    let filtered = equipmentPerformanceData;
    if (equipTypeFilter && equipTypeFilter !== 'ALL') {
      filtered = filtered.filter(item => item.type && item.type.toLowerCase() === equipTypeFilter.toLowerCase());
    }
    if (equipSearchQuery.trim()) {
      const q = equipSearchQuery.trim().toLowerCase();
      filtered = filtered.filter(item => 
        (item.equipmentNo && item.equipmentNo.toLowerCase().includes(q)) ||
        (item.type && item.type.toLowerCase().includes(q))
      );
    }

    const groupsMap = new Map<number, {
      priority: number;
      icon: string;
      categoryName: string;
      shortName: string;
      items: typeof equipmentPerformanceData;
      totalHrsRun: number;
      totalKmsRun: number;
      totalDiesel: number;
      totalCoalTrips: number;
      totalCoalTonnes: number;
      totalObTrips: number;
      totalTrips: number;
      avgEfficiency: number;
    }>();

    filtered.forEach(item => {
      const cat = getEquipmentCategoryInfo(item.type, item.equipmentNo);
      if (!groupsMap.has(cat.priority)) {
        groupsMap.set(cat.priority, {
          priority: cat.priority,
          icon: cat.icon,
          categoryName: cat.categoryName,
          shortName: cat.shortName,
          items: [],
          totalHrsRun: 0,
          totalKmsRun: 0,
          totalDiesel: 0,
          totalCoalTrips: 0,
          totalCoalTonnes: 0,
          totalObTrips: 0,
          totalTrips: 0,
          avgEfficiency: 0
        });
      }
      const tg = groupsMap.get(cat.priority)!;
      tg.items.push(item);
      tg.totalHrsRun += item.hrsRun || 0;
      tg.totalKmsRun += item.kmsRun || 0;
      tg.totalDiesel += item.totalDieselConsumed || 0;
      tg.totalCoalTrips += item.totalCoalTrips || 0;
      tg.totalCoalTonnes += item.totalCoalTonnes || 0;
      tg.totalObTrips += item.totalObTrips || 0;
      tg.totalTrips += item.totalTrips || 0;
    });

    const groups = Array.from(groupsMap.values()).sort((a, b) => a.priority - b.priority);
    groups.forEach(g => {
      g.items.sort(compareEquipmentSequential);
      g.avgEfficiency = g.totalHrsRun > 0 ? g.totalDiesel / g.totalHrsRun : 0;
    });

    return groups;
  }, [equipmentPerformanceData, equipTypeFilter, equipSearchQuery]);

  // 3. Daily detailed performance grid
  const daywiseEquipmentPerformance = useMemo(() => {
    const dates = allDates.filter(d => {
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    });

    const list: any[] = [];

    // For instant date-based lookups per equipment
    const dailyReadingsMap = new Map<string, EquipmentReading[]>();
    const dailyDieselMap = new Map<string, DieselConsumption[]>();
    const dailyCoalMap = new Map<string, CoalProduction[]>();
    const dailyObMap = new Map<string, OverburdenRemoval[]>();

    uniqueEquipments.forEach(({ equipmentNo }) => {
      const readings = equipIndex.readingsByEquip.get(equipmentNo) || [];
      readings.forEach(r => {
        const k = `${r.date}_${equipmentNo}`;
        if (!dailyReadingsMap.has(k)) dailyReadingsMap.set(k, []);
        dailyReadingsMap.get(k)!.push(r);
      });

      const diesel = equipIndex.dieselByEquip.get(equipmentNo) || [];
      diesel.forEach(c => {
        const k = `${c.date}_${equipmentNo}`;
        if (!dailyDieselMap.has(k)) dailyDieselMap.set(k, []);
        dailyDieselMap.get(k)!.push(c);
      });

      const coal = equipIndex.coalByEquip.get(equipmentNo) || [];
      coal.forEach(cp => {
        const k = `${cp.date}_${equipmentNo}`;
        if (!dailyCoalMap.has(k)) dailyCoalMap.set(k, []);
        dailyCoalMap.get(k)!.push(cp);
      });

      const ob = equipIndex.obByEquip.get(equipmentNo) || [];
      ob.forEach(o => {
        const k = `${o.date}_${equipmentNo}`;
        if (!dailyObMap.has(k)) dailyObMap.set(k, []);
        dailyObMap.get(k)!.push(o);
      });
    });

    dates.forEach(date => {
      uniqueEquipments.forEach(({ equipmentNo, type }) => {
        const allSorted = equipIndex.readingsByEquip.get(equipmentNo) || [];
        const dailyReadings = dailyReadingsMap.get(`${date}_${equipmentNo}`) || [];

        let hrsRun = 0;
        let kmsRun = 0;
        let opHrs: number | null = null;
        let cloHrs: number | null = null;
        let opKms: number | null = null;
        let cloKms: number | null = null;

        if (dailyReadings.length > 0) {
          const currentReading = dailyReadings[dailyReadings.length - 1];
          const idx = allSorted.findIndex(r => r.id === currentReading.id);

          cloHrs = currentReading.hrs ?? 0;
          cloKms = currentReading.kms ?? 0;

          if (idx > 0) {
            const prevReading = allSorted[idx - 1];
            opHrs = prevReading.hrs ?? 0;
            opKms = prevReading.kms ?? 0;

            if (currentReading.isMeterReset) {
              hrsRun = currentReading.manualHrs !== undefined ? currentReading.manualHrs : (cloHrs ?? 0);
              kmsRun = currentReading.manualKms !== undefined ? currentReading.manualKms : (cloKms ?? 0);
            } else {
              hrsRun = Math.max(0, (cloHrs ?? 0) - (opHrs ?? 0));
              kmsRun = Math.max(0, (cloKms ?? 0) - (opKms ?? 0));
            }
          } else {
            opHrs = currentReading.hrs ?? 0;
            opKms = currentReading.kms ?? 0;
            hrsRun = currentReading.manualHrs || 0;
            kmsRun = currentReading.manualKms || 0;
          }
        }

        const equipDieselAll = equipIndex.dieselByEquip.get(equipmentNo) || [];
        const dailyDiesel = dailyDieselMap.get(`${date}_${equipmentNo}`) || [];
        const dieselConsumed = dailyDiesel.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

        if (dailyReadings.length === 0 && dailyDiesel.length > 0) {
          const withHmr = dailyDiesel.filter(c => c.hmr && c.hmr > 0);
          const withKmr = dailyDiesel.filter(c => c.kmr && c.kmr > 0);

          if (withHmr.length > 0) {
            cloHrs = withHmr[withHmr.length - 1].hmr ?? null;
            const prevDieselHmr = equipDieselAll.filter(c => c.date < date && c.hmr && c.hmr > 0);
            opHrs = prevDieselHmr.length > 0 ? prevDieselHmr[prevDieselHmr.length - 1].hmr ?? null : withHmr[0].hmr ?? null;
            if (opHrs !== null && cloHrs !== null && cloHrs >= opHrs) {
              hrsRun = Math.min(24, Math.max(0, cloHrs - opHrs));
            }
          }

          if (withKmr.length > 0) {
            cloKms = withKmr[withKmr.length - 1].kmr ?? null;
            const prevDieselKm = equipDieselAll.filter(c => c.date < date && c.kmr && c.kmr > 0);
            opKms = prevDieselKm.length > 0 ? prevDieselKm[prevDieselKm.length - 1].kmr ?? null : withKmr[0].kmr ?? null;
            if (opKms !== null && cloKms !== null && cloKms >= opKms) {
              kmsRun = Math.min(1000, Math.max(0, cloKms - opKms));
            }
          }
        }

        const dailyCoal = dailyCoalMap.get(`${date}_${equipmentNo}`) || [];
        const coalT = dailyCoal.reduce((acc, curr) => acc + (curr.tripCount || 0), 0);
        const tonnes = dailyCoal.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

        const dailyOb = dailyObMap.get(`${date}_${equipmentNo}`) || [];
        const obT = dailyOb.reduce((acc, curr) => acc + (curr.tripCount || 0), 0);

        const totalTrips = coalT + obT;

        if (hrsRun > 0 || kmsRun > 0 || dieselConsumed > 0 || totalTrips > 0 || (opHrs !== null && opHrs > 0) || (cloHrs !== null && cloHrs > 0) || (opKms !== null && opKms > 0) || (cloKms !== null && cloKms > 0)) {
          list.push({
            date,
            equipmentNo,
            type,
            opHrs,
            cloHrs,
            hrsRun,
            opKms,
            cloKms,
            kmsRun,
            dieselConsumed,
            coalT,
            tonnes,
            obT,
            totalTrips,
            efficiency: hrsRun > 0 ? dieselConsumed / hrsRun : 0
          });
        }
      });
    });

    return list;
  }, [allDates, uniqueEquipments, equipIndex, startDate, endDate]);

  // 4. Monthly detailed performance aggregation
  const monthwiseEquipmentPerformance = useMemo(() => {
    const monthsMap = new Map<string, any[]>();

    daywiseEquipmentPerformance.forEach(row => {
      const month = row.date.substring(0, 7); // YYYY-MM
      if (!monthsMap.has(month)) {
        monthsMap.set(month, []);
      }
      monthsMap.get(month)!.push(row);
    });

    const list: any[] = [];

    monthsMap.forEach((rows, month) => {
      const equipMap = new Map<string, any>();
      const sortedRows = [...rows].sort((a, b) => a.date.localeCompare(b.date));

      sortedRows.forEach(r => {
        if (!equipMap.has(r.equipmentNo)) {
          equipMap.set(r.equipmentNo, {
            month,
            equipmentNo: r.equipmentNo,
            type: r.type,
            initialHrs: r.opHrs,
            finalHrs: r.cloHrs,
            hrsRun: 0,
            initialKms: r.opKms,
            finalKms: r.cloKms,
            kmsRun: 0,
            dieselConsumed: 0,
            coalT: 0,
            tonnes: 0,
            obT: 0,
            totalTrips: 0
          });
        }

        const accum = equipMap.get(r.equipmentNo)!;
        if (accum.initialHrs === null && r.opHrs !== null && r.opHrs !== undefined) {
          accum.initialHrs = r.opHrs;
        }
        if (r.cloHrs !== null && r.cloHrs !== undefined) {
          accum.finalHrs = r.cloHrs;
        }
        if (accum.initialKms === null && r.opKms !== null && r.opKms !== undefined) {
          accum.initialKms = r.opKms;
        }
        if (r.cloKms !== null && r.cloKms !== undefined) {
          accum.finalKms = r.cloKms;
        }

        accum.hrsRun += r.hrsRun;
        accum.kmsRun += r.kmsRun;
        accum.dieselConsumed += r.dieselConsumed;
        accum.coalT += r.coalT;
        accum.tonnes += r.tonnes;
        accum.obT += r.obT;
        accum.totalTrips += r.totalTrips;
      });

      equipMap.forEach(accum => {
        accum.efficiency = accum.hrsRun > 0 ? accum.dieselConsumed / accum.hrsRun : 0;
        list.push(accum);
      });
    });

    return list.sort((a, b) => b.month.localeCompare(a.month));
  }, [daywiseEquipmentPerformance]);

  // Unique available equipment types (sorted in standard sequential mining priority)
  const availableEquipTypes = useMemo(() => {
    const types = new Set<string>();
    uniqueEquipments.forEach(e => {
      if (e.type) types.add(e.type);
    });
    const sortedTypes = Array.from(types).sort((a, b) => {
      const pA = getEquipmentCategoryInfo(a).priority;
      const pB = getEquipmentCategoryInfo(b).priority;
      if (pA !== pB) return pA - pB;
      return a.localeCompare(b);
    });
    return ['ALL', ...sortedTypes];
  }, [uniqueEquipments]);

  // Preset Date Helper
  const handleSetPresetRange = (preset: 'today' | 'yesterday' | '7days' | '15days' | 'this_month' | 'last_month' | 'all') => {
    const today = new Date();
    const formatYMD = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    
    if (preset === 'today') {
      const dStr = formatYMD(today);
      setStartDate(dStr);
      setEndDate(dStr);
    } else if (preset === 'yesterday') {
      const yest = new Date(today);
      yest.setDate(today.getDate() - 1);
      const dStr = formatYMD(yest);
      setStartDate(dStr);
      setEndDate(dStr);
    } else if (preset === '7days') {
      const start = new Date(today);
      start.setDate(today.getDate() - 6);
      setStartDate(formatYMD(start));
      setEndDate(formatYMD(today));
    } else if (preset === '15days') {
      const start = new Date(today);
      start.setDate(today.getDate() - 14);
      setStartDate(formatYMD(start));
      setEndDate(formatYMD(today));
    } else if (preset === 'this_month') {
      const y = today.getFullYear();
      const m = String(today.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(y, today.getMonth() + 1, 0).getDate();
      setStartDate(`${y}-${m}-01`);
      setEndDate(`${y}-${m}-${String(lastDay).padStart(2, '0')}`);
    } else if (preset === 'last_month') {
      const firstOfThisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastOfLastMonth = new Date(firstOfThisMonth.getTime() - 86400000);
      const y = lastOfLastMonth.getFullYear();
      const m = String(lastOfLastMonth.getMonth() + 1).padStart(2, '0');
      const lastDay = lastOfLastMonth.getDate();
      setStartDate(`${y}-${m}-01`);
      setEndDate(`${y}-${m}-${String(lastDay).padStart(2, '0')}`);
    } else if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    }
  };

  // 5. Date-Grouped Detailed Performance (for Date-wise Breakdown List with Sequential Categorization)
  const dateGroupedEquipmentPerformance = useMemo(() => {
    let filtered = daywiseEquipmentPerformance;
    if (equipTypeFilter && equipTypeFilter !== 'ALL') {
      filtered = filtered.filter(item => item.type && item.type.toLowerCase() === equipTypeFilter.toLowerCase());
    }
    if (equipSearchQuery.trim()) {
      const q = equipSearchQuery.trim().toLowerCase();
      filtered = filtered.filter(item => 
        (item.equipmentNo && item.equipmentNo.toLowerCase().includes(q)) ||
        (item.type && item.type.toLowerCase().includes(q))
      );
    }

    const groupsMap = new Map<string, any[]>();
    filtered.forEach(row => {
      if (!groupsMap.has(row.date)) {
        groupsMap.set(row.date, []);
      }
      groupsMap.get(row.date)!.push(row);
    });

    const sortedDateKeys = Array.from(groupsMap.keys()).sort((a, b) => {
      return equipDateSortOrder === 'asc' ? a.localeCompare(b) : b.localeCompare(a);
    });

    return sortedDateKeys.map(date => {
      const items = groupsMap.get(date) || [];
      // Sort strictly sequentially: Excavators first, then Dozers, Graders, Tippers, Loaders, JCB, Drills, Tankers...
      items.sort(compareEquipmentSequential);

      const totalHrsRun = items.reduce((sum, r) => sum + (r.hrsRun || 0), 0);
      const totalKmsRun = items.reduce((sum, r) => sum + (r.kmsRun || 0), 0);
      const totalDiesel = items.reduce((sum, r) => sum + (r.dieselConsumed || 0), 0);
      const totalCoalTrips = items.reduce((sum, r) => sum + (r.coalT || 0), 0);
      const totalCoalTonnes = items.reduce((sum, r) => sum + (r.tonnes || 0), 0);
      const totalObTrips = items.reduce((sum, r) => sum + (r.obT || 0), 0);
      const totalTrips = items.reduce((sum, r) => sum + (r.totalTrips || 0), 0);
      const avgEfficiency = totalHrsRun > 0 ? totalDiesel / totalHrsRun : 0;

      // Group machines by their machine category for neat, structured display
      const typeGroupsMap = new Map<number, {
        priority: number;
        icon: string;
        categoryName: string;
        shortName: string;
        items: any[];
        totalHrsRun: number;
        totalKmsRun: number;
        totalDiesel: number;
        totalCoalTrips: number;
        totalCoalTonnes: number;
        totalObTrips: number;
        totalTrips: number;
        avgEfficiency: number;
      }>();

      items.forEach(item => {
        const cat = getEquipmentCategoryInfo(item.type, item.equipmentNo);
        if (!typeGroupsMap.has(cat.priority)) {
          typeGroupsMap.set(cat.priority, {
            priority: cat.priority,
            icon: cat.icon,
            categoryName: cat.categoryName,
            shortName: cat.shortName,
            items: [],
            totalHrsRun: 0,
            totalKmsRun: 0,
            totalDiesel: 0,
            totalCoalTrips: 0,
            totalCoalTonnes: 0,
            totalObTrips: 0,
            totalTrips: 0,
            avgEfficiency: 0
          });
        }
        const tg = typeGroupsMap.get(cat.priority)!;
        tg.items.push(item);
        tg.totalHrsRun += item.hrsRun || 0;
        tg.totalKmsRun += item.kmsRun || 0;
        tg.totalDiesel += item.dieselConsumed || 0;
        tg.totalCoalTrips += item.coalT || 0;
        tg.totalCoalTonnes += item.tonnes || 0;
        tg.totalObTrips += item.obT || 0;
        tg.totalTrips += item.totalTrips || 0;
      });

      const typeGroups = Array.from(typeGroupsMap.values()).sort((a, b) => a.priority - b.priority);
      typeGroups.forEach(tg => {
        tg.items.sort(compareEquipmentSequential);
        tg.avgEfficiency = tg.totalHrsRun > 0 ? tg.totalDiesel / tg.totalHrsRun : 0;
      });

      return {
        date,
        items,
        typeGroups,
        totalHrsRun,
        totalKmsRun,
        totalDiesel,
        totalCoalTrips,
        totalCoalTonnes,
        totalObTrips,
        totalTrips,
        avgEfficiency
      };
    });
  }, [daywiseEquipmentPerformance, equipTypeFilter, equipSearchQuery, equipDateSortOrder]);

  const dateGroupedGrandTotals = useMemo(() => {
    const allItems = dateGroupedEquipmentPerformance.flatMap(g => g.items);
    const totalHrsRun = allItems.reduce((sum, r) => sum + (r.hrsRun || 0), 0);
    const totalKmsRun = allItems.reduce((sum, r) => sum + (r.kmsRun || 0), 0);
    const totalDiesel = allItems.reduce((sum, r) => sum + (r.dieselConsumed || 0), 0);
    const totalCoalTrips = allItems.reduce((sum, r) => sum + (r.coalT || 0), 0);
    const totalCoalTonnes = allItems.reduce((sum, r) => sum + (r.tonnes || 0), 0);
    const totalObTrips = allItems.reduce((sum, r) => sum + (r.obT || 0), 0);
    const totalTrips = allItems.reduce((sum, r) => sum + (r.totalTrips || 0), 0);
    const avgEfficiency = totalHrsRun > 0 ? totalDiesel / totalHrsRun : 0;

    return {
      totalDays: dateGroupedEquipmentPerformance.length,
      totalEntries: allItems.length,
      totalHrsRun,
      totalKmsRun,
      totalDiesel,
      totalCoalTrips,
      totalCoalTonnes,
      totalObTrips,
      totalTrips,
      avgEfficiency
    };
  }, [dateGroupedEquipmentPerformance]);

  // Diesel Purchases Analytics & Calculations
  const dieselAnalyticsData = useMemo(() => {
    // 1. Filtered raw purchases
    const filtered = dieselPurchases.filter(p => {
      // Date filter
      if (dieselDateMode === 'single') {
        if (singleDate && p.date !== singleDate) return false;
      } else {
        if (startDate && p.date < startDate) return false;
        if (endDate && p.date > endDate) return false;
      }

      // Supplier filter
      if (selectedSupplier && p.vendor !== selectedSupplier) return false;
      
      // Search query filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const vendorMatch = p.vendor?.toLowerCase().includes(query);
        const slipMatch = p.slipNumber?.toLowerCase().includes(query);
        const vehicleMatch = p.vehicleNo?.toLowerCase().includes(query);
        const remarksMatch = p.remarks?.toLowerCase().includes(query);
        if (!vendorMatch && !slipMatch && !vehicleMatch && !remarksMatch) return false;
      }
      return true;
    });

    // 2. Summary stats
    const totalLiters = filtered.reduce((sum, p) => sum + (p.quantity || 0), 0);
    const totalCost = filtered.reduce((sum, p) => sum + (p.totalAmount || ((p.quantity || 0) * (p.rate || 0))), 0);
    const averageRate = totalLiters > 0 ? totalCost / totalLiters : 0;
    const totalRefills = filtered.length;

    // 3. Supplier-wise breakdown
    const supplierMap = new Map<string, {
      vendor: string;
      liters: number;
      cost: number;
      refills: number;
    }>();

    filtered.forEach(p => {
      const vendorName = p.vendor || 'Unknown Vendor';
      if (!supplierMap.has(vendorName)) {
        supplierMap.set(vendorName, {
          vendor: vendorName,
          liters: 0,
          cost: 0,
          refills: 0
        });
      }
      const data = supplierMap.get(vendorName)!;
      data.liters += (p.quantity || 0);
      data.cost += (p.totalAmount || ((p.quantity || 0) * (p.rate || 0)));
      data.refills += 1;
    });

    const suppliersList = Array.from(supplierMap.values()).map(s => {
      return {
        ...s,
        avgRate: s.liters > 0 ? s.cost / s.liters : 0,
        percentage: totalLiters > 0 ? (s.liters / totalLiters) * 100 : 0
      };
    }).sort((a, b) => b.liters - a.liters); // Highest volume first

    // 4. Month-wise breakdown
    const monthlyMap = new Map<string, {
      month: string;
      liters: number;
      cost: number;
      refills: number;
      suppliers: { [vendor: string]: number };
    }>();

    filtered.forEach(p => {
      const monthStr = p.date.substring(0, 7); // YYYY-MM
      if (!monthlyMap.has(monthStr)) {
        monthlyMap.set(monthStr, {
          month: monthStr,
          liters: 0,
          cost: 0,
          refills: 0,
          suppliers: {}
        });
      }
      const data = monthlyMap.get(monthStr)!;
      data.liters += (p.quantity || 0);
      data.cost += (p.totalAmount || ((p.quantity || 0) * (p.rate || 0)));
      data.refills += 1;
      
      const vendorName = p.vendor || 'Unknown Vendor';
      data.suppliers[vendorName] = (data.suppliers[vendorName] || 0) + (p.quantity || 0);
    });

    const monthlyList = Array.from(monthlyMap.values()).map(m => {
      // Find top supplier for this month
      let topSupplier = 'N/A';
      let maxLiters = -1;
      Object.entries(m.suppliers).forEach(([vendor, qty]) => {
        if (qty > maxLiters) {
          maxLiters = qty;
          topSupplier = vendor;
        }
      });

      return {
        month: m.month,
        liters: m.liters,
        cost: m.cost,
        refills: m.refills,
        avgRate: m.liters > 0 ? m.cost / m.liters : 0,
        topSupplier
      };
    }).sort((a, b) => b.month.localeCompare(a.month)); // Latest month first

    return {
      filtered,
      totalLiters,
      totalCost,
      averageRate,
      totalRefills,
      suppliersList,
      monthlyList
    };
  }, [dieselPurchases, startDate, endDate, searchQuery, selectedSupplier, dieselDateMode, singleDate]);

  const filteredConsumedLiters = useMemo(() => {
    return dieselConsumptions.filter(c => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        if (!c.date.includes(query) && !c.equipmentNo?.toLowerCase().includes(query)) return false;
      }
      if (dieselDateMode === 'single') {
        if (singleDate && c.date !== singleDate) return false;
      } else {
        if (startDate && c.date < startDate) return false;
        if (endDate && c.date > endDate) return false;
      }
      return true;
    }).reduce((sum, c) => sum + (c.quantity || 0), 0);
  }, [dieselConsumptions, dieselDateMode, singleDate, startDate, endDate, searchQuery]);

  const netDieselBalanceChange = dieselAnalyticsData.totalLiters - filteredConsumedLiters;
  const uniqueSuppliers = useMemo(() => {
    const suppliers = new Set<string>();
    dieselPurchases.forEach(p => {
      if (p.vendor) suppliers.add(p.vendor);
    });
    return Array.from(suppliers).sort();
  }, [dieselPurchases]);

  // Unique purchase dates for quick daywise single check selector
  const uniquePurchaseDates = useMemo(() => {
    const dates = new Set<string>();
    dieselPurchases.forEach(p => {
      if (p.date) dates.add(p.date);
    });
    return Array.from(dates).sort((a, b) => b.localeCompare(a)); // Latest first
  }, [dieselPurchases]);

  // Quick Date presets
  const handlePresetFilter = (days: number) => {
    const today = new Date();
    const end = today.toISOString().split('T')[0];
    
    const startObj = new Date();
    startObj.setDate(today.getDate() - days);
    const start = startObj.toISOString().split('T')[0];

    setStartDate(start);
    setEndDate(end);
  };

  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setSearchQuery('');
    setSelectedSupplier('');
    setSingleDate('');
    setDieselDateMode('range');
  };

  // Helper to trigger clean CSV download with UTF-8 BOM (\uFEFF)
  const downloadCSVFile = (csvContent: string, fileName: string) => {
    // UTF-8 BOM ensures Microsoft Excel displays Hindi text and rupee symbols cleanly without â‚¹ distortion
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Helper to format cells and protect long numeric IDs (slip numbers) from scientific notation 3E+09 in Excel
  const formatCellForCSV = (val: any, preserveNumericText = false): string => {
    if (val === null || val === undefined) return '';
    const str = String(val).trim();
    if (preserveNumericText && /^\d{7,}$/.test(str)) {
      // Wrap in ="..." formula so Excel displays large integer (e.g. 3000015387) as exact text without scientific notation 3E+09
      return `="${str}"`;
    }
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  // Comprehensive Multi-Section Diesel Purchase & Supplier Exporter
  const handleExportDieselCSV = (mode: 'complete' | 'daywise' | 'supplier' | 'monthly' = 'complete') => {
    const todayStr = new Date().toISOString().split('T')[0];
    const lines: string[] = [];

    if (mode === 'supplier') {
      lines.push('MINE MANAGEMENT SYSTEM - DIESEL SUPPLIER SUMMARY REPORT');
      lines.push(`Exported On,${new Date().toLocaleString('en-IN')}`);
      lines.push('');
      lines.push('Supplier / Vendor,Total Liters (L),Share (%),Avg Rate (₹/L),Total Amount (₹),Bills Count');
      dieselAnalyticsData.suppliersList.forEach(s => {
        lines.push([
          formatCellForCSV(s.vendor),
          s.liters,
          `${s.percentage.toFixed(1)}%`,
          s.avgRate.toFixed(2),
          s.cost.toFixed(2),
          s.refills
        ].join(','));
      });
      lines.push([
        'TOTAL',
        dieselAnalyticsData.totalLiters,
        '100.0%',
        dieselAnalyticsData.averageRate.toFixed(2),
        dieselAnalyticsData.totalCost.toFixed(2),
        dieselAnalyticsData.totalRefills
      ].join(','));

      downloadCSVFile(lines.join('\r\n'), `MineMS_Diesel_Supplier_Summary_${todayStr}.csv`);
      return;
    }

    if (mode === 'monthly') {
      lines.push('MINE MANAGEMENT SYSTEM - DIESEL MONTH-WISE PURCHASES REPORT');
      lines.push(`Exported On,${new Date().toLocaleString('en-IN')}`);
      lines.push('');
      lines.push('Month,Volume (Liters),Total Expense (₹),Avg Rate (₹/L),Major Supplier,Bills Count');
      dieselAnalyticsData.monthlyList.forEach(m => {
        const monthName = new Date(m.month + '-02').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        lines.push([
          formatCellForCSV(monthName),
          m.liters,
          m.cost.toFixed(2),
          m.avgRate.toFixed(2),
          formatCellForCSV(m.topSupplier),
          m.refills
        ].join(','));
      });
      lines.push([
        'TOTAL',
        dieselAnalyticsData.totalLiters,
        dieselAnalyticsData.totalCost.toFixed(2),
        dieselAnalyticsData.averageRate.toFixed(2),
        '-',
        dieselAnalyticsData.totalRefills
      ].join(','));

      downloadCSVFile(lines.join('\r\n'), `MineMS_Diesel_Monthwise_Report_${todayStr}.csv`);
      return;
    }

    if (mode === 'daywise') {
      lines.push('MINE MANAGEMENT SYSTEM - DIESEL DAY-WISE REFILL TRANSACTIONS LEDGER');
      lines.push(`Exported On,${new Date().toLocaleString('en-IN')}`);
      lines.push('');
      lines.push('S.No,Date,Slip / Bill No,Supplier / Vendor,Quantity (Liters),Rate (₹/L),Total Amount (₹),Bowser / Vehicle No,Remarks');
      dieselAnalyticsData.filtered.forEach((p, idx) => {
        const amt = p.totalAmount || ((p.quantity || 0) * (p.rate || 0));
        lines.push([
          idx + 1,
          p.date,
          formatCellForCSV(p.slipNumber || '-', true),
          formatCellForCSV(p.vendor || 'Unknown Vendor'),
          p.quantity || 0,
          p.rate ? p.rate.toFixed(2) : '0.00',
          amt.toFixed(2),
          formatCellForCSV(p.vehicleNo || '-', true),
          formatCellForCSV(p.remarks || '')
        ].join(','));
      });
      lines.push([
        'TOTAL',
        '-',
        `${dieselAnalyticsData.filtered.length} Bills`,
        `${dieselAnalyticsData.suppliersList.length} Suppliers`,
        dieselAnalyticsData.totalLiters,
        dieselAnalyticsData.averageRate.toFixed(2),
        dieselAnalyticsData.totalCost.toFixed(2),
        '-',
        '-'
      ].join(','));

      downloadCSVFile(lines.join('\r\n'), `MineMS_Diesel_Daywise_Ledger_${todayStr}.csv`);
      return;
    }

    // Default: 'complete' (ALL 4 SECTIONS / VIEWS COMBINED)
    lines.push('====================================================================================================');
    lines.push('MINE MANAGEMENT SYSTEM - COMPREHENSIVE DIESEL PURCHASE & SUPPLIER REPORT (सम्पूर्ण रिपोर्ट)');
    lines.push('====================================================================================================');
    lines.push(`Report Generated On,${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
    const filterDesc = [
      selectedSupplier ? `Supplier: ${selectedSupplier}` : 'All Suppliers',
      dieselDateMode === 'single' && singleDate ? `Single Date: ${singleDate}` : (startDate || endDate ? `Date Range: ${startDate || 'Start'} to ${endDate || 'End'}` : 'All Time History'),
      searchQuery ? `Search: "${searchQuery}"` : null
    ].filter(Boolean).join(' | ');
    lines.push(`Filter Parameters,${formatCellForCSV(filterDesc)}`);
    lines.push('');

    // Section 1: Executive Inventory & Sourcing Summary
    lines.push('----------------------------------------------------------------------------------------------------');
    lines.push('1. EXECUTIVE INVENTORY & SOURCING SUMMARY (मुख्य इन्वेंट्री एवं खरीद सारांश)');
    lines.push('----------------------------------------------------------------------------------------------------');
    lines.push('Metric,Value,Unit / Notes');
    lines.push(`Diesel Sourced (खरीद),${dieselAnalyticsData.totalLiters},Liters (Total Inflow)`);
    lines.push(`Diesel Consumed (खपत),${filteredConsumedLiters},Liters (Operational Outflow)`);
    lines.push(`Net Stock Difference (स्टॉक अंतर / वेरियंस),${netDieselBalanceChange},Liters (Sourced - Consumed)`);
    lines.push(`Total Purchase Expenditure (कुल राशि),${dieselAnalyticsData.totalCost.toFixed(2)},₹`);
    lines.push(`Weighted Average Fuel Rate (औसत दर),${dieselAnalyticsData.averageRate.toFixed(2)},₹/L`);
    lines.push(`Total Invoices / Refill Bills (कुल बिल),${dieselAnalyticsData.totalRefills},Bills`);
    lines.push(`Active Suppliers (सप्लायर्स संख्या),${dieselAnalyticsData.suppliersList.length},Suppliers`);
    lines.push('');

    // Section 2: Supplier Volume Distribution & Summary Table
    lines.push('----------------------------------------------------------------------------------------------------');
    lines.push('2. SUPPLIER VOLUME DISTRIBUTION & SUMMARY (विक्रेता विश्लेषण एवं सारांश सूची)');
    lines.push('----------------------------------------------------------------------------------------------------');
    lines.push('Supplier / Vendor,Volume (Liters),Share (%),Avg Rate (₹/L),Total Amount (₹),Bills Count');
    dieselAnalyticsData.suppliersList.forEach(s => {
      lines.push([
        formatCellForCSV(s.vendor),
        s.liters,
        `${s.percentage.toFixed(1)}%`,
        s.avgRate.toFixed(2),
        s.cost.toFixed(2),
        s.refills
      ].join(','));
    });
    lines.push([
      'TOTAL SUPPLIER SUMMARY',
      dieselAnalyticsData.totalLiters,
      '100.0%',
      dieselAnalyticsData.averageRate.toFixed(2),
      dieselAnalyticsData.totalCost.toFixed(2),
      dieselAnalyticsData.totalRefills
    ].join(','));
    lines.push('');

    // Section 3: Month-wise Purchases Table
    lines.push('----------------------------------------------------------------------------------------------------');
    lines.push('3. MONTH-WISE PURCHASES SUMMARY (मासिक खरीद रिपोर्ट)');
    lines.push('----------------------------------------------------------------------------------------------------');
    lines.push('Month,Volume (Liters),Total Expense (₹),Avg Rate (₹/L),Major Supplier,Bills Count');
    dieselAnalyticsData.monthlyList.forEach(m => {
      const monthName = new Date(m.month + '-02').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      lines.push([
        formatCellForCSV(monthName),
        m.liters,
        m.cost.toFixed(2),
        m.avgRate.toFixed(2),
        formatCellForCSV(m.topSupplier),
        m.refills
      ].join(','));
    });
    lines.push([
      'TOTAL MONTHLY PURCHASES',
      dieselAnalyticsData.totalLiters,
      dieselAnalyticsData.totalCost.toFixed(2),
      dieselAnalyticsData.averageRate.toFixed(2),
      '-',
      dieselAnalyticsData.totalRefills
    ].join(','));
    lines.push('');

    // Section 4: Day-wise Refill Details Table
    lines.push('----------------------------------------------------------------------------------------------------');
    lines.push('4. DAY-WISE DETAILED REFILL & PURCHASE LEDGER (दैनिक खरीद सूची एवं चालान विवरण)');
    lines.push('----------------------------------------------------------------------------------------------------');
    lines.push('S.No,Date,Slip / Bill No,Supplier / Vendor,Quantity (Liters),Rate (₹/L),Total Amount (₹),Bowser / Vehicle No,Remarks');
    dieselAnalyticsData.filtered.forEach((p, idx) => {
      const amt = p.totalAmount || ((p.quantity || 0) * (p.rate || 0));
      lines.push([
        idx + 1,
        p.date,
        formatCellForCSV(p.slipNumber || '-', true),
        formatCellForCSV(p.vendor || 'Unknown Vendor'),
        p.quantity || 0,
        p.rate ? p.rate.toFixed(2) : '0.00',
        amt.toFixed(2),
        formatCellForCSV(p.vehicleNo || '-', true),
        formatCellForCSV(p.remarks || '')
      ].join(','));
    });
    lines.push([
      'GRAND TOTAL',
      '-',
      `${dieselAnalyticsData.filtered.length} Bills`,
      `${dieselAnalyticsData.suppliersList.length} Suppliers`,
      dieselAnalyticsData.totalLiters,
      dieselAnalyticsData.averageRate.toFixed(2),
      dieselAnalyticsData.totalCost.toFixed(2),
      '-',
      '-'
    ].join(','));

    downloadCSVFile(lines.join('\r\n'), `MineMS_Diesel_Comprehensive_Report_${todayStr}.csv`);
  };

  // Main Export to CSV handler
  const handleExportCSV = () => {
    if (activeSubTab === 'production') {
      const headers = [
        'Date', 'OB Cur (m3)', 'Coal Cur (T)', 'OB+Coal', 'Fuel Factor (L/m3)', 'Avg Ton/Trip', 'Ratio',
        'Hard Trips', 'Soft Trips', 'RH Trips', 'Nallah Trips', 'Coal Trips', 'Coal Tonnes',
        'Total OB Trips', 'Total Trips', 'Diesel Purchase', 'Diesel Consume',
        'Hard Vol', 'Soft Vol', 'RH Vol', 'Nallah Vol'
      ];

      const rows = filteredRows.map(r => [
        r.date, r.obCur, r.coalCur, r.obPlusCoal, r.fuelFactor.toFixed(2), r.avgTonTrip.toFixed(2), r.ratio.toFixed(2),
        r.hardTrip, r.softTrip, r.rhTrip, r.nallahTrip, r.coalTrip, r.tonesCoal,
        r.totalOBTrips, r.totalOBPlusCoalTrips, r.dieselPurchase, r.dieselConsume,
        r.hardVol, r.softVol, r.rhVol, r.nallahVol
      ]);

      // Totals row
      rows.push([
        'Total', grandTotals.obCur, grandTotals.coalCur, grandTotals.obPlusCoal, grandTotals.fuelFactor.toFixed(2), grandTotals.avgTonTrip.toFixed(2), grandTotals.ratio.toFixed(2),
        grandTotals.hardTrip, grandTotals.softTrip, grandTotals.rhTrip, grandTotals.nallahTrip, grandTotals.coalTrip, grandTotals.tonesCoal,
        grandTotals.totalOBTrips, grandTotals.totalOBPlusCoalTrips, grandTotals.dieselPurchase, grandTotals.dieselConsume,
        grandTotals.hardVol, grandTotals.softVol, grandTotals.rhVol, grandTotals.nallahVol
      ]);

      const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\r\n');
      downloadCSVFile(csvContent, `MineMS_Daily_Production_Report_${new Date().toISOString().split('T')[0]}.csv`);
    } else if (activeSubTab === 'diesel') {
      handleExportDieselCSV('complete');
    } else {
      // Equipment report export
      let headers: string[] = [];
      let rows: any[][] = [];
      let filename = '';

      if (equipmentReportType === 'summary') {
        headers = ['Equipment No', 'Type', 'Initial Hrs', 'Final Hrs', 'Hrs Run', 'Initial KMs', 'Final KMs', 'KMs Run', 'Trips (Coal)', 'Coal Tonnes', 'Trips (OB)', 'Total Trips', 'Lead KM (Est)', 'Diesel Consumed (L)', 'L/Hr (Efficiency)', 'L/KM (Efficiency)'];
        rows = equipmentPerformanceData.map(e => [
          e.equipmentNo, e.type, e.initialHrs, e.finalHrs, e.hrsRun, e.initialKms, e.finalKms, e.kmsRun, e.totalCoalTrips, e.totalCoalTonnes, e.totalObTrips, e.totalTrips, e.estimatedLead.toFixed(2), e.totalDieselConsumed, e.fuelEfficiencyLHr.toFixed(2), e.fuelEfficiencyLKm.toFixed(2)
        ]);
        filename = 'Equipment_Performance_Summary';
      } else if (equipmentReportType === 'daily_breakdown') {
        headers = ['Date', 'Day', 'Equipment No', 'Type', 'Op HMR', 'Clo HMR', 'Hrs Worked', 'Op KM', 'Clo KM', 'KMs Run', 'Diesel Consumed (L)', 'Coal Trips', 'Coal Tonnes', 'OB Trips', 'Total Trips', 'Efficiency (L/Hr)'];
        rows = [];
        dateGroupedEquipmentPerformance.forEach(group => {
          const dayName = new Date(group.date).toLocaleDateString('en-IN', { weekday: 'short' });
          group.items.forEach(e => {
            rows.push([
              e.date, dayName, e.equipmentNo, e.type, e.opHrs ?? '-', e.cloHrs ?? '-', e.hrsRun, e.opKms ?? '-', e.cloKms ?? '-', e.kmsRun, e.dieselConsumed, e.coalT, e.tonnes, e.obT, e.totalTrips, e.efficiency.toFixed(2)
            ]);
          });
          // Subtotal for the day
          rows.push([
            `SUBTOTAL (${group.date})`, `${group.items.length} Machines`, '', '', '', '', group.totalHrsRun.toFixed(1), '', '', group.totalKmsRun.toFixed(1), group.totalDiesel, group.totalCoalTrips, group.totalCoalTonnes, group.totalObTrips, group.totalTrips, group.avgEfficiency.toFixed(2)
          ]);
          rows.push([]);
        });
        // Grand total
        rows.push([
          'GRAND TOTAL', `${dateGroupedGrandTotals.totalDays} Days / ${dateGroupedGrandTotals.totalEntries} Shifts`, '', '', '', '', dateGroupedGrandTotals.totalHrsRun.toFixed(1), '', '', dateGroupedGrandTotals.totalKmsRun.toFixed(1), dateGroupedGrandTotals.totalDiesel, dateGroupedGrandTotals.totalCoalTrips, dateGroupedGrandTotals.totalCoalTonnes, dateGroupedGrandTotals.totalObTrips, dateGroupedGrandTotals.totalTrips, dateGroupedGrandTotals.avgEfficiency.toFixed(2)
        ]);
        filename = 'Equipment_Performance_Datewise_Breakdown';
      } else if (equipmentReportType === 'daywise') {
        headers = ['Date', 'Equipment No', 'Type', 'Op HMR', 'Clo HMR', 'Hrs Worked', 'Op KM', 'Clo KM', 'KMs Run', 'Diesel Consumed (L)', 'Coal Trips', 'Coal Tonnes', 'OB Trips', 'Total Trips', 'Efficiency (L/Hr)'];
        rows = daywiseEquipmentPerformance.map(e => [
          e.date, e.equipmentNo, e.type, e.opHrs ?? '-', e.cloHrs ?? '-', e.hrsRun, e.opKms ?? '-', e.cloKms ?? '-', e.kmsRun, e.dieselConsumed, e.coalT, e.tonnes, e.obT, e.totalTrips, e.efficiency.toFixed(2)
        ]);
        filename = 'Equipment_Performance_Daywise';
      } else {
        headers = ['Month', 'Equipment No', 'Type', 'Initial HMR', 'Final HMR', 'Total Hrs Run', 'Initial KM', 'Final KM', 'Total KMs Run', 'Diesel Consumed (L)', 'Coal Trips', 'Coal Tonnes', 'OB Trips', 'Total Trips', 'Avg Efficiency (L/Hr)'];
        rows = monthwiseEquipmentPerformance.map(e => [
          e.month, e.equipmentNo, e.type, e.initialHrs ?? '-', e.finalHrs ?? '-', e.hrsRun, e.initialKms ?? '-', e.finalKms ?? '-', e.kmsRun, e.dieselConsumed, e.coalT, e.tonnes, e.totalTrips, e.efficiency.toFixed(2)
        ]);
        filename = 'Equipment_Performance_Monthwise';
      }

      const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\r\n');
      downloadCSVFile(csvContent, `MineMS_${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Upper Title Section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print-hidden">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-pulse" />
            <h2 className="text-2xl font-bold font-sans text-slate-900 tracking-tight">Dainik Report (Daily Operational Summary)</h2>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">Bidirectional real-time dynamic summary from all operational logs and Google Sheets.</p>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {sheetsConnected && onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isSyncing}
              className={`flex items-center space-x-2 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold transition-all duration-200 shadow-sm ${isSyncing ? 'opacity-50 pointer-events-none' : ''}`}
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Sheet'}</span>
            </button>
          )}

          <button
            onClick={() => window.print()}
            className="flex items-center space-x-2 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold transition-all duration-200 shadow-sm"
            title="Print / Save as PDF"
          >
            <Printer className="w-3.5 h-3.5 text-indigo-600" />
            <span>Print Report</span>
          </button>

          {activeSubTab === 'diesel' ? (
            <div className="relative">
              <div className="flex items-center shadow-sm rounded-xl overflow-hidden">
                <button
                  onClick={() => handleExportDieselCSV('complete')}
                  className="flex items-center space-x-2 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all duration-200"
                  title="Export Complete Report (All 4 Views & Summaries)"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export All Views (CSV)</span>
                </button>
                <button
                  onClick={() => setShowDieselExportDropdown(!showDieselExportDropdown)}
                  className="px-2 py-2 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold transition-all duration-200 border-l border-indigo-500"
                  title="More Export Options (अन्य विकल्प)"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {showDieselExportDropdown && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowDieselExportDropdown(false)}
                  />
                  <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-fade-in text-xs">
                    <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                      Download Options (डाउनलोड विकल्प)
                    </div>
                    <button
                      onClick={() => {
                        handleExportDieselCSV('complete');
                        setShowDieselExportDropdown(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-indigo-50/70 flex items-start space-x-2.5 text-slate-700 hover:text-indigo-900 transition-colors"
                    >
                      <span className="text-base leading-none mt-0.5">📊</span>
                      <div>
                        <div className="font-bold text-xs text-indigo-950">Complete Report (All 4 Views)</div>
                        <div className="text-[10px] text-slate-400">KPIs + Suppliers + Monthly + Ledger</div>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        handleExportDieselCSV('daywise');
                        setShowDieselExportDropdown(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-start space-x-2.5 text-slate-700 transition-colors border-t border-slate-50"
                    >
                      <span className="text-base leading-none mt-0.5">📋</span>
                      <div>
                        <div className="font-bold text-xs text-slate-800">Daywise Refill Details Only</div>
                        <div className="text-[10px] text-slate-400">दैनिक खरीद सूची (Transactions Only)</div>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        handleExportDieselCSV('supplier');
                        setShowDieselExportDropdown(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-start space-x-2.5 text-slate-700 transition-colors border-t border-slate-50"
                    >
                      <span className="text-base leading-none mt-0.5">🏢</span>
                      <div>
                        <div className="font-bold text-xs text-slate-800">Supplier Summary Table Only</div>
                        <div className="text-[10px] text-slate-400">विक्रेता अनुसार सारांश सूची</div>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        handleExportDieselCSV('monthly');
                        setShowDieselExportDropdown(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-start space-x-2.5 text-slate-700 transition-colors border-t border-slate-50"
                    >
                      <span className="text-base leading-none mt-0.5">📅</span>
                      <div>
                        <div className="font-bold text-xs text-slate-800">Monthwise Purchases Only</div>
                        <div className="text-[10px] text-slate-400">मासिक खरीद रिपोर्ट</div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              onClick={handleExportCSV}
              className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all duration-200 shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-tab Selector */}
      <div className="flex flex-col sm:flex-row border border-slate-200 bg-white p-1 rounded-2xl shadow-xs gap-1">
        <button
          onClick={() => setActiveSubTab('production')}
          className={`flex-1 py-3 text-xs font-extrabold transition-all rounded-xl ${
            activeSubTab === 'production'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          Production & Fuel Summary
        </button>
        <button
          onClick={() => setActiveSubTab('equipment')}
          className={`flex-1 py-3 text-xs font-extrabold transition-all rounded-xl ${
            activeSubTab === 'equipment'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          Equipment Wise Run & Trip Performance
        </button>
        <button
          onClick={() => setActiveSubTab('diesel')}
          className={`flex-1 py-3 text-xs font-extrabold transition-all rounded-xl ${
            activeSubTab === 'diesel'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          Diesel Purchases & Supplier Report
        </button>
      </div>

      {activeSubTab === 'production' ? (
        <>
          {/* Dynamic Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">OB Volume Total</span>
                <span className="text-lg font-extrabold text-slate-900 font-sans">{formatNumber(grandTotals.obCur)} <span className="text-xs font-medium text-slate-400">m³</span></span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
              <div className="p-2.5 bg-cyan-50 text-cyan-600 rounded-xl">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Coal Production Total</span>
                <span className="text-lg font-extrabold text-slate-900 font-sans">{formatNumber(grandTotals.tonesCoal)} <span className="text-xs font-medium text-slate-400">T</span></span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
              <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Trips (OB+Coal)</span>
                <span className="text-lg font-extrabold text-slate-900 font-sans">{formatNumber(grandTotals.totalOBPlusCoalTrips)} <span className="text-xs font-medium text-slate-400">Trips</span></span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
              <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
                <Fuel className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Avg Fuel Factor</span>
                <span className="text-lg font-extrabold text-slate-900 font-sans">{grandTotals.fuelFactor.toFixed(2)} <span className="text-xs font-medium text-slate-400">L/m³</span></span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5 col-span-1">
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                <Fuel className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Live Diesel Stock</span>
                <span className="text-lg font-extrabold text-slate-900 font-sans block">{formatNumber(currentDieselStockAllTime)} <span className="text-xs font-medium text-slate-400">L</span></span>
                <span className="text-[9px] text-slate-400 block font-medium mt-0.5">Opening: 17,352 L</span>
              </div>
            </div>
          </div>

          {/* Filter and search block */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center space-x-1.5 text-xs text-slate-500 font-semibold bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Date Filter:</span>
                </div>
                
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  title="Start Date"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  title="End Date"
                />

                <div className="flex items-center space-x-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => handlePresetFilter(7)}
                    className="px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-white rounded-md transition-all"
                  >
                    7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePresetFilter(15)}
                    className="px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-white rounded-md transition-all"
                  >
                    15 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePresetFilter(30)}
                    className="px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-white rounded-md transition-all"
                  >
                    30 Days
                  </button>
                </div>
              </div>

              <div className="flex items-center space-x-2 w-full lg:w-72">
                <div className="relative w-full">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search date (e.g. 2026-07-01)..."
                    className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                  />
                </div>

                {(startDate || endDate || searchQuery) && (
                  <button
                    onClick={handleResetFilters}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800 shrink-0 px-2"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Main Multi-Category Table Container */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse table-fixed min-w-[2200px]">
                {/* Row 1: Main Category Groups */}
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-extrabold text-center uppercase tracking-wider">
                    <th rowSpan={2} className="w-32 bg-slate-50 text-slate-700 text-left px-4 align-middle border-r border-slate-200 sticky left-0 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">Date</th>
                    
                    {/* Total Qty */}
                    <th colSpan={3} className="bg-slate-800 text-white border-r border-slate-700 py-2.5">Total Qty.</th>
                    
                    {/* Average / Factor */}
                    <th colSpan={3} className="bg-slate-700 text-white border-r border-slate-600 py-2.5">Average / Factor</th>
                    
                    {/* Trip Details */}
                    <th colSpan={6} className="bg-[#cbd5e1] text-slate-800 border-r border-slate-300 py-2.5">Trip Details</th>
                    
                    {/* Total Trips */}
                    <th colSpan={2} className="bg-amber-600 text-white border-r border-amber-700 py-2.5">Total Trips</th>
                    
                    {/* DIESEL */}
                    <th colSpan={2} className="bg-purple-900 text-white border-r border-purple-950 py-2.5">DIESEL</th>
                    
                    {/* Qty. Details */}
                    <th colSpan={4} className="bg-indigo-900 text-white py-2.5">Qty. Details (Volumes)</th>
                  </tr>

                  {/* Row 2: Sub-headers */}
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[10px] font-bold text-center text-slate-500 uppercase tracking-widest">
                    {/* Total Qty */}
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-100 text-slate-700">OB Cur (m³)</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-100 text-slate-700">Coal Cur (T)</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-100 text-slate-700">OB+Coal</th>

                    {/* Average / Factor */}
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-100 text-slate-700">Fuel factor (L/m³)</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-100 text-slate-700">Avg Ton/Trip</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-100 text-slate-700">Ratio</th>

                    {/* Trip Details */}
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-50">Hard</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-50">Soft</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-50">RH</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-50">Nallah</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-50">Coal T</th>
                    <th className="px-3 py-2 border-r border-slate-200 bg-slate-50">Tones (T)</th>

                    {/* Total Trips */}
                    <th className="px-3 py-2 border-r border-amber-100 bg-amber-50/50 text-amber-800">Total OB</th>
                    <th className="px-3 py-2 border-r border-amber-200 bg-amber-50/50 text-amber-800">Total OB+Coal</th>

                    {/* DIESEL */}
                    <th className="px-3 py-2 border-r border-purple-100 bg-purple-50/50 text-purple-800">Purchase (L)</th>
                    <th className="px-3 py-2 border-r border-purple-200 bg-purple-50/50 text-purple-800">Consume (L)</th>

                    {/* Qty. Details */}
                    <th className="px-3 py-2 border-r border-indigo-100 bg-indigo-50/50 text-indigo-800">Hard Vol (m³)</th>
                    <th className="px-3 py-2 border-r border-indigo-100 bg-indigo-50/50 text-indigo-800">Soft Vol (m³)</th>
                    <th className="px-3 py-2 border-r border-indigo-100 bg-indigo-50/50 text-indigo-800">RH Vol (m³)</th>
                    <th className="px-3 py-2 bg-indigo-50/50 text-indigo-800">Nallah Vol (m³)</th>
                  </tr>
                </thead>

                {/* Table Body */}
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {filteredRows.length > 0 ? (
                    filteredRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 text-center font-mono transition-colors">
                        {/* Sticky Date */}
                        <td className="px-4 py-3 bg-white border-r border-slate-200 font-sans font-bold text-slate-800 text-left sticky left-0 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.03)]">
                          {new Date(row.date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </td>

                        {/* Total Qty */}
                        <td className="px-3 py-3 border-r border-slate-200 font-extrabold text-slate-900 bg-slate-50/20">{formatNumber(row.obCur)}</td>
                        <td className="px-3 py-3 border-r border-slate-200 text-slate-600">{formatNumber(row.coalCur)}</td>
                        <td className="px-3 py-3 border-r border-slate-200 font-bold bg-slate-50/30">{formatNumber(row.obPlusCoal)}</td>

                        {/* Average / Factor */}
                        <td className={`px-3 py-3 border-r border-slate-200 font-bold ${row.fuelFactor > 15 ? 'text-rose-600' : 'text-emerald-600'}`}>{row.fuelFactor.toFixed(2)}</td>
                        <td className="px-3 py-3 border-r border-slate-200 text-slate-500">{row.avgTonTrip.toFixed(2)}</td>
                        <td className="px-3 py-3 border-r border-slate-200 font-semibold text-slate-600">{row.ratio > 0 ? row.ratio.toFixed(2) : '-'}</td>

                        {/* Trip Details */}
                        <td className="px-3 py-3 border-r border-slate-100 text-slate-700">{formatNumber(row.hardTrip)}</td>
                        <td className="px-3 py-3 border-r border-slate-100 text-slate-700">{formatNumber(row.softTrip)}</td>
                        <td className="px-3 py-3 border-r border-slate-100 text-slate-700">{formatNumber(row.rhTrip)}</td>
                        <td className="px-3 py-3 border-r border-slate-100 text-slate-700">{formatNumber(row.nallahTrip)}</td>
                        <td className="px-3 py-3 border-r border-slate-100 text-amber-700 font-bold">{formatNumber(row.coalTrip)}</td>
                        <td className="px-3 py-3 border-r border-slate-200 text-cyan-700 font-bold">{formatNumber(row.tonesCoal)}</td>

                        {/* Total Trips */}
                        <td className="px-3 py-3 border-r border-slate-100 bg-amber-50/10 font-bold text-amber-700">{formatNumber(row.totalOBTrips)}</td>
                        <td className="px-3 py-3 border-r border-slate-200 bg-amber-50/20 font-extrabold text-amber-800">{formatNumber(row.totalOBPlusCoalTrips)}</td>

                        {/* DIESEL */}
                        <td className="px-3 py-3 border-r border-slate-100 bg-purple-50/10 text-slate-700">{formatNumber(row.dieselPurchase)}</td>
                        <td className="px-3 py-3 border-r border-slate-200 bg-purple-50/20 font-bold text-purple-700">{formatNumber(row.dieselConsume)}</td>

                        {/* Qty. Details */}
                        <td className="px-3 py-3 border-r border-slate-100 bg-indigo-50/10 text-slate-600">{formatNumber(row.hardVol)}</td>
                        <td className="px-3 py-3 border-r border-slate-100 bg-indigo-50/10 text-slate-600">{formatNumber(row.softVol)}</td>
                        <td className="px-3 py-3 border-r border-slate-100 bg-indigo-50/10 text-slate-600">{formatNumber(row.rhVol)}</td>
                        <td className="px-3 py-3 bg-indigo-50/10 text-slate-600">{formatNumber(row.nallahVol)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={21} className="py-12 text-center text-slate-400 font-medium font-sans">
                        Is range mein koi records nahi mile.
                      </td>
                    </tr>
                  )}
                </tbody>

                {/* Table Footer: Totals */}
                {filteredRows.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-900 text-slate-100 font-bold text-center border-t border-slate-800">
                      {/* Sticky Label */}
                      <td className="px-4 py-3 bg-slate-950 border-r border-slate-800 text-left sticky left-0 z-10 font-sans shadow-[2px_0_5px_rgba(0,0,0,0.1)]">
                        TOTAL
                      </td>

                      {/* Total Qty */}
                      <td className="px-3 py-3 border-r border-slate-800 font-extrabold text-yellow-400">{formatNumber(grandTotals.obCur)}</td>
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.coalCur)}</td>
                      <td className="px-3 py-3 border-r border-slate-800 font-bold">{formatNumber(grandTotals.obPlusCoal)}</td>

                      {/* Average / Factor */}
                      <td className="px-3 py-3 border-r border-slate-800 text-emerald-400 font-extrabold">{grandTotals.fuelFactor.toFixed(2)}</td>
                      <td className="px-3 py-3 border-r border-slate-800 text-slate-300">{grandTotals.avgTonTrip.toFixed(2)}</td>
                      <td className="px-3 py-3 border-r border-slate-800 text-slate-300">{grandTotals.ratio > 0 ? grandTotals.ratio.toFixed(2) : '-'}</td>

                      {/* Trip Details */}
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.hardTrip)}</td>
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.softTrip)}</td>
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.rhTrip)}</td>
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.nallahTrip)}</td>
                      <td className="px-3 py-3 border-r border-slate-800 font-bold">{formatNumber(grandTotals.coalTrip)}</td>
                      <td className="px-3 py-3 border-r border-slate-800 font-bold text-cyan-400">{formatNumber(grandTotals.tonesCoal)}</td>

                      {/* Total Trips */}
                      <td className="px-3 py-3 border-r border-slate-800 font-bold">{formatNumber(grandTotals.totalOBTrips)}</td>
                      <td className="px-3 py-3 border-r border-slate-800 font-extrabold text-amber-400">{formatNumber(grandTotals.totalOBPlusCoalTrips)}</td>

                      {/* DIESEL */}
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.dieselPurchase)}</td>
                      <td className="px-3 py-3 border-r border-slate-800 font-bold text-purple-400">{formatNumber(grandTotals.dieselConsume)}</td>

                      {/* Qty. Details */}
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.hardVol)}</td>
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.softVol)}</td>
                      <td className="px-3 py-3 border-r border-slate-800">{formatNumber(grandTotals.rhVol)}</td>
                      <td className="px-3 py-3">{formatNumber(grandTotals.nallahVol)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Guide/Info Box */}
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-start space-x-3 text-xs text-blue-800">
            <Info className="w-4.5 h-4.5 text-blue-600 shrink-0 mt-0.5" />
            <div className="leading-normal space-y-1">
              <p className="font-bold">Dainik Report Formula Guide (Volume Calculations):</p>
              <ul className="list-disc pl-4 space-y-1 mt-1 text-blue-700/90 font-medium">
                <li><b>OB Volume (m³):</b> calculated as (Total Overburden Trips) × 14 m³, adhering to standard dumper capacity rules.</li>
                <li><b>Fuel Factor:</b> calculated as (Diesel Consume) ÷ (OB Volume), showing specific fuel usage efficiency.</li>
                <li><b>Stripping Ratio:</b> calculated as (OB Volume m³) ÷ (Coal Tonnes Weight).</li>
              </ul>
            </div>
          </div>
        </>
      ) : activeSubTab === 'equipment' ? (
        <>
          {/* Equipment Performance Content */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 print-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-slate-500 font-semibold bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">Report View:</span>
                <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => setEquipmentReportType('daily_breakdown')}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      equipmentReportType === 'daily_breakdown' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>Date-wise Breakdown</span>
                  </button>
                  <button
                    onClick={() => setEquipmentReportType('summary')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      equipmentReportType === 'summary' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Summary (Range)
                  </button>
                  <button
                    onClick={() => setEquipmentReportType('daywise')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      equipmentReportType === 'daywise' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Daywise Grid
                  </button>
                  <button
                    onClick={() => setEquipmentReportType('monthwise')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      equipmentReportType === 'monthwise' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Monthwise Report
                  </button>
                </div>
              </div>

              {/* Range Filters & Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="date"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    className="border-none bg-transparent text-xs text-slate-700 font-medium focus:outline-none"
                    title="From Date"
                  />
                  <span className="text-xs text-slate-400 font-bold">to</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    className="border-none bg-transparent text-xs text-slate-700 font-medium focus:outline-none"
                    title="To Date"
                  />
                  {(startDate || endDate) && (
                    <button
                      onClick={() => { setStartDate(''); setEndDate(''); }}
                      className="text-slate-400 hover:text-rose-600 ml-1"
                      title="Clear Dates"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold transition-all shadow-xs"
                  title="Print Report"
                >
                  <Printer className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">Print</span>
                </button>
              </div>
            </div>

            {/* Quick Presets for Date Selection */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-xs">
              <span className="text-[11px] font-semibold text-slate-400 mr-1 flex items-center">
                <Filter className="w-3 h-3 mr-1 text-slate-400" /> Range Presets:
              </span>
              <button
                onClick={() => handleSetPresetRange('today')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium text-[11px] border border-slate-200 transition-colors"
              >
                Today
              </button>
              <button
                onClick={() => handleSetPresetRange('yesterday')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium text-[11px] border border-slate-200 transition-colors"
              >
                Yesterday
              </button>
              <button
                onClick={() => handleSetPresetRange('7days')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium text-[11px] border border-slate-200 transition-colors"
              >
                Last 7 Days
              </button>
              <button
                onClick={() => handleSetPresetRange('15days')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium text-[11px] border border-slate-200 transition-colors"
              >
                Last 15 Days
              </button>
              <button
                onClick={() => handleSetPresetRange('this_month')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium text-[11px] border border-slate-200 transition-colors"
              >
                This Month
              </button>
              <button
                onClick={() => handleSetPresetRange('last_month')}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium text-[11px] border border-slate-200 transition-colors"
              >
                Last Month
              </button>
              <button
                onClick={() => handleSetPresetRange('all')}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] border border-indigo-200 transition-colors"
              >
                All Dates
              </button>
            </div>
          </div>

          {/* DATE-WISE BREAKDOWN VIEW (Date to Date Range grouped list) */}
          {equipmentReportType === 'daily_breakdown' && (
            <div className="space-y-6">
              {/* Secondary Filter & Search Toolbar */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 print-hidden">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Search Input */}
                  <div className="relative min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={equipSearchQuery}
                      onChange={e => setEquipSearchQuery(e.target.value)}
                      placeholder="Search Equipment / Door No..."
                      className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  {/* Type Filter */}
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[11px] font-semibold text-slate-400">Type:</span>
                    <select
                      value={equipTypeFilter}
                      onChange={e => setEquipTypeFilter(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs text-slate-700 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      {availableEquipTypes.map(t => (
                        <option key={t} value={t}>{t === 'ALL' ? 'All Machine Types' : t}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Sort Sequence Toggle */}
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setEquipDateSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                    className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                    title="Change date ordering"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-indigo-600" />
                    <span>
                      {equipDateSortOrder === 'asc' ? 'Date: Oldest to Newest (1st → 10th)' : 'Date: Newest to Oldest (10th → 1st)'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Range KPIs Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Selected Range</p>
                  <p className="text-sm font-extrabold text-slate-900 mt-1">
                    {dateGroupedGrandTotals.totalDays} Days ({dateGroupedGrandTotals.totalEntries} Shifts)
                  </p>
                </div>
                <div className="bg-indigo-50/60 p-3.5 rounded-2xl border border-indigo-100 shadow-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Total Working Hrs</p>
                  <p className="text-base font-extrabold text-indigo-950 font-mono mt-1">
                    {formatNumber(dateGroupedGrandTotals.totalHrsRun, 1)} <span className="text-xs font-sans font-normal text-indigo-700">hrs</span>
                  </p>
                </div>
                <div className="bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-100 shadow-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Total Distance</p>
                  <p className="text-base font-extrabold text-emerald-950 font-mono mt-1">
                    {formatNumber(dateGroupedGrandTotals.totalKmsRun, 1)} <span className="text-xs font-sans font-normal text-emerald-700">KMs</span>
                  </p>
                </div>
                <div className="bg-purple-50/60 p-3.5 rounded-2xl border border-purple-100 shadow-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Total Diesel Consumed</p>
                  <p className="text-base font-extrabold text-purple-950 font-mono mt-1">
                    {formatNumber(dateGroupedGrandTotals.totalDiesel)} <span className="text-xs font-sans font-normal text-purple-700">Liters</span>
                  </p>
                </div>
                <div className="bg-cyan-50/60 p-3.5 rounded-2xl border border-cyan-100 shadow-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-700">Coal Output & Trips</p>
                  <p className="text-base font-extrabold text-cyan-950 font-mono mt-1">
                    {formatNumber(dateGroupedGrandTotals.totalCoalTonnes)} <span className="text-xs font-sans font-normal text-cyan-700">T ({dateGroupedGrandTotals.totalCoalTrips} T)</span>
                  </p>
                </div>
                <div className="bg-amber-50/60 p-3.5 rounded-2xl border border-amber-100 shadow-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Total Trips / SFC</p>
                  <p className="text-base font-extrabold text-amber-950 font-mono mt-1">
                    {formatNumber(dateGroupedGrandTotals.totalTrips)} <span className="text-xs font-sans font-normal text-amber-700">trips ({dateGroupedGrandTotals.avgEfficiency.toFixed(2)} L/H)</span>
                  </p>
                </div>
              </div>

              {/* Printable Header Banner (Only visible during print) */}
              <div className="hidden print-visible mb-4 pb-3 border-b-2 border-slate-800">
                <div className="flex justify-between items-center">
                  <div>
                    <h1 className="text-lg font-black uppercase tracking-tight text-black">MINEMS - DATE-WISE DETAILED EQUIPMENT PERFORMANCE REPORT</h1>
                    <p className="text-xs text-slate-700">
                      Date Range: <b>{startDate || 'Beginning'}</b> to <b>{endDate || 'Latest'}</b> | Total Operational Days: <b>{dateGroupedGrandTotals.totalDays}</b>
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <p>Printed on: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </div>
              </div>

              {/* Date-by-Date Grouped Sections */}
              {dateGroupedEquipmentPerformance.length > 0 ? (
                <div className="space-y-6">
                  {dateGroupedEquipmentPerformance.map((group, groupIdx) => {
                    const dayFormatted = new Date(group.date).toLocaleDateString('en-IN', {
                      weekday: 'long',
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    });

                    return (
                      <div
                        key={group.date}
                        className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden page-break-inside-avoid"
                      >
                        {/* Day Header Banner */}
                        <div className="bg-slate-900 text-white px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-xl bg-indigo-600/80 flex items-center justify-center font-bold text-white shadow-xs">
                              {groupIdx + 1}
                            </div>
                            <div>
                              <div className="flex items-center space-x-2">
                                <span className="font-sans font-bold text-sm text-white tracking-wide">
                                  📅 {dayFormatted}
                                </span>
                                <span className="bg-indigo-900/80 text-indigo-200 border border-indigo-700/50 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                                  {group.items.length} Machines Active
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 font-mono mt-0.5">Date Key: {group.date}</p>
                            </div>
                          </div>

                          {/* Quick Day Stats Badges */}
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                            <div className="bg-slate-800 border border-slate-700/60 px-2.5 py-1 rounded-lg text-indigo-300">
                              <span className="text-slate-400 mr-1 font-sans">Hrs:</span>
                              <b>{formatNumber(group.totalHrsRun, 1)} h</b>
                            </div>
                            <div className="bg-slate-800 border border-slate-700/60 px-2.5 py-1 rounded-lg text-emerald-300">
                              <span className="text-slate-400 mr-1 font-sans">KMs:</span>
                              <b>{formatNumber(group.totalKmsRun, 1)} km</b>
                            </div>
                            <div className="bg-slate-800 border border-slate-700/60 px-2.5 py-1 rounded-lg text-purple-300">
                              <span className="text-slate-400 mr-1 font-sans">Diesel:</span>
                              <b>{formatNumber(group.totalDiesel)} L</b>
                            </div>
                            <div className="bg-slate-800 border border-slate-700/60 px-2.5 py-1 rounded-lg text-cyan-300">
                              <span className="text-slate-400 mr-1 font-sans">Coal:</span>
                              <b>{formatNumber(group.totalCoalTonnes)} T ({group.totalCoalTrips}T)</b>
                            </div>
                            <div className="bg-slate-800 border border-slate-700/60 px-2.5 py-1 rounded-lg text-amber-300">
                              <span className="text-slate-400 mr-1 font-sans">OB:</span>
                              <b>{group.totalObTrips} T</b>
                            </div>
                            <div className="bg-slate-800 border border-slate-700/60 px-2.5 py-1 rounded-lg text-rose-300">
                              <span className="text-slate-400 mr-1 font-sans">SFC:</span>
                              <b>{group.avgEfficiency > 0 ? `${group.avgEfficiency.toFixed(2)} L/H` : '-'}</b>
                            </div>
                          </div>
                        </div>

                        {/* Equipment Table for This Date */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">
                                <th className="py-2.5 px-3 text-left">Equipment No</th>
                                <th className="py-2.5 px-2">Type</th>
                                <th className="py-2.5 px-3 text-slate-600 bg-indigo-50/40">Op HMR</th>
                                <th className="py-2.5 px-3 text-slate-600 bg-indigo-50/40">Clo HMR</th>
                                <th className="py-2.5 px-3 font-bold bg-indigo-100/70 text-indigo-950">Hrs Worked</th>
                                <th className="py-2.5 px-3 text-slate-600 bg-emerald-50/40">Op KM</th>
                                <th className="py-2.5 px-3 text-slate-600 bg-emerald-50/40">Clo KM</th>
                                <th className="py-2.5 px-3 font-bold bg-emerald-100/70 text-emerald-950">KMs Run</th>
                                <th className="py-2.5 px-3 text-purple-800">Diesel (L)</th>
                                <th className="py-2.5 px-3">Coal Trips</th>
                                <th className="py-2.5 px-3 text-cyan-700">Coal Tonnes</th>
                                <th className="py-2.5 px-3">OB Trips</th>
                                <th className="py-2.5 px-3 font-bold">Total Trips</th>
                                <th className="py-2.5 px-3 text-rose-700">SFC (L/Hr)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-mono text-center text-slate-700">
                              {group.typeGroups && group.typeGroups.length > 0 ? (
                                group.typeGroups.map((tg) => (
                                  <React.Fragment key={tg.categoryName}>
                                    {/* Sequential Equipment Category Section Bar */}
                                    <tr className="bg-slate-100/90 border-t border-b border-slate-300/80">
                                      <td colSpan={14} className="py-2 px-3 text-left">
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center space-x-2">
                                            <span className="text-base leading-none">{tg.icon}</span>
                                            <span className="font-extrabold font-sans text-[11px] text-slate-900 tracking-wider uppercase">
                                              {tg.categoryName}
                                            </span>
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-300 text-slate-700 shadow-2xs">
                                              {tg.items.length} {tg.items.length === 1 ? 'Unit' : 'Units'}
                                            </span>
                                          </div>
                                          {tg.items.length > 1 && (
                                            <div className="flex items-center space-x-3 text-[11px] font-mono text-slate-600">
                                              <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200">
                                                Hrs: <b className="text-indigo-900 font-sans">{formatNumber(tg.totalHrsRun, 1)}</b>
                                              </span>
                                              <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200">
                                                KMs: <b className="text-emerald-900 font-sans">{formatNumber(tg.totalKmsRun, 1)}</b>
                                              </span>
                                              <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200">
                                                Diesel: <b className="text-purple-900 font-sans">{formatNumber(tg.totalDiesel)} L</b>
                                              </span>
                                              {tg.totalTrips > 0 && (
                                                <span className="bg-white/80 px-2 py-0.5 rounded border border-slate-200">
                                                  Trips: <b className="text-slate-900 font-sans">{formatNumber(tg.totalTrips)}</b>
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                    {/* Machine Rows for this Category */}
                                    {tg.items.map((e, eIdx) => (
                                      <tr key={eIdx} className="hover:bg-slate-50/50">
                                        <td className="py-2.5 px-3 font-sans font-extrabold text-slate-900 text-left whitespace-nowrap pl-5">
                                          <div className="flex items-center space-x-2">
                                            <span className="text-slate-400 text-xs">↳</span>
                                            <span className="bg-slate-900 text-white px-2 py-0.5 rounded text-[11px] font-mono font-bold tracking-tight">
                                              {e.equipmentNo}
                                            </span>
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-2 font-sans whitespace-nowrap">
                                          <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600">{e.type}</span>
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-500 bg-indigo-50/20">{e.opHrs !== null ? formatNumber(e.opHrs, 1) : '-'}</td>
                                        <td className="py-2.5 px-3 text-slate-700 font-semibold bg-indigo-50/20">{e.cloHrs !== null ? formatNumber(e.cloHrs, 1) : '-'}</td>
                                        <td className="py-2.5 px-3 font-extrabold bg-indigo-50/60 text-indigo-950">{e.hrsRun > 0 ? formatNumber(e.hrsRun, 1) : '-'}</td>
                                        <td className="py-2.5 px-3 text-slate-500 bg-emerald-50/20">{e.opKms !== null ? formatNumber(e.opKms, 1) : '-'}</td>
                                        <td className="py-2.5 px-3 text-slate-700 font-semibold bg-emerald-50/20">{e.cloKms !== null ? formatNumber(e.cloKms, 1) : '-'}</td>
                                        <td className="py-2.5 px-3 font-extrabold bg-emerald-50/60 text-emerald-950">{e.kmsRun > 0 ? formatNumber(e.kmsRun, 1) : '-'}</td>
                                        <td className="py-2.5 px-3 font-bold text-purple-700">{e.dieselConsumed ? `${formatNumber(e.dieselConsumed)} L` : '-'}</td>
                                        <td className="py-2.5 px-3 text-amber-700">{e.coalT || '-'}</td>
                                        <td className="py-2.5 px-3 font-bold text-cyan-600">{e.tonnes ? formatNumber(e.tonnes) : '-'}</td>
                                        <td className="py-2.5 px-3 text-slate-600">{e.obT || '-'}</td>
                                        <td className="py-2.5 px-3 font-bold text-slate-800">{e.totalTrips || '-'}</td>
                                        <td className="py-2.5 px-3 text-rose-600 font-bold">{e.efficiency > 0 ? e.efficiency.toFixed(2) : '-'}</td>
                                      </tr>
                                    ))}
                                  </React.Fragment>
                                ))
                              ) : (
                                group.items.map((e, eIdx) => (
                                  <tr key={eIdx} className="hover:bg-slate-50/50">
                                    <td className="py-2.5 px-3 font-sans font-extrabold text-slate-900 text-left whitespace-nowrap">
                                      {e.equipmentNo}
                                    </td>
                                    <td className="py-2.5 px-2 font-sans whitespace-nowrap">
                                      <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600">{e.type}</span>
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-500 bg-indigo-50/20">{e.opHrs !== null ? formatNumber(e.opHrs, 1) : '-'}</td>
                                    <td className="py-2.5 px-3 text-slate-700 font-semibold bg-indigo-50/20">{e.cloHrs !== null ? formatNumber(e.cloHrs, 1) : '-'}</td>
                                    <td className="py-2.5 px-3 font-extrabold bg-indigo-50/60 text-indigo-950">{e.hrsRun > 0 ? formatNumber(e.hrsRun, 1) : '-'}</td>
                                    <td className="py-2.5 px-3 text-slate-500 bg-emerald-50/20">{e.opKms !== null ? formatNumber(e.opKms, 1) : '-'}</td>
                                    <td className="py-2.5 px-3 text-slate-700 font-semibold bg-emerald-50/20">{e.cloKms !== null ? formatNumber(e.cloKms, 1) : '-'}</td>
                                    <td className="py-2.5 px-3 font-extrabold bg-emerald-50/60 text-emerald-950">{e.kmsRun > 0 ? formatNumber(e.kmsRun, 1) : '-'}</td>
                                    <td className="py-2.5 px-3 font-bold text-purple-700">{e.dieselConsumed ? `${formatNumber(e.dieselConsumed)} L` : '-'}</td>
                                    <td className="py-2.5 px-3 text-amber-700">{e.coalT || '-'}</td>
                                    <td className="py-2.5 px-3 font-bold text-cyan-600">{e.tonnes ? formatNumber(e.tonnes) : '-'}</td>
                                    <td className="py-2.5 px-3 text-slate-600">{e.obT || '-'}</td>
                                    <td className="py-2.5 px-3 font-bold text-slate-800">{e.totalTrips || '-'}</td>
                                    <td className="py-2.5 px-3 text-rose-600 font-bold">{e.efficiency > 0 ? e.efficiency.toFixed(2) : '-'}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                            <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-mono font-bold text-slate-900 text-center text-xs">
                              <tr>
                                <td colSpan={2} className="py-2.5 px-3 text-left font-sans uppercase tracking-wider text-[11px] font-extrabold text-slate-700">
                                  DAY TOTAL ({group.items.length} Machines)
                                </td>
                                <td className="py-2.5 px-3 text-slate-400">-</td>
                                <td className="py-2.5 px-3 text-slate-400">-</td>
                                <td className="py-2.5 px-3 bg-indigo-100 text-indigo-950 font-extrabold">
                                  {formatNumber(group.totalHrsRun, 1)}
                                </td>
                                <td className="py-2.5 px-3 text-slate-400">-</td>
                                <td className="py-2.5 px-3 text-slate-400">-</td>
                                <td className="py-2.5 px-3 bg-emerald-100 text-emerald-950 font-extrabold">
                                  {formatNumber(group.totalKmsRun, 1)}
                                </td>
                                <td className="py-2.5 px-3 text-purple-900 font-extrabold">
                                  {formatNumber(group.totalDiesel)} L
                                </td>
                                <td className="py-2.5 px-3 text-amber-800">
                                  {formatNumber(group.totalCoalTrips)}
                                </td>
                                <td className="py-2.5 px-3 text-cyan-800 font-extrabold">
                                  {formatNumber(group.totalCoalTonnes)} T
                                </td>
                                <td className="py-2.5 px-3 text-slate-700">
                                  {formatNumber(group.totalObTrips)}
                                </td>
                                <td className="py-2.5 px-3 text-slate-900 font-extrabold">
                                  {formatNumber(group.totalTrips)}
                                </td>
                                <td className="py-2.5 px-3 text-rose-700 font-extrabold">
                                  {group.avgEfficiency > 0 ? group.avgEfficiency.toFixed(2) : '-'}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      </div>
                    );
                  })}

                  {/* Grand Summary Card for whole range */}
                  <div className="bg-slate-900 text-white p-5 rounded-3xl shadow-sm border border-slate-800 space-y-3">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-3 border-b border-slate-800">
                      <div>
                        <h4 className="text-base font-extrabold font-sans text-white tracking-wide">
                          GRAND SUMMARY FOR SELECTED PERIOD
                        </h4>
                        <p className="text-xs text-slate-400">
                          Consolidated total of all {dateGroupedGrandTotals.totalDays} operational dates ({dateGroupedGrandTotals.totalEntries} total equipment shifts)
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => window.print()}
                          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center space-x-1.5 print-hidden"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Full Report</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-1 text-center font-mono">
                      <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/50">
                        <p className="text-[10px] font-sans font-semibold text-slate-400">Total Working Hrs</p>
                        <p className="text-lg font-black text-indigo-400 mt-0.5">{formatNumber(dateGroupedGrandTotals.totalHrsRun, 1)}</p>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/50">
                        <p className="text-[10px] font-sans font-semibold text-slate-400">Total Distance</p>
                        <p className="text-lg font-black text-emerald-400 mt-0.5">{formatNumber(dateGroupedGrandTotals.totalKmsRun, 1)} KM</p>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/50">
                        <p className="text-[10px] font-sans font-semibold text-slate-400">Total Diesel</p>
                        <p className="text-lg font-black text-purple-400 mt-0.5">{formatNumber(dateGroupedGrandTotals.totalDiesel)} L</p>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/50">
                        <p className="text-[10px] font-sans font-semibold text-slate-400">Coal Output</p>
                        <p className="text-lg font-black text-cyan-400 mt-0.5">{formatNumber(dateGroupedGrandTotals.totalCoalTonnes)} T</p>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/50">
                        <p className="text-[10px] font-sans font-semibold text-slate-400">Coal Trips</p>
                        <p className="text-lg font-black text-amber-400 mt-0.5">{formatNumber(dateGroupedGrandTotals.totalCoalTrips)}</p>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/50">
                        <p className="text-[10px] font-sans font-semibold text-slate-400">Total Trips (OB+Coal)</p>
                        <p className="text-lg font-black text-white mt-0.5">{formatNumber(dateGroupedGrandTotals.totalTrips)}</p>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/50">
                        <p className="text-[10px] font-sans font-semibold text-slate-400">Avg SFC Rate</p>
                        <p className="text-lg font-black text-rose-400 mt-0.5">{dateGroupedGrandTotals.avgEfficiency.toFixed(2)} L/H</p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-400 space-y-2">
                  <CalendarDays className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold text-slate-600">Chuni gayi date range mein koi equipment record nahi mila.</p>
                  <p className="text-xs text-slate-400">Kripya date range filter badal kar dekhein ya "All Dates" par click karein.</p>
                  <button
                    onClick={() => handleSetPresetRange('all')}
                    className="mt-3 inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 font-bold rounded-xl text-xs"
                  >
                    <span>Show All Dates</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {equipmentReportType === 'summary' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">
                      <th className="py-3 px-4 text-left">Equipment No</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Initial Hrs</th>
                      <th className="py-3 px-4">Final Hrs</th>
                      <th className="py-3 px-4 font-bold bg-indigo-50 text-indigo-900">Hrs Worked</th>
                      <th className="py-3 px-4">Initial KMs</th>
                      <th className="py-3 px-4">Final KMs</th>
                      <th className="py-3 px-4 font-bold bg-emerald-50 text-emerald-900">KMs Run</th>
                      <th className="py-3 px-4">Coal Trips</th>
                      <th className="py-3 px-4">Coal Carried (T)</th>
                      <th className="py-3 px-4">OB Trips</th>
                      <th className="py-3 px-4 font-bold">Total Trips</th>
                      <th className="py-3 px-4 text-indigo-700">Lead KM (Est)</th>
                      <th className="py-3 px-4 font-bold text-purple-800">Diesel Consumed</th>
                      <th className="py-3 px-4">SFC (L/Hr)</th>
                      <th className="py-3 px-4">SFC (L/KM)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-center text-slate-700">
                    {summaryTypeGroups.length > 0 ? (
                      summaryTypeGroups.map((tg) => (
                        <React.Fragment key={tg.categoryName}>
                          {/* Category Header Row */}
                          <tr className="bg-slate-100/90 border-t border-b border-slate-300/80">
                            <td colSpan={16} className="py-2 px-4 text-left">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                  <span className="text-base leading-none">{tg.icon}</span>
                                  <span className="font-extrabold font-sans text-[11px] text-slate-900 tracking-wider uppercase">
                                    {tg.categoryName}
                                  </span>
                                  <span className="bg-white text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-slate-300">
                                    {tg.items.length} units
                                  </span>
                                </div>
                                <div className="flex items-center space-x-4 text-[10px] text-slate-600 font-mono">
                                  <span>Hrs: <b className="text-indigo-800 font-bold">{formatNumber(tg.totalHrsRun, 1)}</b></span>
                                  <span>KMs: <b className="text-emerald-800 font-bold">{formatNumber(tg.totalKmsRun, 1)}</b></span>
                                  <span>Diesel: <b className="text-purple-800 font-bold">{formatNumber(tg.totalDiesel)} L</b></span>
                                  {tg.totalTrips > 0 && (
                                    <span>Trips: <b className="text-slate-900 font-bold">{tg.totalTrips}</b></span>
                                  )}
                                  {tg.avgEfficiency > 0 && (
                                    <span>SFC: <b className="text-rose-700 font-bold">{tg.avgEfficiency.toFixed(2)} L/H</b></span>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                          {/* Units under this category */}
                          {tg.items.map((e, idx) => {
                            const isHighSfc = e.fuelEfficiencyLHr > 35 && e.hrsRun >= 1;
                            const isZeroTripTipper = e.type === 'Tipper' && e.totalDieselConsumed > 40 && e.totalTrips === 0;
                            const isZeroHrsFuel = e.hrsRun === 0 && e.totalDieselConsumed > 50;
                            const isWeak = isHighSfc || isZeroTripTipper || isZeroHrsFuel;

                            return (
                              <tr
                                key={`${tg.categoryName}-${e.equipmentNo}-${idx}`}
                                className={`hover:bg-slate-50/50 ${
                                  isWeak ? 'bg-rose-50/40 border-l-4 border-rose-500' : ''
                                }`}
                              >
                                <td className="py-3 px-4 font-sans font-extrabold text-slate-900 text-left flex items-center gap-1.5">
                                  <span>{e.equipmentNo}</span>
                                  {isWeak && (
                                    <span
                                      className="bg-rose-100 text-rose-800 text-[9px] font-black px-1.5 py-0.2 rounded-full border border-rose-300 shrink-0"
                                      title={
                                        isHighSfc
                                          ? 'High Diesel Consumption / SFC'
                                          : isZeroTripTipper
                                          ? 'Zero Trips with Active Diesel'
                                          : 'Zero Hrs with Active Diesel'
                                      }
                                    >
                                      🔴 WEAK
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 font-sans">
                                  <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600">{e.type}</span>
                                </td>
                                <td className="py-3 px-4 text-slate-400">{formatNumber(e.initialHrs, 1)}</td>
                                <td className="py-3 px-4 text-slate-400">{formatNumber(e.finalHrs, 1)}</td>
                                <td className="py-3 px-4 font-bold bg-indigo-50/30 text-indigo-900">{e.hrsRun > 0 ? formatNumber(e.hrsRun, 1) : '-'}</td>
                                <td className="py-3 px-4 text-slate-400">{e.initialKms > 0 ? formatNumber(e.initialKms, 1) : '-'}</td>
                                <td className="py-3 px-4 text-slate-400">{e.finalKms > 0 ? formatNumber(e.finalKms, 1) : '-'}</td>
                                <td className="py-3 px-4 font-bold bg-emerald-50/30 text-emerald-900">{e.kmsRun > 0 ? formatNumber(e.kmsRun, 1) : '-'}</td>
                                <td className="py-3 px-4 text-amber-700">{e.totalCoalTrips || '-'}</td>
                                <td className="py-3 px-4 font-bold text-cyan-600">{e.totalCoalTonnes ? formatNumber(e.totalCoalTonnes) : '-'}</td>
                                <td className="py-3 px-4 text-slate-600">{e.totalObTrips || '-'}</td>
                                <td className="py-3 px-4 font-bold text-slate-800">{e.totalTrips || '-'}</td>
                                <td className="py-3 px-4 font-bold text-indigo-700">{e.estimatedLead > 0 ? `${e.estimatedLead.toFixed(1)} KM` : '-'}</td>
                                <td className="py-3 px-4 font-extrabold text-purple-700 bg-purple-50/10">{e.totalDieselConsumed ? `${formatNumber(e.totalDieselConsumed)} L` : '-'}</td>
                                <td className={`py-3 px-4 font-bold ${isHighSfc ? 'text-rose-700 font-black bg-rose-100/50' : 'text-rose-600'}`}>
                                  {e.fuelEfficiencyLHr > 0 ? e.fuelEfficiencyLHr.toFixed(2) : '-'}
                                </td>
                                <td className="py-3 px-4 text-teal-600 font-bold">{e.fuelEfficiencyLKm > 0 ? e.fuelEfficiencyLKm.toFixed(2) : '-'}</td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={16} className="py-12 text-center text-slate-400 font-semibold font-sans">
                          Is range mein equipment logs nahi mile.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {equipmentReportType === 'daywise' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">
                      <th className="py-3 px-3 text-left">Date</th>
                      <th className="py-3 px-3 text-left">Equipment No</th>
                      <th className="py-3 px-2">Type</th>
                      <th className="py-3 px-3 text-slate-600 bg-indigo-50/50">Op HMR</th>
                      <th className="py-3 px-3 text-slate-600 bg-indigo-50/50">Clo HMR</th>
                      <th className="py-3 px-3 font-bold bg-indigo-100/70 text-indigo-950">Hrs Worked</th>
                      <th className="py-3 px-3 text-slate-600 bg-emerald-50/50">Op KM</th>
                      <th className="py-3 px-3 text-slate-600 bg-emerald-50/50">Clo KM</th>
                      <th className="py-3 px-3 font-bold bg-emerald-100/70 text-emerald-950">KMs Run</th>
                      <th className="py-3 px-3 text-purple-800">Diesel (L)</th>
                      <th className="py-3 px-3">Coal Trips</th>
                      <th className="py-3 px-3 text-cyan-700">Coal Tonnes</th>
                      <th className="py-3 px-3">OB Trips</th>
                      <th className="py-3 px-3 font-bold">Total Trips</th>
                      <th className="py-3 px-3 text-rose-700">SFC (L/Hr)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-center text-slate-700">
                    {daywiseEquipmentPerformance.length > 0 ? (
                      daywiseEquipmentPerformance.map((e, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-3 px-3 font-sans font-bold text-slate-800 text-left whitespace-nowrap">
                            {new Date(e.date).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3 px-3 font-sans font-extrabold text-slate-900 text-left whitespace-nowrap">{e.equipmentNo}</td>
                          <td className="py-3 px-2 font-sans whitespace-nowrap">
                            <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600">{e.type}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-500 bg-indigo-50/20">{e.opHrs !== null ? formatNumber(e.opHrs, 1) : '-'}</td>
                          <td className="py-3 px-3 text-slate-700 font-semibold bg-indigo-50/20">{e.cloHrs !== null ? formatNumber(e.cloHrs, 1) : '-'}</td>
                          <td className="py-3 px-3 font-extrabold bg-indigo-50/50 text-indigo-900">{e.hrsRun > 0 ? formatNumber(e.hrsRun, 1) : '-'}</td>
                          <td className="py-3 px-3 text-slate-500 bg-emerald-50/20">{e.opKms !== null ? formatNumber(e.opKms, 1) : '-'}</td>
                          <td className="py-3 px-3 text-slate-700 font-semibold bg-emerald-50/20">{e.cloKms !== null ? formatNumber(e.cloKms, 1) : '-'}</td>
                          <td className="py-3 px-3 font-extrabold bg-emerald-50/50 text-emerald-900">{e.kmsRun > 0 ? formatNumber(e.kmsRun, 1) : '-'}</td>
                          <td className="py-3 px-3 font-bold text-purple-700">{e.dieselConsumed ? `${formatNumber(e.dieselConsumed)} L` : '-'}</td>
                          <td className="py-3 px-3 text-amber-700">{e.coalT || '-'}</td>
                          <td className="py-3 px-3 font-bold text-cyan-600">{e.tonnes ? formatNumber(e.tonnes) : '-'}</td>
                          <td className="py-3 px-3 text-slate-600">{e.obT || '-'}</td>
                          <td className="py-3 px-3 font-bold text-slate-800">{e.totalTrips || '-'}</td>
                          <td className="py-3 px-3 text-rose-600 font-bold">{e.efficiency > 0 ? e.efficiency.toFixed(2) : '-'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={15} className="py-12 text-center text-slate-400 font-semibold font-sans">
                          Is range mein dpr data nahi mila.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {daywiseEquipmentPerformance.length > 0 && (
                    <tfoot className="border-t-2 border-slate-300 bg-slate-100/90 font-mono font-bold text-slate-900 text-center text-xs">
                      <tr>
                        <td colSpan={3} className="py-3 px-3 text-left font-sans uppercase tracking-wider text-[11px] font-extrabold text-slate-700">
                          TOTAL ({daywiseEquipmentPerformance.length} Rows)
                        </td>
                        <td className="py-3 px-3 text-slate-400">-</td>
                        <td className="py-3 px-3 text-slate-400">-</td>
                        <td className="py-3 px-3 bg-indigo-100 text-indigo-950 font-extrabold">
                          {formatNumber(daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.hrsRun || 0), 0), 1)}
                        </td>
                        <td className="py-3 px-3 text-slate-400">-</td>
                        <td className="py-3 px-3 text-slate-400">-</td>
                        <td className="py-3 px-3 bg-emerald-100 text-emerald-950 font-extrabold">
                          {formatNumber(daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.kmsRun || 0), 0), 1)}
                        </td>
                        <td className="py-3 px-3 text-purple-900 font-extrabold">
                          {formatNumber(daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.dieselConsumed || 0), 0))} L
                        </td>
                        <td className="py-3 px-3 text-amber-800">
                          {formatNumber(daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.coalT || 0), 0))}
                        </td>
                        <td className="py-3 px-3 text-cyan-800 font-extrabold">
                          {formatNumber(daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.tonnes || 0), 0))} T
                        </td>
                        <td className="py-3 px-3 text-slate-700">
                          {formatNumber(daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.obT || 0), 0))}
                        </td>
                        <td className="py-3 px-3 text-slate-900 font-extrabold">
                          {formatNumber(daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.totalTrips || 0), 0))}
                        </td>
                        <td className="py-3 px-3 text-rose-700">
                          {(() => {
                            const totalDiesel = daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.dieselConsumed || 0), 0);
                            const totalHrs = daywiseEquipmentPerformance.reduce((sum, r) => sum + (r.hrsRun || 0), 0);
                            return totalHrs > 0 ? (totalDiesel / totalHrs).toFixed(2) : '-';
                          })()}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}

          {equipmentReportType === 'monthwise' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">
                      <th className="py-3 px-3 text-left">Month</th>
                      <th className="py-3 px-3 text-left">Equipment No</th>
                      <th className="py-3 px-2">Type</th>
                      <th className="py-3 px-3 text-slate-600 bg-indigo-50/50">Initial HMR</th>
                      <th className="py-3 px-3 text-slate-600 bg-indigo-50/50">Final HMR</th>
                      <th className="py-3 px-3 font-bold bg-indigo-100/70 text-indigo-950">Total Hrs</th>
                      <th className="py-3 px-3 text-slate-600 bg-emerald-50/50">Initial KM</th>
                      <th className="py-3 px-3 text-slate-600 bg-emerald-50/50">Final KM</th>
                      <th className="py-3 px-3 font-bold bg-emerald-100/70 text-emerald-950">Total KMs</th>
                      <th className="py-3 px-3 text-purple-800">Diesel (L)</th>
                      <th className="py-3 px-3">Coal Trips</th>
                      <th className="py-3 px-3 text-cyan-700">Coal Tonnes</th>
                      <th className="py-3 px-3">OB Trips</th>
                      <th className="py-3 px-3 font-bold">Total Trips</th>
                      <th className="py-3 px-3 text-rose-700">Avg L/Hr</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-center text-slate-700">
                    {monthwiseEquipmentPerformance.length > 0 ? (
                      monthwiseEquipmentPerformance.map((e, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-3 px-3 font-sans font-extrabold text-indigo-700 text-left whitespace-nowrap">
                            {new Date(e.month + "-02").toLocaleDateString('en-IN', {
                              month: 'long',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3 px-3 font-sans font-extrabold text-slate-900 text-left whitespace-nowrap">{e.equipmentNo}</td>
                          <td className="py-3 px-2 font-sans whitespace-nowrap">
                            <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-600">{e.type}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-500 bg-indigo-50/20">{e.initialHrs !== null && e.initialHrs !== undefined ? formatNumber(e.initialHrs, 1) : '-'}</td>
                          <td className="py-3 px-3 text-slate-700 font-semibold bg-indigo-50/20">{e.finalHrs !== null && e.finalHrs !== undefined ? formatNumber(e.finalHrs, 1) : '-'}</td>
                          <td className="py-3 px-3 font-extrabold bg-indigo-50/50 text-indigo-900">{e.hrsRun > 0 ? formatNumber(e.hrsRun, 1) : '-'}</td>
                          <td className="py-3 px-3 text-slate-500 bg-emerald-50/20">{e.initialKms !== null && e.initialKms !== undefined ? formatNumber(e.initialKms, 1) : '-'}</td>
                          <td className="py-3 px-3 text-slate-700 font-semibold bg-emerald-50/20">{e.finalKms !== null && e.finalKms !== undefined ? formatNumber(e.finalKms, 1) : '-'}</td>
                          <td className="py-3 px-3 font-extrabold bg-emerald-50/50 text-emerald-900">{e.kmsRun > 0 ? formatNumber(e.kmsRun, 1) : '-'}</td>
                          <td className="py-3 px-3 font-bold text-purple-700">{e.dieselConsumed ? `${formatNumber(e.dieselConsumed)} L` : '-'}</td>
                          <td className="py-3 px-3 text-amber-700">{e.coalT || '-'}</td>
                          <td className="py-3 px-3 font-bold text-cyan-600">{e.tonnes ? formatNumber(e.tonnes) : '-'}</td>
                          <td className="py-3 px-3 text-slate-600">{e.obT || '-'}</td>
                          <td className="py-3 px-3 font-bold text-slate-800">{e.totalTrips || '-'}</td>
                          <td className="py-3 px-3 text-rose-600 font-bold">{e.efficiency > 0 ? e.efficiency.toFixed(2) : '-'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={15} className="py-12 text-center text-slate-400 font-semibold font-sans">
                          Is month range mein operational statistics nahi mile.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {monthwiseEquipmentPerformance.length > 0 && (
                    <tfoot className="border-t-2 border-slate-300 bg-slate-100/90 font-mono font-bold text-slate-900 text-center text-xs">
                      <tr>
                        <td colSpan={3} className="py-3 px-3 text-left font-sans uppercase tracking-wider text-[11px] font-extrabold text-slate-700">
                          TOTAL ({monthwiseEquipmentPerformance.length} Rows)
                        </td>
                        <td className="py-3 px-3 text-slate-400">-</td>
                        <td className="py-3 px-3 text-slate-400">-</td>
                        <td className="py-3 px-3 bg-indigo-100 text-indigo-950 font-extrabold">
                          {formatNumber(monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.hrsRun || 0), 0), 1)}
                        </td>
                        <td className="py-3 px-3 text-slate-400">-</td>
                        <td className="py-3 px-3 text-slate-400">-</td>
                        <td className="py-3 px-3 bg-emerald-100 text-emerald-950 font-extrabold">
                          {formatNumber(monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.kmsRun || 0), 0), 1)}
                        </td>
                        <td className="py-3 px-3 text-purple-900 font-extrabold">
                          {formatNumber(monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.dieselConsumed || 0), 0))} L
                        </td>
                        <td className="py-3 px-3 text-amber-800">
                          {formatNumber(monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.coalT || 0), 0))}
                        </td>
                        <td className="py-3 px-3 text-cyan-800 font-extrabold">
                          {formatNumber(monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.tonnes || 0), 0))} T
                        </td>
                        <td className="py-3 px-3 text-slate-700">
                          {formatNumber(monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.obT || 0), 0))}
                        </td>
                        <td className="py-3 px-3 text-slate-900 font-extrabold">
                          {formatNumber(monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.totalTrips || 0), 0))}
                        </td>
                        <td className="py-3 px-3 text-rose-700">
                          {(() => {
                            const totalDiesel = monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.dieselConsumed || 0), 0);
                            const totalHrs = monthwiseEquipmentPerformance.reduce((sum, r) => sum + (r.hrsRun || 0), 0);
                            return totalHrs > 0 ? (totalDiesel / totalHrs).toFixed(2) : '-';
                          })()}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}

          {/* Guide/Info Box */}
          <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5 flex items-start space-x-3 text-xs text-indigo-800">
            <Info className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="leading-normal space-y-2">
              <p className="font-bold text-sm">HMR / KM Reading Calculation Guide (रीडिंग एवं कार्य घंटे नियम):</p>
              <ul className="list-disc pl-4 space-y-1.5 text-indigo-700/90 font-medium">
                <li>
                  <b>Daywise & Monthwise Working Hrs/KMs Run:</b> Yeh calculations aapke bataye gaye formula ke anusar hi hoti hain:
                  <div className="bg-white/60 border border-indigo-100/50 p-2 rounded-lg font-mono text-[10px] text-slate-800 my-1">
                    • Working Hrs = Today's Closing Hour Reading - Yesterday's Closing Hour Reading<br />
                    • Distance Run (KM) = Today's Closing KM Reading - Yesterday's Closing KM Reading
                  </div>
                </li>
                <li>
                  <b>Last Month Closing Entry Benefit:</b> Last month ki closing entry automatic roop se agle mahine ke pehle din (1st day) ke liye <b>Opening Reading</b> ban jati hai. Isse pehle din ka calculation perfect aata hai.
                </li>
                <li>
                  <b>SFC (Specific Fuel Consumption):</b> Har machine ki fuel efficiency nikalne ke liye: <code>Diesel Consumed ÷ Hrs Worked</code> (L/Hr) ya <code>Diesel Consumed ÷ KMs Run</code> (L/KM) automatic calculate hota hai.
                </li>
                <li>
                  <b>Trips Match:</b> Equipment number ko hum loader/transporter logs mein matching Door/Tipper No se auto-link karke coal/OB trips calculate karte hain.
                </li>
              </ul>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Diesel Purchases & Supplier Analytics Dashboard */}
          
          {/* Search & Filter Panel */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 pb-3 gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-800 font-sans flex items-center space-x-1.5">
                  <Filter className="w-4 h-4 text-purple-600" />
                  <span>Diesel Filter Engine & Special Lookup (खोज एवं विशेष विश्लेषण)</span>
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5 font-medium">Filter diesel purchases dynamically by supplier, select a single day, or search slips.</p>
              </div>
              
              {(startDate || endDate || searchQuery || selectedSupplier || singleDate) && (
                <button
                  onClick={handleResetFilters}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800 shrink-0 px-3 py-1 bg-indigo-50 hover:bg-indigo-100/80 rounded-xl transition-all"
                >
                  Reset All Filters (रीसेट करें)
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* 1. Supplier Selector */}
              <div className="md:col-span-4 space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                  Supplier / Vendor (विक्रेता)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">🏢</span>
                  <select
                    value={selectedSupplier}
                    onChange={e => setSelectedSupplier(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
                  >
                    <option value="">All Suppliers (सभी विक्रेता)</option>
                    {uniqueSuppliers.map((sup, idx) => (
                      <option key={idx} value={sup}>{sup}</option>
                    ))}
                  </select>
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[10px]">▼</div>
                </div>
              </div>

              {/* 2. Date Mode & Pickers */}
              <div className="md:col-span-5 space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                    Date Filter Mode (तिथि मोड)
                  </label>
                  
                  {/* Mode Toggles */}
                  <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setDieselDateMode('range')}
                      className={`py-0.5 px-2 text-[9px] font-bold rounded-md transition-all ${
                        dieselDateMode === 'range' ? 'bg-white text-slate-800 shadow-2xs' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Range (अवधि)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDieselDateMode('single')}
                      className={`py-0.5 px-2 text-[9px] font-bold rounded-md transition-all ${
                        dieselDateMode === 'single' ? 'bg-white text-slate-800 shadow-2xs' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Single Day (विशेष दिन)
                    </button>
                  </div>
                </div>

                {dieselDateMode === 'range' ? (
                  <div className="flex items-center space-x-2">
                    <div className="relative flex-1">
                      <input
                        type="date"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        title="Start Date"
                      />
                    </div>
                    <span className="text-[10px] text-slate-400 font-bold">to</span>
                    <div className="relative flex-1">
                      <input
                        type="date"
                        value={endDate}
                        onChange={e => setEndDate(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        title="End Date"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    {/* Date Input */}
                    <div className="relative flex-1">
                      <input
                        type="date"
                        value={singleDate}
                        onChange={e => setSingleDate(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        title="Pick Single Date"
                      />
                    </div>

                    {/* Quick Active Days Dropdown */}
                    <div className="relative flex-1">
                      <select
                        value={singleDate}
                        onChange={e => setSingleDate(e.target.value)}
                        className="w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
                      >
                        <option value="">-- Active Refill Days --</option>
                        {uniquePurchaseDates.slice(0, 15).map((d, idx) => (
                          <option key={idx} value={d}>
                            {new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} ({d})
                          </option>
                        ))}
                      </select>
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[10px]">▼</div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Search Bar */}
              <div className="md:col-span-3 space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                  Quick Search (पर्ची / गाड़ी / रिमार्क्स)
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Slip, vehicle no or note..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Quick Helper Presets Row */}
            <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 pt-1.5 border-t border-slate-100 gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-400">Quick Range (क्विक रेंज):</span>
                <button
                  type="button"
                  onClick={() => {
                    setDieselDateMode('range');
                    handlePresetFilter(7);
                  }}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold rounded-lg transition-all"
                >
                  7 Days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDieselDateMode('range');
                    handlePresetFilter(15);
                  }}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold rounded-lg transition-all"
                >
                  15 Days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDieselDateMode('range');
                    handlePresetFilter(30);
                  }}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold rounded-lg transition-all"
                >
                  30 Days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDieselDateMode('single');
                    const today = new Date().toISOString().split('T')[0];
                    setSingleDate(today);
                  }}
                  className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 font-bold rounded-lg transition-all"
                >
                  Today (आज)
                </button>
              </div>

              <div className="font-semibold text-slate-400">
                Found <span className="text-purple-600 font-extrabold">{dieselAnalyticsData.filtered.length}</span> bills matching criteria.
              </div>
            </div>
          </div>
          
          {/* 1. Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 animate-fade-in">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
              <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                <Fuel className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block font-sans">Diesel Sourced (खरीद)</span>
                <span className="text-lg font-extrabold text-emerald-800 font-sans">
                  {formatNumber(dieselAnalyticsData.totalLiters)} <span className="text-xs font-medium text-slate-400">L</span>
                </span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
              <div className="p-2.5 bg-purple-50 text-purple-700 rounded-xl">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block font-sans">Diesel Consumed (खपत)</span>
                <span className="text-lg font-extrabold text-purple-900 font-sans">
                  {formatNumber(filteredConsumedLiters)} <span className="text-xs font-medium text-slate-400">L</span>
                </span>
              </div>
            </div>

            <div className={`p-4 rounded-2xl border shadow-xs flex items-center space-x-3.5 ${
              netDieselBalanceChange >= 0 ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50/50 border-rose-200'
            }`}>
              <div className={`p-2.5 rounded-xl ${
                netDieselBalanceChange >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
              }`}>
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block font-sans">Net Stock Difference</span>
                <span className={`text-lg font-extrabold font-sans ${
                  netDieselBalanceChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}>
                  {netDieselBalanceChange >= 0 ? '+' : ''}{formatNumber(netDieselBalanceChange)} <span className="text-xs font-medium text-slate-400">L</span>
                </span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
              <div className="p-2.5 bg-amber-50 text-amber-700 rounded-xl font-sans flex items-center justify-center w-10 h-10">
                <span className="text-base font-black">₹</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block font-sans">Total Amount & Rate</span>
                <span className="text-lg font-extrabold text-slate-900 font-sans block leading-tight">
                  ₹{formatNumber(dieselAnalyticsData.totalCost)}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">₹{dieselAnalyticsData.averageRate.toFixed(2)}/L Avg</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-3.5">
              <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block font-sans">Refill Entries</span>
                <span className="text-lg font-extrabold text-slate-900 font-sans">
                  {dieselAnalyticsData.totalRefills} <span className="text-xs font-medium text-slate-400">Bills</span>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 2. Supplier share visualization & details */}
            <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-6">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 font-sans">Supplier Volume Distribution (विक्रेता विश्लेषण)</h3>
                <p className="text-xs text-slate-400 mt-0.5">Supplier shares sorted by total volume supplied in liters.</p>
              </div>

              {dieselAnalyticsData.suppliersList.length > 0 ? (
                <div className="space-y-4">
                  {dieselAnalyticsData.suppliersList.map((sup, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-extrabold text-slate-800">{sup.vendor}</span>
                        <span className="text-slate-500 font-medium">
                          <span className="font-bold text-slate-800">{formatNumber(sup.liters)} L</span> ({sup.percentage.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-indigo-600 h-full rounded-full transition-all duration-500" 
                          style={{ width: `${sup.percentage}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                        <span>Avg Rate: ₹{sup.avgRate.toFixed(2)} / L</span>
                        <span>Total Paid: ₹{formatNumber(sup.cost)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400 font-medium text-xs">
                  No purchases found.
                </div>
              )}
            </div>

            {/* Supplier Breakdown Table */}
            <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 font-sans">Supplier Summary Table</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Detailed statistics of each registered fuel supplier.</p>
                </div>
                <button
                  onClick={() => handleExportDieselCSV('supplier')}
                  className="flex items-center space-x-1.5 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-[11px] font-bold transition-all shadow-2xs shrink-0"
                  title="Export Supplier Summary Only (विक्रेता सारांश CSV)"
                >
                  <Download className="w-3 h-3 text-slate-500" />
                  <span>Export</span>
                </button>
              </div>

              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5">Supplier</th>
                      <th className="py-2.5 text-right">Liters</th>
                      <th className="py-2.5 text-right">Avg Rate</th>
                      <th className="py-2.5 text-right">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {dieselAnalyticsData.suppliersList.map((sup, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-2.5 font-bold text-slate-800">{sup.vendor}</td>
                        <td className="py-2.5 text-right font-mono font-bold text-slate-900">{formatNumber(sup.liters)}</td>
                        <td className="py-2.5 text-right font-mono">₹{sup.avgRate.toFixed(2)}</td>
                        <td className="py-2.5 text-right font-mono font-bold text-emerald-600">₹{formatNumber(sup.cost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-[10px] text-slate-400 italic text-center mt-4">
                * Real-time calculation including Google Sheets synchronized records.
              </div>
            </div>
          </div>

          {/* 3. Monthly Aggregations & Daily Detailed Logs (Split) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Monthly purchases breakdown */}
            <div className="xl:col-span-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 font-sans">Monthwise Purchases (मासिक रिपोर्ट)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Summary of monthly incoming volumes and expenses.</p>
                </div>
                <button
                  onClick={() => handleExportDieselCSV('monthly')}
                  className="flex items-center space-x-1.5 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-[11px] font-bold transition-all shadow-2xs shrink-0"
                  title="Export Monthwise Summary Only (मासिक रिपोर्ट CSV)"
                >
                  <Download className="w-3 h-3 text-slate-500" />
                  <span>Export</span>
                </button>
              </div>

              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5">Month</th>
                      <th className="py-2.5 text-right">Volume (L)</th>
                      <th className="py-2.5 text-right">Expense (₹)</th>
                      <th className="py-2.5 text-right">Avg/L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-mono">
                    {dieselAnalyticsData.monthlyList.length > 0 ? (
                      dieselAnalyticsData.monthlyList.map((m, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2.5 font-sans font-bold text-indigo-700 text-left">
                            {new Date(m.month + "-02").toLocaleDateString('en-IN', {
                              month: 'long',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-2.5 text-right font-bold text-slate-800">{formatNumber(m.liters)}</td>
                          <td className="py-2.5 text-right font-bold text-purple-700 font-sans">₹{formatNumber(m.cost)}</td>
                          <td className="py-2.5 text-right text-slate-500">₹{m.avgRate.toFixed(2)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400 font-semibold font-sans">
                          No monthly data available.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="text-[10px] text-slate-400 mt-4 border-t border-slate-100 pt-3 flex justify-between">
                <span>Total Active Months: {dieselAnalyticsData.monthlyList.length}</span>
                <span>Active Sourced</span>
              </div>
            </div>

            {/* Daily Detailed Timeline Logs */}
            <div className="xl:col-span-8 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 font-sans">Daywise Refill Details (दैनिक खरीद सूची)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Chronological ledger of diesel purchase slips and transactions.</p>
                </div>
                <button
                  onClick={() => handleExportDieselCSV('daywise')}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-2xs shrink-0"
                  title="Export Daywise Transactions Ledger Only (दैनिक चालान सूची CSV)"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>Export Ledger</span>
                </button>
              </div>

              <div className="overflow-x-auto mt-4 max-h-[350px] overflow-y-auto font-sans">
                <table className="w-full text-left border-collapse text-xs relative">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider sticky top-0">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Supplier</th>
                      <th className="py-2.5 px-3 text-right">Qty (L)</th>
                      <th className="py-2.5 px-3 text-right">Rate (₹)</th>
                      <th className="py-2.5 px-3 text-right">Total (₹)</th>
                      <th className="py-2.5 px-3">Slip No</th>
                      <th className="py-2.5 px-3">Vehicle No</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-mono">
                    {dieselAnalyticsData.filtered.length > 0 ? (
                      dieselAnalyticsData.filtered.map((p, idx) => {
                        const amt = p.totalAmount || (p.quantity * (p.rate || 0));
                        return (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-2.5 px-3 font-sans font-bold text-slate-800 text-left">
                              {new Date(p.date).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              })}
                            </td>
                            <td className="py-2.5 px-3 font-sans font-bold text-slate-900 text-left max-w-[120px] truncate" title={p.vendor}>
                              {p.vendor}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-indigo-600">{formatNumber(p.quantity)} L</td>
                            <td className="py-2.5 px-3 text-right text-slate-500">₹{p.rate ? p.rate.toFixed(2) : '-'}</td>
                            <td className="py-2.5 px-3 text-right font-bold text-emerald-600">₹{formatNumber(amt)}</td>
                            <td className="py-2.5 px-3 font-sans text-slate-600">{p.slipNumber || '-'}</td>
                            <td className="py-2.5 px-3 font-sans text-slate-600">{p.vehicleNo || '-'}</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 font-semibold font-sans">
                          No diesel purchases found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="text-[10px] text-slate-400 mt-4 flex justify-between font-sans border-t border-slate-100 pt-3">
                <span>Showing {dieselAnalyticsData.filtered.length} of {dieselPurchases.length} purchase entries</span>
                <span className="font-bold text-indigo-600">Verified & Synced</span>
              </div>
            </div>
          </div>

          {/* Guide/Info Box */}
          <div className="bg-purple-50 border border-purple-100 rounded-2xl p-4 flex items-start space-x-3 text-xs text-purple-800">
            <Info className="w-4.5 h-4.5 text-purple-600 shrink-0 mt-0.5" />
            <div className="leading-normal space-y-1 font-sans">
              <p className="font-bold">Diesel Supply & Sourcing Guidelines (डीजल आपूर्ति सूचना):</p>
              <ul className="list-disc pl-4 space-y-1 mt-1 text-purple-700/90 font-medium">
                <li><b>Total Sourced Diesel Volume:</b> Synced dynamically with primary Google Sheets purchases database.</li>
                <li><b>Rate Variations:</b> Automatically calculates weighted averages of fuel costs to determine exact fuel pricing indexes per supplier and month.</li>
                <li><b>Daywise ledger synchronization:</b> If any duplicate transaction is entered locally, the system automatically detects, merges, and updates it on sheets.</li>
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

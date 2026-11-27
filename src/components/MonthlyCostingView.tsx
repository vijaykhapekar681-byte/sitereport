import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart3, 
  Calendar, 
  Settings, 
  Save, 
  Check, 
  AlertCircle, 
  FileSpreadsheet, 
  Printer, 
  Sliders,
  Sparkles,
  TrendingUp,
  Info,
  TrendingDown,
  CalendarRange,
  LayoutGrid,
  Clock,
  Fuel
} from 'lucide-react';
import { 
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { 
  DieselPurchase, 
  DieselConsumption, 
  CoalProduction, 
  OverburdenRemoval, 
  ProductionTrip, 
  formatNumber,
  EquipmentReading,
  DropdownOptions
} from '../types';
import { normalizeDateToYYYYMMDD } from '../utils/sheets';
import { db } from '../utils/firebase';
import { collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';

interface MonthlyCostingViewProps {
  dieselPurchases: DieselPurchase[];
  dieselConsumptions: DieselConsumption[];
  coalProduction: CoalProduction[];
  overburdenRemovals: OverburdenRemoval[];
  productionTrips: ProductionTrip[];
  equipmentReadings: EquipmentReading[];
  options?: DropdownOptions;
}

export interface WclMonthlyReading {
  id: string; // e.g. "2026-06"
  hardQty: number;
  softQty: number;
  rhQty: number;
  nallahQty: number;
  tonesWcl: number;
}

export default function MonthlyCostingView({
  dieselPurchases,
  dieselConsumptions,
  coalProduction,
  overburdenRemovals,
  productionTrips,
  equipmentReadings,
  options
}: MonthlyCostingViewProps) {
  // Configurable Parameters
  const [avgTripFactor, setAvgTripFactor] = useState<number>(14);
  const [coalCumFactor, setCoalCumFactor] = useState<number>(1.6);
  const [showConfig, setShowConfig] = useState(false);

  // Financial Year Selector (Start Year)
  const [startYear, setStartYear] = useState<number>(2026);

  // WCL monthly manual entries from Firestore
  const [wclReadings, setWclReadings] = useState<Record<string, WclMonthlyReading>>({});
  const [isSaving, setIsSaving] = useState<Record<string, boolean>>({});
  const [saveStatus, setSaveStatus] = useState<Record<string, 'saved' | 'error' | null>>({});

  // Quick data entry states
  const [viewMode, setViewMode] = useState<'dashboard' | 'matrix'>('dashboard');
  const [selectedDashMonth, setSelectedDashMonth] = useState<string>('');
  const [selectedEntryMonth, setSelectedEntryMonth] = useState<string>('');
  const [formHardQty, setFormHardQty] = useState<string>('');
  const [formSoftQty, setFormSoftQty] = useState<string>('');
  const [formRhQty, setFormRhQty] = useState<string>('');
  const [formNallahQty, setFormNallahQty] = useState<string>('');
  const [formTonesWcl, setFormTonesWcl] = useState<string>('');
  const [formStatus, setFormStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Daily Readings Correction Panel states
  const [showInspector, setShowInspector] = useState(false);
  const [inspectMonth, setInspectMonth] = useState<string>('2026-06'); // default to June 2026
  const [inspectType, setInspectType] = useState<string>('Tipper'); // default to Tipper
  const [inspectEquipNo, setInspectEquipNo] = useState<string>('');

  // Editing state for a single day
  const [editingDay, setEditingDay] = useState<string | null>(null);
  const [editKms, setEditKms] = useState<string>('');
  const [editHrs, setEditHrs] = useState<string>('');
  const [editIsMeterReset, setEditIsMeterReset] = useState<boolean>(false);
  const [editManualHrs, setEditManualHrs] = useState<string>('');
  const [editManualKms, setEditManualKms] = useState<string>('');
  const [editOperator, setEditOperator] = useState<string>('');
  const [editRemarks, setEditRemarks] = useState<string>('');
  const [isSavingCorrection, setIsSavingCorrection] = useState<boolean>(false);

  // Dynamic list of equipment numbers for inspectType
  const inspectEquipNumbers = useMemo(() => {
    if (options && options.equipmentNos && options.equipmentNos[inspectType]) {
      return options.equipmentNos[inspectType];
    }
    const set = new Set<string>();
    equipmentReadings.forEach(r => {
      if (r.equipmentNo && getEquipmentType(r.equipmentNo, r.type) === inspectType) {
        set.add(r.equipmentNo);
      }
    });
    return Array.from(set).sort();
  }, [options, inspectType, equipmentReadings]);

  // Set default inspectEquipNo when inspectEquipNumbers changes
  useEffect(() => {
    if (inspectEquipNumbers.length > 0 && (!inspectEquipNo || !inspectEquipNumbers.includes(inspectEquipNo))) {
      setInspectEquipNo(inspectEquipNumbers[0]);
    }
  }, [inspectEquipNumbers, inspectEquipNo]);

  // Days list for selected inspectMonth
  const daysInInspectMonth = useMemo(() => {
    if (!inspectMonth) return [];
    const [yearStr, monthStr] = inspectMonth.split('-');
    const year = parseInt(yearStr);
    const monthNum = parseInt(monthStr);
    
    const days = [];
    const date = new Date(year, monthNum - 1, 1);
    while (date.getMonth() === monthNum - 1) {
      const dayStr = String(date.getDate()).padStart(2, '0');
      days.push(`${year}-${monthStr}-${dayStr}`);
      date.setDate(date.getDate() + 1);
    }
    return days;
  }, [inspectMonth]);

  // Maps of date strings to readings for selected vehicle
  const dayReadingsMap = useMemo(() => {
    const map = new Map<string, EquipmentReading>();
    if (!inspectEquipNo) return map;
    
    equipmentReadings.forEach(r => {
      if (r.equipmentNo && r.equipmentNo.trim().toLowerCase() === inspectEquipNo.trim().toLowerCase()) {
        map.set(normalizeDateToYYYYMMDD(r.date), r);
      }
    });
    return map;
  }, [equipmentReadings, inspectEquipNo]);

  // Fetch WCL readings in real-time from Firestore
  useEffect(() => {
    const colRef = collection(db, 'minems_wcl_monthly_readings');
    const unsubscribe = onSnapshot(colRef, (querySnapshot) => {
      const readings: Record<string, WclMonthlyReading> = {};
      querySnapshot.forEach((docSnap) => {
        readings[docSnap.id] = { id: docSnap.id, ...docSnap.data() } as WclMonthlyReading;
      });
      setWclReadings(readings);
    });
    return () => unsubscribe();
  }, []);

  // Save a single month's WCL readings to Firestore
  const saveWclReading = async (monthId: string, data: Partial<WclMonthlyReading>) => {
    setIsSaving(prev => ({ ...prev, [monthId]: true }));
    setSaveStatus(prev => ({ ...prev, [monthId]: null }));

    try {
      const docRef = doc(db, 'minems_wcl_monthly_readings', monthId);
      const existing = wclReadings[monthId] || {
        hardQty: 0,
        softQty: 0,
        rhQty: 0,
        nallahQty: 0,
        tonesWcl: 0
      };

      const payload = {
        hardQty: data.hardQty !== undefined ? data.hardQty : existing.hardQty,
        softQty: data.softQty !== undefined ? data.softQty : existing.softQty,
        rhQty: data.rhQty !== undefined ? data.rhQty : existing.rhQty,
        nallahQty: data.nallahQty !== undefined ? data.nallahQty : existing.nallahQty,
        tonesWcl: data.tonesWcl !== undefined ? data.tonesWcl : existing.tonesWcl,
      };

      await setDoc(docRef, payload, { merge: true });
      setSaveStatus(prev => ({ ...prev, [monthId]: 'saved' }));
      setTimeout(() => {
        setSaveStatus(prev => ({ ...prev, [monthId]: null }));
      }, 2000);
    } catch (err) {
      console.error('Error saving WCL reading to Firestore:', err);
      setSaveStatus(prev => ({ ...prev, [monthId]: 'error' }));
    } finally {
      setIsSaving(prev => ({ ...prev, [monthId]: false }));
    }
  };

  // List of 12 months for standard Indian Financial Year (April - March)
  const monthlyList = useMemo(() => {
    const months = [
      { num: 4, yearOffset: 0, label: 'Apr', fullName: 'April (अप्रैल)' },
      { num: 5, yearOffset: 0, label: 'May', fullName: 'May (मई)' },
      { num: 6, yearOffset: 0, label: 'Jun', fullName: 'June (जून)' },
      { num: 7, yearOffset: 0, label: 'Jul', fullName: 'July (जुलाई)' },
      { num: 8, yearOffset: 0, label: 'Aug', fullName: 'August (अगस्त)' },
      { num: 9, yearOffset: 0, label: 'Sep', fullName: 'September (सितंबर)' },
      { num: 10, yearOffset: 0, label: 'Oct', fullName: 'October (अक्टूबर)' },
      { num: 11, yearOffset: 0, label: 'Nov', fullName: 'November (नवंबर)' },
      { num: 12, yearOffset: 0, label: 'Dec', fullName: 'December (दिसंबर)' },
      { num: 1, yearOffset: 1, label: 'Jan', fullName: 'January (जनवरी)' },
      { num: 2, yearOffset: 1, label: 'Feb', fullName: 'February (फ़रवरी)' },
      { num: 3, yearOffset: 1, label: 'Mar', fullName: 'March (मार्च)' },
    ];

    return months.map(m => {
      const year = startYear + m.yearOffset;
      const monthStr = String(m.num).padStart(2, '0');
      const id = `${year}-${monthStr}`; // unique month identifier, e.g. "2026-04"
      const formattedLabel = `${m.label}-${String(year).slice(-2)}`; // e.g. "Apr-26"
      return {
        id,
        year,
        monthNum: m.num,
        label: formattedLabel,
        fullName: m.fullName
      };
    });
  }, [startYear]);

  // Set default selected month on mount or when monthlyList changes
  useEffect(() => {
    if (monthlyList.length > 0) {
      if (!selectedEntryMonth) {
        setSelectedEntryMonth(monthlyList[2]?.id || monthlyList[0].id); // default to Jun or first month
      }
      if (!selectedDashMonth) {
        setSelectedDashMonth(monthlyList[2]?.id || monthlyList[0].id); // default to Jun or first month
      }
    }
  }, [monthlyList, selectedEntryMonth, selectedDashMonth]);

  // Load existing values into the form when the selected month changes
  useEffect(() => {
    if (selectedEntryMonth) {
      const existing = wclReadings[selectedEntryMonth];
      if (existing) {
        setFormHardQty(existing.hardQty ? String(existing.hardQty) : '');
        setFormSoftQty(existing.softQty ? String(existing.softQty) : '');
        setFormRhQty(existing.rhQty ? String(existing.rhQty) : '');
        setFormNallahQty(existing.nallahQty ? String(existing.nallahQty) : '');
        setFormTonesWcl(existing.tonesWcl ? String(existing.tonesWcl) : '');
      } else {
        setFormHardQty('');
        setFormSoftQty('');
        setFormRhQty('');
        setFormNallahQty('');
        setFormTonesWcl('');
      }
    }
  }, [selectedEntryMonth, wclReadings]);

  // Save from quick entry form
  const handleQuickFormSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntryMonth) return;

    setFormStatus('saving');
    try {
      const docRef = doc(db, 'minems_wcl_monthly_readings', selectedEntryMonth);
      const payload = {
        hardQty: parseFloat(formHardQty) || 0,
        softQty: parseFloat(formSoftQty) || 0,
        rhQty: parseFloat(formRhQty) || 0,
        nallahQty: parseFloat(formNallahQty) || 0,
        tonesWcl: parseFloat(formTonesWcl) || 0,
      };
      await setDoc(docRef, payload, { merge: true });
      setFormStatus('saved');
      setTimeout(() => setFormStatus('idle'), 3000);
    } catch (err) {
      console.error('Error saving WCL reading from form:', err);
      setFormStatus('error');
    }
  };

  const handleStartEdit = (day: string, currentReading?: EquipmentReading) => {
    setEditingDay(day);
    if (currentReading) {
      setEditKms(currentReading.kms ? String(currentReading.kms) : '');
      setEditHrs(currentReading.hrs ? String(currentReading.hrs) : '');
      setEditIsMeterReset(!!currentReading.isMeterReset);
      setEditManualHrs(currentReading.manualHrs !== undefined ? String(currentReading.manualHrs) : '');
      setEditManualKms(currentReading.manualKms !== undefined ? String(currentReading.manualKms) : '');
      setEditOperator(currentReading.operatorName || '');
      setEditRemarks(currentReading.remarks || '');
    } else {
      setEditKms('');
      setEditHrs('');
      setEditIsMeterReset(false);
      setEditManualHrs('');
      setEditManualKms('');
      setEditOperator('');
      setEditRemarks('');
    }
  };

  const handleSaveCorrection = async (day: string) => {
    if (!inspectEquipNo) return;
    setIsSavingCorrection(true);
    try {
      const docId = `local_reading_${inspectEquipNo.trim().toLowerCase()}_${day}`;
      const docRef = doc(db, 'minems_local_equipment_readings', docId);
      
      const payload: any = {
        id: docId,
        date: day,
        equipmentNo: inspectEquipNo,
        type: inspectType,
        kms: parseFloat(editKms) || 0,
        hrs: parseFloat(editHrs) || 0,
        isMeterReset: editIsMeterReset,
        operatorName: editOperator || 'Unknown Operator',
        remarks: editRemarks || 'Corrected via Factor & Ratio page',
      };
      
      if (editIsMeterReset) {
        payload.manualHrs = parseFloat(editManualHrs) || 0;
        payload.manualKms = parseFloat(editManualKms) || 0;
      }
      
      await setDoc(docRef, payload, { merge: true });
      setEditingDay(null);
    } catch (err) {
      console.error('Error saving equipment reading correction:', err);
    } finally {
      setIsSavingCorrection(false);
    }
  };

  const handleResetReading = async (day: string, readingId: string) => {
    if (window.confirm('क्या आप इस सुधार (correction) को हटाकर मूल गूगल शीट रीडिंग पर वापस जाना चाहते हैं?')) {
      try {
        const docRef = doc(db, 'minems_local_equipment_readings', readingId);
        await deleteDoc(docRef);
      } catch (err) {
        console.error('Error deleting reading correction:', err);
      }
    }
  };

  const equipmentTypeMap = useMemo(() => {
    const map = new Map<string, string>();
    equipmentReadings.forEach(r => {
      if (r.equipmentNo && r.type && r.type !== 'Other') {
        map.set(r.equipmentNo.toLowerCase().trim(), r.type);
      }
    });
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

  // Compile detailed metrics for each month
  const monthlyData = useMemo(() => {
    let totals = {
      // Trips section
      hardTrips: 0,
      softTrips: 0,
      rhTrips: 0,
      nallahTrips: 0,
      totalObTrips: 0,
      coalTrips: 0,
      obCoalTrips: 0,
      tonesCoal: 0,

      // Diesel section
      dieselConsumed: 0,
      dieselPurchased: 0,

      // As Average section
      avgHardVolume: 0,
      avgSoftVolume: 0,
      avgRhVolume: 0,
      avgNallahVolume: 0,
      avgTotalObVolume: 0,
      avgCoalCum: 0,
      avgObQtyPlusCoalCum: 0,

      // As WCL section
      wclHardQty: 0,
      wclSoftQty: 0,
      wclRhQty: 0,
      wclNallahQty: 0,
      wclTotalObQty: 0,
      wclTones: 0,
      wclCoalCum: 0,
      wclObQtyPlusCoalCum: 0,

      // Detailed Costing grand totals
      excavWorkingHrs: 0,
      dozerWorkingHrs: 0,
      graderWorkingHrs: 0,
      tipperWorkingHrs: 0,
      jcbWorkingHrs: 0,
      drillWorkingHrs: 0,
      costingTotalObQty: 0,
      costingCoalCum: 0,
      costingTotalQtyObCoal: 0,
      costingDieselConsume: 0,

      excavDiesel: 0,
      dozerDiesel: 0,
      graderDiesel: 0,
      tipperDiesel: 0,
      lmvDiesel: 0,
      dieselTankerDiesel: 0,
      waterTankerDiesel: 0,
      jcbDiesel: 0,
      drillDiesel: 0,
      otherDiesel: 0,
    };

    const rows = monthlyList.map(month => {
      const prefix = month.id; // "YYYY-MM"

      // 1. Trips aggregate from productionTrips
      const filteredPTs = productionTrips.filter(pt => pt.date.startsWith(prefix));
      const hardTrips = filteredPTs.reduce((acc, x) => acc + (x.hardTrip || 0), 0);
      const softTrips = filteredPTs.reduce((acc, x) => acc + (x.softTrip || 0), 0);
      const rhTrips = filteredPTs.reduce((acc, x) => acc + (x.rhTrip || 0), 0);
      const nallahTrips = filteredPTs.reduce((acc, x) => acc + (x.nallahTrip || 0), 0);
      const totalObTrips = hardTrips + softTrips + rhTrips + nallahTrips;
      const coalTrips = filteredPTs.reduce((acc, x) => acc + (x.coalTrip || 0), 0);
      const obCoalTrips = totalObTrips + coalTrips;
      const tonesCoal = filteredPTs.reduce((acc, x) => acc + (x.tonesCoal || 0), 0);

      // 2. Diesel consumption & purchases
      const filteredConsumptions = dieselConsumptions.filter(dc => dc.date.startsWith(prefix));
      const dieselConsumed = filteredConsumptions.reduce((acc, x) => acc + (x.quantity || 0), 0);

      const filteredPurchases = dieselPurchases.filter(dp => dp.date.startsWith(prefix));
      const dieselPurchased = filteredPurchases.reduce((acc, x) => acc + (x.quantity || 0), 0);

      // 3. AS AVERAGE section (Based on constant factor)
      const avgHardVolume = hardTrips * avgTripFactor;
      const avgSoftVolume = softTrips * avgTripFactor;
      const avgRhVolume = rhTrips * avgTripFactor;
      const avgNallahVolume = nallahTrips * avgTripFactor;
      const avgTotalObVolume = avgHardVolume + avgSoftVolume + avgRhVolume + avgNallahVolume;
      const avgCoalCum = coalCumFactor > 0 ? tonesCoal / coalCumFactor : 0;
      const avgObQtyPlusCoalCum = avgTotalObVolume + avgCoalCum;
      
      const avgTonesPerTrip = coalTrips > 0 ? tonesCoal / coalTrips : 0;
      const avgFuelRatio = avgObQtyPlusCoalCum > 0 ? dieselConsumed / avgObQtyPlusCoalCum : 0;
      const avgRatio = tonesCoal > 0 ? avgTotalObVolume / tonesCoal : 0;

      // 4. AS WCL section (Manual + derived)
      const wcl = wclReadings[month.id] || {
        hardQty: 0,
        softQty: 0,
        rhQty: 0,
        nallahQty: 0,
        tonesWcl: 0
      };

      const wclHardQty = wcl.hardQty || 0;
      const wclSoftQty = wcl.softQty || 0;
      const wclRhQty = wcl.rhQty || 0;
      const wclNallahQty = wcl.nallahQty || 0;
      const wclTotalObQty = wclHardQty + wclSoftQty + wclRhQty + wclNallahQty;
      const wclTones = wcl.tonesWcl || 0;
      const wclCoalCum = coalCumFactor > 0 ? wclTones / coalCumFactor : 0;
      const wclObQtyPlusCoalCum = wclTotalObQty + wclCoalCum;

      const wclTripFactor = totalObTrips > 0 ? wclTotalObQty / totalObTrips : 0;
      const wclAvgTonPerTrip = coalTrips > 0 ? wclTones / coalTrips : 0;
      const wclFuelRatio = wclObQtyPlusCoalCum > 0 ? dieselConsumed / wclObQtyPlusCoalCum : 0;
      const wclRatio = wclTones > 0 ? wclTotalObQty / wclTones : 0;

      // Variance/Comparison indicators
      const ratioVariance = avgFuelRatio > 0 && wclFuelRatio > 0 
        ? ((wclFuelRatio - avgFuelRatio) / avgFuelRatio) * 100 
        : 0;

      // A. Equipment Working Hours (M/H) using "Closing minus Opening" logic per vehicle
      let excavWorkingHrs = 0;
      let dozerWorkingHrs = 0;
      let graderWorkingHrs = 0;
      let tipperWorkingHrs = 0;
      let jcbWorkingHrs = 0;
      let drillWorkingHrs = 0;

      const uniqueEquips = Array.from(new Set(equipmentReadings.map(r => r.equipmentNo?.trim()).filter(Boolean)));
      const start = `${prefix}-01`;

      uniqueEquips.forEach(eqNo => {
        const type = getEquipmentType(eqNo);
        if (!['Excavator', 'Dozer', 'Grader', 'Tipper', 'JCB & Loader', 'Drill Machine'].includes(type)) {
          return;
        }

        const eqReadings = equipmentReadings
          .filter(r => r.equipmentNo && r.equipmentNo.trim().toLowerCase() === eqNo.toLowerCase().trim())
          .sort((a, b) => a.date.localeCompare(b.date));

        const hReadings = eqReadings
          .filter(x => (x.hrs || 0) > 0)
          .map(x => ({ date: x.date, value: x.hrs, isMeterReset: x.isMeterReset, manualHrs: x.manualHrs }));

        const monthHReadings = hReadings.filter(r => r.date.startsWith(prefix));
        if (monthHReadings.length === 0) return;

        const clHrs = monthHReadings[monthHReadings.length - 1].value;
        const prevHrEntries = hReadings.filter(r => r.date < start);
        let opHr = 0;
        let usedPrevHr = false;
        if (prevHrEntries.length > 0) {
          const candidate = prevHrEntries[prevHrEntries.length - 1];
          const startD = new Date(start);
          const candD = new Date(candidate.date);
          const gapDays = (startD.getTime() - candD.getTime()) / (1000 * 3600 * 24);
          if (gapDays <= 10) {
            opHr = candidate.value;
            usedPrevHr = true;
          }
        }
        if (!usedPrevHr) {
          opHr = monthHReadings[0].value;
        }

        let work = 0;
        if (clHrs > 0 && opHr > 0) {
          work = Math.max(0, clHrs - opHr);
        }

        if (type === 'Excavator') excavWorkingHrs += work;
        else if (type === 'Dozer') dozerWorkingHrs += work;
        else if (type === 'Grader') graderWorkingHrs += work;
        else if (type === 'Tipper') tipperWorkingHrs += work;
        else if (type === 'JCB & Loader') jcbWorkingHrs += work;
        else if (type === 'Drill Machine') drillWorkingHrs += work;
      });

      // B. Diesel consumption by category
      let excavDiesel = 0;
      let dozerDiesel = 0;
      let graderDiesel = 0;
      let tipperDiesel = 0;
      let lmvDiesel = 0;
      let dieselTankerDiesel = 0;
      let waterTankerDiesel = 0;
      let jcbDiesel = 0;
      let drillDiesel = 0;
      let otherDiesel = 0;

      filteredConsumptions.forEach(c => {
        if (!c.equipmentNo) return;
        const type = getEquipmentType(c.equipmentNo, c.equipmentType);
        const qty = c.quantity || 0;
        
        if (type === 'Excavator') excavDiesel += qty;
        else if (type === 'Dozer') dozerDiesel += qty;
        else if (type === 'Grader') graderDiesel += qty;
        else if (type === 'Tipper') tipperDiesel += qty;
        else if (type === 'Lmv') lmvDiesel += qty;
        else if (type === 'Diesel Tanker') dieselTankerDiesel += qty;
        else if (type === 'Water Tanker') waterTankerDiesel += qty;
        else if (type === 'JCB & Loader') jcbDiesel += qty;
        else if (type === 'Drill Machine') drillDiesel += qty;
        else otherDiesel += qty;
      });

      const hasWcl = wclReadings[month.id] !== undefined && (
        (wclReadings[month.id].hardQty !== undefined && wclReadings[month.id].hardQty > 0) ||
        (wclReadings[month.id].softQty !== undefined && wclReadings[month.id].softQty > 0) ||
        (wclReadings[month.id].rhQty !== undefined && wclReadings[month.id].rhQty > 0) ||
        (wclReadings[month.id].nallahQty !== undefined && wclReadings[month.id].nallahQty > 0) ||
        (wclReadings[month.id].tonesWcl !== undefined && wclReadings[month.id].tonesWcl > 0)
      );

      const costingTotalObQty = hasWcl ? wclTotalObQty : 0;
      const costingCoalCum = hasWcl ? wclCoalCum : 0;
      const costingTotalQtyObCoal = hasWcl ? wclObQtyPlusCoalCum : 0;
      const costingDieselConsume = dieselConsumed;

      // C. Average Qty. Per Hrs.
      const excavAvgQtyHr = excavWorkingHrs > 0 ? costingTotalQtyObCoal / excavWorkingHrs : 0;
      const dozerAvgQtyHr = dozerWorkingHrs > 0 ? costingTotalQtyObCoal / dozerWorkingHrs : 0;
      const graderAvgQtyHr = graderWorkingHrs > 0 ? costingTotalQtyObCoal / graderWorkingHrs : 0;
      const tipperAvgQtyHr = tipperWorkingHrs > 0 ? costingTotalQtyObCoal / tipperWorkingHrs : 0;
      const lmvAvgQtyHr = lmvDiesel > 0 ? costingTotalQtyObCoal / lmvDiesel : 0;
      const dieselTankerAvgQtyHr = dieselTankerDiesel > 0 ? costingTotalQtyObCoal / dieselTankerDiesel : 0;
      const waterTankerAvgQtyHr = waterTankerDiesel > 0 ? costingTotalQtyObCoal / waterTankerDiesel : 0;
      const jcbAvgQtyHr = jcbWorkingHrs > 0 ? costingTotalQtyObCoal / jcbWorkingHrs : 0;
      const drillAvgQtyHr = drillWorkingHrs > 0 ? costingTotalQtyObCoal / drillWorkingHrs : 0;
      const otherAvgQtyHr = otherDiesel > 0 ? costingTotalQtyObCoal / otherDiesel : 0;

      // D. Diesel Factor Per CUM
      const excavFactor = costingTotalQtyObCoal > 0 ? excavDiesel / costingTotalQtyObCoal : 0;
      const dozerFactor = costingTotalQtyObCoal > 0 ? dozerDiesel / costingTotalQtyObCoal : 0;
      const graderFactor = costingTotalQtyObCoal > 0 ? graderDiesel / costingTotalQtyObCoal : 0;
      const tipperFactor = costingTotalQtyObCoal > 0 ? tipperDiesel / costingTotalQtyObCoal : 0;
      const lmvFactor = costingTotalQtyObCoal > 0 ? lmvDiesel / costingTotalQtyObCoal : 0;
      const dieselTankerFactor = costingTotalQtyObCoal > 0 ? dieselTankerDiesel / costingTotalQtyObCoal : 0;
      const waterTankerFactor = costingTotalQtyObCoal > 0 ? waterTankerDiesel / costingTotalQtyObCoal : 0;
      const jcbFactor = costingTotalQtyObCoal > 0 ? jcbDiesel / costingTotalQtyObCoal : 0;
      const drillFactor = costingTotalQtyObCoal > 0 ? drillDiesel / costingTotalQtyObCoal : 0;
      const otherFactor = costingTotalQtyObCoal > 0 ? otherDiesel / costingTotalQtyObCoal : 0;

      // Accumulate to grand totals
      totals.excavWorkingHrs += excavWorkingHrs;
      totals.dozerWorkingHrs += dozerWorkingHrs;
      totals.graderWorkingHrs += graderWorkingHrs;
      totals.tipperWorkingHrs += tipperWorkingHrs;
      totals.jcbWorkingHrs += jcbWorkingHrs;
      totals.drillWorkingHrs += drillWorkingHrs;
      totals.costingTotalObQty += costingTotalObQty;
      totals.costingCoalCum += costingCoalCum;
      totals.costingTotalQtyObCoal += costingTotalQtyObCoal;
      totals.costingDieselConsume += costingDieselConsume;

      totals.excavDiesel += excavDiesel;
      totals.dozerDiesel += dozerDiesel;
      totals.graderDiesel += graderDiesel;
      totals.tipperDiesel += tipperDiesel;
      totals.lmvDiesel += lmvDiesel;
      totals.dieselTankerDiesel += dieselTankerDiesel;
      totals.waterTankerDiesel += waterTankerDiesel;
      totals.jcbDiesel += jcbDiesel;
      totals.drillDiesel += drillDiesel;
      totals.otherDiesel += otherDiesel;

      // Update grand totals
      totals.hardTrips += hardTrips;
      totals.softTrips += softTrips;
      totals.rhTrips += rhTrips;
      totals.nallahTrips += nallahTrips;
      totals.totalObTrips += totalObTrips;
      totals.coalTrips += coalTrips;
      totals.obCoalTrips += obCoalTrips;
      totals.tonesCoal += tonesCoal;
      totals.dieselConsumed += dieselConsumed;
      totals.dieselPurchased += dieselPurchased;

      totals.avgHardVolume += avgHardVolume;
      totals.avgSoftVolume += avgSoftVolume;
      totals.avgRhVolume += avgRhVolume;
      totals.avgNallahVolume += avgNallahVolume;
      totals.avgTotalObVolume += avgTotalObVolume;
      totals.avgCoalCum += avgCoalCum;
      totals.avgObQtyPlusCoalCum += avgObQtyPlusCoalCum;

      totals.wclHardQty += wclHardQty;
      totals.wclSoftQty += wclSoftQty;
      totals.wclRhQty += wclRhQty;
      totals.wclNallahQty += wclNallahQty;
      totals.wclTotalObQty += wclTotalObQty;
      totals.wclTones += wclTones;
      totals.wclCoalCum += wclCoalCum;
      totals.wclObQtyPlusCoalCum += wclObQtyPlusCoalCum;

      return {
        ...month,
        // Trips
        hardTrips,
        softTrips,
        rhTrips,
        nallahTrips,
        totalObTrips,
        coalTrips,
        obCoalTrips,
        tonesCoal,
        // Diesel
        dieselConsumed,
        dieselPurchased,
        // Avg Model
        avgHardVolume,
        avgSoftVolume,
        avgRhVolume,
        avgNallahVolume,
        avgTotalObVolume,
        avgCoalCum,
        avgObQtyPlusCoalCum,
        avgTonesPerTrip,
        avgFuelRatio,
        avgRatio,
        // Wcl values
        wclHardQty,
        wclSoftQty,
        wclRhQty,
        wclNallahQty,
        wclTotalObQty,
        wclTones,
        wclCoalCum,
        wclObQtyPlusCoalCum,
        wclTripFactor,
        wclAvgTonPerTrip,
        wclFuelRatio,
        wclRatio,
        ratioVariance,

        // Detailed Costing Month Metrics
        excavWorkingHrs,
        dozerWorkingHrs,
        graderWorkingHrs,
        tipperWorkingHrs,
        jcbWorkingHrs,
        drillWorkingHrs,
        costingTotalObQty,
        costingCoalCum,
        costingTotalQtyObCoal,
        costingDieselConsume,

        excavAvgQtyHr,
        dozerAvgQtyHr,
        graderAvgQtyHr,
        tipperAvgQtyHr,
        lmvAvgQtyHr,
        dieselTankerAvgQtyHr,
        waterTankerAvgQtyHr,
        jcbAvgQtyHr,
        drillAvgQtyHr,
        otherAvgQtyHr,

        excavDiesel,
        dozerDiesel,
        graderDiesel,
        tipperDiesel,
        lmvDiesel,
        dieselTankerDiesel,
        waterTankerDiesel,
        jcbDiesel,
        drillDiesel,
        otherDiesel,

        excavFactor,
        dozerFactor,
        graderFactor,
        tipperFactor,
        lmvFactor,
        dieselTankerFactor,
        waterTankerFactor,
        jcbFactor,
        drillFactor,
        otherFactor,
      };
    });

    // Grand totals math
    const totalAvgTonesPerTrip = totals.coalTrips > 0 ? totals.tonesCoal / totals.coalTrips : 0;
    const totalAvgFuelRatio = totals.avgObQtyPlusCoalCum > 0 ? totals.dieselConsumed / totals.avgObQtyPlusCoalCum : 0;
    const totalAvgRatio = totals.tonesCoal > 0 ? totals.avgTotalObVolume / totals.tonesCoal : 0;
    
    const totalWclTripFactor = totals.totalObTrips > 0 ? totals.wclTotalObQty / totals.totalObTrips : 0;
    const totalWclAvgTonPerTrip = totals.coalTrips > 0 ? totals.wclTones / totals.coalTrips : 0;
    const totalWclFuelRatio = totals.wclObQtyPlusCoalCum > 0 ? totals.dieselConsumed / totals.wclObQtyPlusCoalCum : 0;
    const totalWclRatio = totals.wclTones > 0 ? totals.wclTotalObQty / totals.wclTones : 0;

    const totalRatioVariance = totalAvgFuelRatio > 0 && totalWclFuelRatio > 0
      ? ((totalWclFuelRatio - totalAvgFuelRatio) / totalAvgFuelRatio) * 100
      : 0;

    const totalCostingTotalQtyObCoal = totals.costingTotalQtyObCoal;

    const totalExcavAvgQtyHr = totals.excavWorkingHrs > 0 ? totalCostingTotalQtyObCoal / totals.excavWorkingHrs : 0;
    const totalDozerAvgQtyHr = totals.dozerWorkingHrs > 0 ? totalCostingTotalQtyObCoal / totals.dozerWorkingHrs : 0;
    const totalGraderAvgQtyHr = totals.graderWorkingHrs > 0 ? totalCostingTotalQtyObCoal / totals.graderWorkingHrs : 0;
    const totalTipperAvgQtyHr = totals.tipperWorkingHrs > 0 ? totalCostingTotalQtyObCoal / totals.tipperWorkingHrs : 0;
    const totalLmvAvgQtyHr = totals.lmvDiesel > 0 ? totalCostingTotalQtyObCoal / totals.lmvDiesel : 0;
    const totalDieselTankerAvgQtyHr = totals.dieselTankerDiesel > 0 ? totalCostingTotalQtyObCoal / totals.dieselTankerDiesel : 0;
    const totalWaterTankerAvgQtyHr = totals.waterTankerDiesel > 0 ? totalCostingTotalQtyObCoal / totals.waterTankerDiesel : 0;
    const totalJcbAvgQtyHr = totals.jcbWorkingHrs > 0 ? totalCostingTotalQtyObCoal / totals.jcbWorkingHrs : 0;
    const totalDrillAvgQtyHr = totals.drillWorkingHrs > 0 ? totalCostingTotalQtyObCoal / totals.drillWorkingHrs : 0;
    const totalOtherAvgQtyHr = totals.otherDiesel > 0 ? totalCostingTotalQtyObCoal / totals.otherDiesel : 0;

    const totalExcavFactor = totalCostingTotalQtyObCoal > 0 ? totals.excavDiesel / totalCostingTotalQtyObCoal : 0;
    const totalDozerFactor = totalCostingTotalQtyObCoal > 0 ? totals.dozerDiesel / totalCostingTotalQtyObCoal : 0;
    const totalGraderFactor = totalCostingTotalQtyObCoal > 0 ? totals.graderDiesel / totalCostingTotalQtyObCoal : 0;
    const totalTipperFactor = totalCostingTotalQtyObCoal > 0 ? totals.tipperDiesel / totalCostingTotalQtyObCoal : 0;
    const totalLmvFactor = totalCostingTotalQtyObCoal > 0 ? totals.lmvDiesel / totalCostingTotalQtyObCoal : 0;
    const totalDieselTankerFactor = totalCostingTotalQtyObCoal > 0 ? totals.dieselTankerDiesel / totalCostingTotalQtyObCoal : 0;
    const totalWaterTankerFactor = totalCostingTotalQtyObCoal > 0 ? totals.waterTankerDiesel / totalCostingTotalQtyObCoal : 0;
    const totalJcbFactor = totalCostingTotalQtyObCoal > 0 ? totals.jcbDiesel / totalCostingTotalQtyObCoal : 0;
    const totalDrillFactor = totalCostingTotalQtyObCoal > 0 ? totals.drillDiesel / totalCostingTotalQtyObCoal : 0;
    const totalOtherFactor = totalCostingTotalQtyObCoal > 0 ? totals.otherDiesel / totalCostingTotalQtyObCoal : 0;

    return {
      rows,
      totals: {
        ...totals,
        avgTonesPerTrip: totalAvgTonesPerTrip,
        avgFuelRatio: totalAvgFuelRatio,
        avgRatio: totalAvgRatio,
        wclTripFactor: totalWclTripFactor,
        wclAvgTonPerTrip: totalWclAvgTonPerTrip,
        wclFuelRatio: totalWclFuelRatio,
        wclRatio: totalWclRatio,
        ratioVariance: totalRatioVariance,

        excavAvgQtyHr: totalExcavAvgQtyHr,
        dozerAvgQtyHr: totalDozerAvgQtyHr,
        graderAvgQtyHr: totalGraderAvgQtyHr,
        tipperAvgQtyHr: totalTipperAvgQtyHr,
        lmvAvgQtyHr: totalLmvAvgQtyHr,
        dieselTankerAvgQtyHr: totalDieselTankerAvgQtyHr,
        waterTankerAvgQtyHr: totalWaterTankerAvgQtyHr,
        jcbAvgQtyHr: totalJcbAvgQtyHr,
        drillAvgQtyHr: totalDrillAvgQtyHr,
        otherAvgQtyHr: totalOtherAvgQtyHr,

        excavFactor: totalExcavFactor,
        dozerFactor: totalDozerFactor,
        graderFactor: totalGraderFactor,
        tipperFactor: totalTipperFactor,
        lmvFactor: totalLmvFactor,
        dieselTankerFactor: totalDieselTankerFactor,
        waterTankerFactor: totalWaterTankerFactor,
        jcbFactor: totalJcbFactor,
        drillFactor: totalDrillFactor,
        otherFactor: totalOtherFactor,
      }
    };
  }, [monthlyList, productionTrips, dieselConsumptions, dieselPurchases, avgTripFactor, coalCumFactor, wclReadings, equipmentReadings, readingsCalculatedDeltas]);

  // Chart data formatting
  const chartData = useMemo(() => {
    return monthlyData.rows
      .filter(r => r.hardTrips > 0 || r.softTrips > 0 || r.dieselConsumed > 0 || r.wclTotalObQty > 0)
      .map(r => ({
        name: r.label,
        'Avg OB Qty': Math.round(r.avgTotalObVolume),
        'WCL OB Qty': Math.round(r.wclTotalObQty),
        'Avg Fuel Ratio': parseFloat(r.avgFuelRatio.toFixed(3)),
        'WCL Fuel Ratio': parseFloat(r.wclFuelRatio.toFixed(3))
      }));
  }, [monthlyData]);

  // Dynamic status/insight texts
  const insightMetrics = useMemo(() => {
    const activeMonths = monthlyData.rows.filter(r => r.wclTotalObQty > 0);
    if (activeMonths.length === 0) return null;

    const avgWclTripFactor = activeMonths.reduce((acc, m) => acc + m.wclTripFactor, 0) / activeMonths.length;
    const factorDeviation = ((avgWclTripFactor - avgTripFactor) / avgTripFactor) * 100;
    
    return {
      activeMonthsCount: activeMonths.length,
      avgWclTripFactor,
      factorDeviation,
      suggestedFactor: parseFloat(avgWclTripFactor.toFixed(2))
    };
  }, [monthlyData, avgTripFactor]);

  const printReport = () => {
    window.print();
  };

  return (
    <div className="p-8 flex-1 flex flex-col space-y-6 print:p-0 print:bg-white bg-slate-50">
      {/* Top Controls Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs print:hidden">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center border border-indigo-100">
            <BarChart3 className="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Production Factor & Ratio (फ़ैक्टर और रेशियो)</h1>
            <p className="text-xs text-slate-500 font-medium">Monthly average comparison & surveyed WCL actual reconciliation</p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-3">
          {/* Financial Year Selector */}
          <div className="flex items-center space-x-2 bg-slate-100/80 p-1.5 rounded-xl border border-slate-200">
            <Calendar className="w-4 h-4 text-slate-500 ml-2" />
            <span className="text-xs font-bold text-slate-600">Financial Year:</span>
            <select
              value={startYear}
              onChange={(e) => setStartYear(Number(e.target.value))}
              className="bg-white border-0 text-xs font-bold text-slate-800 rounded-lg px-2 py-1 shadow-xs focus:ring-1 focus:ring-indigo-500 outline-none cursor-pointer"
            >
              <option value={2024}>FY 2024 - 2025 (Apr - Mar)</option>
              <option value={2025}>FY 2025 - 2026 (Apr - Mar)</option>
              <option value={2026}>FY 2026 - 2027 (Apr - Mar)</option>
              <option value={2027}>FY 2027 - 2028 (Apr - Mar)</option>
              <option value={2028}>FY 2028 - 2029 (Apr - Mar)</option>
            </select>
          </div>

          {/* Quick Config Toggle */}
          <button
            onClick={() => setShowConfig(!showConfig)}
            className={`p-2.5 rounded-xl border transition-all duration-200 flex items-center space-x-2 text-xs font-bold ${
              showConfig 
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Factors Config</span>
          </button>

          {/* Print Report */}
          <button
            onClick={printReport}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all duration-200 flex items-center space-x-2 shadow-xs"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Slide-out Factors Configurator */}
      <AnimatePresence>
        {showConfig && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden bg-gradient-to-r from-indigo-50/60 to-purple-50/60 p-5 rounded-2xl border border-indigo-100 flex flex-wrap gap-6 items-center print:hidden"
          >
            <div className="flex items-center space-x-2 text-indigo-950">
              <Sparkles className="w-5 h-5 text-indigo-600 shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider">Configure Factors</h3>
                <p className="text-[10px] text-indigo-600 font-semibold leading-none">Modify values used for auto-calculations</p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <label className="text-xs font-bold text-slate-700">Trip Factor (OB Vol / Trip):</label>
              <div className="flex items-center space-x-1">
                <input
                  type="number"
                  value={avgTripFactor}
                  onChange={(e) => setAvgTripFactor(Math.max(0.1, parseFloat(e.target.value) || 0))}
                  step="any"
                  className="w-16 p-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:ring-1 focus:ring-indigo-500 text-center"
                />
                <span className="text-[10px] text-slate-400 font-bold font-mono">m³</span>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <label className="text-xs font-bold text-slate-700">Coal Conversion Factor:</label>
              <div className="flex items-center space-x-1">
                <input
                  type="number"
                  value={coalCumFactor}
                  onChange={(e) => setCoalCumFactor(Math.max(0.1, parseFloat(e.target.value) || 0))}
                  step="any"
                  className="w-16 p-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:ring-1 focus:ring-indigo-500 text-center"
                />
                <span className="text-[10px] text-slate-400 font-bold font-mono">cum/ton</span>
              </div>
            </div>

            <p className="text-[11px] text-indigo-900/60 font-semibold italic max-w-sm ml-auto">
              * Changing these will instantly recalculate all "AS AVERAGE" rows below without modifying raw sheets data.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* View Mode Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-1 print:hidden">
        <button
          onClick={() => setViewMode('dashboard')}
          className={`px-4 py-2 text-xs font-bold rounded-t-xl border-t border-x -mb-[5px] transition-all duration-200 flex items-center space-x-2 cursor-pointer ${
            viewMode === 'dashboard'
              ? 'bg-white border-slate-200 text-indigo-600 font-extrabold shadow-xs relative z-10'
              : 'bg-slate-100/50 border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Monthwise Dashboard (Dash-1)</span>
        </button>
        <button
          onClick={() => setViewMode('matrix')}
          className={`px-4 py-2 text-xs font-bold rounded-t-xl border-t border-x -mb-[5px] transition-all duration-200 flex items-center space-x-2 cursor-pointer ${
            viewMode === 'matrix'
              ? 'bg-white border-slate-200 text-indigo-600 font-extrabold shadow-xs relative z-10'
              : 'bg-slate-100/50 border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Detailed Reconciliation Sheet (रेशियो और कॉस्टिंग शीट)</span>
        </button>
      </div>

      {viewMode === 'matrix' && (
        <>
          {/* Main Reconciliation Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:hidden">
        {/* Card 1: Fuel Factor Variance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between h-36 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Overall Fuel Ratio (Cons/Vol)</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 font-extrabold px-1.5 py-0.5 rounded">All Months</span>
          </div>

          <div className="flex items-baseline space-x-4 mt-2">
            <div>
              <div className="text-2xl font-mono font-bold text-slate-900">
                {monthlyData.totals.avgFuelRatio.toFixed(3)}
              </div>
              <span className="text-[10px] text-slate-400 font-bold">As Average</span>
            </div>
            
            <div className="h-8 border-r border-slate-100" />

            <div>
              <div className="text-2xl font-mono font-bold text-indigo-950">
                {monthlyData.totals.wclFuelRatio > 0 ? monthlyData.totals.wclFuelRatio.toFixed(3) : 'N/A'}
              </div>
              <span className="text-[10px] text-indigo-500 font-bold">As WCL (Survey)</span>
            </div>
          </div>

          <div className="mt-2.5 flex items-center space-x-1 text-xs font-bold">
            {monthlyData.totals.wclFuelRatio > 0 ? (
              monthlyData.totals.ratioVariance > 0 ? (
                <>
                  <TrendingUp className="w-3.5 h-3.5 text-rose-500" />
                  <span className="text-rose-600">WCL Fuel factor is {monthlyData.totals.ratioVariance.toFixed(1)}% higher</span>
                </>
              ) : (
                <>
                  <TrendingDown className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600">WCL Fuel factor is {Math.abs(monthlyData.totals.ratioVariance).toFixed(1)}% lower</span>
                </>
              )
            ) : (
              <span className="text-slate-400 flex items-center"><Info className="w-3.5 h-3.5 mr-1" /> Enter WCL Qty below to check variance</span>
            )}
          </div>
        </div>

        {/* Card 2: Trip Factor Deviation */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between h-36 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">OB Trip Factor (m³ / Trip)</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 font-extrabold px-1.5 py-0.5 rounded">All Months</span>
          </div>

          <div className="flex items-baseline space-x-4 mt-2">
            <div>
              <div className="text-2xl font-mono font-bold text-slate-900">
                {avgTripFactor.toFixed(1)}
              </div>
              <span className="text-[10px] text-slate-400 font-bold">Estimated</span>
            </div>

            <div className="h-8 border-r border-slate-100" />

            <div>
              <div className="text-2xl font-mono font-bold text-indigo-950">
                {monthlyData.totals.wclTripFactor > 0 ? monthlyData.totals.wclTripFactor.toFixed(2) : 'N/A'}
              </div>
              <span className="text-[10px] text-indigo-500 font-bold">WCL Actual</span>
            </div>
          </div>

          <div className="mt-2.5 flex items-center space-x-1 text-xs font-bold">
            {insightMetrics ? (
              insightMetrics.factorDeviation > 0 ? (
                <span className="text-emerald-600 flex items-center">
                  <TrendingUp className="w-3.5 h-3.5 mr-1 text-emerald-500" /> Actual trips carry {insightMetrics.factorDeviation.toFixed(1)}% more volume
                </span>
              ) : (
                <span className="text-rose-600 flex items-center">
                  <TrendingDown className="w-3.5 h-3.5 mr-1 text-rose-500" /> Trips carry {Math.abs(insightMetrics.factorDeviation).toFixed(1)}% less volume
                </span>
              )
            ) : (
              <span className="text-slate-400 flex items-center"><Info className="w-3.5 h-3.5 mr-1" /> Enter WCL Qty below to check actual volume factor</span>
            )}
          </div>
        </div>

        {/* Card 3: WCL Calibration Helper */}
        <div className="bg-indigo-950 text-white p-5 rounded-2xl shadow-md flex flex-col justify-between h-36 relative overflow-hidden">
          <div className="absolute right-0 bottom-0 translate-x-3 translate-y-3 opacity-10">
            <BarChart3 className="w-32 h-32 text-indigo-100" />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-indigo-200 uppercase tracking-wider">Calibration Recommendation</span>
            <span className="text-[9px] bg-indigo-800 text-indigo-200 font-extrabold px-1.5 py-0.5 rounded uppercase">AI Insights</span>
          </div>

          {insightMetrics ? (
            <div>
              <p className="text-xs text-indigo-100 font-semibold leading-snug">
                Based on {insightMetrics.activeMonthsCount} months of WCL surveyed actuals, your average trip factor deviates by <strong className="text-amber-300">{Math.abs(insightMetrics.factorDeviation).toFixed(1)}%</strong>.
              </p>
              <div className="mt-2 flex items-center justify-between text-xs font-black">
                <span className="text-indigo-200">Recommended Trip Factor:</span>
                <span className="text-amber-300 font-mono text-base">{insightMetrics.suggestedFactor} m³</span>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs text-indigo-200 font-semibold leading-relaxed">
                As soon as you enter WCL surveyed quantities for any month, the system will calculate the perfect calibrated trip factor to align daily estimates with official records.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* WCL Survey Data Quick Entry Form */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 p-6 rounded-2xl border border-slate-800 shadow-lg text-white print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center space-x-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-400 animate-pulse" />
              <h2 className="text-base font-bold text-white tracking-tight">WCL Survey Actuals Quick Entry (मासिक सर्वे रिपोर्ट)</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
              WCL से month-end होने के 8-10 दिन बाद प्राप्त accurate quantity यहाँ दर्ज करें। यहाँ से दर्ज की गई quantity सीधे उस महीने के <strong>AS WCL (Surveyed Actuals)</strong> कॉलम में सेव होगी और dynamic accurate comparison तुरंत जनरेट करेगी।
            </p>
          </div>

          <form onSubmit={handleQuickFormSave} className="flex flex-wrap items-end gap-3.5 bg-slate-800/40 p-4 rounded-xl border border-slate-700/50">
            {/* Select Month */}
            <div className="flex flex-col space-y-1">
              <span className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400">Select Month</span>
              <select
                value={selectedEntryMonth}
                onChange={(e) => setSelectedEntryMonth(e.target.value)}
                className="bg-slate-900 border border-slate-600 rounded-lg text-xs font-bold text-white px-2.5 py-1.5 focus:ring-1 focus:ring-blue-400 focus:outline-none cursor-pointer"
              >
                {monthlyList.map(m => (
                  <option key={m.id} value={m.id}>{m.fullName} ({m.label})</option>
                ))}
              </select>
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-5 gap-2.5">
              <div className="flex flex-col space-y-1 w-20">
                <span className="text-[9px] uppercase font-extrabold text-slate-400 tracking-wider">Hard Qty</span>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formHardQty}
                  onChange={(e) => setFormHardQty(e.target.value)}
                  className="bg-slate-900 border border-slate-600 rounded-lg text-xs font-mono font-bold text-white p-1.5 text-center focus:ring-1 focus:ring-blue-400 focus:outline-none"
                />
              </div>
              <div className="flex flex-col space-y-1 w-20">
                <span className="text-[9px] uppercase font-extrabold text-slate-400 tracking-wider">Soft Qty</span>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formSoftQty}
                  onChange={(e) => setFormSoftQty(e.target.value)}
                  className="bg-slate-900 border border-slate-600 rounded-lg text-xs font-mono font-bold text-white p-1.5 text-center focus:ring-1 focus:ring-blue-400 focus:outline-none"
                />
              </div>
              <div className="flex flex-col space-y-1 w-20">
                <span className="text-[9px] uppercase font-extrabold text-slate-400 tracking-wider">RH Qty</span>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formRhQty}
                  onChange={(e) => setFormRhQty(e.target.value)}
                  className="bg-slate-900 border border-slate-600 rounded-lg text-xs font-mono font-bold text-white p-1.5 text-center focus:ring-1 focus:ring-blue-400 focus:outline-none"
                />
              </div>
              <div className="flex flex-col space-y-1 w-20">
                <span className="text-[9px] uppercase font-extrabold text-slate-400 tracking-wider">Nallah Qty</span>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formNallahQty}
                  onChange={(e) => setFormNallahQty(e.target.value)}
                  className="bg-slate-900 border border-slate-600 rounded-lg text-xs font-mono font-bold text-white p-1.5 text-center focus:ring-1 focus:ring-blue-400 focus:outline-none"
                />
              </div>
              <div className="flex flex-col space-y-1 w-24">
                <span className="text-[9px] uppercase font-extrabold text-slate-400 tracking-wider">Tones WCL</span>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formTonesWcl}
                  onChange={(e) => setFormTonesWcl(e.target.value)}
                  className="bg-slate-900 border border-slate-600 rounded-lg text-xs font-mono font-bold text-white p-1.5 text-center focus:ring-1 focus:ring-blue-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Save Button */}
            <button
              type="submit"
              disabled={formStatus === 'saving'}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 text-white text-xs font-extrabold rounded-lg shadow-sm transition-all duration-200 flex items-center space-x-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{formStatus === 'saving' ? 'Saving...' : 'Save Qty'}</span>
            </button>
          </form>
        </div>

        {formStatus === 'saved' && (
          <div className="mt-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 animate-fadeIn">
            <Check className="w-4 h-4 shrink-0" />
            <span>WCL data saved successfully! Table data updated in real-time.</span>
          </div>
        )}
        {formStatus === 'error' && (
          <div className="mt-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Error saving WCL data. Please check connection and try again.</span>
          </div>
        )}
      </div>

      {/* Daily Readings Inspector & Correction Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs mt-4 print:hidden">
        <button
          onClick={() => setShowInspector(!showInspector)}
          className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/50 transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <CalendarRange className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">दैनिक रीडिंग जांचें और सुधारें (Daily Readings Inspector & Correction)</h3>
              <p className="text-xs text-slate-500 mt-0.5">वाहनों की दैनिक किलोमीटर/घंटे की रीडिंग देखें, बदलें, या नया मीटर फिट होने पर सुधार दर्ज करें</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
              {showInspector ? "बंद करें (Close)" : "खोलें (Expand)"}
            </span>
          </div>
        </button>

        <AnimatePresence>
          {showInspector && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="border-t border-slate-100 overflow-hidden bg-slate-50/30"
            >
              <div className="p-5 space-y-5">
                {/* Panel Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white p-4 rounded-xl border border-slate-150">
                  {/* Select Month */}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">महीना चुनें (Select Month)</label>
                    <select
                      value={inspectMonth}
                      onChange={(e) => setInspectMonth(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none bg-white cursor-pointer"
                    >
                      {monthlyList.map(m => (
                        <option key={m.id} value={m.id}>{m.fullName}</option>
                      ))}
                    </select>
                  </div>

                  {/* Select Equipment Type */}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">मशीनरी टाइप (Equipment Type)</label>
                    <select
                      value={inspectType}
                      onChange={(e) => setInspectType(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none bg-white cursor-pointer"
                    >
                      <option value="Tipper">Tipper</option>
                      <option value="Excavator">Excavator</option>
                      <option value="Dozer">Dozer</option>
                      <option value="Grader">Grader</option>
                      <option value="JCB & Loader">JCB & Loader</option>
                      <option value="Drill Machine">Drill Machine</option>
                      <option value="Lmv">LMV</option>
                      <option value="Diesel Tanker">Diesel Tanker</option>
                      <option value="Water Tanker">Water Tanker</option>
                    </select>
                  </div>

                  {/* Select Vehicle Number */}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">गाड़ी/मशीन नंबर (Equipment No)</label>
                    <select
                      value={inspectEquipNo}
                      onChange={(e) => setInspectEquipNo(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-slate-800 text-sm focus:outline-none bg-white cursor-pointer"
                      disabled={inspectEquipNumbers.length === 0}
                    >
                      {inspectEquipNumbers.length === 0 ? (
                        <option value="">No equipment found</option>
                      ) : (
                        inspectEquipNumbers.map(num => (
                          <option key={num} value={num}>{num}</option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {/* Helper Banner in Hindi */}
                <div className="bg-amber-50/60 border border-amber-200/50 p-3.5 rounded-xl text-xs text-amber-800 leading-relaxed font-semibold">
                  💡 <strong>महत्वपूर्ण निर्देश:</strong> यदि इस वाहन का आवर-मीटर (Hrs Meter) या ओडोमीटर (KM Odometer) खराब हुआ था और नया मीटर लगाया गया है, तो जिस दिन नया मीटर फिट किया गया था, उस तारीख के सामने <strong>"सुधारें/बदलें"</strong> पर क्लिक करें, फिर <strong>"Meter Replaced / Reset?" (मीटर बदला/रीसेट हुआ?)</strong> चेकबॉक्स को ऑन करें और आज जितने घंटे चले (Actual Day Hrs) या जितने किलोमीटर चले (Actual Day KMs) दर्ज करें। इससे DPR और कॉस्टिंग रिपोर्ट के कुल घंटे बिलकुल सटीक रहेंगे!
                </div>

                {/* Daily Readings Table */}
                <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse font-sans text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                        <th className="px-4 py-3 min-w-[100px]">तारीख (Date)</th>
                        <th className="px-4 py-3">डेटा स्रोत (Source)</th>
                        <th className="px-4 py-3">Hour Meter (Hrs)</th>
                        <th className="px-4 py-3">Odometer (KMs)</th>
                        <th className="px-4 py-3 text-center">मीटर बदला? (Reset)</th>
                        <th className="px-4 py-3 bg-indigo-50/10 text-indigo-950 font-bold text-center">चले घंटे (Hrs Run)</th>
                        <th className="px-4 py-3 bg-indigo-50/10 text-indigo-950 font-bold text-center">चले किलोमीटर (KM Run)</th>
                        <th className="px-4 py-3">टिप्पणी (Remarks)</th>
                        <th className="px-4 py-3 text-center min-w-[120px]">क्रिया (Action)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {daysInInspectMonth.map(day => {
                        const reading = dayReadingsMap.get(day);
                        const isEditing = editingDay === day;
                        
                        const deltaKey = `${day}_${(inspectEquipNo || '').trim().toLowerCase()}`;
                        const delta = readingsCalculatedDeltas.get(deltaKey) || { hrsRun: 0, kmsRun: 0 };

                        const isGs = reading && reading.id?.startsWith('gs-');
                        const isLocal = reading && !isGs;

                        // Parse friendly date
                        const d = new Date(day);
                        const weekday = d.toLocaleDateString('hi-IN', { weekday: 'short' });
                        const dateFormatted = `${d.getDate().toString().padStart(2, '0')}-${(d.getMonth() + 1).toString().padStart(2, '0')} (${weekday})`;

                        return (
                          <tr key={day} className={`hover:bg-slate-50/30 transition-colors ${isEditing ? 'bg-indigo-50/10' : ''}`}>
                            {/* Date */}
                            <td className="px-4 py-2.5 font-mono font-bold text-slate-700">{dateFormatted}</td>
                            
                            {/* Source */}
                            <td className="px-4 py-2.5">
                              {reading ? (
                                isGs ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                    गूगल शीट (Google Sheets)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200">
                                    ऐप सुधार (App Corrected)
                                  </span>
                                )
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200">
                                  दर्ज नहीं (No Data)
                                </span>
                              )}
                            </td>

                            {isEditing ? (
                              <>
                                {/* Edit Hrs */}
                                <td className="px-2 py-1.5">
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={editHrs}
                                    onChange={(e) => setEditHrs(e.target.value)}
                                    placeholder="Hrs Reading"
                                    className="w-24 p-1 rounded border border-slate-300 text-xs font-mono font-bold focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
                                  />
                                </td>
                                {/* Edit KMs */}
                                <td className="px-2 py-1.5">
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={editKms}
                                    onChange={(e) => setEditKms(e.target.value)}
                                    placeholder="KM Reading"
                                    className="w-24 p-1 rounded border border-slate-300 text-xs font-mono font-bold focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
                                  />
                                </td>
                                {/* Edit Is Reset */}
                                <td className="px-4 py-1.5 text-center">
                                  <input
                                    type="checkbox"
                                    checked={editIsMeterReset}
                                    onChange={(e) => setEditIsMeterReset(e.target.checked)}
                                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                                  />
                                </td>
                                {/* Manual calculations input if Reset */}
                                <td colSpan={2} className="px-4 py-1.5 bg-indigo-50/10">
                                  {editIsMeterReset ? (
                                    <div className="flex items-center space-x-2.5 bg-amber-50 p-1.5 rounded border border-amber-200">
                                      <div className="flex items-center space-x-1">
                                        <span className="text-[10px] font-bold text-slate-500">आज घंटे:</span>
                                        <input
                                          type="number"
                                          step="0.1"
                                          value={editManualHrs}
                                          onChange={(e) => setEditManualHrs(e.target.value)}
                                          placeholder="Hrs Run"
                                          className="w-14 p-1 rounded border bg-white border-slate-300 text-[11px] font-mono font-bold"
                                        />
                                      </div>
                                      <div className="flex items-center space-x-1">
                                        <span className="text-[10px] font-bold text-slate-500">आज KM:</span>
                                        <input
                                          type="number"
                                          step="0.1"
                                          value={editManualKms}
                                          onChange={(e) => setEditManualKms(e.target.value)}
                                          placeholder="KMs Run"
                                          className="w-14 p-1 rounded border bg-white border-slate-300 text-[11px] font-mono font-bold"
                                        />
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-[10px] text-slate-400 italic">Delta is auto-calculated</span>
                                  )}
                                </td>
                                {/* Edit Remarks */}
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    value={editRemarks}
                                    onChange={(e) => setEditRemarks(e.target.value)}
                                    placeholder="Remarks (टिप्पणी)"
                                    className="w-full min-w-[120px] p-1 rounded border border-slate-300 text-xs"
                                  />
                                </td>
                                {/* Edit Actions */}
                                <td className="px-4 py-1.5 text-center flex items-center justify-center space-x-1.5">
                                  <button
                                    onClick={() => handleSaveCorrection(day)}
                                    disabled={isSavingCorrection}
                                    className="px-2 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-[11px] font-bold transition flex items-center space-x-1"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>सेव</span>
                                  </button>
                                  <button
                                    onClick={() => setEditingDay(null)}
                                    className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[11px] font-bold transition"
                                  >
                                    रद्द
                                  </button>
                                </td>
                              </>
                            ) : (
                              <>
                                {/* Display Hour Meter */}
                                <td className="px-4 py-2.5 font-mono font-bold text-slate-700">
                                  {reading ? reading.hrs.toFixed(1) : '-'}
                                </td>
                                {/* Display KMs */}
                                <td className="px-4 py-2.5 font-mono text-slate-600">
                                  {reading ? reading.kms.toFixed(1) : '-'}
                                </td>
                                {/* Display Is Reset */}
                                <td className="px-4 py-2.5 text-center">
                                  {reading?.isMeterReset ? (
                                    <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-800">
                                      हाँ (Yes)
                                    </span>
                                  ) : (
                                    <span className="text-slate-300">-</span>
                                  )}
                                </td>
                                {/* Display Hrs Run */}
                                <td className="px-4 py-2.5 font-mono font-extrabold text-teal-700 bg-teal-50/10 text-center">
                                  {reading ? delta.hrsRun.toFixed(1) : '-'}
                                </td>
                                {/* Display KMs Run */}
                                <td className="px-4 py-2.5 font-mono text-slate-600 bg-teal-50/10 text-center">
                                  {reading ? delta.kmsRun.toFixed(1) : '-'}
                                </td>
                                {/* Display Remarks */}
                                <td className="px-4 py-2.5 text-slate-500 italic max-w-[160px] truncate" title={reading?.remarks}>
                                  {reading?.remarks || '-'}
                                </td>
                                {/* Display Actions */}
                                <td className="px-4 py-2.5 text-center flex items-center justify-center space-x-1.5">
                                  <button
                                    onClick={() => handleStartEdit(day, reading)}
                                    className="px-2 py-1 text-indigo-600 hover:bg-indigo-50 font-bold rounded transition border border-indigo-100 text-[11px]"
                                  >
                                    सुधारें (Correct)
                                  </button>
                                  {isLocal && (
                                    <button
                                      onClick={() => handleResetReading(day, reading.id)}
                                      className="px-1.5 py-1 text-rose-600 hover:bg-rose-50 rounded transition border border-rose-100 text-[11px]"
                                      title="मूल गूगल शीट डेटा पर रीसेट करें"
                                    >
                                      हटाएं
                                    </button>
                                  )}
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Unified Multi-Column Report Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/40 print:hidden">
          <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
            <FileSpreadsheet className="w-4 h-4 text-slate-500" />
            <span>Monthly Factor & Ratio Matrix</span>
          </h2>
          <span className="text-[10px] font-bold text-slate-400 bg-white px-2.5 py-1 rounded-lg border">
            * All volume quantities in Cubic Meters (m³), weight in Tonnes (t), fuel in Liters (L)
          </span>
        </div>

        <div className="overflow-x-auto max-w-full">
          <table className="w-full text-left border-collapse separate border-spacing-0 font-sans text-[11px]">
            <thead>
              {/* Main Heading Group Row */}
              <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase text-center h-10 border-b border-slate-200">
                <th rowSpan={2} className="px-3 py-2 border-b border-r border-slate-200 sticky left-0 bg-slate-100 z-30 text-left min-w-[70px]">Month</th>
                
                {/* Trips */}
                <th colSpan={8} className="px-4 py-2 border-b border-r border-slate-200 bg-indigo-50/20 text-center text-indigo-950 font-extrabold tracking-wide">
                  TRIPS (From Daily Entry)
                </th>

                {/* Diesel */}
                <th colSpan={2} className="px-4 py-2 border-b border-r border-slate-200 bg-amber-50/10 text-center text-amber-950 font-extrabold tracking-wide">
                  DIESEL
                </th>

                {/* AS AVERAGE */}
                <th colSpan={9} className="px-4 py-2 border-b border-r border-slate-200 bg-purple-50/10 text-center text-purple-950 font-extrabold tracking-wide">
                  AS AVERAGE ({avgTripFactor} m³)
                </th>

                {/* AS WCL */}
                <th colSpan={12} className="px-4 py-2 border-b bg-blue-50/10 text-center text-blue-950 font-extrabold tracking-wide">
                  AS WCL (Surveyed Actuals)
                </th>
              </tr>

              {/* Sub Columns Row */}
              <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600 text-right h-10 border-b border-slate-200">
                {/* Trips Cols */}
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700">Hard</th>
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700">Soft</th>
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700">RH</th>
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700">Nallah</th>
                <th className="px-2 py-2 border-r border-slate-200 font-extrabold text-indigo-900 bg-indigo-50/10">Total OB</th>
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700">OB+Coal</th>
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700">Coal</th>
                <th className="px-2 py-2 border-r border-slate-300 font-extrabold text-indigo-950">Tones</th>

                {/* Diesel Cols */}
                <th className="px-2 py-2 border-r border-slate-200 text-amber-900 bg-amber-50/10">Consume</th>
                <th className="px-2 py-2 border-r border-slate-300 text-slate-700">Purchase</th>

                {/* AS AVERAGE Cols */}
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">Hard</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">Soft</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">RH</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">Nallah</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-900 font-black bg-purple-50/20">Total OB</th>
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700 font-bold">Coal Cum</th>
                <th className="px-2 py-2 border-r border-slate-200 font-extrabold text-purple-950 bg-purple-100/30">OB+Coal</th>
                <th className="px-2 py-2 border-r border-slate-200 font-extrabold text-emerald-800 bg-emerald-50/10">Fuel Fact</th>
                <th className="px-2 py-2 border-r border-slate-300 font-extrabold text-indigo-800 bg-indigo-50/10">Ratio</th>

                {/* AS WCL Cols */}
                <th className="px-2.5 py-2 border-r border-slate-200 text-blue-900 bg-blue-50/40 text-center min-w-[100px]">Hard Qty</th>
                <th className="px-2.5 py-2 border-r border-slate-200 text-blue-900 bg-blue-50/40 text-center min-w-[100px]">Soft Qty</th>
                <th className="px-2.5 py-2 border-r border-slate-200 text-blue-900 bg-blue-50/40 text-center min-w-[100px]">RH Qty</th>
                <th className="px-2.5 py-2 border-r border-slate-200 text-blue-900 bg-blue-50/40 text-center min-w-[100px]">Nallah Qty</th>
                <th className="px-2 py-2 border-r border-slate-200 font-black text-blue-950 bg-blue-100/30">Total OB</th>
                <th className="px-2.5 py-2 border-r border-slate-200 text-blue-900 bg-blue-50/40 text-center min-w-[100px]">Tones</th>
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700 font-bold">Coal Cum</th>
                <th className="px-2 py-2 border-r border-slate-200 font-black text-blue-950 bg-blue-100/30">OB+Coal</th>
                <th className="px-2 py-2 border-r border-slate-200 font-extrabold text-teal-800">Trip Fact</th>
                <th className="px-2 py-2 border-r border-slate-200 text-slate-700">Avg T/T</th>
                <th className="px-2 py-2 border-r border-slate-200 font-black text-emerald-950 bg-emerald-100/20">Fuel Fact</th>
                <th className="px-2 py-2 font-black text-indigo-950 bg-indigo-100/20">Ratio</th>
              </tr>
            </thead>
            <tbody>
              {/* Grand Total Row on TOP, styled exactly like their Google Sheet screenshot */}
              <tr className="bg-amber-50 font-bold text-slate-900 text-right h-10 border-b-2 border-slate-300">
                <td className="px-3 py-2 border-r border-slate-200 text-left sticky left-0 bg-amber-50 uppercase z-10 text-[10px] font-black tracking-wide">Total</td>
                
                {/* Trips Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono">{formatNumber(monthlyData.totals.hardTrips)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono">{formatNumber(monthlyData.totals.softTrips)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono">{formatNumber(monthlyData.totals.rhTrips)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono">{formatNumber(monthlyData.totals.nallahTrips)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-indigo-900 bg-indigo-50/20">{formatNumber(monthlyData.totals.totalObTrips)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono">{formatNumber(monthlyData.totals.obCoalTrips)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono">{formatNumber(monthlyData.totals.coalTrips)}</td>
                <td className="px-2 py-2 border-r border-slate-300 font-mono text-indigo-950">{formatNumber(monthlyData.totals.tonesCoal)}</td>

                {/* Diesel Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-900 bg-amber-50/10">{formatNumber(monthlyData.totals.dieselConsumed)}</td>
                <td className="px-2 py-2 border-r border-slate-300 font-mono">{formatNumber(monthlyData.totals.dieselPurchased)}</td>

                {/* AS AVERAGE Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{formatNumber(monthlyData.totals.avgHardVolume)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{formatNumber(monthlyData.totals.avgSoftVolume)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{formatNumber(monthlyData.totals.avgRhVolume)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{formatNumber(monthlyData.totals.avgNallahVolume)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-900 bg-purple-100/10">{formatNumber(monthlyData.totals.avgTotalObVolume)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-slate-700">{formatNumber(monthlyData.totals.avgCoalCum)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-950 bg-purple-100/20">{formatNumber(monthlyData.totals.avgObQtyPlusCoalCum)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800 bg-emerald-50/10">{monthlyData.totals.avgFuelRatio > 0 ? monthlyData.totals.avgFuelRatio.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-300 font-mono text-indigo-800 bg-indigo-50/10">{monthlyData.totals.avgRatio > 0 ? monthlyData.totals.avgRatio.toFixed(2) : '-'}</td>

                {/* AS WCL Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-blue-900 bg-blue-50/20">{formatNumber(monthlyData.totals.wclHardQty, 2)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-blue-900 bg-blue-50/20">{formatNumber(monthlyData.totals.wclSoftQty, 2)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-blue-900 bg-blue-50/20">{formatNumber(monthlyData.totals.wclRhQty, 2)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-blue-900 bg-blue-50/20">{formatNumber(monthlyData.totals.wclNallahQty, 2)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-blue-950 bg-blue-100/20">{formatNumber(monthlyData.totals.wclTotalObQty, 2)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-blue-900 bg-blue-50/20">{formatNumber(monthlyData.totals.wclTones, 2)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-slate-700">{formatNumber(monthlyData.totals.wclCoalCum, 2)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-blue-950 bg-blue-100/20">{formatNumber(monthlyData.totals.wclObQtyPlusCoalCum, 2)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-teal-800">{monthlyData.totals.wclTripFactor > 0 ? monthlyData.totals.wclTripFactor.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-slate-700">{monthlyData.totals.wclAvgTonPerTrip > 0 ? monthlyData.totals.wclAvgTonPerTrip.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-950 bg-emerald-100/30">{monthlyData.totals.wclFuelRatio > 0 ? monthlyData.totals.wclFuelRatio.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 font-mono text-indigo-950 bg-indigo-100/30">{monthlyData.totals.wclRatio > 0 ? monthlyData.totals.wclRatio.toFixed(2) : '-'}</td>
              </tr>

              {/* Monthly Rows */}
              {monthlyData.rows.map((row) => {
                const isSavingThis = isSaving[row.id];
                const statusThis = saveStatus[row.id];

                return (
                  <tr key={row.id} className="hover:bg-slate-50 border-b border-slate-100 text-right h-12">
                    {/* Month Label Column */}
                    <td className="px-3 py-2 border-r border-slate-200 text-left sticky left-0 bg-white font-bold text-slate-800 text-[11px] z-10">
                      <div className="flex flex-col">
                        <span>{row.label}</span>
                        <span className="text-[8px] text-slate-400 font-semibold leading-none">{row.fullName.split(' ')[0]}</span>
                      </div>
                    </td>

                    {/* Trips */}
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.hardTrips > 0 ? formatNumber(row.hardTrips) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.softTrips > 0 ? formatNumber(row.softTrips) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.rhTrips > 0 ? formatNumber(row.rhTrips) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.nallahTrips > 0 ? formatNumber(row.nallahTrips) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-200 font-mono font-bold text-indigo-900 bg-indigo-50/10">{row.totalObTrips > 0 ? formatNumber(row.totalObTrips) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.obCoalTrips > 0 ? formatNumber(row.obCoalTrips) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.coalTrips > 0 ? formatNumber(row.coalTrips) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-300 font-mono font-bold text-indigo-950">{row.tonesCoal > 0 ? formatNumber(row.tonesCoal) : '-'}</td>

                    {/* Diesel */}
                    <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-900 bg-amber-50/10 font-bold">{row.dieselConsumed > 0 ? formatNumber(row.dieselConsumed) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-300 font-mono text-slate-600">{row.dieselPurchased > 0 ? formatNumber(row.dieselPurchased) : '-'}</td>

                    {/* AS AVERAGE */}
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.avgHardVolume > 0 ? formatNumber(row.avgHardVolume) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.avgSoftVolume > 0 ? formatNumber(row.avgSoftVolume) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.avgRhVolume > 0 ? formatNumber(row.avgRhVolume) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.avgNallahVolume > 0 ? formatNumber(row.avgNallahVolume) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-200 font-mono font-bold text-purple-900 bg-purple-50/10">{row.avgTotalObVolume > 0 ? formatNumber(row.avgTotalObVolume) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-500">{row.avgCoalCum > 0 ? formatNumber(row.avgCoalCum) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-200 font-mono font-bold text-purple-950 bg-purple-100/20">{row.avgObQtyPlusCoalCum > 0 ? formatNumber(row.avgObQtyPlusCoalCum) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800 bg-emerald-50/5">{row.avgFuelRatio > 0 ? row.avgFuelRatio.toFixed(3) : '-'}</td>
                    <td className="px-2 py-2 border-r border-slate-300 font-mono text-indigo-800 bg-indigo-50/5">{row.avgRatio > 0 ? row.avgRatio.toFixed(2) : '-'}</td>

                    {/* AS WCL - EDITABLE INPUT FIELDS */}
                    
                    {/* WCL Hard Qty */}
                    <td className="p-1 border-r border-slate-200 bg-blue-50/5 text-center min-w-[100px] print:p-2">
                      <div className="relative flex items-center justify-center">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="-"
                          value={wclReadings[row.id]?.hardQty || ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                            saveWclReading(row.id, { hardQty: val });
                          }}
                          className="w-full h-8 px-1 text-center bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 font-mono text-xs font-bold text-blue-900 focus:outline-none focus:bg-white rounded transition-all duration-150 print:hidden"
                        />
                        <span className="hidden print:inline font-mono font-bold text-blue-900">
                          {row.wclHardQty > 0 ? row.wclHardQty.toFixed(1) : '-'}
                        </span>
                      </div>
                    </td>

                    {/* WCL Soft Qty */}
                    <td className="p-1 border-r border-slate-200 bg-blue-50/5 text-center min-w-[100px] print:p-2">
                      <div className="relative flex items-center justify-center">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="-"
                          value={wclReadings[row.id]?.softQty || ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                            saveWclReading(row.id, { softQty: val });
                          }}
                          className="w-full h-8 px-1 text-center bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 font-mono text-xs font-bold text-blue-900 focus:outline-none focus:bg-white rounded transition-all duration-150 print:hidden"
                        />
                        <span className="hidden print:inline font-mono font-bold text-blue-900">
                          {row.wclSoftQty > 0 ? row.wclSoftQty.toFixed(1) : '-'}
                        </span>
                      </div>
                    </td>

                    {/* WCL RH Qty */}
                    <td className="p-1 border-r border-slate-200 bg-blue-50/5 text-center min-w-[100px] print:p-2">
                      <div className="relative flex items-center justify-center">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="-"
                          value={wclReadings[row.id]?.rhQty || ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                            saveWclReading(row.id, { rhQty: val });
                          }}
                          className="w-full h-8 px-1 text-center bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 font-mono text-xs font-bold text-blue-900 focus:outline-none focus:bg-white rounded transition-all duration-150 print:hidden"
                        />
                        <span className="hidden print:inline font-mono font-bold text-blue-900">
                          {row.wclRhQty > 0 ? row.wclRhQty.toFixed(1) : '-'}
                        </span>
                      </div>
                    </td>

                    {/* WCL Nallah Qty */}
                    <td className="p-1 border-r border-slate-200 bg-blue-50/5 text-center min-w-[100px] print:p-2">
                      <div className="relative flex items-center justify-center">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="-"
                          value={wclReadings[row.id]?.nallahQty || ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                            saveWclReading(row.id, { nallahQty: val });
                          }}
                          className="w-full h-8 px-1 text-center bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 font-mono text-xs font-bold text-blue-900 focus:outline-none focus:bg-white rounded transition-all duration-150 print:hidden"
                        />
                        <span className="hidden print:inline font-mono font-bold text-blue-900">
                          {row.wclNallahQty > 0 ? row.wclNallahQty.toFixed(1) : '-'}
                        </span>
                      </div>
                    </td>

                    {/* Derived WCL OB */}
                    <td className="px-2 py-2 border-r border-slate-200 font-mono font-bold text-blue-950 bg-blue-100/10">
                      {row.wclTotalObQty > 0 ? formatNumber(row.wclTotalObQty, 2) : '-'}
                    </td>

                    {/* WCL Tones */}
                    <td className="p-1 border-r border-slate-200 bg-blue-50/5 text-center min-w-[100px] print:p-2">
                      <div className="relative flex items-center justify-center">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="-"
                          value={wclReadings[row.id]?.tonesWcl || ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                            saveWclReading(row.id, { tonesWcl: val });
                          }}
                          className="w-full h-8 px-1 text-center bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 font-mono text-xs font-bold text-blue-900 focus:outline-none focus:bg-white rounded transition-all duration-150 print:hidden"
                        />
                        <span className="hidden print:inline font-mono font-bold text-blue-900">
                          {row.wclTones > 0 ? row.wclTones.toFixed(1) : '-'}
                        </span>
                      </div>
                    </td>

                    {/* Derived WCL Coal Cum */}
                    <td className="px-2 py-2 border-r border-slate-200 font-mono text-slate-500">
                      {row.wclCoalCum > 0 ? formatNumber(row.wclCoalCum, 2) : '-'}
                    </td>

                    {/* Derived WCL OB+Coal */}
                    <td className="px-2 py-2 border-r border-slate-200 font-mono font-bold text-blue-950 bg-blue-100/10">
                      {row.wclObQtyPlusCoalCum > 0 ? formatNumber(row.wclObQtyPlusCoalCum, 2) : '-'}
                    </td>

                    {/* Trip Factor */}
                    <td className="px-2 py-2 border-r border-slate-200 font-mono font-bold text-teal-800">
                      {row.wclTripFactor > 0 ? row.wclTripFactor.toFixed(2) : '-'}
                    </td>

                    {/* Avg Ton / Trip */}
                    <td className="px-2 py-2 border-r border-slate-200 font-mono text-slate-500">
                      {row.wclAvgTonPerTrip > 0 ? row.wclAvgTonPerTrip.toFixed(2) : '-'}
                    </td>

                    {/* Fuel Factor */}
                    <td className="px-2 py-2 border-r border-slate-200 font-mono font-extrabold text-emerald-950 bg-emerald-100/5">
                      <div className="flex items-center justify-end space-x-1.5">
                        {isSavingThis ? (
                          <span className="text-[8px] text-slate-400 font-bold uppercase animate-pulse">Syncing...</span>
                        ) : statusThis === 'saved' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : statusThis === 'error' ? (
                          <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        ) : null}
                        <span>{row.wclFuelRatio > 0 ? row.wclFuelRatio.toFixed(3) : '-'}</span>
                      </div>
                    </td>

                    {/* WCL Ratio */}
                    <td className="px-2 py-2 font-mono font-extrabold text-indigo-950 bg-indigo-100/5">
                      {row.wclRatio > 0 ? row.wclRatio.toFixed(2) : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Equipment Costing & Fuel Factor Report Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs mt-8">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/40 print:hidden">
          <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
            <TrendingUp className="w-4 h-4 text-slate-500" />
            <span>Factor & Ratio Costing Report (फ़ैक्टर और रेशियो कॉस्टिंग रिपोर्ट)</span>
          </h2>
          <span className="text-[10px] font-bold text-slate-400 bg-white px-2.5 py-1 rounded-lg border">
            * Categorized according to main machinery groups & miscellaneous equipment (Other/Misc)
          </span>
        </div>

        <div className="overflow-x-auto max-w-full">
          <table className="w-full text-left border-collapse separate border-spacing-0 font-sans text-[11px]">
            <thead>
              {/* Category Group Row */}
              <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase text-center h-10 border-b border-slate-200">
                <th rowSpan={2} className="px-3 py-2 border-b border-r border-slate-200 sticky left-0 bg-slate-100 z-30 text-left min-w-[70px]">Month</th>
                
                {/* Working Hours */}
                <th colSpan={6} className="px-4 py-2 border-b border-r border-slate-200 bg-teal-50/20 text-center text-teal-950 font-extrabold tracking-wide">
                  Working Hours (M/H)
                </th>

                {/* Volumes */}
                <th colSpan={3} className="px-4 py-2 border-b border-r border-slate-200 bg-indigo-50/20 text-center text-indigo-950 font-extrabold tracking-wide">
                  Volume & Production (m³)
                </th>

                {/* Avg Qty/Hr */}
                <th colSpan={10} className="px-4 py-2 border-b border-r border-slate-200 bg-purple-50/15 text-center text-purple-950 font-extrabold tracking-wide">
                  Average Qty. Per Hrs (CUM / hr)
                </th>

                {/* Diesel Consumption */}
                <th colSpan={11} className="px-4 py-2 border-b border-r border-slate-200 bg-amber-50/15 text-center text-amber-950 font-extrabold tracking-wide">
                  Diesel Consumption (Liters)
                </th>

                {/* Diesel Factors */}
                <th colSpan={10} className="px-4 py-2 border-b bg-emerald-50/15 text-center text-emerald-950 font-extrabold tracking-wide">
                  Diesel Factor (L / CUM)
                </th>
              </tr>

              {/* Sub Columns Row */}
              <tr className="bg-slate-100 text-[10px] font-bold uppercase text-slate-600 text-right h-10 border-b border-slate-200">
                {/* Working Hours Cols */}
                <th className="px-2 py-2 border-r border-slate-200 text-teal-800">Excavator</th>
                <th className="px-2 py-2 border-r border-slate-200 text-teal-800">Dozer</th>
                <th className="px-2 py-2 border-r border-slate-200 text-teal-800">Grader</th>
                <th className="px-2 py-2 border-r border-slate-200 text-teal-800">Tipper</th>
                <th className="px-2 py-2 border-r border-slate-200 text-teal-800">JCB</th>
                <th className="px-2 py-2 border-r border-slate-300 text-teal-800">Drill</th>

                {/* Volumes */}
                <th className="px-2 py-2 border-r border-slate-200 text-indigo-850">OB Volume</th>
                <th className="px-2 py-2 border-r border-slate-200 text-indigo-850">Coal Cum</th>
                <th className="px-2 py-2 border-r border-slate-300 text-indigo-900 font-bold bg-indigo-50/10">OB+Coal</th>

                {/* Avg Qty/Hr */}
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">Excavator</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">Dozer</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">Grader</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">Tipper</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">LMV</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">D/Tanker</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">W/Tanker</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">JCB</th>
                <th className="px-2 py-2 border-r border-slate-200 text-purple-800">Drill</th>
                <th className="px-2 py-2 border-r border-slate-300 text-purple-900 font-bold">Other/Misc</th>

                {/* Diesel */}
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">Excavator</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">Dozer</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">Grader</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">Tipper</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">LMV</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">D/Tanker</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">W/Tanker</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">JCB</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-800">Drill</th>
                <th className="px-2 py-2 border-r border-slate-200 text-amber-850">Other/Misc</th>
                <th className="px-2 py-2 border-r border-slate-300 font-black text-amber-900 bg-amber-50/20">Total</th>

                {/* Factors */}
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">Excavator</th>
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">Dozer</th>
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">Grader</th>
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">Tipper</th>
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">LMV</th>
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">D/Tanker</th>
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">W/Tanker</th>
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">JCB</th>
                <th className="px-2 py-2 border-r border-slate-200 text-emerald-800">Drill</th>
                <th className="px-2 py-2 text-emerald-900 font-bold bg-emerald-50/10">Other/Misc</th>
              </tr>
            </thead>
            <tbody>
              {/* Grand Total Row on TOP */}
              <tr className="bg-amber-50 font-bold text-slate-900 text-right h-10 border-b-2 border-slate-300">
                <td className="px-3 py-2 border-r border-slate-200 text-left sticky left-0 bg-amber-50 uppercase z-10 text-[10px] font-black tracking-wide">Total</td>
                
                {/* Working Hours Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-teal-800">{formatNumber(monthlyData.totals.excavWorkingHrs)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-teal-800">{formatNumber(monthlyData.totals.dozerWorkingHrs)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-teal-800">{formatNumber(monthlyData.totals.graderWorkingHrs)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-teal-800">{formatNumber(monthlyData.totals.tipperWorkingHrs)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-teal-800">{formatNumber(monthlyData.totals.jcbWorkingHrs)}</td>
                <td className="px-2 py-2 border-r border-slate-300 font-mono text-teal-800">{formatNumber(monthlyData.totals.drillWorkingHrs)}</td>

                {/* Volumes Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-indigo-900">{formatNumber(monthlyData.totals.costingTotalObQty)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-indigo-900">{formatNumber(monthlyData.totals.costingCoalCum)}</td>
                <td className="px-2 py-2 border-r border-slate-300 font-mono text-indigo-950 bg-indigo-50/20">{formatNumber(monthlyData.totals.costingTotalQtyObCoal)}</td>

                {/* Avg Qty/Hr Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.excavAvgQtyHr > 0 ? monthlyData.totals.excavAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.dozerAvgQtyHr > 0 ? monthlyData.totals.dozerAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.graderAvgQtyHr > 0 ? monthlyData.totals.graderAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.tipperAvgQtyHr > 0 ? monthlyData.totals.tipperAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.lmvAvgQtyHr > 0 ? monthlyData.totals.lmvAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.dieselTankerAvgQtyHr > 0 ? monthlyData.totals.dieselTankerAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.waterTankerAvgQtyHr > 0 ? monthlyData.totals.waterTankerAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.jcbAvgQtyHr > 0 ? monthlyData.totals.jcbAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-purple-800">{monthlyData.totals.drillAvgQtyHr > 0 ? monthlyData.totals.drillAvgQtyHr.toFixed(2) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-300 font-mono text-purple-900">{monthlyData.totals.otherAvgQtyHr > 0 ? monthlyData.totals.otherAvgQtyHr.toFixed(2) : '-'}</td>

                {/* Diesel Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.excavDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.dozerDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.graderDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.tipperDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.lmvDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.dieselTankerDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.waterTankerDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.jcbDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-800">{formatNumber(monthlyData.totals.drillDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-amber-900">{formatNumber(monthlyData.totals.otherDiesel)}</td>
                <td className="px-2 py-2 border-r border-slate-300 font-mono font-black text-amber-950 bg-amber-100/10">{formatNumber(monthlyData.totals.costingDieselConsume)}</td>

                {/* Factors Totals */}
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.excavFactor > 0 ? monthlyData.totals.excavFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.dozerFactor > 0 ? monthlyData.totals.dozerFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.graderFactor > 0 ? monthlyData.totals.graderFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.tipperFactor > 0 ? monthlyData.totals.tipperFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.lmvFactor > 0 ? monthlyData.totals.lmvFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.dieselTankerFactor > 0 ? monthlyData.totals.dieselTankerFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.waterTankerFactor > 0 ? monthlyData.totals.waterTankerFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.jcbFactor > 0 ? monthlyData.totals.jcbFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 border-r border-slate-200 font-mono text-emerald-800">{monthlyData.totals.drillFactor > 0 ? monthlyData.totals.drillFactor.toFixed(3) : '-'}</td>
                <td className="px-2 py-2 font-mono text-emerald-950 bg-emerald-100/10">{monthlyData.totals.otherFactor > 0 ? monthlyData.totals.otherFactor.toFixed(3) : '-'}</td>
              </tr>

              {/* Monthly Rows */}
              {monthlyData.rows.map((row) => (
                <tr key={`costing-${row.id}`} className="hover:bg-slate-50 border-b border-slate-100 text-right h-12">
                  <td className="px-3 py-2 border-r border-slate-200 text-left sticky left-0 bg-white font-bold text-slate-800 text-[11px] z-10">
                    <div className="flex flex-col">
                      <span>{row.label}</span>
                      <span className="text-[8px] text-slate-400 font-semibold leading-none">{row.fullName.split(' ')[0]}</span>
                    </div>
                  </td>

                  {/* Working Hours */}
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.excavWorkingHrs > 0 ? formatNumber(row.excavWorkingHrs) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.dozerWorkingHrs > 0 ? formatNumber(row.dozerWorkingHrs) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.graderWorkingHrs > 0 ? formatNumber(row.graderWorkingHrs) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.tipperWorkingHrs > 0 ? formatNumber(row.tipperWorkingHrs) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.jcbWorkingHrs > 0 ? formatNumber(row.jcbWorkingHrs) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-300 font-mono text-slate-600">{row.drillWorkingHrs > 0 ? formatNumber(row.drillWorkingHrs) : '-'}</td>

                  {/* Production */}
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.costingTotalObQty > 0 ? formatNumber(row.costingTotalObQty) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.costingCoalCum > 0 ? formatNumber(row.costingCoalCum) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-300 font-mono font-bold text-indigo-950 bg-indigo-50/5">{row.costingTotalQtyObCoal > 0 ? formatNumber(row.costingTotalQtyObCoal) : '-'}</td>

                  {/* Avg Qty/Hr */}
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.excavAvgQtyHr > 0 ? row.excavAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.dozerAvgQtyHr > 0 ? row.dozerAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.graderAvgQtyHr > 0 ? row.graderAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.tipperAvgQtyHr > 0 ? row.tipperAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.lmvAvgQtyHr > 0 ? row.lmvAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.dieselTankerAvgQtyHr > 0 ? row.dieselTankerAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.waterTankerAvgQtyHr > 0 ? row.waterTankerAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.jcbAvgQtyHr > 0 ? row.jcbAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-purple-800">{row.drillAvgQtyHr > 0 ? row.drillAvgQtyHr.toFixed(2) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-300 font-mono font-bold text-purple-900">{row.otherAvgQtyHr > 0 ? row.otherAvgQtyHr.toFixed(2) : '-'}</td>

                  {/* Diesel */}
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.excavDiesel > 0 ? formatNumber(row.excavDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.dozerDiesel > 0 ? formatNumber(row.dozerDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.graderDiesel > 0 ? formatNumber(row.graderDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.tipperDiesel > 0 ? formatNumber(row.tipperDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.lmvDiesel > 0 ? formatNumber(row.lmvDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.dieselTankerDiesel > 0 ? formatNumber(row.dieselTankerDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.waterTankerDiesel > 0 ? formatNumber(row.waterTankerDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.jcbDiesel > 0 ? formatNumber(row.jcbDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.drillDiesel > 0 ? formatNumber(row.drillDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-slate-600">{row.otherDiesel > 0 ? formatNumber(row.otherDiesel) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-300 font-mono font-bold text-amber-900 bg-amber-50/5">{row.costingDieselConsume > 0 ? formatNumber(row.costingDieselConsume) : '-'}</td>

                  {/* Factors */}
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.excavFactor > 0 ? row.excavFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.dozerFactor > 0 ? row.dozerFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.graderFactor > 0 ? row.graderFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.tipperFactor > 0 ? row.tipperFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.lmvFactor > 0 ? row.lmvFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.dieselTankerFactor > 0 ? row.dieselTankerFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.waterTankerFactor > 0 ? row.waterTankerFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.jcbFactor > 0 ? row.jcbFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 border-r border-slate-150 font-mono text-emerald-800">{row.drillFactor > 0 ? row.drillFactor.toFixed(3) : '-'}</td>
                  <td className="px-2 py-2 font-mono font-bold text-emerald-900 bg-emerald-50/5">{row.otherFactor > 0 ? row.otherFactor.toFixed(3) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Visual Reconciliation Chart */}
      {chartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print:hidden">
          {/* OB Volume Reconciliation */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-4">OB Volume Reconciliation (m³)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={10} fontWeight="bold" stroke="#64748b" tickLine={false} />
                  <YAxis fontSize={10} fontWeight="bold" stroke="#64748b" tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }}
                    labelStyle={{ fontWeight: 'bold', fontSize: '11px' }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                  <Bar dataKey="Avg OB Qty" fill="#c084fc" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="WCL OB Qty" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Fuel Efficiency Calibration */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-4">Fuel Ratio Calibration (Liters / m³)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={10} fontWeight="bold" stroke="#64748b" tickLine={false} />
                  <YAxis fontSize={10} fontWeight="bold" stroke="#64748b" tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }}
                    labelStyle={{ fontWeight: 'bold', fontSize: '11px' }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                  <Line type="monotone" dataKey="Avg Fuel Ratio" stroke="#a855f7" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="WCL Fuel Ratio" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {viewMode === 'dashboard' && (
        <div className="space-y-6">
          {/* Month Dropdown Selector Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800">Monthwise Analysis Lookup (मासिक विश्लेषण)</h2>
                <p className="text-xs text-slate-500 mt-0.5">Select a month to load production factors, ratios, and costing details (VLOOKUP equivalents)</p>
              </div>
            </div>

            <div className="flex items-center space-x-2.5">
              <span className="text-xs font-bold text-slate-500">Select Month:</span>
              <select
                value={selectedDashMonth}
                onChange={(e) => setSelectedDashMonth(e.target.value)}
                className="bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 px-3.5 py-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer"
              >
                {monthlyList.map(m => (
                  <option key={m.id} value={m.id}>{m.fullName} ({m.label})</option>
                ))}
              </select>
            </div>
          </div>

          {/* KPI Summary Cards for selected month */}
          {(() => {
            const row = monthlyData.rows.find(r => r.id === selectedDashMonth);
            if (!row) {
              return (
                <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-xs text-amber-800 text-center font-bold">
                  Please select a valid month to load data.
                </div>
              );
            }

            const totalOBQty = row.wclTotalObQty > 0 ? row.wclTotalObQty : row.avgTotalObVolume;
            const displayOBType = row.wclTotalObQty > 0 ? "Surveyed (WCL)" : "Calculated (Avg)";
            const fuelFactor = row.wclFuelRatio > 0 ? row.wclFuelRatio : row.avgFuelRatio;
            const displayFuelType = row.wclFuelRatio > 0 ? "Surveyed (WCL)" : "Calculated (Avg)";

            return (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* KPI 1 */}
                  <div className="bg-white p-4.5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Total Fuel Consumed</span>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-xl font-mono font-bold text-slate-900">{formatNumber(row.dieselConsumed)} L</span>
                      <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded font-extrabold">HSD Consumption</span>
                    </div>
                  </div>

                  {/* KPI 2 */}
                  <div className="bg-white p-4.5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Total OB Volume</span>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-xl font-mono font-bold text-indigo-950">{formatNumber(totalOBQty)} m³</span>
                      <span className="text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-extrabold">{displayOBType}</span>
                    </div>
                  </div>

                  {/* KPI 3 */}
                  <div className="bg-white p-4.5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Coal Production</span>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-xl font-mono font-bold text-emerald-950">{formatNumber(row.tonesCoal)} Tonnes</span>
                      <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-extrabold">Coal Trips</span>
                    </div>
                  </div>

                  {/* KPI 4 */}
                  <div className="bg-white p-4.5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Fuel Ratio (L / m³)</span>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-xl font-mono font-bold text-purple-950">{fuelFactor > 0 ? fuelFactor.toFixed(3) : '0.000'}</span>
                      <span className="text-[10px] text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded font-extrabold">{displayFuelType}</span>
                    </div>
                  </div>
                </div>

                {/* Primary Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Block - 7 cols: TRIPS, MEASURED QTY, FACTORS */}
                  <div className="lg:col-span-7 space-y-6">
                    {/* Panel 1: TRIPS */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                      <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">A. Trips Summary (DPR प्रविष्टियाँ)</span>
                        <span className="text-[10px] bg-white px-2 py-0.5 rounded text-slate-500 font-bold border border-slate-100">Physical Trip Counts</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse font-sans text-xs">
                          <thead>
                            <tr className="bg-slate-100/50 text-slate-600 font-bold border-b border-slate-150">
                              <th className="px-4 py-2.5">Category</th>
                              <th className="px-3 py-2.5 text-right font-mono">Hard</th>
                              <th className="px-3 py-2.5 text-right font-mono">Soft</th>
                              <th className="px-3 py-2.5 text-right font-mono">RH</th>
                              <th className="px-3 py-2.5 text-right font-mono">Nallah</th>
                              <th className="px-3 py-2.5 text-right font-mono font-bold text-indigo-900 bg-indigo-50/10">Total OB</th>
                              <th className="px-3 py-2.5 text-right font-mono">Coal</th>
                              <th className="px-3 py-2.5 text-right font-mono">OB+Coal</th>
                              <th className="px-3 py-2.5 text-right font-mono font-bold text-indigo-950">Tones (Coal)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {/* Avg Row */}
                            <tr className="hover:bg-slate-50 text-right">
                              <td className="px-4 py-3 font-bold text-slate-700 text-left">As Avg / Calculated</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.hardTrips > 0 ? formatNumber(row.hardTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.softTrips > 0 ? formatNumber(row.softTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.rhTrips > 0 ? formatNumber(row.rhTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.nallahTrips > 0 ? formatNumber(row.nallahTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono font-bold text-indigo-900 bg-indigo-50/10">{row.totalObTrips > 0 ? formatNumber(row.totalObTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.coalTrips > 0 ? formatNumber(row.coalTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.obCoalTrips > 0 ? formatNumber(row.obCoalTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono font-bold text-indigo-950">{row.tonesCoal > 0 ? formatNumber(row.tonesCoal) : '-'}</td>
                            </tr>
                            {/* Wcl Row */}
                            <tr className="hover:bg-slate-50 text-right bg-blue-50/10">
                              <td className="px-4 py-3 font-bold text-blue-900 text-left">As WCL / Surveyed</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.hardTrips > 0 ? formatNumber(row.hardTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.softTrips > 0 ? formatNumber(row.softTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.rhTrips > 0 ? formatNumber(row.rhTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.nallahTrips > 0 ? formatNumber(row.nallahTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono font-bold text-indigo-900 bg-indigo-50/10">{row.totalObTrips > 0 ? formatNumber(row.totalObTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.coalTrips > 0 ? formatNumber(row.coalTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.obCoalTrips > 0 ? formatNumber(row.obCoalTrips) : '-'}</td>
                              <td className="px-3 py-3 font-mono font-bold text-indigo-950">{row.tonesCoal > 0 ? formatNumber(row.tonesCoal) : '-'}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Panel 2: MEASURED QTY DETAILS */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                      <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">B. Measured Quantity Details (मापित मात्रा - m³)</span>
                        <span className="text-[10px] bg-white px-2 py-0.5 rounded text-slate-500 font-bold border border-slate-100">Calculated Volume</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse font-sans text-xs">
                          <thead>
                            <tr className="bg-slate-100/50 text-slate-600 font-bold border-b border-slate-150">
                              <th className="px-4 py-2.5">Category</th>
                              <th className="px-3 py-2.5 text-right font-mono">Hard Qty</th>
                              <th className="px-3 py-2.5 text-right font-mono">Soft Qty</th>
                              <th className="px-3 py-2.5 text-right font-mono">RH Qty</th>
                              <th className="px-3 py-2.5 text-right font-mono">Nallah Qty</th>
                              <th className="px-3 py-2.5 text-right font-mono font-bold text-purple-900 bg-purple-50/10">M. OB Qty</th>
                              <th className="px-3 py-2.5 text-right font-mono">M. Coal Qty</th>
                              <th className="px-3 py-2.5 text-right font-mono font-bold text-purple-950">Total OB+Coal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {/* Avg Row */}
                            <tr className="hover:bg-slate-50 text-right">
                              <td className="px-4 py-3 font-bold text-slate-700 text-left">As Avg ({avgTripFactor} m³)</td>
                              <td className="px-3 py-3 font-mono text-purple-800">{row.avgHardVolume > 0 ? formatNumber(row.avgHardVolume) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-purple-800">{row.avgSoftVolume > 0 ? formatNumber(row.avgSoftVolume) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-purple-800">{row.avgRhVolume > 0 ? formatNumber(row.avgRhVolume) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-purple-800">{row.avgNallahVolume > 0 ? formatNumber(row.avgNallahVolume) : '-'}</td>
                              <td className="px-3 py-3 font-mono font-bold text-purple-900 bg-purple-50/10">{row.avgTotalObVolume > 0 ? formatNumber(row.avgTotalObVolume) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-500">{row.avgCoalCum > 0 ? formatNumber(row.avgCoalCum) : '-'}</td>
                              <td className="px-3 py-3 font-mono font-bold text-purple-950 bg-purple-100/20">{row.avgObQtyPlusCoalCum > 0 ? formatNumber(row.avgObQtyPlusCoalCum) : '-'}</td>
                            </tr>
                            {/* Wcl Row */}
                            <tr className="hover:bg-slate-50 text-right bg-blue-50/10">
                              <td className="px-4 py-3 font-bold text-blue-900 text-left">As WCL (Survey)</td>
                              <td className="px-3 py-3 font-mono text-blue-900">{row.wclHardQty > 0 ? formatNumber(row.wclHardQty, 2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-blue-900">{row.wclSoftQty > 0 ? formatNumber(row.wclSoftQty, 2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-blue-900">{row.wclRhQty > 0 ? formatNumber(row.wclRhQty, 2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-blue-900">{row.wclNallahQty > 0 ? formatNumber(row.wclNallahQty, 2) : '-'}</td>
                              <td className="px-3 py-3 font-mono font-bold text-blue-950 bg-blue-100/20">{row.wclTotalObQty > 0 ? formatNumber(row.wclTotalObQty, 2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-500">{row.wclCoalCum > 0 ? formatNumber(row.wclCoalCum, 2) : '-'}</td>
                              <td className="px-3 py-3 font-mono font-bold text-blue-950 bg-blue-100/20">{row.wclObQtyPlusCoalCum > 0 ? formatNumber(row.wclObQtyPlusCoalCum, 2) : '-'}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Panel 3: FACTOR DETAILS */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                      <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">C. Factor & Efficiency Details (उत्पादन कारक और दक्षता)</span>
                        <span className="text-[10px] bg-white px-2 py-0.5 rounded text-slate-500 font-bold border border-slate-100">Ratios & Fuel</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse font-sans text-xs">
                          <thead>
                            <tr className="bg-slate-100/50 text-slate-600 font-bold border-b border-slate-150">
                              <th className="px-4 py-2.5">Category</th>
                              <th className="px-3 py-2.5 text-right font-mono">Trip Factor (OB)</th>
                              <th className="px-3 py-2.5 text-right font-mono">Fuel Factor (L/m³)</th>
                              <th className="px-3 py-2.5 text-right font-mono">AVG COAL t/Trip</th>
                              <th className="px-3 py-2.5 text-right font-mono">Stripping Ratio</th>
                              <th className="px-3 py-2.5 text-right font-mono">Diesel Consume</th>
                              <th className="px-3 py-2.5 text-right font-mono">Diesel Purchase</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {/* Avg Row */}
                            <tr className="hover:bg-slate-50 text-right">
                              <td className="px-4 py-3 font-bold text-slate-700 text-left">As Avg / Calculated</td>
                              <td className="px-3 py-3 font-mono text-purple-800">{avgTripFactor}</td>
                              <td className="px-3 py-3 font-mono text-emerald-800">{row.avgFuelRatio > 0 ? row.avgFuelRatio.toFixed(3) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.avgTonesPerTrip > 0 ? row.avgTonesPerTrip.toFixed(2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-indigo-800">{row.avgRatio > 0 ? row.avgRatio.toFixed(2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-amber-900 font-bold bg-amber-50/5">{row.dieselConsumed > 0 ? formatNumber(row.dieselConsumed) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.dieselPurchased > 0 ? formatNumber(row.dieselPurchased) : '-'}</td>
                            </tr>
                            {/* Wcl Row */}
                            <tr className="hover:bg-slate-50 text-right bg-blue-50/10">
                              <td className="px-4 py-3 font-bold text-blue-900 text-left">As WCL (Surveyed)</td>
                              <td className="px-3 py-3 font-mono text-teal-800">{row.wclTripFactor > 0 ? row.wclTripFactor.toFixed(2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-emerald-950 font-bold bg-emerald-100/10">{row.wclFuelRatio > 0 ? row.wclFuelRatio.toFixed(3) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.wclAvgTonPerTrip > 0 ? row.wclAvgTonPerTrip.toFixed(2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-indigo-950 font-bold bg-indigo-100/10">{row.wclRatio > 0 ? row.wclRatio.toFixed(2) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-amber-900 font-bold bg-amber-50/5">{row.dieselConsumed > 0 ? formatNumber(row.dieselConsumed) : '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-600">{row.dieselPurchased > 0 ? formatNumber(row.dieselPurchased) : '-'}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Right Block - 5 cols: COSTING DETAILED REPORT */}
                  <div className="lg:col-span-5 space-y-6">
                    {/* Card 1: Working Hours */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                      <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center space-x-1.5 text-indigo-950">
                          <Clock className="w-4 h-4 text-indigo-500" />
                          <span className="text-xs font-extrabold uppercase tracking-wider">D. Working Hours (Hrs Count)</span>
                        </div>
                        <span className="text-[10px] bg-white px-2 py-0.5 rounded text-slate-500 font-bold border border-slate-100">Equipment Running Hours</span>
                      </div>
                      
                      <div className="p-4 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Excavator</span>
                            <div className="text-base font-mono font-bold text-slate-800 mt-1">{row.excavWorkingHrs > 0 ? row.excavWorkingHrs.toFixed(2) : '-'} <span className="text-xs text-slate-400 font-bold">Hrs</span></div>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Dozer</span>
                            <div className="text-base font-mono font-bold text-slate-800 mt-1">{row.dozerWorkingHrs > 0 ? row.dozerWorkingHrs.toFixed(2) : '-'} <span className="text-xs text-slate-400 font-bold">Hrs</span></div>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Grader</span>
                            <div className="text-base font-mono font-bold text-slate-800 mt-1">{row.graderWorkingHrs > 0 ? row.graderWorkingHrs.toFixed(2) : '-'} <span className="text-xs text-slate-400 font-bold">Hrs</span></div>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Tipper</span>
                            <div className="text-base font-mono font-bold text-slate-800 mt-1">{row.tipperWorkingHrs > 0 ? row.tipperWorkingHrs.toFixed(2) : '-'} <span className="text-xs text-slate-400 font-bold">Hrs</span></div>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Loader / JCB</span>
                            <div className="text-base font-mono font-bold text-slate-800 mt-1">{row.jcbWorkingHrs > 0 ? row.jcbWorkingHrs.toFixed(2) : '-'} <span className="text-xs text-slate-400 font-bold">Hrs</span></div>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Drill Machine</span>
                            <div className="text-base font-mono font-bold text-slate-800 mt-1">{row.drillWorkingHrs > 0 ? row.drillWorkingHrs.toFixed(2) : '-'} <span className="text-xs text-slate-400 font-bold">Hrs</span></div>
                          </div>
                        </div>

                        {/* Summary Block */}
                        <div className="mt-4 p-3.5 bg-gradient-to-r from-indigo-950 to-slate-900 rounded-xl border border-slate-800 text-white space-y-2">
                          <div className="flex items-center justify-between text-xs font-semibold text-indigo-200">
                            <span>Measured Qty OB:</span>
                            <span className="font-mono font-bold text-white">{formatNumber(totalOBQty)} m³</span>
                          </div>
                          <div className="flex items-center justify-between text-xs font-semibold text-indigo-200">
                            <span>Coal Volume (Coal Cum):</span>
                            <span className="font-mono font-bold text-white">{formatNumber(row.wclCoalCum > 0 ? row.wclCoalCum : row.avgCoalCum)} m³</span>
                          </div>
                          <div className="h-px bg-slate-800 my-1" />
                          <div className="flex items-center justify-between text-xs font-black text-amber-300">
                            <span>Total Qty (OB+Coal):</span>
                            <span className="font-mono text-sm">{formatNumber(row.wclObQtyPlusCoalCum > 0 ? row.wclObQtyPlusCoalCum : row.avgObQtyPlusCoalCum)} m³</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card 2: Diesel & Production Factors */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                      <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center space-x-1.5 text-indigo-950">
                          <Fuel className="w-4 h-4 text-amber-500" />
                          <span className="text-xs font-extrabold uppercase tracking-wider">E. Diesel & Production Factors</span>
                        </div>
                        <span className="text-[10px] bg-white px-2 py-0.5 rounded text-slate-500 font-bold border border-slate-100">Equipment Efficiency</span>
                      </div>
                      
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse font-sans text-xs">
                          <thead>
                            <tr className="bg-slate-100/50 text-slate-600 font-bold border-b border-slate-150">
                              <th className="px-4 py-2.5">Equipment Type</th>
                              <th className="px-3 py-2.5 text-right">Avg Qty / Hr</th>
                              <th className="px-3 py-2.5 text-right font-mono">Diesel (L)</th>
                              <th className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">Diesel Cum</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                            {/* Excavator */}
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-bold">Excavator</td>
                              <td className="px-3 py-2.5 text-right">{row.excavAvgQtyHr > 0 ? row.excavAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.excavDiesel > 0 ? formatNumber(row.excavDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.excavFactor > 0 ? row.excavFactor.toFixed(3) : '-'}</td>
                            </tr>
                            {/* Dozer */}
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-bold">Dozer</td>
                              <td className="px-3 py-2.5 text-right">{row.dozerAvgQtyHr > 0 ? row.dozerAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.dozerDiesel > 0 ? formatNumber(row.dozerDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.dozerFactor > 0 ? row.dozerFactor.toFixed(3) : '-'}</td>
                            </tr>
                            {/* Grader */}
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-bold">Grader</td>
                              <td className="px-3 py-2.5 text-right">{row.graderAvgQtyHr > 0 ? row.graderAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.graderDiesel > 0 ? formatNumber(row.graderDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.graderFactor > 0 ? row.graderFactor.toFixed(3) : '-'}</td>
                            </tr>
                            {/* Tipper */}
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-bold">Tipper</td>
                              <td className="px-3 py-2.5 text-right">{row.tipperAvgQtyHr > 0 ? row.tipperAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.tipperDiesel > 0 ? formatNumber(row.tipperDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.tipperFactor > 0 ? row.tipperFactor.toFixed(3) : '-'}</td>
                            </tr>
                            {/* LMV */}
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-bold">LMV</td>
                              <td className="px-3 py-2.5 text-right">{row.lmvAvgQtyHr > 0 ? row.lmvAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.lmvDiesel > 0 ? formatNumber(row.lmvDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.lmvFactor > 0 ? row.lmvFactor.toFixed(3) : '-'}</td>
                            </tr>
                            {/* Diesel Tanker */}
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-bold">Diesel Tanker</td>
                              <td className="px-3 py-2.5 text-right">{row.dieselTankerAvgQtyHr > 0 ? row.dieselTankerAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.dieselTankerDiesel > 0 ? formatNumber(row.dieselTankerDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.dieselTankerFactor > 0 ? row.dieselTankerFactor.toFixed(3) : '-'}</td>
                            </tr>
                            {/* Water Tanker */}
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-bold">Water Tanker</td>
                              <td className="px-3 py-2.5 text-right">{row.waterTankerAvgQtyHr > 0 ? row.waterTankerAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.waterTankerDiesel > 0 ? formatNumber(row.waterTankerDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.waterTankerFactor > 0 ? row.waterTankerFactor.toFixed(3) : '-'}</td>
                            </tr>
                            {/* Loader/JCB */}
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-bold">Loader / JCB</td>
                              <td className="px-3 py-2.5 text-right">{row.jcbAvgQtyHr > 0 ? row.jcbAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.jcbDiesel > 0 ? formatNumber(row.jcbDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.jcbFactor > 0 ? row.jcbFactor.toFixed(3) : '-'}</td>
                            </tr>
                            {/* Drill Machine */}
                            <tr className="hover:bg-slate-50 font-bold border-b border-slate-100 bg-slate-50/10">
                              <td className="px-4 py-2.5">Drill Machine</td>
                              <td className="px-3 py-2.5 text-right">{row.drillAvgQtyHr > 0 ? row.drillAvgQtyHr.toFixed(2) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-500">{row.drillDiesel > 0 ? formatNumber(row.drillDiesel) : '-'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-800">{row.drillFactor > 0 ? row.drillFactor.toFixed(3) : '-'}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import {
  DieselPurchase,
  EquipmentReading,
  DieselConsumption,
  CoalProduction,
  OverburdenRemoval,
  ProductionTrip,
  TabType,
  DropdownOptions,
  EquipmentMaster,
  initialEquipmentMaster,
  RERecord,
  initialRERecords,
  HindranceRecord,
  initialHindranceRecords,
  EscalationRecord,
  initialEscalationRecords,
  DieselReconciliationRecord,
  initialDieselReconciliationRecords,
  MeasurementBookRecord,
  initialMeasurementBookRecords,
  EquipmentUtilizationRecord,
  initialEquipmentUtilizationRecords,
  SubcontractorBillingRecord,
  initialSubcontractorBillingRecords,
  initialDieselPurchases,
  initialEquipmentReadings,
  initialDieselConsumptions,
  initialCoalProduction,
  initialOverburdenRemovals,
  initialProductionTrips,
} from './types';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import FuelAnalyticsView from './components/FuelAnalyticsView';
import EquipmentPerformanceView from './components/EquipmentPerformanceView';
import DailyReportView from './components/DailyReportView';
import DprView from './components/DprView';
import MonthlyCostingView from './components/MonthlyCostingView';
import HiringBillingView from './components/HiringBillingView';
import DataLogView from './components/DataLogView';
import DataViewer from './components/DataViewer';
import ManageColumns from './components/ManageColumns';
import ManageLists from './components/ManageLists';
import EquipmentMasterView from './components/EquipmentMasterView';
import REView from './components/REView';
import HindranceView from './components/HindranceView';
import EscalationView from './components/EscalationView';
import ReconciliationView from './components/ReconciliationView';
import MeasurementBookView from './components/MeasurementBookView';
import EquipmentUtilizationView from './components/EquipmentUtilizationView';
import SubcontractorBillingView from './components/SubcontractorBillingView';
import SheetsModal from './components/SheetsModal';
import {
  fetchGoogleSheetData,
  fetchFromAppsScript,
  discoverSpreadsheetTabs,
  fetchGoogleSheetTabByGidOrName,
  findMatchingTab,
  fetchTabWithCandidates,
  DEFAULT_API_KEY,
  parseDieselPurchases,
  parseEquipmentReadings,
  parseDieselConsumptions,
  parseCoalProduction,
  parseOverburdenRemovals,
  parseProductionTrips,
  normalizeDateToYYYYMMDD,
} from './utils/sheets';
import {
  CloudCheck,
  CloudOff,
  User,
  Info,
  RefreshCw,
  LayoutGrid,
  ShieldCheck,
  ShieldAlert,
  Download,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import {
  auditEquipmentPerformance,
  getEquipmentCategoryInfo,
} from './utils/performanceAudit';
import {
  subscribeToSheetsConfig,
  updateSheetsConfigInFirestore,
  subscribeToDropdownOptions,
  updateDropdownOptionsInFirestore,
  subscribeToEquipmentMaster,
  updateEquipmentMasterInFirestore,
  subscribeToRERecords,
  updateRERecordsInFirestore,
  subscribeToHindranceRecords,
  updateHindranceRecordsInFirestore,
  subscribeToEscalationRecords,
  updateEscalationRecordsInFirestore,
  subscribeToDieselReconciliationRecords,
  updateDieselReconciliationRecordsInFirestore,
  subscribeToMeasurementBookRecords,
  updateMeasurementBookRecordsInFirestore,
  subscribeToEquipmentUtilizationRecords,
  updateEquipmentUtilizationRecordsInFirestore,
  subscribeToSubcontractorBillingRecords,
  updateSubcontractorBillingRecordsInFirestore,
  subscribeToCollection,
  setFirestoreEntry,
  deleteFirestoreEntry,
  clearFirestoreCollection,
} from './utils/firebase';

const defaultDropdownOptions: DropdownOptions = {
  vendors: ["LIPL", "Adasa (SVP)", "Excess", "WCL Gondegaon", "WCL Silewara", "Om Auto Fuel", "Ramnath F. & Sons", "Reliance Petroleum", "Indian Oil Corp"],
  equipmentTypes: ["Excavator", "Dozer", "Grader", "JCB & Loader", "Drill Machine", "Tipper", "Lmv & Utilities", "Diesel Tanker", "Water Tanker", "Diesel Transfer", "Other"],
  equipmentNos: {
    "Excavator": ["Door-1 ZAXIS 470", "Door-2 ZAXIS 470", "Door-3 ZAXIS 470", "Door-4 ZAXIS 470", "Door-5 VOLVO 480", "Door-6 VOLVO 480", "Door-8 VOLVO 480", "Door-12 VOLVO 480", "Door-13 VOLVO 480", "Door-14 ZAXIS 470", "Door-15 ZAXIS 470", "SANY 240", "KOB SK 210-2"],
    "Dozer": ["DOZ-1 SEM 818 F", "DOZ-2 SEM 818 F", "DOZ-3 SEM 816 D", "DOZ-4 SEM 818 F"],
    "Grader": ["MG-1 SDLG 9190"],
    "JCB & Loader": ["MH31FE4739 (JCB)", "WL-1 MH40BJ5026", "WL-2 CG04LW1845", "WL-3 NL01AA3663", "WL-4 (01252632)"],
    "Drill Machine": ["DM-1 Volvo 210 Drill", "DM-1 Volvo 210 Compressor", "DM-2 Volvo 200 Drill", "DM-2 Volvo 200 Compressor", "DM-3 Volvo 200 Drill", "DM-3 Volvo 200 Compressor"],
    "Tipper": [
      "Door-1 MH40CS3137", "Door-2 MH40CS3237", "Door-3 MH40CS3337", "Door-4 MH40CS3437", 
      "Door-5 MH31FC7547", "Door-6 MH31FC7548", "Door-7 MH31FC7549", "Door-8 MH31FC7550", 
      "Door-9 MH31FC7552", "Door-10 MH31FC7553", "Door-11 MH31FC7554", "Door-12 MH31FC7555", 
      "Door-13 MH31FC7556", "Door-14 MH31FC7568", "Door-15 MH31FC7570", "Door-16 MH31FC7608"
    ],
    "Lmv & Utilities": ["MH31CQ9699", "MH40Y499 (Bolero)"],
    "Diesel Tanker": ["DT-1 MH31CQ6800"],
    "Water Tanker": ["WT-1 (Water Sprinkler)"],
    "Diesel Transfer": ["Pump-1"],
    "Other": ["Misc-1", "Misc-2"]
  },
  operators: ["Rajesh Kumar", "Suresh Sharma", "Amit Singh", "Sanjay Yadav", "Vikram Mahto", "Vijay Khapekar"],
  shifts: ["1st Shift", "2nd Shift", "3rd Shift", "Shift A", "Shift B", "Shift C"],
  seams: ["Seam I", "Seam II", "Seam III", "Seam IV"],
  benches: ["Bench 210m", "Bench 195m", "Bench 180m", "Bench 165m"],
  materials: ["Coal", "OB", "Sub-grade", "Other"],
  sources: ["Face I", "Face II", "Face III", "Bench 210", "Seam III"],
  destinations: ["Stockpile A", "Siding Stockpile", "OB Dump East", "Low-grade Dump", "Coal Yard"],
  persons: ["Vijay Khapekar", "Rajesh Kumar", "Amit Singh", "Sanjay", "Anil Patel"],
  owners: ["LIPL", "SVP", "TUT", "Gmmco", "SDC", "SSE", "Tata Hitachi"]
};

const normalizeStr = (str: string) => (str || '').trim().toLowerCase().replace(/\s+/g, '');

// Comparison helpers to detect if a local entry is already present in Google Sheets data
const isPurchaseDuplicate = (local: DieselPurchase, gsList: DieselPurchase[]) => {
  return gsList.some(gs => 
    normalizeDateToYYYYMMDD(gs.date) === normalizeDateToYYYYMMDD(local.date) &&
    normalizeStr(gs.vendor) === normalizeStr(local.vendor) &&
    Math.abs((gs.quantity || 0) - (local.quantity || 0)) < 0.01 &&
    Math.abs((gs.rate || 0) - (local.rate || 0)) < 0.01
  );
};

const isReadingDuplicate = (local: EquipmentReading, gsList: EquipmentReading[]) => {
  return gsList.some(gs => {
    const datesMatch = normalizeDateToYYYYMMDD(gs.date) === normalizeDateToYYYYMMDD(local.date);
    const equipMatch = normalizeStr(gs.equipmentNo) === normalizeStr(local.equipmentNo);
    if (!datesMatch || !equipMatch) return false;

    // 1. Exact match
    const exactMatch = Math.abs((gs.kms || 0) - (local.kms || 0)) < 0.01 && Math.abs((gs.hrs || 0) - (local.hrs || 0)) < 0.01;
    if (exactMatch) return true;

    // 2. Both are zero / empty
    const bothZero = (gs.kms === 0 || !gs.kms) && (gs.hrs === 0 || !gs.hrs);
    if (bothZero) return true;

    // 3. Fallback: Check if one reading was mapped to the other field due to single-column/legacy format
    const localVal = local.hrs > 0 ? local.hrs : local.kms;
    const gsVal = gs.hrs > 0 ? gs.hrs : gs.kms;
    if (localVal > 0 && Math.abs(gsVal - localVal) < 0.05) return true;

    return false;
  });
};

const isConsumptionDuplicate = (local: DieselConsumption, gsList: DieselConsumption[]) => {
  return gsList.some(gs => {
    const datesMatch = normalizeDateToYYYYMMDD(gs.date) === normalizeDateToYYYYMMDD(local.date);
    if (!datesMatch) return false;

    // Compare equipmentNo robustly
    const gsEquip = normalizeStr(gs.equipmentNo);
    const localEquip = normalizeStr(local.equipmentNo);
    const equipMatch = gsEquip === localEquip || gsEquip.includes(localEquip) || localEquip.includes(gsEquip);
    if (!equipMatch) return false;

    // Compare quantity with small floating-point tolerance
    const qtyMatch = Math.abs((gs.quantity || 0) - (local.quantity || 0)) < 0.15;
    if (!qtyMatch) return false;

    // Compare HMR/KMR / readings
    const localHmr = local.hmr || local.initialReading || 0;
    const gsHmr = gs.hmr || gs.initialReading || 0;
    const localKmr = local.kmr || local.finalReading || 0;
    const gsKmr = gs.kmr || gs.finalReading || 0;

    const hmrMatch = (localHmr === 0 && gsHmr === 0) || Math.abs(localHmr - gsHmr) < 0.15;
    const kmrMatch = (localKmr === 0 && gsKmr === 0) || Math.abs(localKmr - gsKmr) < 0.15;

    return hmrMatch && kmrMatch;
  });
};

const isCoalDuplicate = (local: CoalProduction, gsList: CoalProduction[]) => {
  return gsList.some(gs => 
    normalizeDateToYYYYMMDD(gs.date) === normalizeDateToYYYYMMDD(local.date) &&
    normalizeStr(gs.doorNo) === normalizeStr(local.doorNo) &&
    Math.abs((gs.quantity || 0) - (local.quantity || 0)) < 0.01 &&
    (gs.tripCount || 0) === (local.tripCount || 0)
  );
};

const isObDuplicate = (local: OverburdenRemoval, gsList: OverburdenRemoval[]) => {
  return gsList.some(gs => 
    normalizeDateToYYYYMMDD(gs.date) === normalizeDateToYYYYMMDD(local.date) &&
    normalizeStr(gs.doorNo) === normalizeStr(local.doorNo) &&
    (gs.tripCount || 0) === (local.tripCount || 0)
  );
};

const isProductionTripDuplicate = (local: ProductionTrip, gsList: ProductionTrip[]) => {
  return gsList.some(gs => 
    normalizeDateToYYYYMMDD(gs.date) === normalizeDateToYYYYMMDD(local.date) &&
    normalizeStr(gs.shift) === normalizeStr(local.shift) &&
    Math.abs((gs.totalOB || 0) - (local.totalOB || 0)) < 0.01 &&
    Math.abs((gs.tonesCoal || 0) - (local.tonesCoal || 0)) < 0.01
  );
};

export const sanitizeEquipmentOptions = (opts: DropdownOptions): DropdownOptions => {
  if (!opts) return defaultDropdownOptions;
  let modified = false;
  // Filter out any type that is just "lmv" (case-insensitive) but not "Lmv & Utilities"
  let newTypes = (opts.equipmentTypes || []).filter(t => {
    const norm = (t || '').trim().toLowerCase();
    return norm !== 'lmv';
  });

  // Ensure "Lmv & Utilities" is present in equipmentTypes
  if (!newTypes.some(t => t.trim().toLowerCase() === 'lmv & utilities')) {
    newTypes.push('Lmv & Utilities');
    modified = true;
  }

  if (newTypes.length !== (opts.equipmentTypes || []).length) {
    modified = true;
  }

  const newNos = { ...(opts.equipmentNos || {}) };
  // Purge any 'lmv' / 'Lmv' / 'LMV' keys from equipmentNos and migrate items to 'Lmv & Utilities'
  ['lmv', 'Lmv', 'LMV'].forEach(key => {
    if (newNos[key]) {
      if (Array.isArray(newNos[key]) && newNos[key].length > 0) {
        newNos['Lmv & Utilities'] = Array.from(new Set([...(newNos['Lmv & Utilities'] || []), ...newNos[key]]));
      }
      delete newNos[key];
      modified = true;
    }
  });

  // Ensure every equipmentType has an array in equipmentNos
  newTypes.forEach(t => {
    if (!newNos[t]) {
      newNos[t] = [];
      modified = true;
    }
  });

  if (modified) {
    return {
      ...opts,
      equipmentTypes: newTypes,
      equipmentNos: newNos
    };
  }
  return opts;
};

export const mergeEquipmentMaster = (existing: EquipmentMaster[]): EquipmentMaster[] => {
  if (!existing || existing.length === 0) return initialEquipmentMaster;
  const existingNos = new Set(existing.map(x => (x.equipmentNo || '').trim().toLowerCase()));
  const missing = initialEquipmentMaster.filter(init => !existingNos.has((init.equipmentNo || '').trim().toLowerCase()));
  if (missing.length > 0) {
    return [...existing, ...missing];
  }
  return existing;
};

export default function App() {
  // Navigation active tab
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');

  // Dropdown list options state
  const [dropdownOptions, setDropdownOptions] = useState<DropdownOptions>(() => {
    try {
      const saved = localStorage.getItem('minems_dropdown_options') || localStorage.getItem('minems_dropdown_options_tender_current');
      if (saved) {
        return sanitizeEquipmentOptions(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Error reading saved dropdown options", e);
    }
    return sanitizeEquipmentOptions(defaultDropdownOptions);
  });

  const [equipmentMaster, setEquipmentMaster] = useState<EquipmentMaster[]>(initialEquipmentMaster);
  const [reRecords, setReRecords] = useState<RERecord[]>(initialRERecords);
  const [hindranceRecords, setHindranceRecords] = useState<HindranceRecord[]>(initialHindranceRecords);
  const [escalationRecords, setEscalationRecords] = useState<EscalationRecord[]>(initialEscalationRecords);
  const [dieselReconciliationRecords, setDieselReconciliationRecords] = useState<DieselReconciliationRecord[]>(initialDieselReconciliationRecords);
  const [measurementBookRecords, setMeasurementBookRecords] = useState<MeasurementBookRecord[]>(initialMeasurementBookRecords);
  const [equipmentUtilizationRecords, setEquipmentUtilizationRecords] = useState<EquipmentUtilizationRecord[]>(initialEquipmentUtilizationRecords);
  const [subcontractorBillingRecords, setSubcontractorBillingRecords] = useState<SubcontractorBillingRecord[]>(initialSubcontractorBillingRecords);

  // Raw Google Sheets data states
  const [gsDieselPurchases, setGsDieselPurchases] = useState<DieselPurchase[]>([]);
  const [gsEquipmentReadings, setGsEquipmentReadings] = useState<EquipmentReading[]>([]);
  const [gsDieselConsumptions, setGsDieselConsumptions] = useState<DieselConsumption[]>([]);
  const [gsCoalProduction, setGsCoalProduction] = useState<CoalProduction[]>([]);
  const [gsOverburdenRemovals, setGsOverburdenRemovals] = useState<OverburdenRemoval[]>([]);
  const [gsProductionTrips, setGsProductionTrips] = useState<ProductionTrip[]>([]);

  // Local-only additions states
  const [localDieselPurchases, setLocalDieselPurchases] = useState<DieselPurchase[]>([]);
  const [localEquipmentReadings, setLocalEquipmentReadings] = useState<EquipmentReading[]>([]);
  const [localDieselConsumptions, setLocalDieselConsumptions] = useState<DieselConsumption[]>([]);
  const [localCoalProduction, setLocalCoalProduction] = useState<CoalProduction[]>([]);
  const [localOverburdenRemovals, setLocalOverburdenRemovals] = useState<OverburdenRemoval[]>([]);
  const [localProductionTrips, setLocalProductionTrips] = useState<ProductionTrip[]>([]);

  // Google Sheets integration configuration states
  const [sheetsConfig, setSheetsConfig] = useState(() => {
    const savedApiKey = localStorage.getItem('minems_sheets_api_key') || localStorage.getItem('minems_sheets_api_key_tender_current');
    const savedSheetId = localStorage.getItem('minems_sheets_spreadsheet_id') || localStorage.getItem('minems_sheets_spreadsheet_id_tender_current');
    const savedScriptUrl = localStorage.getItem('minems_sheets_script_url') || localStorage.getItem('minems_sheets_script_url_tender_current');
    const isConnStored = localStorage.getItem('minems_sheets_is_connected');
    const savedConnected = isConnStored !== null ? isConnStored === 'true' : true;

    return {
      apiKey: savedApiKey || DEFAULT_API_KEY,
      spreadsheetId: savedSheetId || '1VapYeOy7qqKvGNZ796iUtqEr8_kCsuSGx-YMK3VGnI0',
      scriptUrl: savedScriptUrl || '',
      isConnected: savedConnected,
    };
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [isUploadingLocal, setIsUploadingLocal] = useState(false);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Operational combined lists computed reactively with useMemo (combining GS data and local additions)
  const dieselPurchases = React.useMemo(() => {
    const nonDuplicateLocal = localDieselPurchases.filter(local => !isPurchaseDuplicate(local, gsDieselPurchases));
    return [...gsDieselPurchases, ...nonDuplicateLocal];
  }, [gsDieselPurchases, localDieselPurchases]);

  const equipmentReadings = React.useMemo(() => {
    const map = new Map<string, EquipmentReading>();
    gsEquipmentReadings.forEach(r => {
      if (!r.equipmentNo) return;
      const key = `${normalizeDateToYYYYMMDD(r.date)}_${r.equipmentNo.toLowerCase().trim()}`;
      map.set(key, r);
    });
    localEquipmentReadings.forEach(r => {
      if (!r.equipmentNo) return;
      const key = `${normalizeDateToYYYYMMDD(r.date)}_${r.equipmentNo.toLowerCase().trim()}`;
      map.set(key, r);
    });
    return Array.from(map.values());
  }, [gsEquipmentReadings, localEquipmentReadings]);

  const dieselConsumptions = React.useMemo(() => {
    const nonDuplicateLocal = localDieselConsumptions.filter(local => !isConsumptionDuplicate(local, gsDieselConsumptions));
    return [...gsDieselConsumptions, ...nonDuplicateLocal];
  }, [gsDieselConsumptions, localDieselConsumptions]);

  const coalProduction = React.useMemo(() => {
    const nonDuplicateLocal = localCoalProduction.filter(local => !isCoalDuplicate(local, gsCoalProduction));
    return [...gsCoalProduction, ...nonDuplicateLocal];
  }, [gsCoalProduction, localCoalProduction]);

  const overburdenRemovals = React.useMemo(() => {
    const nonDuplicateLocal = localOverburdenRemovals.filter(local => !isObDuplicate(local, gsOverburdenRemovals));
    return [...gsOverburdenRemovals, ...nonDuplicateLocal];
  }, [gsOverburdenRemovals, localOverburdenRemovals]);

  const productionTrips = React.useMemo(() => {
    const nonDuplicateLocal = localProductionTrips.filter(local => !isProductionTripDuplicate(local, gsProductionTrips));
    return [...gsProductionTrips, ...nonDuplicateLocal];
  }, [gsProductionTrips, localProductionTrips]);

  // Compute critical alert count for latest active operations
  const criticalAlertsCount = React.useMemo(() => {
    if (dieselConsumptions.length === 0 && equipmentReadings.length === 0) return 0;
    
    // Find latest date in dataset
    const dates = new Set<string>();
    dieselConsumptions.forEach(c => c.date && dates.add(c.date));
    equipmentReadings.forEach(r => r.date && dates.add(r.date));
    const sorted = Array.from(dates).sort().reverse();
    if (sorted.length === 0) return 0;

    const latestDate = sorted[0];

    const equipMap = new Map<string, string>();
    equipmentReadings.forEach(r => {
      if (r.equipmentNo) equipMap.set(r.equipmentNo.trim(), r.type || getEquipmentCategoryInfo('', r.equipmentNo).shortName);
    });
    dieselConsumptions.forEach(c => {
      if (c.equipmentNo && !equipMap.has(c.equipmentNo.trim())) {
        equipMap.set(c.equipmentNo.trim(), c.equipmentType || getEquipmentCategoryInfo('', c.equipmentNo).shortName);
      }
    });

    const uniqueList = Array.from(equipMap.entries()).map(([equipmentNo, type]) => ({
      equipmentNo,
      type: getEquipmentCategoryInfo(type, equipmentNo).shortName,
    }));

    const { summary } = auditEquipmentPerformance(
      uniqueList,
      equipmentReadings,
      dieselConsumptions,
      coalProduction,
      overburdenRemovals,
      latestDate,
      latestDate
    );

    return summary.criticalCount;
  }, [equipmentReadings, dieselConsumptions, coalProduction, overburdenRemovals]);

  // Total count of local additions
  const localEntriesCount =
    localDieselPurchases.length +
    localEquipmentReadings.length +
    localDieselConsumptions.length +
    localCoalProduction.length +
    localOverburdenRemovals.length +
    localProductionTrips.length;

  // Dynamic Opening Balance Handling (Default: 17352 Liters for Mining Operations)
  const [openingBalance, setOpeningBalance] = useState<number>(() => {
    const saved = localStorage.getItem('minems_opening_balance') || localStorage.getItem('minems_opening_balance_tender_current');
    if (saved !== null && !isNaN(Number(saved))) return Number(saved);
    return 17352;
  });

  const handleUpdateOpeningBalance = (newVal: number) => {
    setOpeningBalance(newVal);
    localStorage.setItem('minems_opening_balance', String(newVal));
  };

  // 1. Initial State Hydration (Firestore real-time listeners & local storage fallbacks)
  useEffect(() => {
    // A. Subscribe to Google Sheets config
    const unsubscribeSheets = subscribeToSheetsConfig((config) => {
      setSheetsConfig(config);
      localStorage.setItem('minems_sheets_api_key', config.apiKey || '');
      localStorage.setItem('minems_sheets_spreadsheet_id', config.spreadsheetId || '');
      localStorage.setItem('minems_sheets_script_url', config.scriptUrl || '');
      localStorage.setItem('minems_sheets_is_connected', String(config.isConnected));
    });

    // B. Subscribe to Dropdown options
    const unsubscribeDropdowns = subscribeToDropdownOptions((options) => {
      if (options) {
        const upgraded = sanitizeEquipmentOptions(options);
        if (JSON.stringify(upgraded) !== JSON.stringify(options)) {
          updateDropdownOptionsInFirestore(upgraded);
        }
        setDropdownOptions(upgraded);
        localStorage.setItem('minems_dropdown_options', JSON.stringify(upgraded));
      } else {
        const localOptions = localStorage.getItem('minems_dropdown_options') || localStorage.getItem('minems_dropdown_options_tender_current');
        if (localOptions) {
          try {
            const parsed = JSON.parse(localOptions);
            const upgraded = sanitizeEquipmentOptions(parsed);
            updateDropdownOptionsInFirestore(upgraded);
            setDropdownOptions(upgraded);
            localStorage.setItem('minems_dropdown_options', JSON.stringify(upgraded));
            return;
          } catch (e) {
            console.error("Error parsing local dropdown options", e);
          }
        }
        updateDropdownOptionsInFirestore(defaultDropdownOptions);
      }
    });

    // C. Subscribe to Local additions collections in Firestore
    const unsubscribeDp = subscribeToCollection<DieselPurchase>('minems_local_diesel_purchases', (items) => {
      setLocalDieselPurchases(items);
      localStorage.setItem('minems_local_diesel_purchases', JSON.stringify(items));
    });

    const unsubscribeEr = subscribeToCollection<EquipmentReading>('minems_local_equipment_readings', (items) => {
      setLocalEquipmentReadings(items);
      localStorage.setItem('minems_local_equipment_readings', JSON.stringify(items));
    });

    const unsubscribeDc = subscribeToCollection<DieselConsumption>('minems_local_diesel_consumptions', (items) => {
      setLocalDieselConsumptions(items);
      localStorage.setItem('minems_local_diesel_consumptions', JSON.stringify(items));
    });

    const unsubscribeCp = subscribeToCollection<CoalProduction>('minems_local_coal_production', (items) => {
      setLocalCoalProduction(items);
      localStorage.setItem('minems_local_coal_production', JSON.stringify(items));
    });

    const unsubscribeOb = subscribeToCollection<OverburdenRemoval>('minems_local_overburden_removals', (items) => {
      setLocalOverburdenRemovals(items);
      localStorage.setItem('minems_local_overburden_removals', JSON.stringify(items));
    });

    const unsubscribePt = subscribeToCollection<ProductionTrip>('minems_local_production_trips', (items) => {
      setLocalProductionTrips(items);
      localStorage.setItem('minems_local_production_trips', JSON.stringify(items));
    });

    const unsubscribeEm = subscribeToEquipmentMaster((list) => {
      if (list && list.length > 0) {
        const merged = mergeEquipmentMaster(list);
        setEquipmentMaster(merged);
        localStorage.setItem('minems_equipment_master', JSON.stringify(merged));
        if (merged.length !== list.length) {
          updateEquipmentMasterInFirestore(merged);
        }
      } else {
        const cached = localStorage.getItem('minems_equipment_master') || localStorage.getItem('minems_equipment_master_tender_current');
        if (cached) {
          try {
            const merged = mergeEquipmentMaster(JSON.parse(cached));
            setEquipmentMaster(merged);
            localStorage.setItem('minems_equipment_master', JSON.stringify(merged));
            updateEquipmentMasterInFirestore(merged);
            return;
          } catch (e) {
            console.error("Error parsing cached equipment master", e);
          }
        }
        setEquipmentMaster(initialEquipmentMaster);
        updateEquipmentMasterInFirestore(initialEquipmentMaster);
      }
    });

    const unsubscribeRe = subscribeToRERecords((list) => {
      if (list && list.length > 0) {
        setReRecords(list);
        localStorage.setItem('minems_re_records', JSON.stringify(list));
      } else {
        const cached = localStorage.getItem('minems_re_records') || localStorage.getItem('minems_re_records_tender_current');
        if (cached) {
          try {
            setReRecords(JSON.parse(cached));
            return;
          } catch (e) {
            console.error("Error parsing cached re records", e);
          }
        }
        setReRecords(initialRERecords);
        updateRERecordsInFirestore(initialRERecords);
      }
    });

    const unsubscribeHin = subscribeToHindranceRecords((list) => {
      if (list && list.length > 0) {
        setHindranceRecords(list);
        localStorage.setItem('minems_hindrance_records', JSON.stringify(list));
      } else {
        const cached = localStorage.getItem('minems_hindrance_records') || localStorage.getItem('minems_hindrance_records_tender_current');
        if (cached) {
          try {
            setHindranceRecords(JSON.parse(cached));
            return;
          } catch (e) {
            console.error("Error parsing cached hindrance records", e);
          }
        }
        setHindranceRecords(initialHindranceRecords);
        updateHindranceRecordsInFirestore(initialHindranceRecords);
      }
    });

    const unsubscribeEsc = subscribeToEscalationRecords((list) => {
      if (list && list.length > 0) {
        setEscalationRecords(list);
        localStorage.setItem('minems_escalation_records', JSON.stringify(list));
      } else {
        const cached = localStorage.getItem('minems_escalation_records') || localStorage.getItem('minems_escalation_records_tender_current');
        if (cached) {
          try {
            setEscalationRecords(JSON.parse(cached));
            return;
          } catch (e) {
            console.error("Error parsing cached escalation records", e);
          }
        }
        setEscalationRecords(initialEscalationRecords);
        updateEscalationRecordsInFirestore(initialEscalationRecords);
      }
    });

    const unsubscribeDrec = subscribeToDieselReconciliationRecords((list) => {
      if (list && list.length > 0) {
        setDieselReconciliationRecords(list);
        localStorage.setItem('minems_diesel_reconciliation', JSON.stringify(list));
      } else {
        const cached = localStorage.getItem('minems_diesel_reconciliation') || localStorage.getItem('minems_diesel_reconciliation_tender_current');
        if (cached) {
          try {
            setDieselReconciliationRecords(JSON.parse(cached));
            return;
          } catch (e) {
            console.error("Error parsing cached diesel reconciliation", e);
          }
        }
        setDieselReconciliationRecords(initialDieselReconciliationRecords);
        updateDieselReconciliationRecordsInFirestore(initialDieselReconciliationRecords);
      }
    });

    const unsubscribeMb = subscribeToMeasurementBookRecords((list) => {
      if (list && list.length > 0) {
        setMeasurementBookRecords(list);
        localStorage.setItem('minems_measurement_book', JSON.stringify(list));
      } else {
        const cached = localStorage.getItem('minems_measurement_book') || localStorage.getItem('minems_measurement_book_tender_current');
        if (cached) {
          try {
            setMeasurementBookRecords(JSON.parse(cached));
            return;
          } catch (e) {
            console.error("Error parsing cached mb records", e);
          }
        }
        setMeasurementBookRecords(initialMeasurementBookRecords);
        updateMeasurementBookRecordsInFirestore(initialMeasurementBookRecords);
      }
    });

    const unsubscribeEqU = subscribeToEquipmentUtilizationRecords((list) => {
      if (list && list.length > 0) {
        setEquipmentUtilizationRecords(list);
        localStorage.setItem('minems_equipment_utilization', JSON.stringify(list));
      } else {
        const cached = localStorage.getItem('minems_equipment_utilization') || localStorage.getItem('minems_equipment_utilization_tender_current');
        if (cached) {
          try {
            setEquipmentUtilizationRecords(JSON.parse(cached));
            return;
          } catch (e) {
            console.error("Error parsing cached equipment utilization", e);
          }
        }
        setEquipmentUtilizationRecords(initialEquipmentUtilizationRecords);
        updateEquipmentUtilizationRecordsInFirestore(initialEquipmentUtilizationRecords);
      }
    });

    const unsubscribeScB = subscribeToSubcontractorBillingRecords((list) => {
      if (list && list.length > 0) {
        setSubcontractorBillingRecords(list);
        localStorage.setItem('minems_subcontractor_billing', JSON.stringify(list));
      } else {
        const cached = localStorage.getItem('minems_subcontractor_billing') || localStorage.getItem('minems_subcontractor_billing_tender_current');
        if (cached) {
          try {
            setSubcontractorBillingRecords(JSON.parse(cached));
            return;
          } catch (e) {
            console.error("Error parsing cached subcontractor billing", e);
          }
        }
        setSubcontractorBillingRecords(initialSubcontractorBillingRecords);
        updateSubcontractorBillingRecordsInFirestore(initialSubcontractorBillingRecords);
      }
    });

    // D. Load cached raw GS data from localStorage with fallbacks
    const loadCachedOrDefault = <T,>(key: string, defaultData: T[]): T[] => {
      try {
        const raw = localStorage.getItem(key) || localStorage.getItem(`${key}_tender_current`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.error(`Error parsing cached ${key}:`, e);
      }
      return defaultData;
    };

    setGsDieselPurchases(loadCachedOrDefault('minems_gs_diesel_purchases', initialDieselPurchases));
    setGsEquipmentReadings(loadCachedOrDefault('minems_gs_equipment_readings', initialEquipmentReadings));
    setGsDieselConsumptions(loadCachedOrDefault('minems_gs_diesel_consumptions', initialDieselConsumptions));
    setGsCoalProduction(loadCachedOrDefault('minems_gs_coal_production', initialCoalProduction));
    setGsOverburdenRemovals(loadCachedOrDefault('minems_gs_overburden_removals', initialOverburdenRemovals));
    setGsProductionTrips(loadCachedOrDefault('minems_gs_production_trips', initialProductionTrips));

    return () => {
      unsubscribeSheets();
      unsubscribeDropdowns();
      unsubscribeDp();
      unsubscribeEr();
      unsubscribeDc();
      unsubscribeCp();
      unsubscribeOb();
      unsubscribePt();
      unsubscribeEm();
      unsubscribeRe();
      unsubscribeHin();
      unsubscribeEsc();
      unsubscribeDrec();
      unsubscribeMb();
      unsubscribeEqU();
      unsubscribeScB();
    };
  }, []);

  const safeLocalStorageSet = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      try {
        // Clear legacy duplicate keys to free quota, then retry once
        Object.keys(localStorage).forEach(k => {
          if (k.endsWith('_tender_current')) localStorage.removeItem(k);
        });
        localStorage.setItem(key, value);
      } catch {
        // Quota exceeded: remove stale value for this key so outdated truncated data isn't served on next boot
        try { localStorage.removeItem(key); } catch {}
      }
    }
  };

  // 2. Perform Fetch of Google Sheet tabs (Dual Mode: High-Reliability Apps Script + Direct REST/GViz)
  const syncWithGoogleSheets = async (
    key?: string,
    sId?: string,
    scriptUrlIn?: string,
    isManualTrigger: boolean = false
  ): Promise<boolean> => {
    const cleanKey = (key !== undefined ? key : sheetsConfig.apiKey) || DEFAULT_API_KEY;
    const cleanId = (sId !== undefined ? sId : sheetsConfig.spreadsheetId) || '';
    const cleanScript = (scriptUrlIn !== undefined ? scriptUrlIn : sheetsConfig.scriptUrl) || '';

    if (!cleanId && !cleanScript) {
      setIsSyncing(false);
      return false;
    }

    setIsSyncing(true);
    if (isManualTrigger) {
      setSyncError(null);
    }

    try {
      // 1. Try High-Reliability Apps Script Web App Fetch First (if URL provided)
      if (cleanScript && cleanScript.trim().startsWith('http')) {
        try {
          const appsScriptRes = await fetchFromAppsScript(cleanScript);
          if (appsScriptRes.success && appsScriptRes.data) {
            const sheetNames = appsScriptRes.sheets || Object.keys(appsScriptRes.data);

            const matchAndGet = (cat: 'diesel_purchase' | 'equipment_reading' | 'diesel_consumption' | 'coal' | 'ob' | 'production_trip') => {
              const matchedName = findMatchingTab(sheetNames, cat);
              if (matchedName && appsScriptRes.data![matchedName]) {
                return appsScriptRes.data![matchedName];
              }
              return [];
            };

            const rawDP = matchAndGet('diesel_purchase');
            const rawER = matchAndGet('equipment_reading');
            const rawDC = matchAndGet('diesel_consumption');
            const rawCP = matchAndGet('coal');
            const rawOB = matchAndGet('ob');
            const rawPT = matchAndGet('production_trip');

            const parsedDP = parseDieselPurchases(rawDP);
            const parsedER = parseEquipmentReadings(rawER);
            const parsedDC = parseDieselConsumptions(rawDC);
            const parsedCP = parseCoalProduction(rawCP);
            const parsedOB = parseOverburdenRemovals(rawOB);
            const parsedPT = parseProductionTrips(rawPT);

            if (parsedDP.length > 0) {
              setGsDieselPurchases(parsedDP);
              safeLocalStorageSet('minems_gs_diesel_purchases', JSON.stringify(parsedDP));
            }
            if (parsedER.length > 0) {
              setGsEquipmentReadings(parsedER);
              safeLocalStorageSet('minems_gs_equipment_readings', JSON.stringify(parsedER));
            }
            if (parsedDC.length > 0) {
              setGsDieselConsumptions(parsedDC);
              safeLocalStorageSet('minems_gs_diesel_consumptions', JSON.stringify(parsedDC));
            }
            if (parsedCP.length > 0) {
              setGsCoalProduction(parsedCP);
              safeLocalStorageSet('minems_gs_coal_production', JSON.stringify(parsedCP));
            }
            if (parsedOB.length > 0) {
              setGsOverburdenRemovals(parsedOB);
              safeLocalStorageSet('minems_gs_overburden_removals', JSON.stringify(parsedOB));
            }
            if (parsedPT.length > 0) {
              setGsProductionTrips(parsedPT);
              safeLocalStorageSet('minems_gs_production_trips', JSON.stringify(parsedPT));
            }

            setSyncError(null);
            setIsSyncing(false);
            return true;
          } else if (appsScriptRes.error && !cleanId) {
            if (isManualTrigger) setSyncError(appsScriptRes.error);
            setIsSyncing(false);
            return false;
          }
        } catch (scriptErr) {
          console.warn('Apps Script fetch warning, trying direct sheet fetch:', scriptErr);
        }
      }

      // 2. Direct Google Sheets Fetch (Discovered Tabs + GID + REST API v4 + GViz Fallback)
      if (!cleanId || !cleanId.trim()) {
        setIsSyncing(false);
        return false;
      }

      // Discover all tab names and their exact GIDs from spreadsheet
      const discoveredTabs = await discoverSpreadsheetTabs(cleanId, cleanKey);
      const existingSheets = discoveredTabs.map(d => d.name);

      const getMatchedTabInfo = (cat: 'diesel_purchase' | 'equipment_reading' | 'diesel_consumption' | 'coal' | 'ob' | 'production_trip') => {
        const matchedName = findMatchingTab(existingSheets, cat);
        if (matchedName) {
          const item = discoveredTabs.find(d => d.name === matchedName);
          return { name: matchedName, gid: item?.gid };
        }
        return null;
      };

      const matchDP = getMatchedTabInfo('diesel_purchase');
      const matchER = getMatchedTabInfo('equipment_reading');
      const matchDC = getMatchedTabInfo('diesel_consumption');
      const matchCP = getMatchedTabInfo('coal');
      const matchOB = getMatchedTabInfo('ob');
      const matchPT = getMatchedTabInfo('production_trip');

      const fetchCandidateOrDiscovered = async (
        matchInfo: { name: string; gid?: string } | null,
        fallbackCandidates: string[]
      ) => {
        if (matchInfo) {
          const rows = await fetchGoogleSheetTabByGidOrName(cleanId, cleanKey, matchInfo.name, matchInfo.gid);
          if (rows && rows.length > 0) return rows;
        }
        const res = await fetchTabWithCandidates(cleanId, cleanKey, fallbackCandidates);
        return res?.rows || [];
      };

      const [rowsDP, rowsER, rowsDC, rowsCP, rowsOB, rowsPT] = await Promise.all([
        fetchCandidateOrDiscovered(matchDP, ['Purchase', 'Diesel Purchase', 'Diesel Buy', 'HSD Purchase']),
        fetchCandidateOrDiscovered(matchER, ['Reading', 'Equipment Reading', 'Readings', 'HMR']),
        fetchCandidateOrDiscovered(matchDC, ['Diesel Consume', 'Diesel Consumption', 'Consume', 'Consumption']),
        fetchCandidateOrDiscovered(matchCP, ['Coal', 'Coal Production', 'Coal Trip']),
        fetchCandidateOrDiscovered(matchOB, ['OB', 'Overburden', 'OB Removal']),
        fetchCandidateOrDiscovered(matchPT, ['Trip & Production', 'Production & Trip', 'Trips', 'Production']),
      ]);

      const parsedDP = parseDieselPurchases(rowsDP);
      const parsedER = parseEquipmentReadings(rowsER);
      const parsedDC = parseDieselConsumptions(rowsDC);
      const parsedCP = parseCoalProduction(rowsCP);
      const parsedOB = parseOverburdenRemovals(rowsOB);
      const parsedPT = parseProductionTrips(rowsPT);

      const hasAnyData =
        parsedDP.length > 0 ||
        parsedER.length > 0 ||
        parsedDC.length > 0 ||
        parsedCP.length > 0 ||
        parsedOB.length > 0 ||
        parsedPT.length > 0 ||
        discoveredTabs.length > 0;

      if (parsedDP.length > 0) setGsDieselPurchases(parsedDP);
      if (parsedER.length > 0) setGsEquipmentReadings(parsedER);
      if (parsedDC.length > 0) setGsDieselConsumptions(parsedDC);
      if (parsedCP.length > 0) setGsCoalProduction(parsedCP);
      if (parsedOB.length > 0) setGsOverburdenRemovals(parsedOB);
      if (parsedPT.length > 0) setGsProductionTrips(parsedPT);

      if (parsedDP.length > 0) safeLocalStorageSet('minems_gs_diesel_purchases', JSON.stringify(parsedDP));
      if (parsedCP.length > 0) safeLocalStorageSet('minems_gs_coal_production', JSON.stringify(parsedCP));
      if (parsedPT.length > 0) safeLocalStorageSet('minems_gs_production_trips', JSON.stringify(parsedPT));
      if (parsedOB.length > 0) safeLocalStorageSet('minems_gs_overburden_removals', JSON.stringify(parsedOB));
      if (parsedER.length > 0) safeLocalStorageSet('minems_gs_equipment_readings', JSON.stringify(parsedER));
      if (parsedDC.length > 0) safeLocalStorageSet('minems_gs_diesel_consumptions', JSON.stringify(parsedDC));

      // Clean up local duplicates that are now safely present in Google Sheets
      if (parsedDP.length > 0 && localDieselPurchases.length > 0) {
        const dups = localDieselPurchases.filter(local => isPurchaseDuplicate(local, parsedDP));
        dups.forEach(item => deleteFirestoreEntry('minems_local_diesel_purchases', item.id));
      }
      if (parsedER.length > 0 && localEquipmentReadings.length > 0) {
        const dups = localEquipmentReadings.filter(local => isReadingDuplicate(local, parsedER));
        dups.forEach(item => deleteFirestoreEntry('minems_local_equipment_readings', item.id));
      }
      if (parsedDC.length > 0 && localDieselConsumptions.length > 0) {
        const dups = localDieselConsumptions.filter(local => isConsumptionDuplicate(local, parsedDC));
        dups.forEach(item => deleteFirestoreEntry('minems_local_diesel_consumptions', item.id));
      }
      if (parsedCP.length > 0 && localCoalProduction.length > 0) {
        const dups = localCoalProduction.filter(local => isCoalDuplicate(local, parsedCP));
        dups.forEach(item => deleteFirestoreEntry('minems_local_coal_production', item.id));
      }
      if (parsedOB.length > 0 && localOverburdenRemovals.length > 0) {
        const dups = localOverburdenRemovals.filter(local => isObDuplicate(local, parsedOB));
        dups.forEach(item => deleteFirestoreEntry('minems_local_overburden_removals', item.id));
      }
      if (parsedPT.length > 0 && localProductionTrips.length > 0) {
        const dups = localProductionTrips.filter(local => isProductionTripDuplicate(local, parsedPT));
        dups.forEach(item => deleteFirestoreEntry('minems_local_production_trips', item.id));
      }

      if (hasAnyData) {
        setSyncError(null);
        return true;
      }

      if (isManualTrigger) {
        setSyncError(
          `Google Sheets se connect nahi ho paya.\n\nKripya check karein:\n1. Spreadsheet ID sahi hai aur Google Sheet "Anyone with the link can view" par shared hai.\n2. Sheet mein tabs (jaise 'Reading', 'Diesel Consume', 'Purchase', 'Coal', 'OB', 'Trip & Production') maujood hain.\n3. Ya Apps Script ka Web App URL daalein aur permission "Anyone" par deploy karein.`
        );
      }
      return false;
    } catch (err: any) {
      console.warn('Google Sheets sync notice:', err);
      if (isManualTrigger) {
        setSyncError(err.message || 'Google Sheets sync failed.');
      }
      return false;
    } finally {
      setIsSyncing(false);
    }
  };

  // Trigger sync on initial load and setup background auto-sync interval every 5 minutes
  useEffect(() => {
    if (sheetsConfig.isConnected && (sheetsConfig.spreadsheetId || sheetsConfig.scriptUrl)) {
      // Fetch initial data
      syncWithGoogleSheets(sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl, false);

      // Set up background sync interval (every 5 minutes to avoid lagging browser)
      const interval = setInterval(() => {
        syncWithGoogleSheets(sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl, false);
      }, 300000); // 5 minutes

      return () => clearInterval(interval);
    }
  }, [sheetsConfig.isConnected, sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl]);

  // Connect handler passed to modal
  const handleConnectSheets = async (apiKeyIn: string, spreadsheetIdIn: string, scriptUrlIn?: string): Promise<boolean> => {
    const success = await syncWithGoogleSheets(apiKeyIn, spreadsheetIdIn, scriptUrlIn, true);
    if (success || spreadsheetIdIn?.trim() || scriptUrlIn?.trim()) {
      const scriptUrl = scriptUrlIn || '';
      const newConfig = {
        apiKey: apiKeyIn || '',
        spreadsheetId: spreadsheetIdIn || '',
        scriptUrl: scriptUrl,
        isConnected: true,
      };

      setSheetsConfig(newConfig);

      localStorage.setItem('minems_sheets_api_key', apiKeyIn || '');
      localStorage.setItem('minems_sheets_spreadsheet_id', spreadsheetIdIn || '');
      localStorage.setItem('minems_sheets_script_url', scriptUrl);
      localStorage.setItem('minems_sheets_is_connected', 'true');

      await updateSheetsConfigInFirestore(newConfig);
      return true;
    }
    return success;
  };

  // Disconnect handler
  const handleDisconnectSheets = () => {
    updateSheetsConfigInFirestore({ apiKey: '', spreadsheetId: '', scriptUrl: '', isConnected: false });
    setSyncError(null);

    // Force clear local storage sheet keys to avoid re-triggering migration
    localStorage.removeItem('minems_sheets_api_key');
    localStorage.removeItem('minems_sheets_spreadsheet_id');
    localStorage.removeItem('minems_sheets_script_url');
    localStorage.setItem('minems_sheets_is_connected', 'false');

    setGsDieselPurchases(initialDieselPurchases);
    setGsEquipmentReadings(initialEquipmentReadings);
    setGsDieselConsumptions(initialDieselConsumptions);
    setGsCoalProduction(initialCoalProduction);
    setGsOverburdenRemovals(initialOverburdenRemovals);
    setGsProductionTrips(initialProductionTrips);

    localStorage.setItem('minems_gs_diesel_purchases', JSON.stringify(initialDieselPurchases));
    localStorage.setItem('minems_gs_equipment_readings', JSON.stringify(initialEquipmentReadings));
    localStorage.setItem('minems_gs_diesel_consumptions', JSON.stringify(initialDieselConsumptions));
    localStorage.setItem('minems_gs_coal_production', JSON.stringify(initialCoalProduction));
    localStorage.setItem('minems_gs_overburden_removals', JSON.stringify(initialOverburdenRemovals));
    localStorage.setItem('minems_gs_production_trips', JSON.stringify(initialProductionTrips));

    clearFirestoreCollection('minems_local_diesel_purchases', localDieselPurchases.map(x => x.id));
    clearFirestoreCollection('minems_local_equipment_readings', localEquipmentReadings.map(x => x.id));
    clearFirestoreCollection('minems_local_diesel_consumptions', localDieselConsumptions.map(x => x.id));
    clearFirestoreCollection('minems_local_coal_production', localCoalProduction.map(x => x.id));
    clearFirestoreCollection('minems_local_overburden_removals', localOverburdenRemovals.map(x => x.id));
    clearFirestoreCollection('minems_local_production_trips', localProductionTrips.map(x => x.id));
  };

  // POST directly to Google Apps Script Web App
  const postToAppsScript = async (category: string, entry: any) => {
    if (!sheetsConfig.scriptUrl) return;
    try {
      let sheetName = '';
      switch (category) {
        case 'diesel_purchase': sheetName = 'Diesel Purchase'; break;
        case 'equipment_reading': sheetName = 'Equipment Reading'; break;
        case 'diesel_consumption': sheetName = 'Diesel Consumption'; break;
        case 'coal': sheetName = 'Coal'; break;
        case 'ob': sheetName = 'OB'; break;
        case 'production_trip': sheetName = 'Production & Trip'; break;
      }
      if (!sheetName) return;

      let dataToSend = { ...entry };
      if (category === 'equipment_reading') {
        dataToSend = {
          ...dataToSend,
          kms: entry.kms !== undefined ? entry.kms : 0,
          hrs: entry.hrs !== undefined ? entry.hrs : 0,
          odometer: entry.kms !== undefined ? entry.kms : 0,
          hours: entry.hrs !== undefined ? entry.hrs : 0,
          hourMeter: entry.hrs !== undefined ? entry.hrs : 0,
        };
      }

      await fetch(sheetsConfig.scriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetName, data: dataToSend }),
      });

      setTimeout(() => {
        if (sheetsConfig.apiKey && sheetsConfig.spreadsheetId) {
          syncWithGoogleSheets(sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl, false);
        }
      }, 1500);
    } catch (e) {
      console.error('Error posting to Apps Script:', e);
    }
  };

  // Upload all existing local entries to sheet
  const uploadLocalEntries = async () => {
    if (!sheetsConfig.scriptUrl) return;
    setIsUploadingLocal(true);
    try {
      const uploadGroups = [
        { category: 'diesel_purchase', items: localDieselPurchases },
        { category: 'equipment_reading', items: localEquipmentReadings },
        { category: 'diesel_consumption', items: localDieselConsumptions },
        { category: 'coal', items: localCoalProduction },
        { category: 'ob', items: localOverburdenRemovals },
        { category: 'production_trip', items: localProductionTrips },
      ];

      for (const group of uploadGroups) {
        for (const item of group.items) {
          let sheetName = '';
          switch (group.category) {
            case 'diesel_purchase': sheetName = 'Diesel Purchase'; break;
            case 'equipment_reading': sheetName = 'Equipment Reading'; break;
            case 'diesel_consumption': sheetName = 'Diesel Consumption'; break;
            case 'coal': sheetName = 'Coal'; break;
            case 'ob': sheetName = 'OB'; break;
            case 'production_trip': sheetName = 'Production & Trip'; break;
          }
          if (sheetName) {
            let dataToSend = { ...item };
            if (group.category === 'equipment_reading') {
              dataToSend = {
                ...dataToSend,
                kms: item.kms !== undefined ? item.kms : 0,
                hrs: item.hrs !== undefined ? item.hrs : 0,
                odometer: item.kms !== undefined ? item.kms : 0,
                hours: item.hrs !== undefined ? item.hrs : 0,
                hourMeter: item.hrs !== undefined ? item.hrs : 0,
              };
            }

            await fetch(sheetsConfig.scriptUrl, {
              method: 'POST',
              mode: 'no-cors',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sheetName, data: dataToSend }),
            });
          }
        }
      }

      await clearFirestoreCollection('minems_local_diesel_purchases', localDieselPurchases.map(x => x.id));
      await clearFirestoreCollection('minems_local_equipment_readings', localEquipmentReadings.map(x => x.id));
      await clearFirestoreCollection('minems_local_diesel_consumptions', localDieselConsumptions.map(x => x.id));
      await clearFirestoreCollection('minems_local_coal_production', localCoalProduction.map(x => x.id));
      await clearFirestoreCollection('minems_local_overburden_removals', localOverburdenRemovals.map(x => x.id));
      await clearFirestoreCollection('minems_local_production_trips', localProductionTrips.map(x => x.id));

      await syncWithGoogleSheets(sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl, false);
      alert('Sari local entries Google Sheet mein safalta purvak sync ho gayi hain!');
    } catch (e) {
      console.error(e);
      alert('Entries upload karne mein samasya aayi.');
    } finally {
      setIsUploadingLocal(false);
    }
  };

  const clearAllLocalEntries = async () => {
    try {
      await Promise.all([
        clearFirestoreCollection('minems_local_diesel_purchases', localDieselPurchases.map(x => x.id)),
        clearFirestoreCollection('minems_local_equipment_readings', localEquipmentReadings.map(x => x.id)),
        clearFirestoreCollection('minems_local_diesel_consumptions', localDieselConsumptions.map(x => x.id)),
        clearFirestoreCollection('minems_local_coal_production', localCoalProduction.map(x => x.id)),
        clearFirestoreCollection('minems_local_overburden_removals', localOverburdenRemovals.map(x => x.id)),
        clearFirestoreCollection('minems_local_production_trips', localProductionTrips.map(x => x.id)),
      ]);
      alert('Sari pending local entries clear ho gayi hain!');
    } catch (e) {
      console.error(e);
      alert('Entries clear karne mein samasya aayi.');
    }
  };

  const handleUpdateDropdownOptions = (newOptions: DropdownOptions) => {
    const cleaned = sanitizeEquipmentOptions(newOptions);
    setDropdownOptions(cleaned);
    localStorage.setItem('minems_dropdown_options', JSON.stringify(cleaned));
    updateDropdownOptionsInFirestore(cleaned);
  };

  const handleUpdateEquipmentMaster = (newList: EquipmentMaster[]) => {
    setEquipmentMaster(newList);
    localStorage.setItem('minems_equipment_master', JSON.stringify(newList));
    updateEquipmentMasterInFirestore(newList);
  };

  // --- RE Handlers ---
  const handleAddRERecord = (record: RERecord) => {
    const updated = [record, ...reRecords];
    setReRecords(updated);
    localStorage.setItem('minems_re_records', JSON.stringify(updated));
    updateRERecordsInFirestore(updated);
  };

  const handleUpdateRERecord = (record: RERecord) => {
    const updated = reRecords.map(r => (r.id === record.id ? record : r));
    setReRecords(updated);
    localStorage.setItem('minems_re_records', JSON.stringify(updated));
    updateRERecordsInFirestore(updated);
  };

  const handleDeleteRERecord = (id: string) => {
    const updated = reRecords.filter(r => r.id !== id);
    setReRecords(updated);
    localStorage.setItem('minems_re_records', JSON.stringify(updated));
    updateRERecordsInFirestore(updated);
  };

  // --- Hindrance Handlers ---
  const handleAddHindranceRecord = (record: HindranceRecord) => {
    const updated = [record, ...hindranceRecords];
    setHindranceRecords(updated);
    localStorage.setItem('minems_hindrance_records', JSON.stringify(updated));
    updateHindranceRecordsInFirestore(updated);
  };

  const handleUpdateHindranceRecord = (record: HindranceRecord) => {
    const updated = hindranceRecords.map(r => (r.id === record.id ? record : r));
    setHindranceRecords(updated);
    localStorage.setItem('minems_hindrance_records', JSON.stringify(updated));
    updateHindranceRecordsInFirestore(updated);
  };

  const handleDeleteHindranceRecord = (id: string) => {
    const updated = hindranceRecords.filter(r => r.id !== id);
    setHindranceRecords(updated);
    localStorage.setItem('minems_hindrance_records', JSON.stringify(updated));
    updateHindranceRecordsInFirestore(updated);
  };

  // --- Escalation Handlers ---
  const handleAddEscalationRecord = (record: EscalationRecord) => {
    const updated = [record, ...escalationRecords];
    setEscalationRecords(updated);
    localStorage.setItem('minems_escalation_records', JSON.stringify(updated));
    updateEscalationRecordsInFirestore(updated);
  };

  const handleUpdateEscalationRecord = (record: EscalationRecord) => {
    const updated = escalationRecords.map(r => (r.id === record.id ? record : r));
    setEscalationRecords(updated);
    localStorage.setItem('minems_escalation_records', JSON.stringify(updated));
    updateEscalationRecordsInFirestore(updated);
  };

  const handleDeleteEscalationRecord = (id: string) => {
    const updated = escalationRecords.filter(r => r.id !== id);
    setEscalationRecords(updated);
    localStorage.setItem('minems_escalation_records', JSON.stringify(updated));
    updateEscalationRecordsInFirestore(updated);
  };

  // --- Diesel Reconciliation Handlers ---
  const handleAddDieselReconciliationRecord = (record: DieselReconciliationRecord) => {
    const updated = [record, ...dieselReconciliationRecords];
    setDieselReconciliationRecords(updated);
    localStorage.setItem('minems_diesel_reconciliation', JSON.stringify(updated));
    updateDieselReconciliationRecordsInFirestore(updated);
  };

  const handleUpdateDieselReconciliationRecord = (record: DieselReconciliationRecord) => {
    const updated = dieselReconciliationRecords.map(r => (r.id === record.id ? record : r));
    setDieselReconciliationRecords(updated);
    localStorage.setItem('minems_diesel_reconciliation', JSON.stringify(updated));
    updateDieselReconciliationRecordsInFirestore(updated);
  };

  const handleDeleteDieselReconciliationRecord = (id: string) => {
    const updated = dieselReconciliationRecords.filter(r => r.id !== id);
    setDieselReconciliationRecords(updated);
    localStorage.setItem('minems_diesel_reconciliation', JSON.stringify(updated));
    updateDieselReconciliationRecordsInFirestore(updated);
  };

  // --- Measurement Book Handlers ---
  const handleAddMeasurementBookRecord = (record: MeasurementBookRecord) => {
    const updated = [record, ...measurementBookRecords];
    setMeasurementBookRecords(updated);
    localStorage.setItem('minems_measurement_book', JSON.stringify(updated));
    updateMeasurementBookRecordsInFirestore(updated);
  };

  const handleUpdateMeasurementBookRecord = (record: MeasurementBookRecord) => {
    const updated = measurementBookRecords.map(r => (r.id === record.id ? record : r));
    setMeasurementBookRecords(updated);
    localStorage.setItem('minems_measurement_book', JSON.stringify(updated));
    updateMeasurementBookRecordsInFirestore(updated);
  };

  const handleDeleteMeasurementBookRecord = (id: string) => {
    const updated = measurementBookRecords.filter(r => r.id !== id);
    setMeasurementBookRecords(updated);
    localStorage.setItem('minems_measurement_book', JSON.stringify(updated));
    updateMeasurementBookRecordsInFirestore(updated);
  };

  // --- Equipment Utilization Handlers ---
  const handleAddEquipmentUtilizationRecord = (record: EquipmentUtilizationRecord) => {
    const updated = [record, ...equipmentUtilizationRecords];
    setEquipmentUtilizationRecords(updated);
    localStorage.setItem('minems_equipment_utilization', JSON.stringify(updated));
    updateEquipmentUtilizationRecordsInFirestore(updated);
  };

  const handleUpdateEquipmentUtilizationRecord = (record: EquipmentUtilizationRecord) => {
    const updated = equipmentUtilizationRecords.map(r => (r.id === record.id ? record : r));
    setEquipmentUtilizationRecords(updated);
    localStorage.setItem('minems_equipment_utilization', JSON.stringify(updated));
    updateEquipmentUtilizationRecordsInFirestore(updated);
  };

  const handleDeleteEquipmentUtilizationRecord = (id: string) => {
    const updated = equipmentUtilizationRecords.filter(r => r.id !== id);
    setEquipmentUtilizationRecords(updated);
    localStorage.setItem('minems_equipment_utilization', JSON.stringify(updated));
    updateEquipmentUtilizationRecordsInFirestore(updated);
  };

  // --- Subcontractor Billing Handlers ---
  const handleAddSubcontractorBillingRecord = (record: SubcontractorBillingRecord) => {
    const updated = [record, ...subcontractorBillingRecords];
    setSubcontractorBillingRecords(updated);
    localStorage.setItem('minems_subcontractor_billing', JSON.stringify(updated));
    updateSubcontractorBillingRecordsInFirestore(updated);
  };

  const handleUpdateSubcontractorBillingRecord = (record: SubcontractorBillingRecord) => {
    const updated = subcontractorBillingRecords.map(r => (r.id === record.id ? record : r));
    setSubcontractorBillingRecords(updated);
    localStorage.setItem('minems_subcontractor_billing', JSON.stringify(updated));
    updateSubcontractorBillingRecordsInFirestore(updated);
  };

  const handleDeleteSubcontractorBillingRecord = (id: string) => {
    const updated = subcontractorBillingRecords.filter(r => r.id !== id);
    setSubcontractorBillingRecords(updated);
    localStorage.setItem('minems_subcontractor_billing', JSON.stringify(updated));
    updateSubcontractorBillingRecordsInFirestore(updated);
  };

  // Log new records to Firestore
  const handleAddEntry = (entry: any) => {
    const localEntry = { ...entry, isLocal: true };

    switch (activeTab) {
      case 'diesel_purchase':
        setFirestoreEntry('minems_local_diesel_purchases', localEntry.id, localEntry);
        break;
      case 'equipment_reading':
        setFirestoreEntry('minems_local_equipment_readings', localEntry.id, localEntry);
        break;
      case 'diesel_consumption':
        setFirestoreEntry('minems_local_diesel_consumptions', localEntry.id, localEntry);
        break;
      case 'coal':
        setFirestoreEntry('minems_local_coal_production', localEntry.id, localEntry);
        break;
      case 'ob':
        setFirestoreEntry('minems_local_overburden_removals', localEntry.id, localEntry);
        break;
      case 'production_trip':
        setFirestoreEntry('minems_local_production_trips', localEntry.id, localEntry);
        break;
      default:
        break;
    }

    if (sheetsConfig.isConnected && sheetsConfig.scriptUrl) {
      postToAppsScript(activeTab, localEntry);
    }
  };

  // Delete individual records
  const handleDeleteEntry = (id: string) => {
    const isLocalId = !id.startsWith('gs-');

    switch (activeTab) {
      case 'diesel_purchase':
        if (isLocalId) {
          deleteFirestoreEntry('minems_local_diesel_purchases', id);
        } else {
          const updated = gsDieselPurchases.filter(e => e.id !== id);
          setGsDieselPurchases(updated);
          localStorage.setItem('minems_gs_diesel_purchases', JSON.stringify(updated));
        }
        break;
      case 'equipment_reading':
        if (isLocalId) {
          deleteFirestoreEntry('minems_local_equipment_readings', id);
        } else {
          const updated = gsEquipmentReadings.filter(e => e.id !== id);
          setGsEquipmentReadings(updated);
          localStorage.setItem('minems_gs_equipment_readings', JSON.stringify(updated));
        }
        break;
      case 'diesel_consumption':
        if (isLocalId) {
          deleteFirestoreEntry('minems_local_diesel_consumptions', id);
        } else {
          const updated = gsDieselConsumptions.filter(e => e.id !== id);
          setGsDieselConsumptions(updated);
          localStorage.setItem('minems_gs_diesel_consumptions', JSON.stringify(updated));
        }
        break;
      case 'coal':
        if (isLocalId) {
          deleteFirestoreEntry('minems_local_coal_production', id);
        } else {
          const updated = gsCoalProduction.filter(e => e.id !== id);
          setGsCoalProduction(updated);
          localStorage.setItem('minems_gs_coal_production', JSON.stringify(updated));
        }
        break;
      case 'ob':
        if (isLocalId) {
          deleteFirestoreEntry('minems_local_overburden_removals', id);
        } else {
          const updated = gsOverburdenRemovals.filter(e => e.id !== id);
          setGsOverburdenRemovals(updated);
          localStorage.setItem('minems_gs_overburden_removals', JSON.stringify(updated));
        }
        break;
      case 'production_trip':
        if (isLocalId) {
          deleteFirestoreEntry('minems_local_production_trips', id);
        } else {
          const updated = gsProductionTrips.filter(e => e.id !== id);
          setGsProductionTrips(updated);
          localStorage.setItem('minems_gs_production_trips', JSON.stringify(updated));
        }
        break;
      default:
        break;
    }
  };

  // Active view content mapper
  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardView
            dieselPurchases={dieselPurchases}
            dieselConsumptions={dieselConsumptions}
            coalProduction={coalProduction}
            overburdenRemovals={overburdenRemovals}
            productionTrips={productionTrips}
            equipmentReadings={equipmentReadings}
            sheetsConnected={sheetsConfig.isConnected}
            onRefresh={() => syncWithGoogleSheets(sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl, true)}
            isSyncing={isSyncing}
            options={dropdownOptions}
            openingBalance={openingBalance}
          />
        );
      case 'fuel_analytics':
        return (
          <FuelAnalyticsView
            dieselPurchases={dieselPurchases}
            dieselConsumptions={dieselConsumptions}
            equipmentReadings={equipmentReadings}
            sheetsConnected={sheetsConfig.isConnected}
            onRefresh={() => syncWithGoogleSheets(sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl, true)}
            isSyncing={isSyncing}
            options={dropdownOptions}
            openingBalance={openingBalance}
            onUpdateOpeningBalance={handleUpdateOpeningBalance}
          />
        );
      case 'equipment_performance':
        return (
          <EquipmentPerformanceView
            equipmentReadings={equipmentReadings}
            dieselConsumptions={dieselConsumptions}
            coalProduction={coalProduction}
            overburdenRemovals={overburdenRemovals}
            options={dropdownOptions}
          />
        );
      case 'daily_report':
        return (
          <DailyReportView
            dieselPurchases={dieselPurchases}
            dieselConsumptions={dieselConsumptions}
            coalProduction={coalProduction}
            overburdenRemovals={overburdenRemovals}
            productionTrips={productionTrips}
            equipmentReadings={equipmentReadings}
            sheetsConnected={sheetsConfig.isConnected}
            onRefresh={() => syncWithGoogleSheets(sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl, true)}
            isSyncing={isSyncing}
            openingBalance={openingBalance}
          />
        );
      case 'dpr':
        return (
          <DprView
            dieselPurchases={dieselPurchases}
            equipmentReadings={equipmentReadings}
            dieselConsumptions={dieselConsumptions}
            coalProduction={coalProduction}
            overburdenRemovals={overburdenRemovals}
            productionTrips={productionTrips}
            options={dropdownOptions}
            equipmentMaster={equipmentMaster}
            onNavigateToEquipmentMaster={() => setActiveTab('equipment_master')}
            onUpdateEquipmentMaster={handleUpdateEquipmentMaster}
            reRecords={reRecords}
            hindranceRecords={hindranceRecords}
            escalationRecords={escalationRecords}
            onNavigateToTab={(tab) => setActiveTab(tab)}
          />
        );
      case 'equipment_master':
        return (
          <EquipmentMasterView
            equipmentMaster={equipmentMaster}
            onUpdateEquipmentMaster={handleUpdateEquipmentMaster}
            options={dropdownOptions}
            onNavigateToDpr={() => setActiveTab('dpr')}
          />
        );
      case 'factor_production':
        return (
          <MonthlyCostingView
            dieselPurchases={dieselPurchases}
            dieselConsumptions={dieselConsumptions}
            coalProduction={coalProduction}
            overburdenRemovals={overburdenRemovals}
            productionTrips={productionTrips}
            equipmentReadings={equipmentReadings}
            options={dropdownOptions}
          />
        );
      case 'hiring_billing':
        return (
          <HiringBillingView
            equipmentReadings={equipmentReadings}
            dieselConsumptions={dieselConsumptions}
            options={dropdownOptions}
            sheetsConnected={sheetsConfig.isConnected}
          />
        );
      case 're':
        return (
          <REView
            records={reRecords}
            onAddRecord={handleAddRERecord}
            onUpdateRecord={handleUpdateRERecord}
            onDeleteRecord={handleDeleteRERecord}
          />
        );
      case 'diesel_reconciliation':
        return (
          <ReconciliationView
            records={dieselReconciliationRecords}
            onAddRecord={handleAddDieselReconciliationRecord}
            onUpdateRecord={handleUpdateDieselReconciliationRecord}
            onDeleteRecord={handleDeleteDieselReconciliationRecord}
          />
        );
      case 'measurement_book':
        return (
          <MeasurementBookView
            records={measurementBookRecords}
            onAddRecord={handleAddMeasurementBookRecord}
            onUpdateRecord={handleUpdateMeasurementBookRecord}
            onDeleteRecord={handleDeleteMeasurementBookRecord}
          />
        );
      case 'equipment_utilization':
        return (
          <EquipmentUtilizationView
            records={equipmentUtilizationRecords}
            onAddRecord={handleAddEquipmentUtilizationRecord}
            onUpdateRecord={handleUpdateEquipmentUtilizationRecord}
            onDeleteRecord={handleDeleteEquipmentUtilizationRecord}
          />
        );
      case 'subcontractor_billing':
        return (
          <SubcontractorBillingView
            records={subcontractorBillingRecords}
            onAddRecord={handleAddSubcontractorBillingRecord}
            onUpdateRecord={handleUpdateSubcontractorBillingRecord}
            onDeleteRecord={handleDeleteSubcontractorBillingRecord}
          />
        );
      case 'hindrance':
        return (
          <HindranceView
            records={hindranceRecords}
            onAddRecord={handleAddHindranceRecord}
            onUpdateRecord={handleUpdateHindranceRecord}
            onDeleteRecord={handleDeleteHindranceRecord}
          />
        );
      case 'escalation':
        return (
          <EscalationView
            records={escalationRecords}
            onAddRecord={handleAddEscalationRecord}
            onUpdateRecord={handleUpdateEscalationRecord}
            onDeleteRecord={handleDeleteEscalationRecord}
          />
        );
      case 'diesel_purchase':
        return (
          <DataLogView
            category="diesel_purchase"
            data={dieselPurchases}
            onAddEntry={handleAddEntry}
            onDeleteEntry={handleDeleteEntry}
            sheetsConnected={sheetsConfig.isConnected}
            options={dropdownOptions}
            onUpdateOptions={handleUpdateDropdownOptions}
          />
        );
      case 'equipment_reading':
        return (
          <DataLogView
            category="equipment_reading"
            data={equipmentReadings}
            onAddEntry={handleAddEntry}
            onDeleteEntry={handleDeleteEntry}
            sheetsConnected={sheetsConfig.isConnected}
            options={dropdownOptions}
            onUpdateOptions={handleUpdateDropdownOptions}
          />
        );
      case 'diesel_consumption':
        return (
          <DataLogView
            category="diesel_consumption"
            data={dieselConsumptions}
            onAddEntry={handleAddEntry}
            onDeleteEntry={handleDeleteEntry}
            sheetsConnected={sheetsConfig.isConnected}
            options={dropdownOptions}
            onUpdateOptions={handleUpdateDropdownOptions}
          />
        );
      case 'coal':
        return (
          <DataLogView
            category="coal"
            data={coalProduction}
            onAddEntry={handleAddEntry}
            onDeleteEntry={handleDeleteEntry}
            sheetsConnected={sheetsConfig.isConnected}
            options={dropdownOptions}
            onUpdateOptions={handleUpdateDropdownOptions}
          />
        );
      case 'ob':
        return (
          <DataLogView
            category="ob"
            data={overburdenRemovals}
            onAddEntry={handleAddEntry}
            onDeleteEntry={handleDeleteEntry}
            sheetsConnected={sheetsConfig.isConnected}
            options={dropdownOptions}
            onUpdateOptions={handleUpdateDropdownOptions}
          />
        );
      case 'production_trip':
        return (
          <DataLogView
            category="production_trip"
            data={productionTrips}
            onAddEntry={handleAddEntry}
            onDeleteEntry={handleDeleteEntry}
            sheetsConnected={sheetsConfig.isConnected}
            options={dropdownOptions}
            onUpdateOptions={handleUpdateDropdownOptions}
          />
        );
      case 'manage_lists':
        return (
          <ManageLists
            options={dropdownOptions}
            onUpdateOptions={handleUpdateDropdownOptions}
          />
        );
      case 'manage_columns':
        return <ManageColumns />;
      case 'data_viewer':
        return (
          <DataViewer
            dieselPurchases={dieselPurchases}
            equipmentReadings={equipmentReadings}
            dieselConsumptions={dieselConsumptions}
            coalProduction={coalProduction}
            overburdenRemovals={overburdenRemovals}
            productionTrips={productionTrips}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar - fixed width */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        sheetsConnected={sheetsConfig.isConnected}
        onOpenSheetsModal={() => setSheetsModalOpen(true)}
      />

      {/* Main Workspace Frame */}
      <main className="flex-1 pl-64 flex flex-col min-h-screen print:pl-0 print:m-0 print:min-h-0 print:block">
        {/* Workspace Top Header Nav */}
        <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-8 sticky top-0 z-20 shadow-xs print:hidden">
          {/* Breadcrumbs */}
          <div className="flex items-center space-x-3">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest hidden sm:inline">MineMS</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {activeTab.replace('_', ' ')}
            </span>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center space-x-3">
            {/* Equipment Performance Alerts Quick Button */}
            <button
              id="header-alerts-btn"
              onClick={() => setActiveTab('equipment_performance')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition border shadow-xs ${
                criticalAlertsCount > 0
                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200 animate-pulse'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
              title="View Equipment Performance & Weak Alerts"
            >
              <ShieldAlert className={`w-4 h-4 ${criticalAlertsCount > 0 ? 'text-rose-600' : 'text-slate-500'}`} />
              <span className="hidden sm:inline">Weak Alerts:</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  criticalAlertsCount > 0 ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {criticalAlertsCount > 0 ? `${criticalAlertsCount} Alert(s)` : 'Optimal'}
              </span>
            </button>

            {/* Sync trigger button if connected */}
            {sheetsConfig.isConnected && (
              <button
                id="header-sync-btn"
                onClick={() => syncWithGoogleSheets(sheetsConfig.apiKey, sheetsConfig.spreadsheetId, sheetsConfig.scriptUrl, true)}
                disabled={isSyncing}
                title="Sync Google Sheets data"
                className={`p-2 hover:bg-slate-50 border border-slate-200 rounded-xl transition-all duration-200 flex items-center space-x-1 text-slate-600 ${isSyncing ? 'opacity-50 pointer-events-none' : ''}`}
              >
                <RefreshCw className={`w-4 h-4 text-emerald-600 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="text-xs font-bold hidden md:inline">Sync</span>
              </button>
            )}

            {/* Sheets Link indicator */}
            <button
              id="header-sheets-status"
              onClick={() => setSheetsModalOpen(true)}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all duration-200 ${
                sheetsConfig.isConnected
                  ? 'bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100/70'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {sheetsConfig.isConnected ? (
                <>
                  <CloudCheck className="w-4 h-4 text-emerald-600" />
                  <span className="hidden md:inline">Sheets Connected</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-4 h-4 text-slate-400" />
                  <span className="hidden md:inline">Connect Sheets</span>
                </>
              )}
            </button>

            {/* Profile Avatar indicator */}
            <div className="flex items-center space-x-2 border-l pl-3 border-slate-200">
              <div className="w-8 h-8 bg-indigo-50 text-indigo-700 rounded-lg flex items-center justify-center font-bold text-sm">
                <User className="w-4 h-4" />
              </div>
              <div className="hidden lg:block text-left">
                <p className="text-xs font-bold text-slate-800 leading-none">Mine Admin</p>
                <span className="text-[10px] text-slate-400 font-medium">Mine Operator</span>
              </div>
            </div>
          </div>
        </header>

        {/* Global Error Banner if any */}
        {syncError && (
          <div className="mx-8 mt-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start space-x-3 text-xs text-amber-900 shadow-sm print:hidden">
            <Info className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
            <div className="leading-normal flex-1">
              <div className="flex items-center justify-between">
                <p className="font-bold text-amber-950 text-sm">Google Sheets Notice</p>
                <button
                  onClick={() => setSyncError(null)}
                  className="px-2 py-0.5 text-[11px] font-semibold bg-amber-200/80 hover:bg-amber-300 text-amber-900 rounded-md transition"
                >
                  Dismiss
                </button>
              </div>
              <p className="mt-1 whitespace-pre-line text-amber-800">{syncError}</p>
              <div className="mt-3 flex items-center space-x-3">
                <button
                  onClick={() => setSheetsModalOpen(true)}
                  className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg font-bold text-xs shadow-sm transition"
                >
                  Configure Sheets Settings
                </button>
                {sheetsConfig.isConnected && (
                  <button
                    onClick={handleDisconnectSheets}
                    className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-lg font-bold text-xs transition"
                  >
                    Disconnect Sheet
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Workspace Body container */}
        <div className="flex-1 p-8 max-w-7xl w-full mx-auto print:p-0 print:max-w-none print:m-0">
          {renderContent()}
        </div>
      </main>

      {/* Sheets Integration Configuration Modal Overlay */}
      <SheetsModal
        isOpen={sheetsModalOpen}
        onClose={() => setSheetsModalOpen(false)}
        onConnect={handleConnectSheets}
        onDisconnect={handleDisconnectSheets}
        currentApiKey={sheetsConfig.apiKey}
        currentSpreadsheetId={sheetsConfig.spreadsheetId}
        currentScriptUrl={sheetsConfig.scriptUrl || ''}
        isConnected={sheetsConfig.isConnected}
        localEntriesCount={localEntriesCount}
        onUploadLocalEntries={uploadLocalEntries}
        isUploadingLocal={isUploadingLocal}
        onClearLocalEntries={clearAllLocalEntries}
      />
    </div>
  );
}

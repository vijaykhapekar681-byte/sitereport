import { EquipmentReading, DieselConsumption, CoalProduction, OverburdenRemoval, EquipmentStoppageLog } from '../types';
import { isEquipmentMatch } from './sheets';

export type PerformanceHealthStatus = 'CRITICAL' | 'WARNING' | 'GOOD' | 'IDLE';

export interface ShiftStoppageInfo {
  id?: string;
  shift: '1st Shift (A)' | '2nd Shift (B)' | '3rd Shift (C)' | 'Full Day';
  reasonCategory: string;
  categoryLabel: string;
  categoryIcon: string;
  downtimeHours: number;
  tripsLostEstimate?: number;
  details: string;
  date?: string;
  loggedBy?: string;
}

export interface PerformanceIssue {
  type:
    | 'HIGH_SFC'
    | 'LOW_MILEAGE'
    | 'ZERO_TRIPS'
    | 'LOW_TRIPS'
    | 'ZERO_HOURS_WITH_FUEL'
    | 'HIGH_IDLE'
    | 'HIGH_DIESEL_PER_TRIP'
    | 'UNUSUAL_CONSUMPTION'
    | 'LOW_RUNNING'
    | 'SHIFT_IMBALANCE'
    | 'METER_ERROR';
  severity: 'CRITICAL' | 'WARNING';
  title: string;
  description: string;
  metricLabel: string;
  metricValue: string;
  benchmarkLabel: string;
}

export interface EquipmentShiftMetrics {
  shift1CoalTrips: number;
  shift1ObTrips: number;
  shift1TotalTrips: number;
  shift1CoalTonnes: number;
  shift1Diesel: number;
  shift1Stoppage?: ShiftStoppageInfo;

  shift2CoalTrips: number;
  shift2ObTrips: number;
  shift2TotalTrips: number;
  shift2CoalTonnes: number;
  shift2Diesel: number;
  shift2Stoppage?: ShiftStoppageInfo;

  shift3CoalTrips: number;
  shift3ObTrips: number;
  shift3TotalTrips: number;
  shift3CoalTonnes: number;
  shift3Diesel: number;
  shift3Stoppage?: ShiftStoppageInfo;

  weakestShift: 'Shift 1 (6AM-2PM)' | 'Shift 2 (2PM-10PM)' | 'Shift 3 (10PM-6AM)' | 'None';
  weakestShiftTrips: number;
  bestShift: 'Shift 1 (6AM-2PM)' | 'Shift 2 (2PM-10PM)' | 'Shift 3 (10PM-6AM)' | 'None';
  bestShiftTrips: number;
  shiftImbalanceNote?: string;
  isLowRunning: boolean;
  lowRunningReason?: string;

  // Stoppage & Delay Aggregation
  stoppageLogs: ShiftStoppageInfo[];
  primaryStoppageReason?: string;
  totalDowntimeHours: number;
  hasStoppageLog: boolean;
}

export interface ShiftSummaryData {
  shift1Trips: number;
  shift1CoalTrips: number;
  shift1ObTrips: number;
  shift1CoalTonnes: number;
  shift1ActiveTippers: number;
  shift1AvgTripsPerTipper: number;
  shift1Diesel: number;

  shift2Trips: number;
  shift2CoalTrips: number;
  shift2ObTrips: number;
  shift2CoalTonnes: number;
  shift2ActiveTippers: number;
  shift2AvgTripsPerTipper: number;
  shift2Diesel: number;

  shift3Trips: number;
  shift3CoalTrips: number;
  shift3ObTrips: number;
  shift3CoalTonnes: number;
  shift3ActiveTippers: number;
  shift3AvgTripsPerTipper: number;
  shift3Diesel: number;

  lowestShift: string;
  highestShift: string;
}

export interface CategoryBenchmarkData {
  categoryName: string;
  shortName: string;
  priority: number;
  icon: string;
  isSupportingEquipment?: boolean;
  standardSfcLimit: number; // Standard L/Hr baseline limit
  standardMileageLimit?: number; // Standard KM/L baseline limit
  standardDieselPerTrip?: number; // Standard Liters/Trip baseline for Tippers
  fleetAvgSfc: number; // Calculated dynamic mine fleet average
  fleetAvgMileage: number; // Calculated dynamic fleet KM/L
  fleetAvgDieselPerTrip: number; // Calculated dynamic fleet L/Trip
  totalFleetUnits: number;
  activeUnits: number;
  totalDiesel: number;
  totalHrs: number;
  totalKms: number;
  totalTrips: number;
}

export interface EquipmentAuditItem {
  equipmentNo: string;
  type: string;
  categoryName: string;
  categoryPriority: number;
  categoryIcon: string;
  isSupportingEquipment: boolean;
  status: PerformanceHealthStatus;
  healthScore: number; // 0 to 100
  hrsRun: number;
  kmsRun: number;
  initialHrs: number;
  finalHrs: number;
  initialKms: number;
  finalKms: number;
  totalDieselConsumed: number;
  totalCoalTrips: number;
  totalCoalTonnes: number;
  totalObTrips: number;
  totalTrips: number;
  fuelEfficiencyLHr: number; // Actual SFC (L/Hr)
  fuelEfficiencyLKm: number; // Actual L/KM
  mileageKmL: number; // Actual KM/L
  dieselPerTrip: number; // Liters per Trip for Tippers
  tripsPerHr: number;
  tonnesPerHr: number;
  estimatedLead: number;
  activeDaysCount: number;
  // Benchmark comparisons
  benchmarkSfc: number;
  benchmarkMileage?: number;
  benchmarkDieselPerTrip?: number;
  sfcVariancePercent: number; // +% above benchmark or -% below benchmark
  mileageVariancePercent: number;
  // Production efficiency judgment
  isHighPerformer: boolean;
  productionRating: 'EXCELLENT' | 'NORMAL' | 'LOW' | 'ZERO' | 'IDLE';
  issues: PerformanceIssue[];
  primaryIssue?: string;
  recommendation: string;
  isActive: boolean;
  shifts: EquipmentShiftMetrics;
}

export interface PerformanceSummaryMetrics {
  totalEquipments: number;
  activeEquipments: number;
  productionEquipmentsCount: number;
  supportingEquipmentsCount: number;
  criticalCount: number;
  warningCount: number;
  goodCount: number;
  idleCount: number;
  highPerformersCount: number;
  totalTrips: number;
  totalCoalTonnes: number;
  totalDiesel: number;
  totalHrsRun: number;
  totalKmsRun: number;
  overallAvgSfc: number;
  excessDieselWastedEstimate: number; // Estimated wasted diesel in Liters
  categoryBenchmarks: Record<string, CategoryBenchmarkData>;
  shiftSummary: ShiftSummaryData;
}

// Category priority and classification mapper with standard industry norms
// PRIMARY PRODUCTION MINING FLEET: Top priorities 1 to 6 (Strictly ordered per mine management)
// 1. Excavators & Shovels (Priority 1)
// 2. Bull Dozers (Priority 2)
// 3. Motor Graders (Priority 3)
// 4. Drill Machines & Compressors (Priority 4)
// 5. JCB & Loaders / Payloaders (Priority 5)
// 6. Tippers & Dumpers (Hyva) (Priority 6)
// SUPPORTING / AUXILIARY FLEET (Water Tanker, Diesel Bowser, LMV/Utilities, Rollers, Cranes): Priorities 90 to 99 (At the Bottom)
export const getEquipmentCategoryInfo = (type?: string, equipNo?: string) => {
  const t = (type || '').toLowerCase().trim();
  const n = (equipNo || '').toLowerCase().trim();

  // 1. Drill Machines & Compressors (PRIORITY 4 - Evaluated first to ensure DM-1/DM-2/DM-3 drills are not misclassified as Excavators)
  if (
    t.includes('drill') || t.includes('compressor') ||
    n.startsWith('dm-') || n.startsWith('dm ') || n.startsWith('dr-') || n.includes('drill') || n.includes('compressor')
  ) {
    return {
      priority: 4,
      icon: '⛏️',
      categoryName: 'DRILL MACHINES & COMPRESSORS',
      shortName: 'Drill Machine',
      benchmarkSfc: 22.0,
      warnSfc: 30.0,
      critSfc: 38.0,
      isMileageBased: false,
      isSupportingEquipment: false,
    };
  }

  // 2. Excavators / Shovels / Poclain (PRIORITY 1)
  if (
    (t.includes('excavat') || t.includes('shovel') || t.includes('poclain') ||
    n.startsWith('ex-') || n.startsWith('ex ') || n.startsWith('pc-') || n.startsWith('sh-') ||
    n.includes('zaxis') || n.includes('sany 215') || n.includes('sany 380') || n.includes('sany 480') ||
    n.includes('kobelco') || n.includes('komatsu') || n.includes('volvo 210') || n.includes('volvo 300') ||
    n.includes('volvo 480') || n.includes('hyundai 210') || n.includes('hyundai 380') || n.includes('volvo')) &&
    !n.startsWith('dm-') && !n.includes('drill') && !n.includes('compressor')
  ) {
    return {
      priority: 1,
      icon: '🏗️',
      categoryName: 'EXCAVATORS & SHOVELS',
      shortName: 'Excavator',
      benchmarkSfc: 28.0,
      warnSfc: 36.0,
      critSfc: 45.0,
      isMileageBased: false,
      isSupportingEquipment: false,
    };
  }

  // 3. Bull Dozers (PRIORITY 2)
  if (
    t.includes('dozer') ||
    n.startsWith('doz') || n.startsWith('dz-') || n.startsWith('dz ') || n.startsWith('bd-') ||
    n.includes('sem 818') || n.includes('sem 816') || n.includes('d6g') || n.includes('d8r')
  ) {
    return {
      priority: 2,
      icon: '🚜',
      categoryName: 'BULL DOZERS',
      shortName: 'Dozer',
      benchmarkSfc: 24.0,
      warnSfc: 32.0,
      critSfc: 40.0,
      isMileageBased: false,
      isSupportingEquipment: false,
    };
  }

  // 4. Motor Graders (PRIORITY 3)
  if (
    t.includes('grader') ||
    n.startsWith('mg-') || n.startsWith('mg ') || n.startsWith('gr-') || n.startsWith('gr ') ||
    n.includes('motor grader') || (n.includes('grader') && !n.includes('loader'))
  ) {
    return {
      priority: 3,
      icon: '🚜',
      categoryName: 'MOTOR GRADERS',
      shortName: 'Grader',
      benchmarkSfc: 16.0,
      warnSfc: 22.0,
      critSfc: 28.0,
      isMileageBased: false,
      isSupportingEquipment: false,
    };
  }

  // 5. JCB & Loaders / Payloaders / Backhoe (PRIORITY 5)
  if (
    t.includes('jcb') || t.includes('loader') || t.includes('backhoe') ||
    n.startsWith('wl-') || n.startsWith('wl ') || n.startsWith('ld-') || n.startsWith('ld ') ||
    n.includes('jcb') || n.includes('loader') || n.includes('payloader') || n.includes('backhoe') ||
    n.includes('sdlg') || n.includes('sem 655') || n.includes('liugong')
  ) {
    return {
      priority: 5,
      icon: '🚜',
      categoryName: 'JCB & LOADERS',
      shortName: 'JCB & Loader',
      benchmarkSfc: 14.0,
      warnSfc: 18.0,
      critSfc: 24.0,
      isMileageBased: false,
      isSupportingEquipment: false,
    };
  }

  // 6. Tippers & Dumpers (Hyva) (PRIORITY 6 - Production Haulage Fleet)
  if (
    t.includes('tipper') || t.includes('dumper') || t.includes('hyva') || t.includes('truck') ||
    n.startsWith('door-') || n.startsWith('door ') || n.startsWith('tp-') || n.startsWith('dp-') ||
    n.startsWith('dmp') || n.startsWith('hyva') || n.startsWith('dumper') || n.startsWith('tipper')
  ) {
    return {
      priority: 6,
      icon: '🚛',
      categoryName: 'TIPPERS & DUMPERS (HYVA)',
      shortName: 'Tipper',
      benchmarkSfc: 18.0,
      warnSfc: 24.0,
      critSfc: 30.0,
      isMileageBased: true,
      targetMileage: 2.6,
      minMileage: 1.4,
      standardDieselPerTrip: 18.0,
      isSupportingEquipment: false,
    };
  }

  // =========================================================================
  // SUPPORTING & AUXILIARY FLEET (BOTTOM SIDE: PRIORITY 90+)
  // (Water Tanker, Diesel Bowser, LMV, Utilities, DG Sets, Rollers, Cranes)
  // =========================================================================

  // 90. Soil Compactors & Rollers (Priority 90)
  if (
    t.includes('roller') || t.includes('compactor') ||
    n.startsWith('rl-') || n.includes('roller') || n.includes('compactor')
  ) {
    return {
      priority: 90,
      icon: '🚜',
      categoryName: 'SOIL COMPACTORS & ROLLERS (सहायक)',
      shortName: 'Roller',
      benchmarkSfc: 10.0,
      warnSfc: 15.0,
      critSfc: 20.0,
      isMileageBased: false,
      isSupportingEquipment: true,
    };
  }

  // 91. Cranes & Hydra (Priority 91)
  if (
    t.includes('crane') || t.includes('hydra') ||
    n.includes('crane') || n.includes('hydra')
  ) {
    return {
      priority: 91,
      icon: '🏗️',
      categoryName: 'CRANES & HYDRA (सहायक)',
      shortName: 'Crane',
      benchmarkSfc: 12.0,
      warnSfc: 18.0,
      critSfc: 24.0,
      isMileageBased: false,
      isSupportingEquipment: true,
    };
  }

  // 92. Tractors & Trailers (Priority 92)
  if (
    t.includes('tractor') || t.includes('trailer') ||
    n.includes('tractor') || n.includes('trailer')
  ) {
    return {
      priority: 92,
      icon: '🚜',
      categoryName: 'TRACTORS & TRAILERS (सहायक)',
      shortName: 'Tractor',
      benchmarkSfc: 6.0,
      warnSfc: 10.0,
      critSfc: 15.0,
      isMileageBased: false,
      isSupportingEquipment: true,
    };
  }

  // 93. Water Tankers & Sprinklers (Priority 93)
  if (
    t.includes('water') ||
    n.startsWith('wt-') || n.startsWith('wt ') || n.includes('water tanker') || n.includes('sprinkler')
  ) {
    return {
      priority: 93,
      icon: '💧',
      categoryName: 'WATER TANKERS & SPRINKLERS (सहायक)',
      shortName: 'Water Tanker',
      benchmarkSfc: 12.0,
      warnSfc: 18.0,
      critSfc: 24.0,
      isMileageBased: false,
      targetMileage: 3.0,
      minMileage: 1.8,
      isSupportingEquipment: true,
    };
  }

  // 94. Diesel Bowsers & Fuel Tankers (Priority 94)
  if (
    t.includes('diesel') || t.includes('bowser') ||
    n.startsWith('db-') || n.startsWith('dt-') || n.includes('bowser') || n.includes('diesel tanker')
  ) {
    return {
      priority: 94,
      icon: '⛽',
      categoryName: 'DIESEL BOWSERS & FUEL TANKERS (सहायक)',
      shortName: 'Diesel Bowser',
      benchmarkSfc: 10.0,
      warnSfc: 16.0,
      critSfc: 22.0,
      isMileageBased: false,
      targetMileage: 3.5,
      minMileage: 2.0,
      isSupportingEquipment: true,
    };
  }

  // 95. Light Motor Vehicles & Utilities (LMV) (Priority 95)
  if (
    t.includes('lmv') || t.includes('utilit') || t.includes('bolero') || t.includes('camper') || t.includes('jeep') || t.includes('car') || t.includes('light') ||
    n.includes('9699') || n.includes('499') || n.includes('bolero') || n.includes('camper') || n.includes('scorpio') || n.includes('jeep') || n.includes('lmv')
  ) {
    return {
      priority: 95,
      icon: '🚙',
      categoryName: 'LIGHT MOTOR VEHICLES (LMV & UTILITIES)',
      shortName: 'Lmv & Utilities',
      benchmarkSfc: 4.0,
      warnSfc: 6.0,
      critSfc: 8.0,
      isMileageBased: false,
      targetMileage: 10.0,
      minMileage: 6.5,
      isSupportingEquipment: true,
    };
  }

  // 96. DG Sets & Generators (Priority 96)
  if (
    t.includes('dg') || t.includes('generator') ||
    n.startsWith('dg-') || n.includes('generator') || n.includes('dg set')
  ) {
    return {
      priority: 96,
      icon: '⚡',
      categoryName: 'DG SETS & GENERATORS (सहायक)',
      shortName: 'DG Set',
      benchmarkSfc: 15.0,
      warnSfc: 22.0,
      critSfc: 30.0,
      isMileageBased: false,
      isSupportingEquipment: true,
    };
  }

  // 99. Other Equipments / Misc (Priority 99)
  return {
    priority: 99,
    icon: '⚙️',
    categoryName: 'OTHER EQUIPMENTS (सहायक / विविध)',
    shortName: type || 'Other',
    benchmarkSfc: 15.0,
    warnSfc: 22.0,
    critSfc: 30.0,
    isMileageBased: false,
    isSupportingEquipment: true,
  };
};

// Sequential comparator for strict categorized sorting
export const compareEquipmentSequential = (
  a: { equipmentNo: string; type?: string },
  b: { equipmentNo: string; type?: string }
) => {
  const catA = getEquipmentCategoryInfo(a.type, a.equipmentNo);
  const catB = getEquipmentCategoryInfo(b.type, b.equipmentNo);

  if (catA.priority !== catB.priority) {
    return catA.priority - catB.priority;
  }

  return (a.equipmentNo || '').localeCompare(b.equipmentNo || '', undefined, {
    numeric: true,
    sensitivity: 'base',
  });
};

/**
 * Calculate dynamic fleet averages across the entire project dataset.
 * This analyzes historical logs to see what actual averages are normally achieved in this mine.
 */
export const calculateMineFleetBenchmarks = (
  uniqueEquipments: { equipmentNo: string; type: string }[],
  equipmentReadings: EquipmentReading[],
  dieselConsumptions: DieselConsumption[],
  coalProduction: CoalProduction[],
  overburdenRemovals: OverburdenRemoval[]
): Record<string, CategoryBenchmarkData> => {
  const catMap: Record<
    string,
    {
      categoryName: string;
      shortName: string;
      priority: number;
      icon: string;
      standardSfc: number;
      standardMileage?: number;
      standardDieselPerTrip?: number;
      totalUnits: number;
      activeUnits: number;
      totalDiesel: number;
      totalHrs: number;
      totalKms: number;
      totalTrips: number;
    }
  > = {};

  // Initialize for all known categories
  uniqueEquipments.forEach(({ equipmentNo, type }) => {
    const cat = getEquipmentCategoryInfo(type, equipmentNo);
    if (!catMap[cat.shortName]) {
      catMap[cat.shortName] = {
        categoryName: cat.categoryName,
        shortName: cat.shortName,
        priority: cat.priority,
        icon: cat.icon,
        standardSfc: cat.benchmarkSfc,
        standardMileage: cat.targetMileage,
        standardDieselPerTrip: cat.standardDieselPerTrip || 18.0,
        totalUnits: 0,
        activeUnits: 0,
        totalDiesel: 0,
        totalHrs: 0,
        totalKms: 0,
        totalTrips: 0,
      };
    }
    catMap[cat.shortName].totalUnits++;
  });

  // Calculate total diesel per equipment overall
  const dieselMap = new Map<string, number>();
  dieselConsumptions.forEach((d) => {
    if (d.equipmentNo && d.quantity) {
      dieselMap.set(d.equipmentNo, (dieselMap.get(d.equipmentNo) || 0) + d.quantity);
    }
  });

  // Calculate total hours and KMs per equipment overall
  const hrsMap = new Map<string, number>();
  const kmsMap = new Map<string, number>();
  const allReadingsByEquip = new Map<string, EquipmentReading[]>();

  equipmentReadings.forEach((r) => {
    if (r.equipmentNo) {
      if (!allReadingsByEquip.has(r.equipmentNo)) {
        allReadingsByEquip.set(r.equipmentNo, []);
      }
      allReadingsByEquip.get(r.equipmentNo)!.push(r);
    }
  });

  allReadingsByEquip.forEach((readings, equipNo) => {
    readings.sort((a, b) => a.date.localeCompare(b.date));
    if (readings.length > 1) {
      const hDiff = readings[readings.length - 1].hrs - readings[0].hrs;
      const kDiff = readings[readings.length - 1].kms - readings[0].kms;
      if (hDiff > 0) hrsMap.set(equipNo, hDiff);
      if (kDiff > 0) kmsMap.set(equipNo, kDiff);
    }
  });

  // Calculate total trips per doorNo overall
  const tripsMap = new Map<string, number>();
  coalProduction.forEach((cp) => {
    if (cp.doorNo && cp.tripCount) {
      tripsMap.set(cp.doorNo, (tripsMap.get(cp.doorNo) || 0) + cp.tripCount);
    }
  });
  overburdenRemovals.forEach((ob) => {
    if (ob.doorNo && ob.tripCount) {
      tripsMap.set(ob.doorNo, (tripsMap.get(ob.doorNo) || 0) + ob.tripCount);
    }
  });

  // Accumulate totals per category
  uniqueEquipments.forEach(({ equipmentNo, type }) => {
    const cat = getEquipmentCategoryInfo(type, equipmentNo);
    const d = dieselMap.get(equipmentNo) || 0;
    const h = hrsMap.get(equipmentNo) || 0;
    const k = kmsMap.get(equipmentNo) || 0;
    const tr = tripsMap.get(equipmentNo) || 0;

    if (d > 0 || h > 0 || k > 0 || tr > 0) {
      catMap[cat.shortName].activeUnits++;
    }

    catMap[cat.shortName].totalDiesel += d;
    catMap[cat.shortName].totalHrs += h;
    catMap[cat.shortName].totalKms += k;
    catMap[cat.shortName].totalTrips += tr;
  });

  // Convert to benchmark output with fallback to standard industry baseline
  const benchmarks: Record<string, CategoryBenchmarkData> = {};

  Object.entries(catMap).forEach(([shortName, data]) => {
    const fleetAvgSfc =
      data.totalHrs > 0 && data.totalDiesel > 0
        ? data.totalDiesel / data.totalHrs
        : data.standardSfc;

    const fleetAvgMileage =
      data.totalKms > 0 && data.totalDiesel > 0
        ? data.totalKms / data.totalDiesel
        : data.standardMileage || 3.0;

    const fleetAvgDieselPerTrip =
      data.totalTrips > 0 && data.totalDiesel > 0
        ? data.totalDiesel / data.totalTrips
        : data.standardDieselPerTrip || 18.0;

    benchmarks[shortName] = {
      categoryName: data.categoryName,
      shortName,
      priority: data.priority,
      icon: data.icon,
      isSupportingEquipment: data.priority >= 90,
      standardSfcLimit: data.standardSfc,
      standardMileageLimit: data.standardMileage,
      standardDieselPerTrip: data.standardDieselPerTrip,
      fleetAvgSfc: Number(fleetAvgSfc.toFixed(1)),
      fleetAvgMileage: Number(fleetAvgMileage.toFixed(2)),
      fleetAvgDieselPerTrip: Number(fleetAvgDieselPerTrip.toFixed(1)),
      totalFleetUnits: data.totalUnits,
      activeUnits: data.activeUnits,
      totalDiesel: data.totalDiesel,
      totalHrs: data.totalHrs,
      totalKms: data.totalKms,
      totalTrips: data.totalTrips,
    };
  });

  return benchmarks;
};

export const getStoppageCategoryDetails = (category: string) => {
  const cat = (category || '').toUpperCase();
  if (cat.includes('BREAKDOWN') || cat.includes('MECHANICAL') || cat.includes('HYDRAULIC') || cat.includes('ENGINE') || cat.includes('CLUTCH') || cat.includes('LEAK')) {
    return { icon: '🛠️', label: 'Mechanical Breakdown / यांत्रिक खराबी', code: 'BREAKDOWN' };
  }
  if (cat.includes('TYRE') || cat.includes('PUNCTURE') || cat.includes('BURST') || cat.includes('WHEEL')) {
    return { icon: '🛞', label: 'Tyre Puncture / रिप्लेसमेंट', code: 'TYRE_PUNCTURE' };
  }
  if (cat.includes('OPERATOR') || cat.includes('DRIVER') || cat.includes('ABSENT') || cat.includes('HANDOVER') || cat.includes('LATE')) {
    return { icon: '👷‍♂️', label: 'Driver / Operator Shortage', code: 'OPERATOR_ABSENT' };
  }
  if (cat.includes('SHOVEL') || cat.includes('EXCAVATOR') || cat.includes('WAITING') || cat.includes('LOADING')) {
    return { icon: '🚜', label: 'Shovel Waiting / Loading Idle', code: 'SHOVEL_WAITING' };
  }
  if (cat.includes('ROAD') || cat.includes('JAM') || cat.includes('PIT') || cat.includes('RAMP') || cat.includes('SLUSH')) {
    return { icon: '🚧', label: 'Haul Road / Pit Jam', code: 'PIT_HAUL_ROAD' };
  }
  if (cat.includes('RAIN') || cat.includes('WEATHER') || cat.includes('WATER') || cat.includes('SLIPPERY') || cat.includes('WET')) {
    return { icon: '🌧️', label: 'Rain / Water Logging', code: 'WEATHER_RAIN' };
  }
  if (cat.includes('FUEL') || cat.includes('BOWSER') || cat.includes('SERVICE') || cat.includes('GREASING') || cat.includes('OIL')) {
    return { icon: '⛽', label: 'Fueling / Bowser Delay', code: 'FUEL_SERVICE' };
  }
  if (cat.includes('BLAST') || cat.includes('CLEARANCE')) {
    return { icon: '💥', label: 'Blasting Clearance Delay', code: 'BLASTING' };
  }
  return { icon: '📝', label: 'Other Stoppage / अन्य कारण', code: 'OTHER' };
};

/**
 * Main Performance & Weak Equipment Audit Engine
 * Evaluates each machine based on true production output (trips, tonnage, engine hours, km)
 * vs diesel issued and mine fleet averages.
 */
export const auditEquipmentPerformance = (
  uniqueEquipments: { equipmentNo: string; type: string }[],
  equipmentReadings: EquipmentReading[],
  dieselConsumptions: DieselConsumption[],
  coalProduction: CoalProduction[],
  overburdenRemovals: OverburdenRemoval[],
  startDate: string,
  endDate: string,
  stoppageLogs: EquipmentStoppageLog[] = []
): { auditItems: EquipmentAuditItem[]; summary: PerformanceSummaryMetrics } => {
  // Step 1: Pre-calculate dynamic mine benchmarks
  const categoryBenchmarks = calculateMineFleetBenchmarks(
    uniqueEquipments,
    equipmentReadings,
    dieselConsumptions,
    coalProduction,
    overburdenRemovals
  );

  let totalTrips = 0;
  let totalCoalTonnes = 0;
  let totalDiesel = 0;
  let totalHrsRun = 0;
  let totalKmsRun = 0;
  let criticalCount = 0;
  let warningCount = 0;
  let goodCount = 0;
  let idleCount = 0;
  let highPerformersCount = 0;
  let excessDieselWastedEstimate = 0;

  // Calculate day difference for date range
  let dateRangeDays = 1;
  if (startDate && endDate) {
    const d1 = new Date(startDate).getTime();
    const d2 = new Date(endDate).getTime();
    if (!isNaN(d1) && !isNaN(d2)) {
      dateRangeDays = Math.max(1, Math.round(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24)) + 1);
    }
  }

  const auditItems: EquipmentAuditItem[] = uniqueEquipments.map(({ equipmentNo, type }) => {
    const cat = getEquipmentCategoryInfo(type, equipmentNo);
    const catBenchmark = categoryBenchmarks[cat.shortName] || {
      fleetAvgSfc: cat.benchmarkSfc,
      fleetAvgMileage: cat.targetMileage || 3.0,
      fleetAvgDieselPerTrip: cat.standardDieselPerTrip || 18.0,
      standardSfcLimit: cat.benchmarkSfc,
    };

    // Helper to robustly match vehicle / door numbers (e.g. DOOR-01, 01, TP-01, Door 01)
    const isEquipMatch = (target?: string, source?: string) => isEquipmentMatch(target, source);

    // Calculate accurate chronological daily deltas across all readings for this equipment
    const allReadingsSorted = equipmentReadings
      .filter((r) => r.equipmentNo === equipmentNo || isEquipMatch(r.equipmentNo, equipmentNo))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Precompute deltas for all readings chronologically
    let sumOfRangeHrsDeltas = 0;
    let sumOfRangeKmsDeltas = 0;
    let readingsInRangeCount = 0;

    const computedDeltas = allReadingsSorted.map((curr, idx) => {
      let dHrs = 0;
      let dKms = 0;
      if (curr.isMeterReset) {
        dHrs = curr.manualHrs ?? 0;
        dKms = curr.manualKms ?? 0;
      } else if (idx > 0) {
        const prev = allReadingsSorted[idx - 1];
        dHrs = Math.max(0, (curr.hrs || 0) - (prev.hrs || 0));
        dKms = Math.max(0, (curr.kms || 0) - (prev.kms || 0));
      } else {
        // First reading in dataset
        if (curr.manualHrs !== undefined && curr.manualHrs > 0) {
          dHrs = curr.manualHrs;
        } else if (curr.hrs > 0 && curr.hrs < 30) {
          dHrs = curr.hrs;
        }
        if (curr.manualKms !== undefined && curr.manualKms > 0) {
          dKms = curr.manualKms;
        } else if (curr.kms > 0 && curr.kms < 600) {
          dKms = curr.kms;
        }
      }
      return { ...curr, dHrs, dKms };
    });

    const readingsInRange = computedDeltas.filter((r) => {
      if (startDate && r.date < startDate) return false;
      if (endDate && r.date > endDate) return false;
      return true;
    });

    readingsInRangeCount = readingsInRange.length;
    readingsInRange.forEach((r) => {
      sumOfRangeHrsDeltas += r.dHrs;
      sumOfRangeKmsDeltas += r.dKms;
    });

    let hrsRun = sumOfRangeHrsDeltas;
    let kmsRun = sumOfRangeKmsDeltas;
    let initialHrs = 0;
    let finalHrs = 0;
    let initialKms = 0;
    let finalKms = 0;

    if (readingsInRange.length >= 1) {
      const firstIndex = allReadingsSorted.findIndex((r) => r.id === readingsInRange[0].id);
      const prevReading = firstIndex > 0 ? allReadingsSorted[firstIndex - 1] : null;

      initialHrs = prevReading ? prevReading.hrs : readingsInRange[0].hrs;
      finalHrs = readingsInRange[readingsInRange.length - 1].hrs;
      const spanHrs = finalHrs - initialHrs;

      initialKms = prevReading ? prevReading.kms : readingsInRange[0].kms;
      finalKms = readingsInRange[readingsInRange.length - 1].kms;
      const spanKms = finalKms - initialKms;

      if (spanHrs > hrsRun && spanHrs > 0 && spanHrs < 720) {
        hrsRun = spanHrs;
      }
      if (spanKms > kmsRun && spanKms > 0 && spanKms < 15000) {
        kmsRun = spanKms;
      }
    }

    if (hrsRun < 0) hrsRun = 0;
    if (kmsRun < 0) kmsRun = 0;

    // Filter diesel in range
    const dieselLogsInRange = dieselConsumptions
      .filter((c) => c.equipmentNo === equipmentNo || isEquipMatch(c.equipmentNo, equipmentNo))
      .filter((c) => {
        if (startDate && c.date < startDate) return false;
        if (endDate && c.date > endDate) return false;
        return true;
      });

    const totalDieselConsumed = dieselLogsInRange.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

    // Trips (Coal & OB) matching
    const coalTrips = coalProduction
      .filter((cp) => cp.doorNo === equipmentNo || isEquipMatch(cp.doorNo, equipmentNo))
      .filter((cp) => {
        if (startDate && cp.date < startDate) return false;
        if (endDate && cp.date > endDate) return false;
        return true;
      });

    const totalCoalTrips = coalTrips.reduce((acc, curr) => acc + (curr.tripCount || 0), 0);
    const totalCoalTonnesItem = coalTrips.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

    const obTrips = overburdenRemovals
      .filter((ob) => ob.doorNo === equipmentNo || isEquipMatch(ob.doorNo, equipmentNo))
      .filter((ob) => {
        if (startDate && ob.date < startDate) return false;
        if (endDate && ob.date > endDate) return false;
        return true;
      });

    const totalObTrips = obTrips.reduce((acc, curr) => acc + (curr.tripCount || 0), 0);
    const itemTotalTrips = totalCoalTrips + totalObTrips;

    // Shift Breakdown for this equipment (Shift A: 6AM-2PM, Shift B: 2PM-10PM, Shift C: 10PM-6AM)
    let s1Coal = 0;
    let s2Coal = 0;
    let s3Coal = 0;
    let s1CoalTonnes = 0;
    let s2CoalTonnes = 0;
    let s3CoalTonnes = 0;

    coalTrips.forEach((cp) => {
      s1Coal += cp.trip1st || 0;
      s2Coal += cp.trip2nd || 0;
      s3Coal += cp.trip3rd || 0;
      s1CoalTonnes += cp.tones1st || 0;
      s2CoalTonnes += cp.tones2nd || 0;
      s3CoalTonnes += cp.tones3rd || 0;
    });

    let s1Ob = 0;
    let s2Ob = 0;
    let s3Ob = 0;
    obTrips.forEach((ob) => {
      s1Ob += ob.trip1st || 0;
      s2Ob += ob.trip2nd || 0;
      s3Ob += ob.trip3rd || 0;
    });

    const s1Total = s1Coal + s1Ob;
    const s2Total = s2Coal + s2Ob;
    const s3Total = s3Coal + s3Ob;

    // Shift-wise Diesel (if logged by shift)
    let s1Diesel = 0;
    let s2Diesel = 0;
    let s3Diesel = 0;
    dieselLogsInRange.forEach((d) => {
      const sh = (d.shift || '').toLowerCase();
      if (sh.includes('1') || sh.includes('a') || sh.includes('first') || sh.includes('morning')) {
        s1Diesel += d.quantity || 0;
      } else if (sh.includes('2') || sh.includes('b') || sh.includes('second') || sh.includes('evening')) {
        s2Diesel += d.quantity || 0;
      } else if (sh.includes('3') || sh.includes('c') || sh.includes('third') || sh.includes('night')) {
        s3Diesel += d.quantity || 0;
      }
    });

    // Determine Weakest and Best Shift for this Tipper/Machine
    let weakestShift: 'Shift 1 (6AM-2PM)' | 'Shift 2 (2PM-10PM)' | 'Shift 3 (10PM-6AM)' | 'None' = 'None';
    let weakestShiftTrips = 0;
    let bestShift: 'Shift 1 (6AM-2PM)' | 'Shift 2 (2PM-10PM)' | 'Shift 3 (10PM-6AM)' | 'None' = 'None';
    let bestShiftTrips = 0;
    let shiftImbalanceNote: string | undefined = undefined;

    if (itemTotalTrips > 0) {
      const shiftCounts: { name: 'Shift 1 (6AM-2PM)' | 'Shift 2 (2PM-10PM)' | 'Shift 3 (10PM-6AM)'; trips: number }[] = [
        { name: 'Shift 1 (6AM-2PM)', trips: s1Total },
        { name: 'Shift 2 (2PM-10PM)', trips: s2Total },
        { name: 'Shift 3 (10PM-6AM)', trips: s3Total },
      ];

      const sortedShifts = [...shiftCounts].sort((a, b) => b.trips - a.trips);
      bestShift = sortedShifts[0].name;
      bestShiftTrips = sortedShifts[0].trips;
      weakestShift = sortedShifts[2].name;
      weakestShiftTrips = sortedShifts[2].trips;

      // Detect notable shift imbalance (e.g. >= 4 trips in best shift, but 0 or 1 in weakest shift)
      if (bestShiftTrips >= 4 && weakestShiftTrips <= 1) {
        shiftImbalanceNote = `${weakestShift} में ट्रिप कमी (${weakestShiftTrips} Trips vs ${bestShiftTrips} in ${bestShift})`;
      }
    }

    // Active days count
    const uniqueDates = new Set<string>();
    readingsInRange.forEach((r) => uniqueDates.add(r.date));
    dieselLogsInRange.forEach((d) => uniqueDates.add(d.date));
    coalTrips.forEach((c) => uniqueDates.add(c.date));
    obTrips.forEach((o) => uniqueDates.add(o.date));
    const activeDaysCount = uniqueDates.size;

    const isActive = readingsInRange.length > 0 || dieselLogsInRange.length > 0 || itemTotalTrips > 0;

    // Check Low Running / Under-utilization (8-hr shift standard)
    let isLowRunning = false;
    let lowRunningReason: string | undefined = undefined;

    if (isActive) {
      const daysCount = Math.max(1, activeDaysCount);
      const avgDailyHrs = hrsRun / daysCount;
      const avgDailyTrips = itemTotalTrips / daysCount;

      // Check 1: Ran < 3.5 hrs per deployed active day with active fuel issue
      if (hrsRun > 0 && avgDailyHrs < 3.5 && totalDieselConsumed > 20) {
        isLowRunning = true;
        lowRunningReason = `कम वर्किंग ऑवर्स: कुल ${hrsRun.toFixed(1)}H (${avgDailyHrs.toFixed(1)}H/दिन - 8 घंटे प्रति शिफ्ट से काफी कम)`;
      }
      // Check 2: Tipper ran < 3.5 trips/day while consuming active diesel
      else if (cat.shortName === 'Tipper' && itemTotalTrips > 0 && avgDailyTrips < 3.5 && totalDieselConsumed > 25) {
        isLowRunning = true;
        lowRunningReason = `कम ट्रिप रनिंग: केवल ${itemTotalTrips} ट्रिप (${avgDailyTrips.toFixed(1)} ट्रिप/दिन - क्षमता से काफी कम)`;
      }
      // Check 3: Diesel taken but very little running (< 1.5H total)
      else if (totalDieselConsumed > 25 && hrsRun > 0 && hrsRun < 1.5) {
        isLowRunning = true;
        lowRunningReason = `अत्यधिक कम रनिंग: ${hrsRun.toFixed(1)} घंटे रनिंग के लिए ${totalDieselConsumed.toFixed(0)}L डीजल जारी`;
      }
    }

    // Matching Stoppage Logs
    const matchingStoppages = stoppageLogs.filter((s) => {
      if (s.equipmentNo !== equipmentNo) return false;
      if (startDate && s.date < startDate) return false;
      if (endDate && s.date > endDate) return false;
      return true;
    });

    let shift1Stoppage: ShiftStoppageInfo | undefined = undefined;
    let shift2Stoppage: ShiftStoppageInfo | undefined = undefined;
    let shift3Stoppage: ShiftStoppageInfo | undefined = undefined;
    const itemStoppages: ShiftStoppageInfo[] = [];

    matchingStoppages.forEach((stp) => {
      const catInfo = getStoppageCategoryDetails(stp.reasonCategory);
      const stpInfo: ShiftStoppageInfo = {
        id: stp.id,
        shift: stp.shift,
        reasonCategory: stp.reasonCategory,
        categoryLabel: catInfo.label,
        categoryIcon: catInfo.icon,
        downtimeHours: stp.downtimeHours || 0,
        tripsLostEstimate: stp.tripsLostEstimate,
        details: stp.reasonDetails || catInfo.label,
        date: stp.date,
        loggedBy: stp.loggedBy,
      };
      itemStoppages.push(stpInfo);

      const sh = (stp.shift || '').toLowerCase();
      if (sh.includes('1') || sh.includes('a') || sh.includes('first') || sh.includes('morning')) {
        shift1Stoppage = stpInfo;
      } else if (sh.includes('2') || sh.includes('b') || sh.includes('second') || sh.includes('evening')) {
        shift2Stoppage = stpInfo;
      } else if (sh.includes('3') || sh.includes('c') || sh.includes('third') || sh.includes('night')) {
        shift3Stoppage = stpInfo;
      }
    });

    // Fallback search from remarks if any shift had 0 trips and remarks exist
    if (!shift1Stoppage && s1Total === 0 && itemTotalTrips > 0) {
      const r1 = coalTrips.find((c) => (c.trip1st || 0) === 0 && c.remarks)?.remarks || obTrips.find((o) => (o.trip1st || 0) === 0 && o.remarks)?.remarks;
      if (r1 && r1.trim()) {
        const catInfo = getStoppageCategoryDetails(r1);
        shift1Stoppage = {
          shift: '1st Shift (A)',
          reasonCategory: catInfo.code,
          categoryLabel: catInfo.label,
          categoryIcon: catInfo.icon,
          downtimeHours: 0,
          details: r1,
        };
        itemStoppages.push(shift1Stoppage);
      }
    }
    if (!shift2Stoppage && s2Total === 0 && itemTotalTrips > 0) {
      const r2 = coalTrips.find((c) => (c.trip2nd || 0) === 0 && c.remarks)?.remarks || obTrips.find((o) => (o.trip2nd || 0) === 0 && o.remarks)?.remarks;
      if (r2 && r2.trim()) {
        const catInfo = getStoppageCategoryDetails(r2);
        shift2Stoppage = {
          shift: '2nd Shift (B)',
          reasonCategory: catInfo.code,
          categoryLabel: catInfo.label,
          categoryIcon: catInfo.icon,
          downtimeHours: 0,
          details: r2,
        };
        itemStoppages.push(shift2Stoppage);
      }
    }
    if (!shift3Stoppage && s3Total === 0 && itemTotalTrips > 0) {
      const r3 = coalTrips.find((c) => (c.trip3rd || 0) === 0 && c.remarks)?.remarks || obTrips.find((o) => (o.trip3rd || 0) === 0 && o.remarks)?.remarks;
      if (r3 && r3.trim()) {
        const catInfo = getStoppageCategoryDetails(r3);
        shift3Stoppage = {
          shift: '3rd Shift (C)',
          reasonCategory: catInfo.code,
          categoryLabel: catInfo.label,
          categoryIcon: catInfo.icon,
          downtimeHours: 0,
          details: r3,
        };
        itemStoppages.push(shift3Stoppage);
      }
    }

    const totalDowntimeHours = itemStoppages.reduce((sum, s) => sum + (s.downtimeHours || 0), 0);
    let primaryStoppageReason: string | undefined = undefined;
    if (itemStoppages.length > 0) {
      const first = itemStoppages[0];
      primaryStoppageReason = `${first.categoryIcon} ${first.categoryLabel}${first.downtimeHours > 0 ? ` (${first.downtimeHours}h)` : ''}: ${first.details}`;
    }

    const shifts: EquipmentShiftMetrics = {
      shift1CoalTrips: s1Coal,
      shift1ObTrips: s1Ob,
      shift1TotalTrips: s1Total,
      shift1CoalTonnes: Number(s1CoalTonnes.toFixed(1)),
      shift1Diesel: s1Diesel,
      shift1Stoppage,

      shift2CoalTrips: s2Coal,
      shift2ObTrips: s2Ob,
      shift2TotalTrips: s2Total,
      shift2CoalTonnes: Number(s2CoalTonnes.toFixed(1)),
      shift2Diesel: s2Diesel,
      shift2Stoppage,

      shift3CoalTrips: s3Coal,
      shift3ObTrips: s3Ob,
      shift3TotalTrips: s3Total,
      shift3CoalTonnes: Number(s3CoalTonnes.toFixed(1)),
      shift3Diesel: s3Diesel,
      shift3Stoppage,

      weakestShift,
      weakestShiftTrips,
      bestShift,
      bestShiftTrips,
      shiftImbalanceNote,
      isLowRunning,
      lowRunningReason,

      stoppageLogs: itemStoppages,
      primaryStoppageReason,
      totalDowntimeHours,
      hasStoppageLog: itemStoppages.length > 0,
    };

    // Efficiency calculations
    const fuelEfficiencyLHr = hrsRun > 0 ? totalDieselConsumed / hrsRun : 0;
    const fuelEfficiencyLKm = kmsRun > 0 ? totalDieselConsumed / kmsRun : 0;
    const mileageKmL = totalDieselConsumed > 0 ? kmsRun / totalDieselConsumed : 0;
    const dieselPerTrip = itemTotalTrips > 0 ? totalDieselConsumed / itemTotalTrips : 0;
    const tripsPerHr = hrsRun > 0 ? itemTotalTrips / hrsRun : 0;
    const tonnesPerHr = hrsRun > 0 ? totalCoalTonnesItem / hrsRun : 0;

    let estimatedLead = 0;
    if (itemTotalTrips > 0) {
      estimatedLead = (totalCoalTrips * 2.5 + totalObTrips * 1.5) / itemTotalTrips;
    }

    // Variances vs Mine Fleet Benchmark Limit
    const targetSfc = catBenchmark.fleetAvgSfc || cat.benchmarkSfc;
    const sfcVariancePercent =
      fuelEfficiencyLHr > 0 && targetSfc > 0
        ? ((fuelEfficiencyLHr - targetSfc) / targetSfc) * 100
        : 0;

    const targetMileage = catBenchmark.fleetAvgMileage || cat.targetMileage || 3.0;
    const mileageVariancePercent =
      mileageKmL > 0 && targetMileage > 0
        ? ((mileageKmL - targetMileage) / targetMileage) * 100
        : 0;

    // Issues & Health Diagnostics Engine (Realistic Mining Production Logic)
    const issues: PerformanceIssue[] = [];
    let healthScore = 100;
    let status: PerformanceHealthStatus = 'GOOD';
    let isHighPerformer = false;
    let productionRating: 'EXCELLENT' | 'NORMAL' | 'LOW' | 'ZERO' | 'IDLE' = 'NORMAL';
    let recommendation = 'Performance parameters are within normal benchmark limits.';

    if (!isActive) {
      status = 'IDLE';
      healthScore = 0;
      productionRating = 'IDLE';
      recommendation = 'Machine had no operational activity or diesel issued in this timeframe.';
    } else if (cat.isSupportingEquipment) {
      // ----------------------------------------------------
      // SUPPORTING & AUXILIARY EQUIPMENT (Water Tanker, Diesel Bowser, LMV, DG Sets)
      // Regular production meter readings, fixed lead, and trip quotas do not apply.
      // ----------------------------------------------------
      status = 'GOOD';
      healthScore = 100;
      productionRating = 'NORMAL';
      recommendation = 'Auxiliary supporting equipment (सहायक उपकरण - पानी/डीजल/साइट यूटिलिटी). Regular production readings and fixed lead do not apply.';
    } else {
      // ----------------------------------------------------
      // CASE 1: DIESEL CONSUMED BUT 0 METER READING ADVANCE
      // ----------------------------------------------------
      if (totalDieselConsumed > 35 && hrsRun === 0 && kmsRun === 0) {
        if (cat.shortName === 'Tipper' && itemTotalTrips > 0) {
          // Tipper has productive trips! Trips are logged even if daily odometer was not logged.
          const normalTripFuel = catBenchmark.fleetAvgDieselPerTrip || 18.0;
          if (dieselPerTrip <= normalTripFuel * 1.35) {
            healthScore = 95;
            productionRating = 'NORMAL';
            recommendation = `🟢 Productive operations with ${itemTotalTrips} trips (${dieselPerTrip.toFixed(1)} L/Trip). Daily odometer update pending.`;
          } else {
            healthScore -= 20;
            issues.push({
              type: 'HIGH_DIESEL_PER_TRIP',
              severity: 'WARNING',
              title: `Elevated Fuel Per Trip (${dieselPerTrip.toFixed(1)} L/Trip)`,
              description: `Fuel consumption is ${dieselPerTrip.toFixed(1)} L/Trip for ${itemTotalTrips} trips (Fleet target is ${normalTripFuel.toFixed(1)} L/Trip).`,
              metricLabel: 'L/Trip',
              metricValue: `${dieselPerTrip.toFixed(1)} L`,
              benchmarkLabel: `Mine Avg: ${normalTripFuel.toFixed(1)} L`,
            });
          }
        } else if (readingsInRangeCount === 0) {
          // Meter log simply not entered yet for this date range
          healthScore = 85;
          productionRating = 'NORMAL';
          recommendation = 'ℹ️ Diesel issued; daily HMR/KM meter log entry is pending for this date range.';
        } else if (readingsInRangeCount >= 2 && totalDieselConsumed > 80) {
          // Active readings entered on multiple dates, but meter showed 0 advance
          issues.push({
            type: 'ZERO_HOURS_WITH_FUEL',
            severity: 'CRITICAL',
            title: 'Fuel Issued with 0 Meter Advance (Meter Stagnant)',
            description: `${totalDieselConsumed.toFixed(0)}L diesel issued across multiple logs, but 0 HMR / KM advanced. Check for meter defect or idle running.`,
            metricLabel: 'Diesel Used',
            metricValue: `${totalDieselConsumed.toFixed(0)} L`,
            benchmarkLabel: 'Hours Run: 0 H',
          });
          healthScore -= 45;
          productionRating = 'ZERO';
        }
      }

      // ----------------------------------------------------
      // CASE 2: TIPPER PRODUCTION & DIESEL PER TRIP EVALUATION
      // ----------------------------------------------------
      if (cat.shortName === 'Tipper' && totalDieselConsumed > 40) {
        const normalTripFuel = catBenchmark.fleetAvgDieselPerTrip || 18.0;

        if (itemTotalTrips === 0 && readingsInRangeCount >= 2 && kmsRun < 10) {
          issues.push({
            type: 'ZERO_TRIPS',
            severity: 'CRITICAL',
            title: 'Zero Production Trips with Active Fueling',
            description: `Vehicle consumed ${totalDieselConsumed.toFixed(0)}L diesel but zero coal/OB trips were recorded during active shifts.`,
            metricLabel: 'Trips',
            metricValue: '0 Trips',
            benchmarkLabel: `Mine Target: >${normalTripFuel} L/Trip`,
          });
          healthScore -= 40;
          productionRating = 'ZERO';
        } else if (itemTotalTrips >= 3) {
          if (dieselPerTrip > normalTripFuel * 2.2 && totalDieselConsumed > 100) {
            const excessFuel = totalDieselConsumed - itemTotalTrips * normalTripFuel;
            excessDieselWastedEstimate += Math.max(0, excessFuel);

            issues.push({
              type: 'HIGH_DIESEL_PER_TRIP',
              severity: 'CRITICAL',
              title: `High Diesel Per Trip (${dieselPerTrip.toFixed(1)} L/Trip)`,
              description: `Averaging ${dieselPerTrip.toFixed(1)} L/Trip (Fleet normal is ${normalTripFuel.toFixed(1)} L/Trip). Fuel burnt with low trips (${itemTotalTrips} trips).`,
              metricLabel: 'L/Trip',
              metricValue: `${dieselPerTrip.toFixed(1)} L`,
              benchmarkLabel: `Mine Avg: ${normalTripFuel.toFixed(1)} L`,
            });
            healthScore -= 30;
            productionRating = 'LOW';
          } else if (dieselPerTrip > normalTripFuel * 1.45 && itemTotalTrips < 8) {
            issues.push({
              type: 'HIGH_DIESEL_PER_TRIP',
              severity: 'WARNING',
              title: `Elevated Diesel Per Trip (${dieselPerTrip.toFixed(1)} L/Trip)`,
              description: `Averaging ${dieselPerTrip.toFixed(1)} L/Trip compared to mine fleet benchmark of ${normalTripFuel.toFixed(1)} L/Trip.`,
              metricLabel: 'L/Trip',
              metricValue: `${dieselPerTrip.toFixed(1)} L`,
              benchmarkLabel: `Mine Avg: ${normalTripFuel.toFixed(1)} L`,
            });
            healthScore -= 15;
          }
        }
      }

      // ----------------------------------------------------
      // CASE 3: SFC (L/HR) ANALYSIS COMPARED TO MINE FLEET BENCHMARK
      // Only evaluate if machine actually worked (hrsRun >= 2.5 and diesel >= 50L)
      // ----------------------------------------------------
      if (hrsRun >= 2.5 && totalDieselConsumed >= 50) {
        const critLimit = cat.critSfc || targetSfc * 1.55;
        const warnLimit = cat.warnSfc || targetSfc * 1.3;

        if (fuelEfficiencyLHr > critLimit) {
          const excessSfc = fuelEfficiencyLHr - targetSfc;
          const wastedLiters = excessSfc * hrsRun;
          excessDieselWastedEstimate += Math.max(0, wastedLiters);

          issues.push({
            type: 'HIGH_SFC',
            severity: 'CRITICAL',
            title: `Excessive SFC: ${fuelEfficiencyLHr.toFixed(1)} L/H (+${sfcVariancePercent.toFixed(0)}% vs Fleet Avg)`,
            description: `Fuel consumption rate is ${fuelEfficiencyLHr.toFixed(1)} L/Hr compared to Mine Fleet average of ${targetSfc.toFixed(1)} L/Hr. Estimated ~${Math.round(wastedLiters)}L excess diesel.`,
            metricLabel: 'Actual SFC',
            metricValue: `${fuelEfficiencyLHr.toFixed(1)} L/H`,
            benchmarkLabel: `Mine Avg: ${targetSfc.toFixed(1)} L/H`,
          });
          healthScore -= 35;
        } else if (fuelEfficiencyLHr > warnLimit) {
          issues.push({
            type: 'HIGH_SFC',
            severity: 'WARNING',
            title: `Elevated SFC: ${fuelEfficiencyLHr.toFixed(1)} L/H (+${sfcVariancePercent.toFixed(0)}% vs Fleet Avg)`,
            description: `Fuel burn rate is somewhat higher than mine fleet standard (${targetSfc.toFixed(1)} L/H). Check engine load & idling.`,
            metricLabel: 'Actual SFC',
            metricValue: `${fuelEfficiencyLHr.toFixed(1)} L/H`,
            benchmarkLabel: `Mine Avg: ${targetSfc.toFixed(1)} L/H`,
          });
          healthScore -= 18;
        }
      }

      // ----------------------------------------------------
      // CASE 4: VEHICLE MILEAGE (KM/L) FOR TIPPERS
      // ----------------------------------------------------
      if (cat.isMileageBased && kmsRun > 30 && totalDieselConsumed > 30) {
        const minMil = cat.minMileage || 1.4;
        if (mileageKmL < minMil) {
          issues.push({
            type: 'LOW_MILEAGE',
            severity: 'WARNING',
            title: `Low Mileage: ${mileageKmL.toFixed(2)} KM/L (Min Limit: ${minMil})`,
            description: `Vehicle gave ${mileageKmL.toFixed(2)} KM/L. Minimum acceptable mine threshold is ${minMil} KM/L (Fleet avg: ${targetMileage.toFixed(2)} KM/L).`,
            metricLabel: 'Mileage',
            metricValue: `${mileageKmL.toFixed(2)} KM/L`,
            benchmarkLabel: `Target: >${targetMileage.toFixed(2)} KM/L`,
          });
          healthScore -= 20;
        }
      }

      // ----------------------------------------------------
      // CASE 5: HIGH PERFORMERS CHECK (EXCELLENT PRODUCTIVITY & SOLID FUEL EFFICIENCY)
      // ----------------------------------------------------
      if (issues.length === 0) {
        if (cat.shortName === 'Tipper') {
          if (itemTotalTrips >= 12 || (itemTotalTrips >= 6 && dieselPerTrip <= (catBenchmark.fleetAvgDieselPerTrip || 18.0) * 1.15)) {
            isHighPerformer = true;
            productionRating = 'EXCELLENT';
            healthScore = 100;
          }
        } else if (cat.shortName === 'Excavator') {
          if (hrsRun >= 6.0 && (totalCoalTonnesItem > 0 || fuelEfficiencyLHr <= targetSfc * 1.1)) {
            isHighPerformer = true;
            productionRating = 'EXCELLENT';
            healthScore = 100;
          }
        } else if (hrsRun >= 5.0 && fuelEfficiencyLHr <= targetSfc * 1.1) {
          isHighPerformer = true;
          productionRating = 'EXCELLENT';
          healthScore = 100;
        }
      }

      // ----------------------------------------------------
      // CASE 6: LOW RUNNING (Only for single shift / single day view)
      // ----------------------------------------------------
      if (isLowRunning && dateRangeDays <= 1 && !issues.some((i) => i.type === 'ZERO_HOURS_WITH_FUEL' || i.type === 'ZERO_TRIPS')) {
        issues.push({
          type: 'LOW_RUNNING',
          severity: 'WARNING',
          title: 'Low Running (कम वर्किंग ऑवर्स/ट्रिप)',
          description: lowRunningReason || 'उपकरण 8-घंटे शिफ्ट क्षमता से काफी कम समय चला है।',
          metricLabel: 'Activity',
          metricValue: hrsRun > 0 ? `${hrsRun.toFixed(1)} H` : `${itemTotalTrips} Trips`,
          benchmarkLabel: 'Target: >6-8 Hrs/Shift',
        });
        healthScore -= 12;
      }

      // ----------------------------------------------------
      // CASE 7: SHIFT PRODUCTION IMBALANCE (WEAK IN ONE SPECIFIC SHIFT)
      // ----------------------------------------------------
      if (shiftImbalanceNote && !isLowRunning && !isHighPerformer && itemTotalTrips >= 8) {
        issues.push({
          type: 'SHIFT_IMBALANCE',
          severity: 'WARNING',
          title: `Shift Imbalance: ${shiftImbalanceNote}`,
          description: `इस उपकरण की ट्रिप संख्या ${weakestShift} में काफी कम रही है। ऑपरेटर रोटेशन या पिट लोडिंग चेक करें।`,
          metricLabel: 'Weak Shift',
          metricValue: `${weakestShiftTrips} Trips`,
          benchmarkLabel: `Peak Shift: ${bestShiftTrips} Trips`,
        });
        healthScore -= 10;
      }

      // Final Status Determination based on calibrated Health Score & verified Critical Issues
      healthScore = Math.max(10, Math.min(100, healthScore));
      const hasCritical = issues.some((i) => i.severity === 'CRITICAL');
      const hasWarning = issues.some((i) => i.severity === 'WARNING');

      if (hasCritical || healthScore <= 45) {
        status = 'CRITICAL';
        recommendation =
          '🔴 URGENT RECTIFICATION: High fuel loss / low production output detected. Immediate mechanical & log verification required.';
      } else if (hasWarning || healthScore <= 70) {
        status = 'WARNING';
        recommendation = isLowRunning
          ? `⚠️ UNDER-UTILIZATION: ${lowRunningReason || 'Machine ran below shift capacity'}. Check shift deployment.`
          : '⚠️ OPERATIONAL MONITORING: Fuel or output slightly below fleet benchmark. Requires shift supervisor monitoring.';
      } else {
        status = 'GOOD';
        recommendation = isHighPerformer
          ? '⭐ TOP PERFORMER: High productivity with excellent fuel average (Better than fleet benchmark).'
          : '🟢 OPTIMAL: Operating smoothly within fuel and output benchmarks.';
      }
    }

    // Accumulate summaries
    if (isActive) {
      totalTrips += itemTotalTrips;
      totalCoalTonnes += totalCoalTonnesItem;
      totalDiesel += totalDieselConsumed;
      totalHrsRun += hrsRun;
      totalKmsRun += kmsRun;

      if (status === 'CRITICAL') criticalCount++;
      else if (status === 'WARNING') warningCount++;
      else if (status === 'GOOD') goodCount++;

      if (isHighPerformer) highPerformersCount++;
    } else {
      idleCount++;
    }

    const primaryIssue = issues.length > 0 ? issues[0].title : undefined;

    return {
      equipmentNo,
      type: cat.shortName,
      categoryName: cat.categoryName,
      categoryPriority: cat.priority,
      categoryIcon: cat.icon,
      isSupportingEquipment: cat.isSupportingEquipment,
      status,
      healthScore,
      hrsRun,
      kmsRun,
      initialHrs,
      finalHrs,
      initialKms,
      finalKms,
      totalDieselConsumed,
      totalCoalTrips,
      totalCoalTonnes: totalCoalTonnesItem,
      totalObTrips,
      totalTrips: itemTotalTrips,
      fuelEfficiencyLHr,
      fuelEfficiencyLKm,
      mileageKmL,
      dieselPerTrip,
      tripsPerHr,
      tonnesPerHr,
      estimatedLead,
      activeDaysCount,
      benchmarkSfc: targetSfc,
      benchmarkMileage: targetMileage,
      benchmarkDieselPerTrip: catBenchmark.fleetAvgDieselPerTrip,
      sfcVariancePercent: Number(sfcVariancePercent.toFixed(1)),
      mileageVariancePercent: Number(mileageVariancePercent.toFixed(1)),
      isHighPerformer,
      productionRating,
      issues,
      primaryIssue,
      recommendation,
      isActive,
      shifts,
    };
  });

  // Sort audit items strictly by sequential category
  auditItems.sort(compareEquipmentSequential);

  // Compute Fleet Shift Aggregates across all active machines
  let shift1FleetTrips = 0;
  let shift1FleetCoalTrips = 0;
  let shift1FleetObTrips = 0;
  let shift1FleetCoalTonnes = 0;
  let shift1ActiveTippers = 0;
  let shift1FleetDiesel = 0;

  let shift2FleetTrips = 0;
  let shift2FleetCoalTrips = 0;
  let shift2FleetObTrips = 0;
  let shift2FleetCoalTonnes = 0;
  let shift2ActiveTippers = 0;
  let shift2FleetDiesel = 0;

  let shift3FleetTrips = 0;
  let shift3FleetCoalTrips = 0;
  let shift3FleetObTrips = 0;
  let shift3FleetCoalTonnes = 0;
  let shift3ActiveTippers = 0;
  let shift3FleetDiesel = 0;

  auditItems.forEach((item) => {
    if (item.shifts.shift1TotalTrips > 0) {
      shift1FleetTrips += item.shifts.shift1TotalTrips;
      shift1FleetCoalTrips += item.shifts.shift1CoalTrips;
      shift1FleetObTrips += item.shifts.shift1ObTrips;
      shift1FleetCoalTonnes += item.shifts.shift1CoalTonnes;
      if (item.type === 'Tipper') shift1ActiveTippers++;
    }
    shift1FleetDiesel += item.shifts.shift1Diesel;

    if (item.shifts.shift2TotalTrips > 0) {
      shift2FleetTrips += item.shifts.shift2TotalTrips;
      shift2FleetCoalTrips += item.shifts.shift2CoalTrips;
      shift2FleetObTrips += item.shifts.shift2ObTrips;
      shift2FleetCoalTonnes += item.shifts.shift2CoalTonnes;
      if (item.type === 'Tipper') shift2ActiveTippers++;
    }
    shift2FleetDiesel += item.shifts.shift2Diesel;

    if (item.shifts.shift3TotalTrips > 0) {
      shift3FleetTrips += item.shifts.shift3TotalTrips;
      shift3FleetCoalTrips += item.shifts.shift3CoalTrips;
      shift3FleetObTrips += item.shifts.shift3ObTrips;
      shift3FleetCoalTonnes += item.shifts.shift3CoalTonnes;
      if (item.type === 'Tipper') shift3ActiveTippers++;
    }
    shift3FleetDiesel += item.shifts.shift3Diesel;
  });

  const shift1AvgTripsPerTipper = shift1ActiveTippers > 0 ? shift1FleetTrips / shift1ActiveTippers : 0;
  const shift2AvgTripsPerTipper = shift2ActiveTippers > 0 ? shift2FleetTrips / shift2ActiveTippers : 0;
  const shift3AvgTripsPerTipper = shift3ActiveTippers > 0 ? shift3FleetTrips / shift3ActiveTippers : 0;

  const fleetShiftsList = [
    { name: '1st Shift (6:00 AM - 2:00 PM)', trips: shift1FleetTrips },
    { name: '2nd Shift (2:00 PM - 10:00 PM)', trips: shift2FleetTrips },
    { name: '3rd Shift (10:00 PM - 6:00 AM)', trips: shift3FleetTrips },
  ];
  const sortedFleetShifts = [...fleetShiftsList].sort((a, b) => b.trips - a.trips);
  const highestShift = `${sortedFleetShifts[0].name} (${sortedFleetShifts[0].trips} Trips)`;
  const lowestShift = `${sortedFleetShifts[2].name} (${sortedFleetShifts[2].trips} Trips)`;

  const shiftSummary: ShiftSummaryData = {
    shift1Trips: shift1FleetTrips,
    shift1CoalTrips: shift1FleetCoalTrips,
    shift1ObTrips: shift1FleetObTrips,
    shift1CoalTonnes: Number(shift1FleetCoalTonnes.toFixed(1)),
    shift1ActiveTippers,
    shift1AvgTripsPerTipper: Number(shift1AvgTripsPerTipper.toFixed(1)),
    shift1Diesel: shift1FleetDiesel,

    shift2Trips: shift2FleetTrips,
    shift2CoalTrips: shift2FleetCoalTrips,
    shift2ObTrips: shift2FleetObTrips,
    shift2CoalTonnes: Number(shift2FleetCoalTonnes.toFixed(1)),
    shift2ActiveTippers,
    shift2AvgTripsPerTipper: Number(shift2AvgTripsPerTipper.toFixed(1)),
    shift2Diesel: shift2FleetDiesel,

    shift3Trips: shift3FleetTrips,
    shift3CoalTrips: shift3FleetCoalTrips,
    shift3ObTrips: shift3FleetObTrips,
    shift3CoalTonnes: Number(shift3FleetCoalTonnes.toFixed(1)),
    shift3ActiveTippers,
    shift3AvgTripsPerTipper: Number(shift3AvgTripsPerTipper.toFixed(1)),
    shift3Diesel: shift3FleetDiesel,

    lowestShift,
    highestShift,
  };

  const activeEquipments = auditItems.filter((i) => i.isActive).length;
  const productionEquipmentsCount = auditItems.filter((i) => !i.isSupportingEquipment).length;
  const supportingEquipmentsCount = auditItems.filter((i) => i.isSupportingEquipment).length;
  const overallAvgSfc = totalHrsRun > 0 ? totalDiesel / totalHrsRun : 0;

  const summary: PerformanceSummaryMetrics = {
    totalEquipments: uniqueEquipments.length,
    activeEquipments,
    productionEquipmentsCount,
    supportingEquipmentsCount,
    criticalCount,
    warningCount,
    goodCount,
    idleCount,
    highPerformersCount,
    totalTrips,
    totalCoalTonnes,
    totalDiesel,
    totalHrsRun,
    totalKmsRun,
    overallAvgSfc,
    excessDieselWastedEstimate: Math.round(excessDieselWastedEstimate),
    categoryBenchmarks,
    shiftSummary,
  };

  return { auditItems, summary };
};


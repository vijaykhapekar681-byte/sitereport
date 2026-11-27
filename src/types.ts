export interface DieselPurchase {
  id: string;
  date: string;
  vendor: string;
  quantity: number; // Liters
  rate: number; // INR/L
  totalAmount: number; // INR
  slipNumber: string;
  vehicleNo: string;
  remarks: string;
}

export interface EquipmentReading {
  id: string;
  date: string;
  equipmentNo: string;
  type: string;
  kms: number; // Kilometer Reading
  hrs: number; // Hour Reading
  operatorName: string;
  remarks: string;
  isMeterReset?: boolean;
  manualHrs?: number;
  manualKms?: number;
}

export interface DieselConsumption {
  id: string;
  date: string;
  time?: string;
  quantity: number; // Liters
  hmr?: number; // Hour Meter
  kmr?: number; // Kilometer Reading
  equipmentType?: string;
  equipmentNo: string;
  personName?: string;
  ownerName?: string;
  remarks: string;
  // keep legacy fields for type compatibility in case some code uses them
  initialReading?: number;
  finalReading?: number;
  shift?: string;
  person?: string;
}

export interface CoalProduction {
  id: string;
  date: string;
  doorNo: string; // Tipper/Door No
  trip1st: number;
  trip2nd: number;
  trip3rd: number;
  tones1st: number;
  tones2nd: number;
  tones3rd: number;
  quantity: number; // Total Tonnes
  tripCount: number; // Total Trips
  remarks: string;
}

export interface OverburdenRemoval {
  id: string;
  date: string;
  doorNo: string; // Tipper No
  trip1st: number;
  trip2nd: number;
  trip3rd: number;
  tripCount: number; // Total OB Trips
  name: string; // Operator / Person Name
  remarks: string;
}

export interface EquipmentStoppageLog {
  id: string;
  date: string;
  equipmentNo: string;
  shift: '1st Shift (A)' | '2nd Shift (B)' | '3rd Shift (C)' | 'Full Day';
  reasonCategory:
    | 'BREAKDOWN'
    | 'TYRE_PUNCTURE'
    | 'OPERATOR_ABSENT'
    | 'SHOVEL_WAITING'
    | 'PIT_HAUL_ROAD'
    | 'WEATHER_RAIN'
    | 'FUEL_SERVICE'
    | 'BLASTING'
    | 'OTHER';
  downtimeHours: number; // Idle / breakdown hours (e.g. 3.5 hrs)
  tripsLostEstimate?: number; // Estimated trips lost
  reasonDetails: string; // e.g. "Rear tyre puncture", "Hydraulic leakage near coal face"
  loggedBy?: string;
  createdAt?: string;
}

export interface ProductionTrip {
  id: string;
  date: string;
  shift: string;
  hardTrip: number;
  softTrip: number;
  rhTrip: number;
  nallahTrip: number;
  coalTrip: number;
  tonesCoal: number;
  totalOB: number;
  obCoal: number;
  name: string;
  remarks: string;
}

export interface SheetsConfig {
  apiKey: string;
  spreadsheetId: string;
  isConnected: boolean;
}

export type TabType =
  | 'dashboard'
  | 'fuel_analytics'
  | 'equipment_performance'
  | 'daily_report'
  | 'dpr'
  | 'factor_production'
  | 'hiring_billing'
  | 'diesel_purchase'
  | 'equipment_reading'
  | 'diesel_consumption'
  | 'coal'
  | 'ob'
  | 'production_trip'
  | 'equipment_master'
  | 're'
  | 'hindrance'
  | 'escalation'
  | 'reconciliation'
  | 'measurement_book'
  | 'equipment_utilization'
  | 'subcontractor_billing'
  | 'manage_columns'
  | 'manage_lists'
  | 'data_viewer';

export interface EquipmentMaster {
  id: string;
  equipmentNo: string;
  type: string;
  serialNo: string;
  model?: string;
  make?: string;
  capacity?: string;
  owner?: string;
  remarks?: string;
  updatedAt?: string;
}

export const initialEquipmentMaster: EquipmentMaster[] = [
  // Excavators
  { id: 'eq_exc_1', equipmentNo: 'Door-1 ZAXIS 470', type: 'Excavator', serialNo: '', model: 'ZAXIS 470 LCH', make: 'Tata Hitachi', owner: 'LIPL' },
  { id: 'eq_exc_2', equipmentNo: 'Door-2 ZAXIS 470', type: 'Excavator', serialNo: '', model: 'ZAXIS 470 LCH', make: 'Tata Hitachi', owner: 'SVP' },
  { id: 'eq_exc_3', equipmentNo: 'Door-3 ZAXIS 470', type: 'Excavator', serialNo: '', model: 'ZAXIS 470 LCH', make: 'Tata Hitachi', owner: 'LIPL' },
  { id: 'eq_exc_4', equipmentNo: 'Door-4 ZAXIS 470', type: 'Excavator', serialNo: '', model: 'ZAXIS 470 LCH', make: 'Tata Hitachi', owner: 'LIPL' },
  { id: 'eq_exc_5', equipmentNo: 'Door-5 VOLVO 480', type: 'Excavator', serialNo: '', model: 'EC480D', make: 'Volvo', owner: 'LIPL' },
  { id: 'eq_exc_6', equipmentNo: 'Door-6 VOLVO 480', type: 'Excavator', serialNo: '', model: 'EC480D', make: 'Volvo', owner: 'LIPL' },
  { id: 'eq_exc_8', equipmentNo: 'Door-8 VOLVO 480', type: 'Excavator', serialNo: '', model: 'EC480D', make: 'Volvo', owner: 'LIPL' },
  { id: 'eq_exc_12', equipmentNo: 'Door-12 VOLVO 480', type: 'Excavator', serialNo: '', model: 'EC480D', make: 'Volvo', owner: 'LIPL' },
  { id: 'eq_exc_13', equipmentNo: 'Door-13 VOLVO 480', type: 'Excavator', serialNo: '', model: 'EC480D', make: 'Volvo', owner: 'LIPL' },
  { id: 'eq_exc_14', equipmentNo: 'Door-14 ZAXIS 470', type: 'Excavator', serialNo: '', model: 'ZAXIS 470 LCH', make: 'Tata Hitachi', owner: 'LIPL' },
  { id: 'eq_exc_15', equipmentNo: 'Door-15 ZAXIS 470', type: 'Excavator', serialNo: '', model: 'ZAXIS 470 LCH', make: 'Tata Hitachi', owner: 'LIPL' },
  { id: 'eq_exc_sany', equipmentNo: 'SANY 240', type: 'Excavator', serialNo: '', model: 'SY240C-9', make: 'Sany', owner: 'LIPL' },
  { id: 'eq_exc_kob', equipmentNo: 'KOB SK 210-2', type: 'Excavator', serialNo: '', model: 'SK 210-2', make: 'Kobelco', owner: 'LIPL' },

  // Dozers
  { id: 'eq_doz_1', equipmentNo: 'DOZ-1 SEM 818 F', type: 'Dozer', serialNo: '', model: 'SEM 818F', make: 'SEM Caterpillar', owner: 'TUT' },
  { id: 'eq_doz_2', equipmentNo: 'DOZ-2 SEM 818 F', type: 'Dozer', serialNo: '', model: 'SEM 818F', make: 'SEM Caterpillar', owner: 'TUT' },
  { id: 'eq_doz_3', equipmentNo: 'DOZ-3 SEM 816 D', type: 'Dozer', serialNo: '', model: 'SEM 816D', make: 'SEM Caterpillar', owner: 'TUT' },
  { id: 'eq_doz_4', equipmentNo: 'DOZ-4 SEM 818 F', type: 'Dozer', serialNo: '', model: 'SEM 818F', make: 'SEM Caterpillar', owner: 'TUT' },

  // Graders
  { id: 'eq_gr_1', equipmentNo: 'MG-1 SDLG 9190', type: 'Grader', serialNo: '', model: 'G9190', make: 'SDLG Volvo', owner: 'LIPL' },

  // JCB & Loaders
  { id: 'eq_jcb_1', equipmentNo: 'MH31FE4739 (JCB)', type: 'JCB & Loader', serialNo: '', model: '3DX Super', make: 'JCB', owner: 'LIPL' },
  { id: 'eq_wl_1', equipmentNo: 'WL-1 MH40BJ5026', type: 'JCB & Loader', serialNo: '', model: 'Wheel Loader', make: 'Loader', owner: 'LIPL' },
  { id: 'eq_wl_2', equipmentNo: 'WL-2 CG04LW1845', type: 'JCB & Loader', serialNo: '', model: 'Wheel Loader', make: 'Loader', owner: 'LIPL' },
  { id: 'eq_wl_3', equipmentNo: 'WL-3 NL01AA3663', type: 'JCB & Loader', serialNo: '', model: 'Wheel Loader', make: 'Loader', owner: 'LIPL' },
  { id: 'eq_wl_4', equipmentNo: 'WL-4 (01252632)', type: 'JCB & Loader', serialNo: '', model: 'Wheel Loader', make: 'Loader', owner: 'LIPL' },

  // Drill Machines
  { id: 'eq_dm_1d', equipmentNo: 'DM-1 Volvo 210 Drill', type: 'Drill Machine', serialNo: '', model: 'Volvo 210 Rig', make: 'Volvo', owner: 'LIPL' },
  { id: 'eq_dm_1c', equipmentNo: 'DM-1 Volvo 210 Compressor', type: 'Drill Machine', serialNo: '', model: 'Compressor Unit', make: 'ELGi / Atlas', owner: 'LIPL' },
  { id: 'eq_dm_2d', equipmentNo: 'DM-2 Volvo 200 Drill', type: 'Drill Machine', serialNo: '', model: 'Volvo 200 Rig', make: 'Volvo', owner: 'LIPL' },
  { id: 'eq_dm_2c', equipmentNo: 'DM-2 Volvo 200 Compressor', type: 'Drill Machine', serialNo: '', model: 'Compressor Unit', make: 'ELGi / Atlas', owner: 'LIPL' },
  { id: 'eq_dm_3d', equipmentNo: 'DM-3 Volvo 200 Drill', type: 'Drill Machine', serialNo: '', model: 'Volvo 200 Rig', make: 'Volvo', owner: 'LIPL' },
  { id: 'eq_dm_3c', equipmentNo: 'DM-3 Volvo 200 Compressor', type: 'Drill Machine', serialNo: '', model: 'Compressor Unit', make: 'ELGi / Atlas', owner: 'LIPL' },

  // Tippers
  { id: 'eq_tip_1', equipmentNo: 'Door-1 MH40CS3137', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_2', equipmentNo: 'Door-2 MH40CS3237', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_3', equipmentNo: 'Door-3 MH40CS3337', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_4', equipmentNo: 'Door-4 MH40CS3437', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_5', equipmentNo: 'Door-5 MH31FC7547', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_6', equipmentNo: 'Door-6 MH31FC7548', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_7', equipmentNo: 'Door-7 MH31FC7549', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_8', equipmentNo: 'Door-8 MH31FC7550', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_9', equipmentNo: 'Door-9 MH31FC7552', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_10', equipmentNo: 'Door-10 MH31FC7553', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_11', equipmentNo: 'Door-11 MH31FC7554', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_12', equipmentNo: 'Door-12 MH31FC7555', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_13', equipmentNo: 'Door-13 MH31FC7556', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_14', equipmentNo: 'Door-14 MH31FC7568', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_15', equipmentNo: 'Door-15 MH31FC7570', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_tip_16', equipmentNo: 'Door-16 MH31FC7608', type: 'Tipper', serialNo: '', model: 'Signa 2825.TK', make: 'Tata Motors', owner: 'LIPL' },

  // Lmv & Utilities
  { id: 'eq_lmv_1', equipmentNo: 'Camper MH40Y1234', type: 'Lmv & Utilities', serialNo: '', model: 'Bolero Camper', make: 'Mahindra', owner: 'LIPL' },

  // Water & Diesel Tankers
  { id: 'eq_wt_1', equipmentNo: 'WT-1 MH40AK9821', type: 'Water Tanker', serialNo: '', model: 'Water Tanker 12KL', make: 'Tata Motors', owner: 'LIPL' },
  { id: 'eq_dt_1', equipmentNo: 'DT-1 MH40BL7711', type: 'Diesel Tanker', serialNo: '', model: 'Bowser 9KL', make: 'Tata Motors', owner: 'LIPL' },
];

export interface DropdownOptions {
  vendors: string[];
  equipmentTypes: string[];
  equipmentNos: Record<string, string[]>;
  operators: string[];
  shifts: string[];
  seams: string[];
  benches: string[];
  materials: string[];
  sources: string[];
  destinations: string[];
  persons: string[];
  owners?: string[];
}

export interface Project {
  id: string;
  name: string;
  description: string;
  startDate?: string;
  endDate?: string;
  isArchived?: boolean;
  createdAt: string;
}

export const initialProjects: Project[] = [
  {
    id: 'tender_current',
    name: 'Current Tender (2026 - 2028)',
    description: 'Current 2-Year Mining Operations & Fuel Tracking',
    startDate: '2026-06-20',
    createdAt: '2026-06-20T00:00:00.000Z',
  },
  {
    id: 'tender_old_3yr',
    name: 'Old Tender Archive (2023 - 2026)',
    description: 'Previous 3-Year Tender Historical Operations & Data Sync',
    startDate: '2023-06-01',
    endDate: '2026-06-15',
    createdAt: '2026-06-20T00:00:00.000Z',
  }
];


// Helper to format values elegantly
export const formatNumber = (num: number, decimals: number = 0): string => {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(num);
};

// Rich default mock data to show immediate value before the user connects Google Sheets
export const initialDieselPurchases: DieselPurchase[] = [
  { id: 'dp_june1', date: '2026-06-05', vendor: 'LIPL', quantity: 20000, rate: 89.0, totalAmount: 1780000, slipNumber: 'SL-8101', vehicleNo: 'Bowser BR-01', remarks: 'June stock replenishment' },
  { id: 'dp_june2', date: '2026-06-15', vendor: 'LIPL', quantity: 18000, rate: 89.5, totalAmount: 1611000, slipNumber: 'IOC-3912', vehicleNo: 'Bowser BR-02', remarks: 'Mid-month June supply' },
  { id: 'dp_june3', date: '2026-06-25', vendor: 'LIPL', quantity: 25000, rate: 89.2, totalAmount: 2230000, slipNumber: 'SL-8345', vehicleNo: 'Bowser BR-01', remarks: 'Late June stock replenishment' },
  { id: 'dp1', date: '2026-07-01', vendor: 'LIPL', quantity: 12000, rate: 89.5, totalAmount: 1074000, slipNumber: 'SL-8821', vehicleNo: 'Bowser BR-01', remarks: 'Bulk storage tank refilled' },
  { id: 'dp2', date: '2026-07-03', vendor: 'LIPL', quantity: 15000, rate: 89.2, totalAmount: 1338000, slipNumber: 'SL-8845', vehicleNo: 'Bowser BR-01', remarks: 'Weekly high speed diesel' },
  { id: 'dp3', date: '2026-07-05', vendor: 'LIPL', quantity: 10000, rate: 90.1, totalAmount: 901000, slipNumber: 'IOC-4412', vehicleNo: 'Bowser BR-02', remarks: 'Emergency refill' },
  { id: 'dp4', date: '2026-07-07', vendor: 'LIPL', quantity: 14000, rate: 89.8, totalAmount: 1257200, slipNumber: 'SL-8910', vehicleNo: 'Bowser BR-01', remarks: 'Regular delivery' },
];

export const initialEquipmentReadings: EquipmentReading[] = [
  { id: 'er1', date: '2026-07-08', equipmentNo: 'EXC-101', type: 'Excavator', kms: 0, hrs: 12450.5, operatorName: 'Rajesh Kumar', remarks: 'Healthy engine sound, no oil leak' },
  { id: 'er2', date: '2026-07-08', equipmentNo: 'DMP-201', type: 'Dumper', kms: 89202, hrs: 4210.5, operatorName: 'Amit Singh', remarks: 'Tyre pressure checked' },
  { id: 'er3', date: '2026-07-08', equipmentNo: 'DZ-301', type: 'Dozer', kms: 0, hrs: 4120.8, operatorName: 'Sanjay Yadav', remarks: 'Blade alignment adjustment done' },
  { id: 'er4', date: '2026-07-08', equipmentNo: 'EXC-102', type: 'Excavator', kms: 0, hrs: 11020.1, operatorName: 'Vikram Mahto', remarks: 'Greasing required' },
];

export const initialDieselConsumptions: DieselConsumption[] = [
  { id: 'dc_june1', date: '2026-06-06', time: '09:00', personName: 'Vijay Khapekar', person: 'Vijay Khapekar', equipmentNo: 'Door-13 VOLVO 480', quantity: 1500, hmr: 4200.0, kmr: 0, equipmentType: 'Excavator', ownerName: 'LIPL', initialReading: 4200.0, finalReading: 4212.0, shift: '1st Shift', remarks: 'Bulk fuel in June' },
  { id: 'dc_june2', date: '2026-06-16', time: '11:30', personName: 'Vijay Khapekar', person: 'Vijay Khapekar', equipmentNo: 'Door-14 ZAXIS 470', quantity: 2200, hmr: 6100.0, kmr: 0, equipmentType: 'Excavator', ownerName: 'LIPL', initialReading: 6100.0, finalReading: 6115.0, shift: '2nd Shift', remarks: 'Bulk fuel in June' },
  { id: 'dc_june3', date: '2026-06-26', time: '15:00', personName: 'Vijay Khapekar', person: 'Vijay Khapekar', equipmentNo: 'Door-15 ZAXIS 470', quantity: 3000, hmr: 3800.0, kmr: 0, equipmentType: 'Excavator', ownerName: 'LIPL', initialReading: 3800.0, finalReading: 3820.5, shift: '3rd Shift', remarks: 'Bulk fuel in June' },
  { id: 'dc_june4', date: '2026-06-30', time: '18:00', personName: 'Vijay Khapekar', person: 'Vijay Khapekar', equipmentNo: 'SANY 240', quantity: 1200, hmr: 1100.0, kmr: 0, equipmentType: 'Excavator', ownerName: 'LIPL', initialReading: 1100.0, finalReading: 1110.0, shift: '1st Shift', remarks: 'End of June fuel' },
  { id: 'dc1', date: '2026-07-01', time: '08:30', personName: 'Vijay Khapekar', person: 'Vijay Khapekar', equipmentNo: 'Door-1 ZAXIS 470', quantity: 450, hmr: 12410.0, kmr: 0, equipmentType: 'Excavator', ownerName: 'LIPL', initialReading: 12410.0, finalReading: 12418.5, shift: '1st Shift', remarks: 'Filled by Bowser BR-01' },
  { id: 'dc2', date: '2026-07-02', time: '14:15', personName: 'Amit Singh', person: 'Amit Singh', equipmentNo: 'Door-2 ZAXIS 470', quantity: 380, hmr: 8890.0, kmr: 0, equipmentType: 'Excavator', ownerName: 'SVP', initialReading: 8890.0, finalReading: 8905.0, shift: '2nd Shift', remarks: 'Filled at main yard' },
  { id: 'dc3', date: '2026-07-03', time: '22:00', personName: 'Rajesh Kumar', person: 'Rajesh Kumar', equipmentNo: 'DOZ-1 SEM 818 F', quantity: 220, hmr: 4102.5, kmr: 0, equipmentType: 'Dozer', ownerName: 'TUT', initialReading: 4102.5, finalReading: 4108.0, shift: '3rd Shift', remarks: 'Refueled in pit' },
];

export const initialCoalProduction: CoalProduction[] = [
  { id: 'cp1', date: '2026-07-01', doorNo: 'Door-1 MH40CS3137', trip1st: 12, trip2nd: 15, trip3rd: 8, tones1st: 300, tones2nd: 375, tones3rd: 200, quantity: 875, tripCount: 35, remarks: 'High grade steam coal' },
  { id: 'cp2', date: '2026-07-02', doorNo: 'Door-2 MH40CS3237', trip1st: 14, trip2nd: 14, trip3rd: 10, tones1st: 350, tones2nd: 350, tones3rd: 250, quantity: 950, tripCount: 38, remarks: 'Minor clay mixing noted' },
  { id: 'cp3', date: '2026-07-03', doorNo: 'Door-5 MH31FC7547', trip1st: 10, trip2nd: 12, trip3rd: 8, tones1st: 240, tones2nd: 288, tones3rd: 192, quantity: 720, tripCount: 30, remarks: 'Wet coal due to surface seepage' },
];

export const initialOverburdenRemovals: OverburdenRemoval[] = [
  { id: 'ob1', date: '2026-07-01', doorNo: 'Door-3 MH40CS3337', trip1st: 25, trip2nd: 30, trip3rd: 25, tripCount: 80, name: 'Sanjay Yadav', remarks: 'Sandstone blasting waste' },
  { id: 'ob2', date: '2026-07-02', doorNo: 'Door-4 MH40CS3437', trip1st: 30, trip2nd: 30, trip3rd: 30, tripCount: 90, name: 'Amit Singh', remarks: 'Shale overburden' },
];

export const initialProductionTrips: ProductionTrip[] = [
  { id: 'pt1', date: '2026-07-01', shift: '1st Shift', hardTrip: 12, softTrip: 15, rhTrip: 8, nallahTrip: 5, coalTrip: 15, tonesCoal: 375, totalOB: 40, obCoal: 55, name: 'Amit Singh', remarks: 'Direct dispatch' },
  { id: 'pt2', date: '2026-07-02', shift: '2nd Shift', hardTrip: 15, softTrip: 12, rhTrip: 10, nallahTrip: 3, coalTrip: 12, tonesCoal: 300, totalOB: 40, obCoal: 52, name: 'Vijay Khapekar', remarks: 'Waste overburden' },
];

export const initialEquipmentStoppageLogs: EquipmentStoppageLog[] = [
  {
    id: 'stp_1',
    date: '2026-07-01',
    equipmentNo: 'Door-1 MH40CS3137',
    shift: '3rd Shift (C)',
    reasonCategory: 'TYRE_PUNCTURE',
    downtimeHours: 3.5,
    tripsLostEstimate: 6,
    reasonDetails: 'Rear right inner tyre puncture in pit bench-2. Replaced at yard workshop.',
    loggedBy: 'Vijay Khapekar (Shift Incharge)',
    createdAt: '2026-07-01T23:30:00.000Z',
  },
  {
    id: 'stp_2',
    date: '2026-07-02',
    equipmentNo: 'Door-2 MH40CS3237',
    shift: '3rd Shift (C)',
    reasonCategory: 'OPERATOR_ABSENT',
    downtimeHours: 4.0,
    tripsLostEstimate: 5,
    reasonDetails: 'Night shift replacement driver arrived late (reporting delay).',
    loggedBy: 'Amit Singh',
    createdAt: '2026-07-02T22:45:00.000Z',
  },
  {
    id: 'stp_3',
    date: '2026-07-03',
    equipmentNo: 'Door-5 MH31FC7547',
    shift: '3rd Shift (C)',
    reasonCategory: 'WEATHER_RAIN',
    downtimeHours: 2.5,
    tripsLostEstimate: 4,
    reasonDetails: 'Slippery coal haul road ramp after sudden midnight shower.',
    loggedBy: 'Rajesh Kumar',
    createdAt: '2026-07-03T02:15:00.000Z',
  },
];

// --- 1. RE (Running Estimate / RA Bill) ---
export interface RERecord {
  id: string;
  billNo: string; // e.g. "RE-01", "RA-04/2026"
  billDate: string; // YYYY-MM-DD
  periodFrom: string;
  periodTo: string;
  projectName?: string;

  // Measurement quantities & contract rates
  coalQty: number; // Tonnes
  coalRate: number; // INR/Te
  coalAmount: number; // INR

  obQty: number; // BCM or Cu.M
  obRate: number; // INR/BCM
  obAmount: number; // INR

  drillingQty?: number; // Meters
  drillingRate?: number; // INR/Mtr
  drillingAmount?: number; // INR

  otherQty?: number;
  otherRate?: number;
  otherAmount?: number;
  otherDescription?: string;

  grossAmount: number; // Subtotal before deductions

  // Deductions
  retentionPercent: number; // e.g. 5%
  retentionAmount: number;
  tdsPercent: number; // e.g. 2%
  tdsAmount: number;
  gstTdsPercent: number; // e.g. 2%
  gstTdsAmount: number;
  dieselRecoveryAmount: number; // Departmental HSD deduction
  penaltyAmount: number; // LD / Penalty
  otherDeductionAmount: number;
  otherDeductionNote?: string;

  totalDeductions: number;
  netPayableAmount: number;

  status: 'Draft' | 'Submitted' | 'Certified' | 'Paid' | 'Partially Paid';
  submittedDate?: string;
  passedAmount?: number;
  paymentReceivedDate?: string;
  remarks?: string;
  createdAt?: string;
}

export const initialRERecords: RERecord[] = [
  {
    id: 're_01',
    billNo: 'RE-01/WCL/2026',
    billDate: '2026-06-30',
    periodFrom: '2026-06-01',
    periodTo: '2026-06-30',
    projectName: 'WCL Gondegaon OCM',
    coalQty: 48500,
    coalRate: 340,
    coalAmount: 16490000,
    obQty: 185000,
    obRate: 118,
    obAmount: 21830000,
    drillingQty: 4200,
    drillingRate: 120,
    drillingAmount: 504000,
    otherQty: 0,
    otherRate: 0,
    otherAmount: 0,
    grossAmount: 38824000,
    retentionPercent: 5,
    retentionAmount: 1941200,
    tdsPercent: 2,
    tdsAmount: 776480,
    gstTdsPercent: 2,
    gstTdsAmount: 776480,
    dieselRecoveryAmount: 4250000,
    penaltyAmount: 0,
    otherDeductionAmount: 0,
    totalDeductions: 7744160,
    netPayableAmount: 31079840,
    status: 'Paid',
    submittedDate: '2026-07-04',
    passedAmount: 31079840,
    paymentReceivedDate: '2026-07-25',
    remarks: 'RE Bill No 1 certified and fully credited to bank.',
    createdAt: '2026-07-01T10:00:00.000Z',
  },
  {
    id: 're_02',
    billNo: 'RE-02/WCL/2026',
    billDate: '2026-07-31',
    periodFrom: '2026-07-01',
    periodTo: '2026-07-31',
    projectName: 'WCL Gondegaon OCM',
    coalQty: 52100,
    coalRate: 340,
    coalAmount: 17714000,
    obQty: 210000,
    obRate: 118,
    obAmount: 24780000,
    drillingQty: 4800,
    drillingRate: 120,
    drillingAmount: 576000,
    otherQty: 0,
    otherRate: 0,
    otherAmount: 0,
    grossAmount: 43070000,
    retentionPercent: 5,
    retentionAmount: 2153500,
    tdsPercent: 2,
    tdsAmount: 861400,
    gstTdsPercent: 2,
    gstTdsAmount: 861400,
    dieselRecoveryAmount: 4890000,
    penaltyAmount: 0,
    otherDeductionAmount: 0,
    totalDeductions: 8766300,
    netPayableAmount: 34303700,
    status: 'Certified',
    submittedDate: '2026-08-05',
    passedAmount: 34303700,
    paymentReceivedDate: '',
    remarks: 'Bill certified by Area General Manager office. Payment scheduled.',
    createdAt: '2026-08-01T11:00:00.000Z',
  },
];

// --- 2. Hindrance (बाधा पंजी / Site Hindrance Register) ---
export interface HindranceRecord {
  id: string;
  hindranceNo: string; // e.g. "HIN-001", "HN/2026/04"
  category:
    | 'LAND_ACQUISITION' // जमीन अधिग्रहण / R&R / ग्रामवासी विवाद
    | 'FOREST_ENVIRONMENT' // वन विभाग / पर्यावरण क्लियरेंस
    | 'HEAVY_RAIN' // भारी वर्षा / मानसून जलभराव
    | 'POWER_FAILURE' // बिजली आपूर्ति ठप / सबस्टेशन फॉल्ट
    | 'BLASTING_EXPLOSIVE' // बारूद अनुपलब्धता / ब्लास्टिंग विलंब
    | 'FACE_NOT_AVAILABLE' // विभाग द्वारा फेस न दिया जाना / माइनिंग रुकावट
    | 'HAUL_ROAD_BLOCK' // खदान रास्ता / पुलिया बंद
    | 'BREAKDOWN_CRITICAL' // बड़ी मशीनरी का असाधारण ब्रेकडाउन
    | 'GOVT_ADMIN_ORDER' // सरकारी / प्रशासनिक आदेश / हड़ताल
    | 'OTHER';
  title: string;
  location: string; // e.g. "East Patch, Pit-2 Face"
  startDate: string; // YYYY-MM-DD
  startTime?: string; // HH:MM
  endDate?: string; // YYYY-MM-DD
  endTime?: string;
  isOngoing: boolean;
  durationHours: number;
  durationDays: number;

  equipmentAffected?: string;
  lossOBEstimated?: number; // BCM
  lossCoalEstimated?: number; // Tonnes
  estimatedFinancialLoss?: number; // INR

  letterRefNo?: string;
  letterDate?: string;
  reportedTo?: string; // e.g. "Agent / Area GM, EIC"

  status: 'Active' | 'Resolved' | 'Approved_By_Client' | 'Disputed';
  resolvedDate?: string;
  actionTaken?: string;
  remarks?: string;
  createdAt?: string;
}

export const initialHindranceRecords: HindranceRecord[] = [
  {
    id: 'hin_01',
    hindranceNo: 'HN-2026-001',
    category: 'HEAVY_RAIN',
    title: 'Monsoon Heavy Cloudburst & Pit-2 Inundation (खदान में भारी पानी भराव)',
    location: 'Pit-2 Bottom Coal Bench (RL +180m)',
    startDate: '2026-07-12',
    startTime: '14:30',
    endDate: '2026-07-16',
    endTime: '18:00',
    isOngoing: false,
    durationHours: 99.5,
    durationDays: 4.1,
    equipmentAffected: '3 Excavators (Door-1, Door-2, Door-5) & 16 Tippers submerged/stuck',
    lossOBEstimated: 24000,
    lossCoalEstimated: 6500,
    estimatedFinancialLoss: 3850000,
    letterRefNo: 'LIPL/WCL/HN/2026/089',
    letterDate: '2026-07-13',
    reportedTo: 'General Manager (Mining), WCL Nagpur Area',
    status: 'Approved_By_Client',
    resolvedDate: '2026-07-16',
    actionTaken: 'Deployed 3 high-head dewatering pumps (150 HP). Sump cleared and ramp restored.',
    remarks: 'Approved by EIC for Extension of Time (EoT) without Liquidated Damages.',
    createdAt: '2026-07-12T15:00:00.000Z',
  },
  {
    id: 'hin_02',
    hindranceNo: 'HN-2026-002',
    category: 'LAND_ACQUISITION',
    title: 'Village Land Possession Delay & Encroachment in North OB Dump',
    location: 'North OB Dump Area - Sector 4B',
    startDate: '2026-08-02',
    startTime: '08:00',
    endDate: '',
    endTime: '',
    isOngoing: true,
    durationHours: 168,
    durationDays: 7,
    equipmentAffected: '2 D85 Dozers, 1 Shovel (Door-14)',
    lossOBEstimated: 35000,
    lossCoalEstimated: 0,
    estimatedFinancialLoss: 4130000,
    letterRefNo: 'LIPL/SITE/NOTICE/2026/104',
    letterDate: '2026-08-03',
    reportedTo: 'Sub-Area Manager & Land Revenue Officer (L&R Dept)',
    status: 'Active',
    resolvedDate: '',
    actionTaken: 'Joint meeting held with Sub-Divisional Magistrate (SDM) and local representatives. Police assistance requested.',
    remarks: 'Ongoing site hindrance. Alternate dumping route being utilized temporarily.',
    createdAt: '2026-08-02T09:00:00.000Z',
  },
  {
    id: 'hin_03',
    hindranceNo: 'HN-2026-003',
    category: 'BLASTING_EXPLOSIVE',
    title: 'Blasting Permission Delay due to DGMS Proximity Clearance',
    location: 'Main Coal Seam - East Cut (50m from HT Line)',
    startDate: '2026-08-18',
    startTime: '06:00',
    endDate: '2026-08-20',
    endTime: '17:00',
    isOngoing: false,
    durationHours: 59,
    durationDays: 2.5,
    equipmentAffected: 'Drill Machine DM-1, DM-2 and 1 Shovel',
    lossOBEstimated: 8500,
    lossCoalEstimated: 3200,
    estimatedFinancialLoss: 1850000,
    letterRefNo: 'LIPL/BLAST/2026/019',
    letterDate: '2026-08-18',
    reportedTo: 'Colliery Safety Officer & Mine Manager',
    status: 'Resolved',
    resolvedDate: '2026-08-20',
    actionTaken: 'DGMS revised controlled blasting vibration study approved by CIMFR. Controlled firing commenced.',
    remarks: 'Normal production resumed post DGMS compliance verification.',
    createdAt: '2026-08-18T07:00:00.000Z',
  },
];

// --- 3. Escalation (मूल्य वृद्धि - Price Escalation & Diesel Variance) ---
export interface EscalationRecord {
  id: string;
  claimNo: string; // e.g. "ESC-2026-07"
  month: string; // e.g. "July 2026"
  periodFrom: string;
  periodTo: string;
  calculationType: 'DIESEL_FACTOR' | 'CIL_STANDARD_FORMULA';

  // Work done quantities & value
  workDoneValue: number; // Gross value of work done (INR)
  obQuantity?: number; // BCM
  coalQuantity?: number; // Tonnes

  // Diesel factor parameters
  baseDieselRate: number; // Base rate at tender date (INR/L)
  currentDieselRate: number; // Current average rate during billing period (INR/L)
  dieselRateDiff: number; // Current - Base (INR/L)
  dieselNorm?: number; // Liters per BCM or Te (e.g. 0.85 L/BCM)

  // CIL / Mining Formula components
  dieselPercent?: number; // e.g. 30%
  dieselEscalationAmount: number; // INR

  labourBaseIndex?: number;
  labourCurrentIndex?: number;
  labourPercent?: number;
  labourEscalationAmount?: number; // INR

  materialsBaseIndex?: number;
  materialsCurrentIndex?: number;
  materialsPercent?: number;
  materialsEscalationAmount?: number; // INR

  totalEscalationClaimed: number; // Total Escalation Claimed (INR)
  certifiedAmount?: number; // Passed by department
  status: 'Draft' | 'Submitted' | 'Certified' | 'Paid';
  paymentDate?: string;
  remarks?: string;
  createdAt?: string;
}

export const initialEscalationRecords: EscalationRecord[] = [
  {
    id: 'esc_01',
    claimNo: 'ESC-2026-06',
    month: 'June 2026',
    periodFrom: '2026-06-01',
    periodTo: '2026-06-30',
    calculationType: 'DIESEL_FACTOR',
    workDoneValue: 38824000,
    obQuantity: 185000,
    coalQuantity: 48500,
    baseDieselRate: 88.50,
    currentDieselRate: 94.20,
    dieselRateDiff: 5.70,
    dieselNorm: 0.85, // 0.85 L / BCM
    dieselPercent: 30,
    dieselEscalationAmount: 896325, // 185000 BCM * 0.85 L * 5.70 Rs
    labourBaseIndex: 135.2,
    labourCurrentIndex: 139.8,
    labourPercent: 20,
    labourEscalationAmount: 264000,
    materialsBaseIndex: 148.0,
    materialsCurrentIndex: 151.2,
    materialsPercent: 15,
    materialsEscalationAmount: 125600,
    totalEscalationClaimed: 1285925,
    certifiedAmount: 1285925,
    status: 'Paid',
    paymentDate: '2026-07-28',
    remarks: 'Passed in full as per CIL standard price variation clause 37.',
    createdAt: '2026-07-02T12:00:00.000Z',
  },
  {
    id: 'esc_02',
    claimNo: 'ESC-2026-07',
    month: 'July 2026',
    periodFrom: '2026-07-01',
    periodTo: '2026-07-31',
    calculationType: 'DIESEL_FACTOR',
    workDoneValue: 43070000,
    obQuantity: 210000,
    coalQuantity: 52100,
    baseDieselRate: 88.50,
    currentDieselRate: 95.80,
    dieselRateDiff: 7.30,
    dieselNorm: 0.85,
    dieselPercent: 30,
    dieselEscalationAmount: 1303050, // 210000 * 0.85 * 7.30
    labourBaseIndex: 135.2,
    labourCurrentIndex: 140.5,
    labourPercent: 20,
    labourEscalationAmount: 336800,
    materialsBaseIndex: 148.0,
    materialsCurrentIndex: 152.0,
    materialsPercent: 15,
    materialsEscalationAmount: 174600,
    totalEscalationClaimed: 1814450,
    certifiedAmount: 1814450,
    status: 'Certified',
    paymentDate: '',
    remarks: 'Certified by Finance Dept. Awaiting treasury release.',
    createdAt: '2026-08-03T14:00:00.000Z',
  },
];

// --- 4. Diesel Reconciliation (डीजल समाधान रिपोर्ट / HSD SDC Statement) ---
export interface DieselReconciliationRecord {
  id: string;
  statementNo: string; // e.g. "HSD-REC-2026-06"
  month: string; // e.g. "June 2026"
  periodFrom: string;
  periodTo: string;
  projectName?: string;

  // Production quantities
  obQuantity: number; // BCM
  obNorm: number; // e.g. 0.85 L/BCM
  obAdmissibleDiesel: number; // Liters

  coalQuantity: number; // Tonnes
  coalNorm: number; // e.g. 0.40 L/Te
  coalAdmissibleDiesel: number; // Liters

  leadQuantity?: number; // Lead KM
  leadNorm?: number; // L/BCM/KM
  leadAdmissibleDiesel?: number; // Liters

  totalAdmissibleDiesel: number; // Liters
  actualDieselIssued: number; // Liters
  varianceLiters: number; // Admissible - Actual (+ is Savings, - is Excess)

  dieselRate: number; // INR/Ltr
  recoveryOrSavingAmount: number; // INR

  status: 'Savings' | 'Within_Norms' | 'Recovery_Applicable' | 'Approved';
  certifiedBy?: string;
  remarks?: string;
  createdAt?: string;
}

export const initialDieselReconciliationRecords: DieselReconciliationRecord[] = [
  {
    id: 'drec_01',
    statementNo: 'HSD-REC-2026-06',
    month: 'June 2026',
    periodFrom: '2026-06-01',
    periodTo: '2026-06-30',
    projectName: 'WCL Gondegaon OCM',
    obQuantity: 185000,
    obNorm: 0.85,
    obAdmissibleDiesel: 157250,
    coalQuantity: 48500,
    coalNorm: 0.40,
    coalAdmissibleDiesel: 19400,
    leadQuantity: 1.5,
    leadNorm: 0.05,
    leadAdmissibleDiesel: 13875,
    totalAdmissibleDiesel: 190525,
    actualDieselIssued: 186200,
    varianceLiters: 4325, // Savings of 4,325 Liters!
    dieselRate: 94.20,
    recoveryOrSavingAmount: 407415,
    status: 'Savings',
    certifiedBy: 'Colliery Engineer (E&M), WCL',
    remarks: 'Consumption is strictly within tender specific fuel consumption (SDC) norms. Net diesel savings achieved.',
    createdAt: '2026-07-02T11:00:00.000Z',
  },
  {
    id: 'drec_02',
    statementNo: 'HSD-REC-2026-07',
    month: 'July 2026',
    periodFrom: '2026-07-01',
    periodTo: '2026-07-31',
    projectName: 'WCL Gondegaon OCM',
    obQuantity: 210000,
    obNorm: 0.85,
    obAdmissibleDiesel: 178500,
    coalQuantity: 52100,
    coalNorm: 0.40,
    coalAdmissibleDiesel: 20840,
    leadQuantity: 1.8,
    leadNorm: 0.05,
    leadAdmissibleDiesel: 18900,
    totalAdmissibleDiesel: 218240,
    actualDieselIssued: 219500,
    varianceLiters: -1260, // Slight excess of 1,260 Liters
    dieselRate: 95.80,
    recoveryOrSavingAmount: -120708,
    status: 'Recovery_Applicable',
    certifiedBy: 'Mine Manager & EIC',
    remarks: 'Higher diesel consumption due to slushy pit ramps during heavy monsoon showers. Subject to hindrance allowance adjustment.',
    createdAt: '2026-08-02T10:30:00.000Z',
  },
];

// --- 5. Measurement Book & Joint Measurement (माप पुस्तिका / MB & JMC) ---
export interface MeasurementBookRecord {
  id: string;
  mbNo: string; // e.g. "MB-04/WCL/2026"
  pageNo: string; // e.g. "Pages 42-46"
  date: string; // YYYY-MM-DD
  surveyType: 'MONTHLY_JOINT_SURVEY' | 'BENCH_ADVANCE' | 'INITIAL_GROUND' | 'FINAL_LEVEL' | 'CHECK_MEASUREMENT';
  pitLocation: string; // e.g. "East Cut Top Bench RL +210m to RL +195m"
  contractorRep: string; // Chief Surveyor / Site In-charge
  clientRep: string; // Colliery Surveyor / Mine Manager

  // Dimensional Measurements
  length: number; // Meters
  breadth: number; // Meters
  depth: number; // Meters
  calculatedVolumeBCM: number; // BCM / Cu.M
  coalDensity: number; // Tonnes/Cu.M (default 1.35)
  calculatedCoalTonnes: number; // MT

  previousCumulativeBCM: number;
  currentMeasurementBCM: number;
  totalCumulativeBCM: number;

  previousCumulativeCoal: number;
  currentMeasurementCoal: number;
  totalCumulativeCoal: number;

  jmcCertificateNo?: string; // Joint Measurement Certificate Number
  status: 'Draft' | 'Survey_Completed' | 'Signed_By_Both' | 'Billed_In_RE';
  remarks?: string;
  createdAt?: string;
}

export const initialMeasurementBookRecords: MeasurementBookRecord[] = [
  {
    id: 'mb_01',
    mbNo: 'MB-04/WCL/2026',
    pageNo: 'Page 38-41',
    date: '2026-06-30',
    surveyType: 'MONTHLY_JOINT_SURVEY',
    pitLocation: 'East Pit Top Bench RL +210m to +195m (Grid E4-E8)',
    contractorRep: 'R. K. Sharma (Chief Surveyor, LIPL)',
    clientRep: 'V. P. Deshmukh (Sr. Surveyor, WCL)',
    length: 320,
    breadth: 120,
    depth: 4.8,
    calculatedVolumeBCM: 185000,
    coalDensity: 1.35,
    calculatedCoalTonnes: 48500,
    previousCumulativeBCM: 420000,
    currentMeasurementBCM: 185000,
    totalCumulativeBCM: 605000,
    previousCumulativeCoal: 95000,
    currentMeasurementCoal: 48500,
    totalCumulativeCoal: 143500,
    jmcCertificateNo: 'JMC/WCL/GON/2026/06',
    status: 'Billed_In_RE',
    remarks: 'Jointly cross-sectioned using Electronic Total Station (ETS) and GPS. Quantities verified for RE-01.',
    createdAt: '2026-06-30T17:00:00.000Z',
  },
  {
    id: 'mb_02',
    mbNo: 'MB-04/WCL/2026',
    pageNo: 'Page 52-56',
    date: '2026-07-31',
    surveyType: 'MONTHLY_JOINT_SURVEY',
    pitLocation: 'Central Cut Bench RL +195m to +180m (Grid C2-C7)',
    contractorRep: 'R. K. Sharma (Chief Surveyor, LIPL)',
    clientRep: 'V. P. Deshmukh (Sr. Surveyor, WCL)',
    length: 350,
    breadth: 125,
    depth: 4.8,
    calculatedVolumeBCM: 210000,
    coalDensity: 1.35,
    calculatedCoalTonnes: 52100,
    previousCumulativeBCM: 605000,
    currentMeasurementBCM: 210000,
    totalCumulativeBCM: 815000,
    previousCumulativeCoal: 143500,
    currentMeasurementCoal: 52100,
    totalCumulativeCoal: 195600,
    jmcCertificateNo: 'JMC/WCL/GON/2026/07',
    status: 'Signed_By_Both',
    remarks: '3D Point cloud verification reconciled with Total Station grid lines. Duly countersigned by Colliery Manager.',
    createdAt: '2026-07-31T18:00:00.000Z',
  },
];

// --- 6. Equipment Availability & Utilization (उपलब्धता एवं उपयोगिता रिपोर्ट) ---
export interface EquipmentUtilizationRecord {
  id: string;
  reportMonth: string; // e.g. "2026-07"
  date: string;
  equipmentNo: string; // e.g. "Door-1"
  equipmentType: string; // "Excavator", "Dozer", "Tipper", etc.

  calendarHours: number; // e.g. 720 (monthly) or 24 (daily)
  workingHours: number; // HMR operational hrs
  breakdownHours: number; // Mechanical / Electrical breakdown
  maintenanceHours: number; // Scheduled servicing
  idleMineHours: number; // Idle due to Client/Mine (no face, blasting, rain)
  idleContractorHours: number; // Idle due to Contractor

  availableHours: number; // Calendar - (Breakdown + Maintenance)
  availabilityPercent: number; // (Available / Calendar) * 100
  utilizationPercent: number; // (Working / Available) * 100
  contractualTargetPercent: number; // e.g. 85% Availability

  complianceStatus: 'Target_Achieved' | 'Target_Missed' | 'Department_Exemption';
  primaryHindranceTitle?: string;
  remarks?: string;
  createdAt?: string;
}

export const initialEquipmentUtilizationRecords: EquipmentUtilizationRecord[] = [
  {
    id: 'util_01',
    reportMonth: '2026-07',
    date: '2026-07-31',
    equipmentNo: 'Door-1',
    equipmentType: 'Excavator',
    calendarHours: 744,
    workingHours: 495,
    breakdownHours: 42,
    maintenanceHours: 35,
    idleMineHours: 140, // Monsoon pit water & road clearance
    idleContractorHours: 32,
    availableHours: 667,
    availabilityPercent: 89.65, // > 85% Target Achieved
    utilizationPercent: 74.21,
    contractualTargetPercent: 85,
    complianceStatus: 'Target_Achieved',
    primaryHindranceTitle: 'Monsoon Heavy Cloudburst & Pit-2 Inundation',
    remarks: 'Heavy rain caused 140 idle hours. Availability maintained well above the 85% contractual threshold.',
    createdAt: '2026-07-31T20:00:00.000Z',
  },
  {
    id: 'util_02',
    reportMonth: '2026-07',
    date: '2026-07-31',
    equipmentNo: 'Door-2',
    equipmentType: 'Excavator',
    calendarHours: 744,
    workingHours: 512,
    breakdownHours: 38,
    maintenanceHours: 28,
    idleMineHours: 135,
    idleContractorHours: 31,
    availableHours: 678,
    availabilityPercent: 91.13,
    utilizationPercent: 75.52,
    contractualTargetPercent: 85,
    complianceStatus: 'Target_Achieved',
    primaryHindranceTitle: 'Monsoon Heavy Cloudburst & Pit-2 Inundation',
    remarks: 'Excellent mechanical availability. Minor hydraulic seal kit replacement conducted in scheduled maintenance.',
    createdAt: '2026-07-31T20:00:00.000Z',
  },
  {
    id: 'util_03',
    reportMonth: '2026-07',
    date: '2026-07-31',
    equipmentNo: 'Door-14',
    equipmentType: 'Excavator',
    calendarHours: 744,
    workingHours: 360,
    breakdownHours: 125,
    maintenanceHours: 40,
    idleMineHours: 180,
    idleContractorHours: 39,
    availableHours: 579,
    availabilityPercent: 77.82,
    utilizationPercent: 62.18,
    contractualTargetPercent: 85,
    complianceStatus: 'Department_Exemption',
    primaryHindranceTitle: 'Village Land Possession Delay & Encroachment in North OB Dump',
    remarks: 'Shovel idle due to village land encroachment hindrance (HN-2026-002). Exemption certificate submitted.',
    createdAt: '2026-07-31T20:00:00.000Z',
  },
];

// --- 7. Subcontractor & Tipper Billing (सब-कॉन्ट्रैक्टर एवं टिपर भाड़ा बिलिंग) ---
export interface SubcontractorBillingRecord {
  id: string;
  billNo: string; // e.g. "SUB-2026-07"
  vendorName: string; // e.g. "M/s Maa Bhawani Transport"
  subcontractorName?: string; // alias for vendorName
  vehicleType: string; // "Tipper 16-Wheeler", "20-Wheeler", "JCB", "Water Tanker"
  fleetCount?: number;
  billingPeriod?: string; // e.g. "June 2026"
  billingPeriodFrom: string;
  billingPeriodTo: string;

  materialType: 'OVERBURDEN' | 'COAL' | 'SAND_REHANDLING' | 'HOURLY_HIRE';
  workType?: string; // e.g. "OB Excavation & Dumping", "Coal Transport"
  rateType?: 'PER_TRIP' | 'PER_BCM' | 'PER_TONNE' | 'HOURLY';
  leadDistanceKm: number; // e.g. 1.8 KM
  leadKm?: number;
  totalTrips: number;
  tripsCount?: number;
  totalQuantity: number; // BCM or Tonnes or Hours
  measuredQuantity?: number;
  ratePerUnit: number; // Rate per trip or rate per MT/BCM
  rate?: number;
  grossAmount: number;

  // Deductions & Advances
  dieselAdvanceLiters: number;
  dieselIssuedLiters?: number;
  dieselRate: number;
  dieselAdvanceAmount: number;
  dieselDeductionAmount?: number;
  cashAdvanceAmount: number;
  advanceDeductionAmount?: number;
  maintenanceAdvanceAmount: number;
  retentionAmount?: number;
  tdsPercent: number; // 1% or 2%
  tdsAmount: number;
  penaltyAmount: number;
  totalDeductions: number;

  netPayableAmount: number;
  status: 'Draft' | 'Approved' | 'Paid' | 'Partially_Paid';
  paymentDate?: string;
  vehicleNumbers?: string;
  remarks?: string;
  createdAt?: string;
}

export const initialSubcontractorBillingRecords: SubcontractorBillingRecord[] = [
  {
    id: 'sub_01',
    billNo: 'SUB-2026-06/01',
    vendorName: 'M/s Maa Bhawani Logistics & Earthmovers',
    subcontractorName: 'M/s Maa Bhawani Logistics & Earthmovers',
    vehicleType: 'Tipper 10-Wheeler (16 Cu.M)',
    vehicleNumbers: 'MH40-AK-8120, MH40-AK-8122, MH40-BG-1090',
    fleetCount: 8,
    billingPeriod: 'June 01-30, 2026',
    billingPeriodFrom: '2026-06-01',
    billingPeriodTo: '2026-06-30',
    materialType: 'OVERBURDEN',
    workType: 'OVERBURDEN_HAULAGE',
    rateType: 'PER_TRIP',
    leadDistanceKm: 1.5,
    leadKm: 1.5,
    totalTrips: 1840,
    tripsCount: 1840,
    totalQuantity: 29440, // BCM
    measuredQuantity: 29440,
    ratePerUnit: 340, // INR per Trip
    rate: 340,
    grossAmount: 625600,
    dieselAdvanceLiters: 4200,
    dieselIssuedLiters: 4200,
    dieselRate: 94.20,
    dieselAdvanceAmount: 395640,
    dieselDeductionAmount: 395640,
    cashAdvanceAmount: 45000,
    advanceDeductionAmount: 45000,
    maintenanceAdvanceAmount: 18000,
    retentionAmount: 17000,
    tdsPercent: 1,
    tdsAmount: 6256,
    penaltyAmount: 0,
    totalDeductions: 464896,
    netPayableAmount: 160704,
    status: 'Paid',
    paymentDate: '2026-07-10',
    remarks: 'Deductions reconciled with diesel issue slip book. Balance paid by NEFT.',
    createdAt: '2026-07-02T16:00:00.000Z',
  },
  {
    id: 'sub_02',
    billNo: 'SUB-2026-07/01',
    vendorName: 'M/s Jai Hanuman Coal Carriers',
    subcontractorName: 'M/s Jai Hanuman Coal Carriers',
    vehicleType: 'Tipper 12-Wheeler (20 Cu.M)',
    vehicleNumbers: 'CG04-LC-4401, CG04-LC-4402, CG04-LC-4405',
    fleetCount: 10,
    billingPeriod: 'July 01-31, 2026',
    billingPeriodFrom: '2026-07-01',
    billingPeriodTo: '2026-07-31',
    materialType: 'COAL',
    workType: 'COAL_TRANSPORT',
    rateType: 'PER_TRIP',
    leadDistanceKm: 2.2,
    leadKm: 2.2,
    totalTrips: 2150,
    tripsCount: 2150,
    totalQuantity: 43000, // Tonnes
    measuredQuantity: 43000,
    ratePerUnit: 390,
    rate: 390,
    grossAmount: 838500,
    dieselAdvanceLiters: 5600,
    dieselIssuedLiters: 5600,
    dieselRate: 95.80,
    dieselAdvanceAmount: 536480,
    dieselDeductionAmount: 536480,
    cashAdvanceAmount: 60000,
    advanceDeductionAmount: 60000,
    maintenanceAdvanceAmount: 25000,
    retentionAmount: 24500,
    tdsPercent: 1,
    tdsAmount: 8385,
    penaltyAmount: 0,
    totalDeductions: 629865,
    netPayableAmount: 208635,
    status: 'Approved',
    paymentDate: '',
    remarks: 'Bill passed by site accountant. Payment queued for RTGS transfer.',
    createdAt: '2026-08-03T11:00:00.000Z',
  },
];



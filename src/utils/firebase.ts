import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot,
  getDoc,
  writeBatch
} from 'firebase/firestore';
import {
  DropdownOptions,
  Project,
  initialProjects,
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
} from '../types';

import firebaseAppletConfig from '../../firebase-applet-config.json';

const firebaseConfig = {
  projectId: "plenary-mile-2hh41",
  appId: "1:768544939004:web:ae360264f19484b1dab079",
  apiKey: "AIzaSyDb6ywOnTQ42oHmo1LMqZ1nvQr7DIMDlo0",
  authDomain: "plenary-mile-2hh41.firebaseapp.com",
  storageBucket: "plenary-mile-2hh41.firebasestorage.app",
  messagingSenderId: "768544939004",
};

export const app = initializeApp(firebaseConfig);
// Dynamically read database ID to allow duplicate apps to have isolated databases
const firestoreDatabaseId = firebaseAppletConfig.firestoreDatabaseId || "ai-studio-minems-a473b10a-668a-48db-955a-497f4045d09e";
export const db = getFirestore(app, firestoreDatabaseId);

// 1. Settings Collection
const SETTINGS_COLLECTION = 'minems_settings';
const PROJECTS_DOC_ID = 'projects_list';

export interface FirestoreSheetsConfig {
  apiKey: string;
  spreadsheetId: string;
  scriptUrl: string;
  isConnected: boolean;
}

// Helpers to get project-specific doc IDs and collection names
const getSheetsDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'sheets_config';
  return `sheets_config_${projectId}`;
};

const getDropdownsDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'dropdowns_config';
  return `dropdowns_config_${projectId}`;
};

export const getProjectCollectionName = (collectionName: string, projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return collectionName;
  return `${collectionName}_${projectId}`;
};

// --- Projects Management ---
export function subscribeToProjectsList(callback: (projects: Project[]) => void) {
  const docRef = doc(db, SETTINGS_COLLECTION, PROJECTS_DOC_ID);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && docSnap.data().projects) {
      callback(docSnap.data().projects as Project[]);
    } else {
      callback(initialProjects);
    }
  });
}

export async function updateProjectsListInFirestore(projects: Project[]) {
  const docRef = doc(db, SETTINGS_COLLECTION, PROJECTS_DOC_ID);
  await setDoc(docRef, { projects }, { merge: true });
}

// --- Sheets Config Per Project ---
export function subscribeToSheetsConfig(
  callback: (config: FirestoreSheetsConfig) => void,
  projectId: string = 'tender_current'
) {
  const docId = getSheetsDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      callback(docSnap.data() as FirestoreSheetsConfig);
    } else {
      // Default empty config
      callback({
        apiKey: '',
        spreadsheetId: '',
        scriptUrl: '',
        isConnected: false,
      });
    }
  });
}

export async function updateSheetsConfigInFirestore(
  config: FirestoreSheetsConfig,
  projectId: string = 'tender_current'
) {
  const docId = getSheetsDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, config, { merge: true });
}

// --- Dropdown Options Per Project ---
export function subscribeToDropdownOptions(
  callback: (options: DropdownOptions) => void,
  projectId: string = 'tender_current'
) {
  const docId = getDropdownsDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      callback(docSnap.data() as DropdownOptions);
    }
  });
}

export async function updateDropdownOptionsInFirestore(
  options: DropdownOptions,
  projectId: string = 'tender_current'
) {
  const docId = getDropdownsDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, options);
}

// --- Equipment Master & Serial Numbers Per Project ---
const getEquipmentMasterDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'equipment_master';
  return `equipment_master_${projectId}`;
};

export function subscribeToEquipmentMaster(
  callback: (list: EquipmentMaster[]) => void,
  projectId: string = 'tender_current'
) {
  const docId = getEquipmentMasterDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && Array.isArray(docSnap.data().items)) {
      callback(docSnap.data().items as EquipmentMaster[]);
    } else {
      callback(initialEquipmentMaster);
    }
  });
}

export async function updateEquipmentMasterInFirestore(
  items: EquipmentMaster[],
  projectId: string = 'tender_current'
) {
  const docId = getEquipmentMasterDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, { items, updatedAt: new Date().toISOString() }, { merge: true });
}

// --- Local Entries Sync Per Project ---
export function subscribeToCollection<T>(
  collectionName: string,
  callback: (items: T[]) => void,
  projectId: string = 'tender_current'
) {
  const actualCollection = getProjectCollectionName(collectionName, projectId);
  const colRef = collection(db, actualCollection);
  return onSnapshot(colRef, (querySnapshot) => {
    const items: T[] = [];
    querySnapshot.forEach((docSnap) => {
      items.push({ id: docSnap.id, ...docSnap.data() } as unknown as T);
    });
    callback(items);
  });
}

export async function setFirestoreEntry(
  collectionName: string,
  id: string,
  entry: any,
  projectId: string = 'tender_current'
) {
  const actualCollection = getProjectCollectionName(collectionName, projectId);
  const docRef = doc(db, actualCollection, id);
  const { id: _, ...data } = entry;
  await setDoc(docRef, data);
}

export async function deleteFirestoreEntry(
  collectionName: string,
  id: string,
  projectId: string = 'tender_current'
) {
  const actualCollection = getProjectCollectionName(collectionName, projectId);
  const docRef = doc(db, actualCollection, id);
  await deleteDoc(docRef);
}

export async function clearFirestoreCollection(
  collectionName: string,
  itemIds: string[],
  projectId: string = 'tender_current'
) {
  if (itemIds.length === 0) return;
  const actualCollection = getProjectCollectionName(collectionName, projectId);
  const batch = writeBatch(db);
  itemIds.forEach((id) => {
    const docRef = doc(db, actualCollection, id);
    batch.delete(docRef);
  });
  await batch.commit();
}

// --- 1. RE (Running Estimate / RA Bill) Per Project ---
const getREDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 're_bills';
  return `re_bills_${projectId}`;
};

export function subscribeToRERecords(
  callback: (records: RERecord[]) => void,
  projectId: string = 'tender_current'
) {
  const docId = getREDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && Array.isArray(docSnap.data().items)) {
      callback(docSnap.data().items as RERecord[]);
    } else {
      callback(initialRERecords);
    }
  });
}

export async function updateRERecordsInFirestore(
  items: RERecord[],
  projectId: string = 'tender_current'
) {
  const docId = getREDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, { items, updatedAt: new Date().toISOString() }, { merge: true });
}

// --- 2. Hindrance Records Per Project ---
const getHindranceDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'hindrance_records';
  return `hindrance_records_${projectId}`;
};

export function subscribeToHindranceRecords(
  callback: (records: HindranceRecord[]) => void,
  projectId: string = 'tender_current'
) {
  const docId = getHindranceDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && Array.isArray(docSnap.data().items)) {
      callback(docSnap.data().items as HindranceRecord[]);
    } else {
      callback(initialHindranceRecords);
    }
  });
}

export async function updateHindranceRecordsInFirestore(
  items: HindranceRecord[],
  projectId: string = 'tender_current'
) {
  const docId = getHindranceDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, { items, updatedAt: new Date().toISOString() }, { merge: true });
}

// --- 3. Escalation Claims Per Project ---
const getEscalationDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'escalation_claims';
  return `escalation_claims_${projectId}`;
};

export function subscribeToEscalationRecords(
  callback: (records: EscalationRecord[]) => void,
  projectId: string = 'tender_current'
) {
  const docId = getEscalationDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && Array.isArray(docSnap.data().items)) {
      callback(docSnap.data().items as EscalationRecord[]);
    } else {
      callback(initialEscalationRecords);
    }
  });
}

export async function updateEscalationRecordsInFirestore(
  items: EscalationRecord[],
  projectId: string = 'tender_current'
) {
  const docId = getEscalationDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, { items, updatedAt: new Date().toISOString() }, { merge: true });
}

// --- 4. Diesel Reconciliation Per Project ---
const getDieselReconciliationDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'diesel_reconciliations';
  return `diesel_reconciliations_${projectId}`;
};

export function subscribeToDieselReconciliationRecords(
  callback: (records: DieselReconciliationRecord[]) => void,
  projectId: string = 'tender_current'
) {
  const docId = getDieselReconciliationDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && Array.isArray(docSnap.data().items)) {
      callback(docSnap.data().items as DieselReconciliationRecord[]);
    } else {
      callback(initialDieselReconciliationRecords);
    }
  });
}

export async function updateDieselReconciliationRecordsInFirestore(
  items: DieselReconciliationRecord[],
  projectId: string = 'tender_current'
) {
  const docId = getDieselReconciliationDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, { items, updatedAt: new Date().toISOString() }, { merge: true });
}

// --- 5. Measurement Book (MB & JMC) Per Project ---
const getMeasurementBookDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'measurement_books';
  return `measurement_books_${projectId}`;
};

export function subscribeToMeasurementBookRecords(
  callback: (records: MeasurementBookRecord[]) => void,
  projectId: string = 'tender_current'
) {
  const docId = getMeasurementBookDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && Array.isArray(docSnap.data().items)) {
      callback(docSnap.data().items as MeasurementBookRecord[]);
    } else {
      callback(initialMeasurementBookRecords);
    }
  });
}

export async function updateMeasurementBookRecordsInFirestore(
  items: MeasurementBookRecord[],
  projectId: string = 'tender_current'
) {
  const docId = getMeasurementBookDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, { items, updatedAt: new Date().toISOString() }, { merge: true });
}

// --- 6. Equipment Utilization & Availability Per Project ---
const getEquipmentUtilizationDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'equipment_utilizations';
  return `equipment_utilizations_${projectId}`;
};

export function subscribeToEquipmentUtilizationRecords(
  callback: (records: EquipmentUtilizationRecord[]) => void,
  projectId: string = 'tender_current'
) {
  const docId = getEquipmentUtilizationDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && Array.isArray(docSnap.data().items)) {
      callback(docSnap.data().items as EquipmentUtilizationRecord[]);
    } else {
      callback(initialEquipmentUtilizationRecords);
    }
  });
}

export async function updateEquipmentUtilizationRecordsInFirestore(
  items: EquipmentUtilizationRecord[],
  projectId: string = 'tender_current'
) {
  const docId = getEquipmentUtilizationDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, { items, updatedAt: new Date().toISOString() }, { merge: true });
}

// --- 7. Subcontractor & Tipper Billing Per Project ---
const getSubcontractorBillingDocId = (projectId: string = 'tender_current') => {
  if (projectId === 'tender_current') return 'subcontractor_billings';
  return `subcontractor_billings_${projectId}`;
};

export function subscribeToSubcontractorBillingRecords(
  callback: (records: SubcontractorBillingRecord[]) => void,
  projectId: string = 'tender_current'
) {
  const docId = getSubcontractorBillingDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists() && Array.isArray(docSnap.data().items)) {
      callback(docSnap.data().items as SubcontractorBillingRecord[]);
    } else {
      callback(initialSubcontractorBillingRecords);
    }
  });
}

export async function updateSubcontractorBillingRecordsInFirestore(
  items: SubcontractorBillingRecord[],
  projectId: string = 'tender_current'
) {
  const docId = getSubcontractorBillingDocId(projectId);
  const docRef = doc(db, SETTINGS_COLLECTION, docId);
  await setDoc(docRef, { items, updatedAt: new Date().toISOString() }, { merge: true });
}



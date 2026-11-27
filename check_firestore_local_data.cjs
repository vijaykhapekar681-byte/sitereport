const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');

const firebaseConfig = {
  projectId: "plenary-mile-2hh41",
  appId: "1:768544939004:web:ae360264f19484b1dab079",
  apiKey: "AIzaSyDb6ywOnTQ42oHmo1LMqZ1nvQr7DIMDlo0",
  authDomain: "plenary-mile-2hh41.firebaseapp.com",
  storageBucket: "plenary-mile-2hh41.firebasestorage.app",
  messagingSenderId: "768544939004",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, "ai-studio-minems-a473b10a-668a-48db-955a-497f4045d09e");

async function run() {
  try {
    const cols = [
      'minems_local_diesel_purchases',
      'minems_local_equipment_readings',
      'minems_local_diesel_consumptions',
      'minems_local_coal_production',
      'minems_local_overburden_removals',
      'minems_local_production_trips'
    ];
    for (const colName of cols) {
      const colRef = collection(db, colName);
      const snap = await getDocs(colRef);
      console.log(`Firestore collection ${colName}: ${snap.size} documents`);
      snap.forEach(doc => {
        const data = doc.data();
        if (data.date === '2026-07-05') {
          console.log(`- Doc ${doc.id} on 2026-07-05:`, JSON.stringify(data));
        }
      });
    }
  } catch (e) {
    console.error(e);
  }
  process.exit(0);
}

run();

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
    const colRef = collection(db, 'minems_settings');
    const snap = await getDocs(colRef);
    console.log(`minems_settings collection size: ${snap.size}`);
    snap.forEach(doc => {
      console.log(`Document "${doc.id}":`, JSON.stringify(doc.data()));
    });
  } catch (e) {
    console.error('Error:', e);
  }
  process.exit(0);
}

run();

const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1BuzcOQGNdJN35Zktn4AWJGHQbcjjNIqTqa-Yrs3xJfI";

async function run() {
  try {
    const range = `Diesel Consumption!A1:Z1000`;
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.values) {
      console.log('=== Diesel Consumption rows on 2026-07-05 ===');
      data.values.forEach((row, i) => {
        if (i === 0 || row[0] === '2026-07-05') {
          console.log(`${i}: ${JSON.stringify(row)}`);
        }
      });
    }
  } catch (e) {
    console.error(e);
  }
}

run();

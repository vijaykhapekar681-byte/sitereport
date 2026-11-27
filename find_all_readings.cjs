const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1BuzcOQGNdJN35Zktn4AWJGHQbcjjNIqTqa-Yrs3xJfI";

async function run() {
  try {
    for (const tab of ['Equipment Reading', 'Diesel Consumption']) {
      const range = `${tab}!A1:Z1000`;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey}`;
      const res = await fetch(url);
      const data = await res.json();
      console.log(`=== ${tab} entries for Door-3 ===`);
      if (data.values) {
        data.values.forEach((row, i) => {
          if (row[1] && row[1].toLowerCase().includes('door-3') || (row[6] && row[6].toLowerCase().includes('door-3'))) {
            console.log(`${i}: ${JSON.stringify(row)}`);
          }
        });
      }
    }
  } catch (e) {
    console.error(e);
  }
}

run();

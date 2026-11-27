const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1BuzcOQGNdJN35Zktn4AWJGHQbcjjNIqTqa-Yrs3xJfI";

async function run() {
  try {
    for (const tab of ['Coal', 'OB', 'Diesel Consumption', 'Equipment Reading']) {
      const range = `${tab}!A1:Z1000`;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey}`;
      const res = await fetch(url);
      const data = await res.json();
      console.log(`=== ${tab} ===`);
      if (data.values) {
        let count = 0;
        data.values.forEach((row, i) => {
          if (row[0] === '2026-07-05') {
            count++;
            console.log(`${i}: ${JSON.stringify(row)}`);
          }
        });
        console.log(`Total on 2026-07-05: ${count}`);
      } else {
        console.log('No values');
      }
    }
  } catch (e) {
    console.error(e);
  }
}

run();

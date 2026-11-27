const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1BuzcOQGNdJN35Zktn4AWJGHQbcjjNIqTqa-Yrs3xJfI";

async function run() {
  try {
    for (const tab of ['Diesel Purchase', 'Equipment Reading', 'Diesel Consumption', 'Coal', 'OB', 'Production & Trip']) {
      const range = `${tab}!A1:Z10000`;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey}`;
      const res = await fetch(url);
      const data = await res.json();
      console.log(`=== ${tab} ===`);
      if (data.values) {
        const dates = {};
        const rows = data.values.slice(1);
        rows.forEach(row => {
          const date = row[0];
          if (date) {
            dates[date] = (dates[date] || 0) + 1;
          }
        });
        console.log(`Total rows: ${rows.length}`);
        console.log(`Unique dates found:`, Object.entries(dates).sort((a, b) => a[0].localeCompare(b[0])));
      } else {
        console.log('No values');
      }
    }
  } catch (e) {
    console.error(e);
  }
}

run();

const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1VapYeOy7qqKvGNZ796iUtqEr8_kCsuSGx-YMK3VGnI0";

async function run() {
  const tabs = ['Coal'];
  for (const tab of tabs) {
    try {
      const range = `${tab}!A1:Z50`;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey}`;
      const res = await fetch(url);
      const data = await res.json();
      console.log(`\n=== TAB: "${tab}" ===`);
      if (data.values) {
        console.log('Total rows fetched:', data.values.length);
        data.values.forEach((row, i) => {
          if (row.some(x => x && String(x).trim() !== '')) {
            console.log(`Row ${i}: ${JSON.stringify(row)}`);
          }
        });
      } else {
        console.log('No values');
      }
    } catch (e) {
      console.error(`Error on tab ${tab}:`, e);
    }
  }
}

run();

const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1VapYeOy7qqKvGNZ796iUtqEr8_kCsuSGx-YMK3VGnI0";

async function run() {
  const tabs = ['Equip HSD', 'HSD Daily/Monthly'];
  for (const tab of tabs) {
    try {
      const range = `${tab}!A1:Z5`;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey}`;
      const res = await fetch(url);
      const data = await res.json();
      console.log(`\n=== TAB: "${tab}" ===`);
      if (data.values) {
        data.values.slice(0, 5).forEach((row, i) => {
          console.log(`Row ${i}: ${JSON.stringify(row)}`);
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

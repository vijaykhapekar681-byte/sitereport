const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1BuzcOQGNdJN35Zktn4AWJGHQbcjjNIqTqa-Yrs3xJfI";

async function run() {
  try {
    for (const tab of ['Diesel Consumption']) {
      const range = `${tab}!A1:Z10000`;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey}`;
      const res = await fetch(url);
      const data = await res.json();
      console.log(`=== ${tab} ===`);
      if (data.values) {
        console.log(`Total rows: ${data.values.length}`);
        const last30 = data.values.slice(-30);
        last30.forEach((row, i) => {
          console.log(`${data.values.length - 30 + i}: ${JSON.stringify(row)}`);
        });
      } else {
        console.log('No values');
      }
    }
  } catch (e) {
    console.error(e);
  }
}

run();

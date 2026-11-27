const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1VapYeOy7qqKvGNZ796iUtqEr8_kCsuSGx-YMK3VGNl0";

async function run() {
  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    console.log('SHEETS:', data.sheets ? data.sheets.map(s => s.properties.title) : data);
  } catch (e) {
    console.error(e);
  }
}

run();

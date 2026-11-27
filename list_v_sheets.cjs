const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1VapYeOy7qqKvGNZ796iUtqEr8_kCsuSGx-YMK3VGnI0";

async function run() {
  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    console.log('Spreadsheet Name:', data.properties?.title);
    if (data.sheets) {
      data.sheets.forEach(s => {
        console.log(`Sheet: "${s.properties.title}" (ID: ${s.properties.sheetId}), Hidden: ${s.properties.hidden || false}, GridProperties: ${JSON.stringify(s.properties.gridProperties)}`);
      });
    } else {
      console.log('No sheets found:', data);
    }
  } catch (e) {
    console.error(e);
  }
}

run();

const apiKey = "AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4";
const spreadsheetId = "1VapYeOy7qqKvGNZ796iUtqEr8_kCsuSGx-YMK3VGnI0";

// Standard normalizer
const normalize = (str) => {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9]/g, '');
};

const normalizeDateToYYYYMMDD = (dateStr) => {
  if (!dateStr) return '';
  let trimmed = String(dateStr).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  if (trimmed.includes('.') && !/^\d{5}(\.\d+)?$/.test(trimmed)) {
    trimmed = trimmed.replace(/\./g, '/');
  }
  if (trimmed.includes(':')) {
    if (trimmed.includes(' ')) {
      const parts = trimmed.split(/\s+/);
      const dateParts = parts.filter(p => !p.includes(':') && !/^(AM|PM|am|pm)$/i.test(p));
      trimmed = dateParts.join(' ').trim();
    } else if (trimmed.includes('T')) {
      trimmed = trimmed.split('T')[0];
    }
  }
  const ymdMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (ymdMatch) {
    return `${ymdMatch[1]}-${ymdMatch[2].padStart(2, '0')}-${ymdMatch[3].padStart(2, '0')}`;
  }
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmyMatch) {
    const val1 = parseInt(dmyMatch[1], 10);
    const val2 = parseInt(dmyMatch[2], 10);
    let year = dmyMatch[3];
    if (year.length === 2) year = '20' + year;
    let day = val1;
    let month = val2;
    if (val2 > 12) {
      day = val2;
      month = val1;
    } else if (val1 > 12) {
      day = val1;
      month = val2;
    } else {
      day = val1;
      month = val2;
    }
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return '';
};

const getHeaderAndDataRows = (values) => {
  if (!values || values.length === 0) return { headers: [], rows: [] };
  let headerIdx = 0;
  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    if (row && row.some(cell => cell !== undefined && cell !== null && String(cell).trim() !== '')) {
      headerIdx = i;
      break;
    }
  }
  const headers = values[headerIdx] || [];
  const rows = values.slice(headerIdx + 1);
  return { headers, rows };
};

const findColumnIndex = (headers, keywords, defaultIdx, excludeSubstrings = []) => {
  if (!headers || headers.length === 0) return defaultIdx;
  const normalizedHeaders = headers.map(h => normalize(h));
  const normalizedKeywords = keywords.map(k => normalize(k));
  const normalizedExcludes = excludeSubstrings.map(e => normalize(e));

  for (const keyword of normalizedKeywords) {
    if (keyword === 'timestamp') continue;
    const idx = normalizedHeaders.findIndex(h => h === keyword);
    if (idx !== -1) return idx;
  }

  for (const keyword of normalizedKeywords) {
    if (keyword === 'timestamp') continue;
    const idx = normalizedHeaders.findIndex(h => {
      const containsKeyword = h.includes(keyword);
      if (!containsKeyword) return false;
      return !normalizedExcludes.some(exclude => h.includes(exclude));
    });
    if (idx !== -1) return idx;
  }

  for (const keyword of normalizedKeywords) {
    if (keyword === 'timestamp') continue;
    const idx = normalizedHeaders.findIndex(h => h.includes(keyword));
    if (idx !== -1) return idx;
  }

  if (normalizedKeywords.includes('timestamp')) {
    const idx = normalizedHeaders.findIndex(h => h === 'timestamp' || h.includes('timestamp'));
    if (idx !== -1) return idx;
  }

  if (defaultIdx >= 0 && defaultIdx < headers.length) {
    return defaultIdx;
  }
  return -1;
};

const parseSheetData = (values, columnMappings) => {
  const { headers, rows } = getHeaderAndDataRows(values);
  if (headers.length === 0) return [];

  const filteredRows = rows.filter(row => {
    if (!row || row.length === 0) return false;
    return row.some(cell => cell !== undefined && cell !== null && String(cell).trim() !== '');
  });

  const resolvedMappings = columnMappings.map(mapping => {
    const idx = findColumnIndex(headers, mapping.keywords, mapping.defaultIdx, mapping.excludeSubstrings || []);
    return { ...mapping, resolvedIdx: idx };
  });

  let lastValidDate = '';
  return filteredRows.map((row, rIdx) => {
    const item = { id: `gs-${rIdx}` };
    resolvedMappings.forEach(({ key, resolvedIdx, parser }) => {
      const val = row[resolvedIdx] !== undefined ? String(row[resolvedIdx]).trim() : '';
      item[key] = parser(val);
    });
    if ('date' in item) {
      if (item.date && String(item.date).trim() !== '') {
        lastValidDate = String(item.date).trim();
      } else if (lastValidDate) {
        item.date = lastValidDate;
      }
    }
    return item;
  });
};

async function testTab(tabName, parserFn) {
  try {
    const range = `${tabName}!A1:Z200`;
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.values) {
      console.log(`[${tabName}] No values found.`);
      return;
    }
    const parsed = parserFn(data.values);
    console.log(`[${tabName}] Raw rows: ${data.values.length}, Parsed items: ${parsed.length}`);
    if (parsed.length > 0) {
      console.log(`[${tabName}] First parsed item:`, JSON.stringify(parsed[0]));
    }
  } catch (e) {
    console.error(`[${tabName}] Error:`, e);
  }
}

// 1. Diesel Consumption parser
const parseDieselConsumptions = (values) => {
  const { headers, rows: rawRows } = getHeaderAndDataRows(values);
  const dateIdx = findColumnIndex(headers, ['date', 'tarikh', 'timestamp', 'selectdate', 'dt'], 2);
  const qtyIdx = findColumnIndex(headers, ['quantity', 'qty', 'liter', 'litre', 'matra', 'diesel'], 5);
  const hmrIdx = findColumnIndex(headers, ['hmr', 'initialreading', 'initial', 'start', 'startreading', 'hourmeter', 'hrs', 'hours'], 6);
  const kmrIdx = findColumnIndex(headers, ['kmr', 'km', 'kms', 'odometer', 'finalreading', 'final', 'end', 'endreading', 'kilometer'], 7);
  const typeIdx = findColumnIndex(headers, ['equipment type', 'equipmenttype', 'type', 'equiptype', 'shreni', 'machinetype'], 8);
  const timeIdx = findColumnIndex(headers, ['time', 'samay', 'diesel fill up time', 'fill up time'], 3);
  const personIdx = findColumnIndex(headers, ['personname', 'person', 'officer', 'staff', 'naam', 'fueledby', 'fueled by', 'operator'], 4);
  const ownerIdx = findColumnIndex(headers, ['ownername', 'owner', 'malik', 'owners', 'ownership'], 19);
  
  const eqCols = [
    { type: 'Excavator', idx: findColumnIndex(headers, ['excavator'], -1) },
    { type: 'Dozer', idx: findColumnIndex(headers, ['dozer'], -1) },
    { type: 'Grader', idx: findColumnIndex(headers, ['grader'], -1) },
    { type: 'JCB & Loader', idx: findColumnIndex(headers, ['jcb & loader', 'jcb', 'loader'], -1) },
    { type: 'Drill Machine', idx: findColumnIndex(headers, ['drill machine', 'drill', 'compressor'], -1) },
    { type: 'Tipper', idx: findColumnIndex(headers, ['tipper', 'dumper'], -1) },
    { type: 'Diesel Tanker', idx: findColumnIndex(headers, ['diesel tanker'], -1) },
    { type: 'Water Tanker', idx: findColumnIndex(headers, ['water tanker'], -1) },
    { type: 'Lmv & Utilities', idx: findColumnIndex(headers, ['lmv & utilities', 'lmv', 'utilities'], -1) },
    { type: 'Other', idx: findColumnIndex(headers, ['other'], -1) },
  ].filter(c => c.idx !== -1);

  return rawRows.map((row, rIdx) => {
    const rawDate = row[dateIdx] !== undefined ? String(row[dateIdx]).trim() : '';
    const rawQty = row[qtyIdx] !== undefined ? String(row[qtyIdx]).trim() : '';
    const rawHmr = row[hmrIdx] !== undefined ? String(row[hmrIdx]).trim() : '';
    const rawKmr = row[kmrIdx] !== undefined ? String(row[kmrIdx]).trim() : '';
    
    let equipmentNo = '';
    let inferredType = '';
    for (const col of eqCols) {
      const val = row[col.idx] !== undefined ? String(row[col.idx]).trim() : '';
      if (val && val !== 'Na' && val !== 'na' && val !== 'NA' && val !== '-') {
        equipmentNo = val;
        inferredType = col.type;
        break;
      }
    }
    
    return {
      date: normalizeDateToYYYYMMDD(rawDate),
      qty: rawQty,
      equipmentNo,
      inferredType,
      rawHmr,
      rawKmr
    };
  }).filter(x => x.date && parseFloat(x.qty) > 0);
};

// 2. OB parser
const parseOB = (values) => {
  return parseSheetData(values, [
    { key: 'date', keywords: ['date', 'tarikh', 'timestamp', 'selectdate', 'dt'], defaultIdx: 0, parser: val => normalizeDateToYYYYMMDD(val) },
    { key: 'doorNo', keywords: ['door', 'doorno', 'tipper', 'tipperno', 'dumper', 'dumperno', 'gadi', 'gadino', 'selecttipper'], defaultIdx: 1, parser: val => val || 'Unspecified Tipper' },
    { key: 'trip1st', keywords: ['trip1st', 'shift1_trips', '1st_trips', 'trip (1st shift)', 'trip', '1stshifttrip', '1sttrip', 'shift1', 'trip1', 'firsttrip', 'firstshifttrip'], defaultIdx: 2, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'trip2nd', keywords: ['trip2nd', 'shift2_trips', '2nd_trips', 'trip (2nd shift)', '2ndshifttrip', '2ndtrip', 'shift2', 'trip2', 'secondtrip', 'secondshifttrip'], defaultIdx: 3, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'trip3rd', keywords: ['trip3rd', 'shift3_trips', '3rd_trips', 'trip (3rd shift)', '3rdshifttrip', '3rdtrip', 'shift3', 'trip3', 'thirdtrip', 'thirdshifttrip'], defaultIdx: 4, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'tripCount', keywords: ['tripcount', 'trips', 'total_trips', 'total', 'total_trip', 'totaltrip', 'totaltrips'], defaultIdx: 5, parser: val => parseInt(val.replace(/,/g, '')) || 0, excludeSubstrings: ['1st', '2nd', '3rd', 'first', 'second', 'third'] },
    { key: 'name', keywords: ['name', 'operator', 'driver', 'staff', 'supervisor', 'incharge'], defaultIdx: 6, parser: val => val || 'Unknown' },
    { key: 'remarks', keywords: ['remark', 'remarks', 'note', 'details'], defaultIdx: 7, parser: val => val || '' },
  ]).filter(item => item.date && item.tripCount > 0);
};

// 3. Trip & Production
const parseTripProd = (values) => {
  return parseSheetData(values, [
    { key: 'date', keywords: ['date', 'tarikh', 'timestamp', 'selectdate', 'dt'], defaultIdx: 2, parser: val => normalizeDateToYYYYMMDD(val) },
    { key: 'shift', keywords: ['shift', 'time', 'selectshift', 'shifttype', 'sh'], defaultIdx: 3, parser: val => val || '1st Shift' },
    { key: 'hardTrip', keywords: ['hard', 'hardtrip', 'ob_hard', 'obhard', 'hard ob', 'hardob'], defaultIdx: 4, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['total', 'coal', 'sum'] },
    { key: 'softTrip', keywords: ['soft', 'softtrip', 'ob_soft', 'obsoft', 'soft ob', 'softob'], defaultIdx: 5, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['total', 'coal', 'sum'] },
    { key: 'rhTrip', keywords: ['rh', 'rhtrip', 'ob_rh', 'obrh', 'rh ob', 'rhob'], defaultIdx: 6, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['total', 'coal', 'sum'] },
    { key: 'nallahTrip', keywords: ['nallah', 'nallahtrip', 'ob_nallah', 'obnallah', 'nallah ob', 'nallahob'], defaultIdx: 7, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['total', 'coal', 'sum'] },
    { key: 'totalOB', keywords: ['totalob', 'total ob', 'ob_trips', 'ob_total', 'obtrips', 'obtotal', 'totalobtrips'], defaultIdx: 8, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['coal', 'tones', 'tonnes'] },
    { key: 'coalTrip', keywords: ['coaltrip', 'coal', 'coal_trips', 'coaltrips', 'coal trip'], defaultIdx: 9, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['ob', 'hard', 'soft', 'rh', 'nallah', 'total ob'] },
    { key: 'tonesCoal', keywords: ['tonescoal', 'coal_tonnes', 'tonnes', 'tones', 'coal tonnes', 'coal tones', 'qty', 'quantity'], defaultIdx: 10, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['ob', 'hard', 'soft', 'rh', 'nallah', 'total ob'] },
  ]).filter(item => item.date && (item.totalOB > 0 || item.coalTrip > 0 || item.tonesCoal > 0));
};

async function run() {
  await testTab('Diesel Consume', parseDieselConsumptions);
  await testTab('OB', parseOB);
  await testTab('Trip & Production', parseTripProd);
}

run();

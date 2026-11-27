import {
  DieselPurchase,
  EquipmentReading,
  DieselConsumption,
  CoalProduction,
  OverburdenRemoval,
  ProductionTrip,
} from '../types';

// Helper to normalize strings for matching
const normalize = (str: string) => str.toLowerCase().replace(/[^a-z0-9]/g, '');

// Helper to robustly extract clean spreadsheet ID from raw input or full Google Sheets URL
export const extractSpreadsheetId = (input: string): string => {
  if (!input) return '';
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed.split('/')[0].split('?')[0].split('#')[0].trim();
};

const equipMatchCache = new Map<string, boolean>();

// Robust helper to match equipment across naming variations (e.g. "Door-68", "Door-68 MH40CD5144", "68", "Door 68")
export const isEquipmentMatch = (a?: string, b?: string): boolean => {
  if (!a || !b) return false;
  const s1 = a.trim().toLowerCase();
  const s2 = b.trim().toLowerCase();
  if (s1 === s2) return true;

  const cacheKey = s1 < s2 ? `${s1}|${s2}` : `${s2}|${s1}`;
  const cached = equipMatchCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const computeMatch = (): boolean => {

  const n1 = s1.replace(/[^a-z0-9]/g, '');
  const n2 = s2.replace(/[^a-z0-9]/g, '');
  if (n1 === n2) return true;

  // Check if one is an excavator/shovel/dozer/grader/drill and the other is a tipper/truck
  const isHeavyMachinery = (s: string) => {
    return /zaxis|volvo\s*4|sem\s*8|sdlg|sany|kob|poclain|excavator|dozer|grader|drill|loader|jcb/.test(s) &&
      !/tipper|hyva|dumper/.test(s);
  };
  const isTransportVehicle = (s: string) => {
    return /mh\d{2}|ka\d{2}|jh\d{2}|mp\d{2}|tipper|hyva|dumper/.test(s) &&
      !isHeavyMachinery(s);
  };

  const m1 = isHeavyMachinery(s1);
  const m2 = isHeavyMachinery(s2);
  const t1 = isTransportVehicle(s1);
  const t2 = isTransportVehicle(s2);

  // If one is heavy machinery (e.g. Door-1 ZAXIS 470) and the other is a tipper (e.g. Door-1 MH40CS3137), they must NOT match!
  if ((m1 && t2) || (m2 && t1)) return false;

  // Vehicle registration match (e.g. MH40CD5144, KA01AM6022, JH01EJ1652)
  const getReg = (s: string): string | null => {
    const m = s.match(/([a-z]{2}\s*\d{1,2}\s*[a-z]{1,3}\s*\d{3,4})/i);
    return m ? m[1].replace(/\s+/g, '') : null;
  };
  const r1 = getReg(s1);
  const r2 = getReg(s2);
  if (r1 && r2 && r1 === r2) return true;
  if (r1 && r2 && r1 !== r2) return false;

  // Door number match
  const getDoorNo = (s: string): number | null => {
    const m = s.match(/(?:door|tp|hyva|dmp)[-\s]*0*(\d+)/i);
    if (m) return parseInt(m[1], 10);
    const m2 = s.match(/^\s*0*(\d+)\s*$/);
    if (m2) return parseInt(m2[1], 10);
    return null;
  };

  const d1 = getDoorNo(s1);
  const d2 = getDoorNo(s2);
  if (d1 !== null && d2 !== null && d1 === d2) {
    if (m1 && m2) {
      const getModel = (s: string) => {
        if (/zaxis\s*470/.test(s)) return 'zaxis470';
        if (/volvo\s*480/.test(s)) return 'volvo480';
        if (/sem\s*818/.test(s)) return 'sem818';
        if (/sem\s*816/.test(s)) return 'sem816';
        return '';
      };
      const mod1 = getModel(s1);
      const mod2 = getModel(s2);
      if (mod1 && mod2 && mod1 !== mod2) return false;
    }
    return true;
  }

  // Substring check if one starts with the other
  if (s1.startsWith(s2 + ' ') || s2.startsWith(s1 + ' ') ||
      s1.startsWith(s2 + '-') || s2.startsWith(s1 + '-')) return true;

    return false;
  };

  const res = computeMatch();
  equipMatchCache.set(cacheKey, res);
  return res;
};

// Helper to detect if a row is a summary or total row
export const isSummaryRow = (row: string[]): boolean => {
  if (!row) return false;
  
  // To avoid false positives (e.g. "total" written in remarks, operator name, or other text columns),
  // we only look for summary keywords in the first 3 columns of the row.
  const checkCols = row.slice(0, 3);
  
  const hasExactTotal = checkCols.some(cell => {
    if (cell === undefined || cell === null) return false;
    const lower = String(cell).toLowerCase().trim();
    return lower === 'total' || 
           lower === 'grand total' || 
           lower === 'subtotal' || 
           lower === 'totals' ||
           lower === 'total:' ||
           lower === 'grand total:';
  });
  if (hasExactTotal) return true;

  return checkCols.some(cell => {
    if (cell === undefined || cell === null) return false;
    const lower = String(cell).toLowerCase().trim();
    return lower.startsWith('total ') ||
           lower.startsWith('total:') ||
           lower.includes('grand total') ||
           lower.includes('auto total') ||
           lower.includes('total ob') ||
           lower.includes('total ob+coal') ||
           lower.includes('total ob + coal') ||
           lower.includes('total_ob') ||
           lower.includes('total_coal');
  });
};

// Robust helper to normalize any input date string to YYYY-MM-DD
// Returns empty string if the date cannot be parsed (e.g. for header/total rows)
export const normalizeDateToYYYYMMDD = (dateStr: string): string => {
  if (!dateStr) return '';
  // Replace non-breaking spaces (\u00a0) and clean up whitespace
  let trimmed = String(dateStr).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';

  // Replace dots with slashes for date formats like DD.MM.YYYY (very common in Indian manual entries)
  // Guard against replacing decimals in Google Sheets date serial numbers like 46171.77083
  if (trimmed.includes('.') && !/^\d{5}(\.\d+)?$/.test(trimmed)) {
    trimmed = trimmed.replace(/\./g, '/');
  }

  // Clean up timestamp, timezone offsets, or ISO suffix
  // e.g., "2026-07-13 11:24:13", "2026-07-13T00:00:00.000Z", "13-07-2026 00:00:00"
  if (trimmed.includes(':')) {
    if (trimmed.includes(' ')) {
      // Split by whitespace and filter out the time parts (parts containing colons or AM/PM)
      const parts = trimmed.split(/\s+/);
      const dateParts = parts.filter(p => !p.includes(':') && !/^(AM|PM|am|pm)$/i.test(p));
      trimmed = dateParts.join(' ').trim();
    } else if (trimmed.includes('T')) {
      trimmed = trimmed.split('T')[0];
    }
  }

  // Case 1: Already YYYY-MM-DD or YYYY/MM/DD (supporting single digit month/day)
  const ymdMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // Case 2: DD/MM/YYYY or MM/DD/YYYY (or with hyphens)
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmyMatch) {
    const val1 = parseInt(dmyMatch[1], 10);
    const val2 = parseInt(dmyMatch[2], 10);
    let year = dmyMatch[3];
    if (year.length === 2) {
      year = '20' + year; // assume 20xx
    }

    let day = val1;
    let month = val2;

    // Self-correcting logic:
    if (val2 > 12) {
      // Middle number > 12 means it MUST be the Day, so format is MM/DD/YYYY
      day = val2;
      month = val1;
    } else if (val1 > 12) {
      // First number > 12 means it MUST be the Day, so format is DD/MM/YYYY
      day = val1;
      month = val2;
    } else {
      // Both <= 12. Standard Indian locale assumes DD/MM/YYYY
      day = val1;
      month = val2;
    }

    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // Case 2b: DD-MMM-YYYY or DD-MMM-YY (e.g. 13-Jul-2026 or 13-Jul-26 or 13/Jul/2026 or 13 Jul 2026)
  const dMmmYMatch = trimmed.match(/^(\d{1,2})[\/\-\s]([A-Za-z]{3,9})[\/\-\s](\d{2,4})$/);
  if (dMmmYMatch) {
    const day = dMmmYMatch[1].padStart(2, '0');
    const monthStr = dMmmYMatch[2].toLowerCase();
    let year = dMmmYMatch[3];
    if (year.length === 2) {
      year = '20' + year;
    }
    const months: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
      january: '01', february: '02', march: '03', april: '04', june: '06',
      july: '07', august: '08', september: '09', october: '10', november: '11', december: '12'
    };
    const month = months[monthStr];
    if (month) {
      return `${year}-${month}-${day}`;
    }
  }

  // Case 3: Google Sheets serial number (e.g. "46171" or "46171.4523")
  if (/^\d{5}(\.\d+)?$/.test(trimmed)) {
    const serial = parseFloat(trimmed);
    const msPerDay = 24 * 60 * 60 * 1000;
    // Google Sheets base date is Dec 30 1899
    const baseDate = new Date(1899, 11, 30);
    const d = new Date(baseDate.getTime() + Math.floor(serial) * msPerDay);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }

  // Case 4: Standard JS Date parsing
  try {
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  } catch (e) {
    // ignore
  }

  return '';
};

// Find first non-empty row as header and return it along with data rows
export const getHeaderAndDataRows = (values: string[][]): { headers: string[]; rows: string[][] } => {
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

// A robust helper to find a column index based on keywords
const findColumnIndex = (
  headers: string[],
  keywords: string[],
  defaultIdx: number,
  excludeSubstrings: string[] = []
): number => {
  if (!headers || headers.length === 0) return defaultIdx;

  const normalizedHeaders = headers.map(h => normalize(h));
  const normalizedKeywords = keywords.map(k => normalize(k));
  const normalizedExcludes = excludeSubstrings.map(e => normalize(e));

  // 1. Try exact matches first, excluding 'timestamp'
  for (const keyword of normalizedKeywords) {
    if (keyword === 'timestamp') continue;
    const idx = normalizedHeaders.findIndex(h => h === keyword);
    if (idx !== -1) return idx;
  }

  // 2. Try substring matches, but excluding headers containing any of excludeSubstrings, and excluding 'timestamp'
  for (const keyword of normalizedKeywords) {
    if (keyword === 'timestamp') continue;
    const idx = normalizedHeaders.findIndex(h => {
      const containsKeyword = h.includes(keyword);
      if (!containsKeyword) return false;
      const hasExclude = normalizedExcludes.some(exclude => h.includes(exclude));
      return !hasExclude;
    });
    if (idx !== -1) return idx;
  }

  // 3. Fallback: If no match found, try substring match including excluded ones, excluding 'timestamp'
  for (const keyword of normalizedKeywords) {
    if (keyword === 'timestamp') continue;
    const idx = normalizedHeaders.findIndex(h => h.includes(keyword));
    if (idx !== -1) return idx;
  }

  // 4. Last resort: check 'timestamp' exact or substring if present in keywords
  if (normalizedKeywords.includes('timestamp')) {
    const idx = normalizedHeaders.findIndex(h => h === 'timestamp' || h.includes('timestamp'));
    if (idx !== -1) return idx;
  }

  // 5. If headers are present, but we found no match:
  // As a last-resort fallback, if defaultIdx is valid, use it directly. This ensures that even if headers 
  // are in another language (e.g. Hindi like दिनांक, गाड़ी नं, मात्रा) or slightly different, 
  // we still attempt to read from the standard column position instead of completely dropping the column.
  if (defaultIdx >= 0) {
    return defaultIdx;
  }

  return -1;
};

// Generic parser for table rows
export const parseSheetData = <T>(
  values: string[][],
  columnMappings: {
    key: keyof T;
    keywords: string[];
    defaultIdx: number;
    parser: (val: string) => any;
    excludeSubstrings?: string[];
  }[]
): T[] => {
  const { headers, rows: rawRows } = getHeaderAndDataRows(values);
  if (headers.length === 0) return [];

  const rows = rawRows.filter(row => {
    if (!row || row.length === 0) return false;
    if (isSummaryRow(row)) return false;
    return row.some(cell => cell !== undefined && cell !== null && String(cell).trim() !== '');
  });

  // Find column indices dynamically based on headers
  const resolvedMappings = columnMappings.map(mapping => {
    const idx = findColumnIndex(headers, mapping.keywords, mapping.defaultIdx, mapping.excludeSubstrings || []);
    return { ...mapping, resolvedIdx: idx };
  });

  let lastValidDate = '';
  return rows.map((row, rIdx) => {
    const item: any = { id: `gs-${rIdx}` };
    resolvedMappings.forEach(({ key, resolvedIdx, parser }) => {
      const val = row[resolvedIdx] !== undefined ? String(row[resolvedIdx]).trim() : '';
      item[key] = parser(val);
    });

    // Carry forward the date if 'date' is a property of the item and it is empty
    if ('date' in item) {
      if (item.date && String(item.date).trim() !== '') {
        lastValidDate = String(item.date).trim();
      } else if (lastValidDate) {
        item.date = lastValidDate;
      }
    }

    return item as T;
  });
};

export const DEFAULT_API_KEY = 'AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4';

export interface AppsScriptFetchResult {
  success: boolean;
  title?: string;
  sheets?: string[];
  data?: Record<string, string[][]>;
  error?: string;
}

export const fetchFromAppsScript = async (scriptUrl: string): Promise<AppsScriptFetchResult> => {
  if (!scriptUrl || !scriptUrl.trim().startsWith('http')) {
    return { success: false, error: 'Invalid Apps Script URL' };
  }

  const cleanUrl = scriptUrl.trim();

  // Validate URL format
  if (cleanUrl.includes('/edit') && !cleanUrl.includes('/exec')) {
    return {
      success: false,
      error: 'Yeh Apps Script editor ka URL hai. Kripya Deploy > New Deployment > Web app chunein aur "/exec" wala URL paste karein.',
    };
  }

  try {
    const urlObj = new URL(cleanUrl);
    urlObj.searchParams.set('_nc', String(Date.now()));

    const response = await fetch(urlObj.toString(), {
      method: 'GET',
      redirect: 'follow',
    });

    if (!response.ok) {
      return { success: false, error: `Apps Script HTTP Error (${response.status})` };
    }

    const text = await response.text();
    // Check if Google returned an HTML login page instead of JSON
    if (text.includes('<!DOCTYPE html>') || text.includes('accounts.google.com') || text.includes('ServiceLogin')) {
      return {
        success: false,
        error: 'Apps Script Permission Error: Apps Script Web App deploy karte samay "Who has access" ko "Anyone" select karein aur re-deploy karein.',
      };
    }

    const json = JSON.parse(text);
    if (json && json.status === 'success') {
      const normalizedData: Record<string, string[][]> = {};
      if (json.data && typeof json.data === 'object') {
        Object.keys(json.data).forEach(tabKey => {
          const rawTab = json.data[tabKey];
          if (Array.isArray(rawTab)) {
            normalizedData[tabKey] = rawTab.map((row: any) => {
              if (!Array.isArray(row)) return [];
              return row.map((cell: any) => {
                if (cell === null || cell === undefined) return '';
                return String(cell).trim();
              });
            });
          }
        });
      }

      return {
        success: true,
        title: json.title || '',
        sheets: json.sheets || Object.keys(normalizedData),
        data: normalizedData,
      };
    }

    return {
      success: false,
      error: json?.message || 'Apps Script returned unsuccessful response.',
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Apps Script connection failed.',
    };
  }
};

export interface DiscoveredTab {
  name: string;
  gid: string;
}

export const discoverSpreadsheetTabs = async (spreadsheetId: string, apiKey?: string): Promise<DiscoveredTab[]> => {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  if (!cleanId) return [];

  const found: DiscoveredTab[] = [];

  // 1. Try Google Sheets REST API v4 if apiKey is provided
  if (apiKey && apiKey.trim()) {
    try {
      const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}?key=${encodeURIComponent(apiKey.trim())}&quotaUser=${Date.now()}`;
      const res = await fetch(metaUrl, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.sheets && Array.isArray(data.sheets)) {
          data.sheets.forEach((s: any) => {
            const name = s.properties?.title;
            const gid = String(s.properties?.sheetId ?? '');
            if (name) found.push({ name, gid });
          });
          if (found.length > 0) return found;
        }
      }
    } catch {}
  }

  // 2. Discover from public HTML / htmlview (Zero API key needed, 100% reliable on publicly shared sheets)
  try {
    const htmlUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(cleanId)}/htmlview?_nc=${Date.now()}`;
    const res = await fetch(htmlUrl, { cache: 'no-store' });
    if (res.ok) {
      const html = await res.text();
      const regex = /items\.push\(\{\s*name:\s*"([^"]+)",[^}]*gid:\s*"([^"]+)"/g;
      let match;
      while ((match = regex.exec(html)) !== null) {
        const rawName = match[1];
        const gid = match[2];
        const cleanName = rawName
          .replace(/\\x([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
          .replace(/\\\//g, '/')
          .trim();
        if (!found.some(f => f.gid === gid || f.name.toLowerCase() === cleanName.toLowerCase())) {
          found.push({ name: cleanName, gid });
        }
      }
    }
  } catch {}

  return found;
};

export const fetchGoogleSheetTabByGidOrName = async (
  spreadsheetId: string,
  apiKey: string,
  tabName: string,
  gid?: string
): Promise<string[][]> => {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const cleanKey = apiKey ? apiKey.trim() : DEFAULT_API_KEY;
  if (!cleanId) return [];

  // 1. Try Google Sheets REST API v4 FIRST (most reliable, preserves all headers, formats, and columns)
  if (cleanKey && tabName) {
    try {
      const escapedTab = tabName.includes(' ') || tabName.includes('&') || tabName.includes('-') || tabName.includes('/') || tabName.includes('+')
        ? `'${tabName.replace(/'/g, "''")}'` 
        : tabName;
      const range = `${escapedTab}!A:ZZ`;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}/values/${encodeURIComponent(range)}?key=${encodeURIComponent(cleanKey)}&quotaUser=${Date.now()}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.values && Array.isArray(data.values) && data.values.length > 0) {
          return data.values;
        }
      }
    } catch {}
  }

  // 2. Fallback: Try GViz by exact gid if available
  if (gid) {
    try {
      const gvizGidUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(cleanId)}/gviz/tq?tqx=out:json&gid=${encodeURIComponent(gid)}&_nc=${Date.now()}`;
      const res = await fetch(gvizGidUrl, { cache: 'no-store' });
      if (res.ok) {
        const text = await res.text();
        const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S\w]+)\);/);
        if (match && match[1]) {
          const parsed = JSON.parse(match[1]);
          if (parsed && parsed.table) {
            const cols = parsed.table.cols || [];
            const rows = parsed.table.rows || [];
            const headers = cols.map((c: any) => (c && c.label ? String(c.label).trim() : ''));
            const dataRows: string[][] = rows.map((r: any) => {
              if (!r || !r.c) return [];
              return r.c.map((cell: any) => {
                if (!cell || cell.v === null || cell.v === undefined) return '';
                if (cell.f !== undefined && cell.f !== null) return String(cell.f).trim();
                return String(cell.v).trim();
              });
            });
            const hasHeaders = headers.some(Boolean);
            return hasHeaders ? [headers, ...dataRows] : dataRows;
          }
        }
      }
    } catch {}

    // CSV fallback by gid
    try {
      const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(cleanId)}/export?format=csv&gid=${encodeURIComponent(gid)}`;
      const res = await fetch(csvUrl, { cache: 'no-store' });
      if (res.ok) {
        const csvText = await res.text();
        const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
        if (lines.length > 0) {
          return lines.map(line => {
            const row: string[] = [];
            let inQuotes = false;
            let cur = '';
            for (let i = 0; i < line.length; i++) {
              const ch = line[i];
              if (ch === '"') {
                inQuotes = !inQuotes;
              } else if (ch === ',' && !inQuotes) {
                row.push(cur.trim());
                cur = '';
              } else {
                cur += ch;
              }
            }
            row.push(cur.trim());
            return row;
          });
        }
      }
    } catch {}
  }

  // 3. Fallback to standard tabName query
  return fetchGoogleSheetData(spreadsheetId, cleanKey, tabName);
};

export const findMatchingTab = (
  sheetNames: string[],
  category: 'diesel_purchase' | 'equipment_reading' | 'diesel_consumption' | 'coal' | 'ob' | 'production_trip'
): string | null => {
  if (!sheetNames || sheetNames.length === 0) return null;

  const normalizeStr = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  const priorities: Record<typeof category, string[][]> = {
    equipment_reading: [
      ['reading', 'readings'],
      ['equipmentreading', 'equipmentreadings'],
      ['hmr', 'kmr', 'odometer'],
      ['dailyreading', 'dailyreadings', 'machinereading', 'gadi'],
    ],
    diesel_consumption: [
      ['dieselconsume', 'dieselconsumption'],
      ['consume', 'consumption'],
      ['fuelconsumption', 'dieselissue', 'hsdissue', 'hsdconsume'],
      ['khapat', 'dieselused', 'fuel', 'diesel'],
    ],
    diesel_purchase: [
      ['purchase', 'dieselpurchase'],
      ['hsdpurchase', 'fuelpurchase', 'dieselbuy'],
      ['khareed', 'fuelbuy', 'dieselentry'],
    ],
    coal: [
      ['coal', 'coalproduction'],
      ['coaltrip', 'coaltrips', 'koyla', 'coalregister'],
    ],
    ob: [
      ['ob', 'overburden'],
      ['obremoval', 'obtrips', 'obtrip', 'matti', 'obregister'],
    ],
    production_trip: [
      ['tripproduction', 'tripandproduction', 'productiontrip', 'productionandtrip'],
      ['trips', 'trip', 'production'],
      ['tripregister', 'dailyproduction', 'shifttrip'],
    ]
  };

  const candidateGroups = priorities[category];

  for (const group of candidateGroups) {
    for (const kw of group) {
      const match = sheetNames.find(s => {
        const norm = normalizeStr(s);
        if (norm.includes('chart') || norm.includes('factor') || norm.includes('costing')) return false;
        if (category === 'ob' && norm.includes('coal')) return false;
        if (category === 'coal' && norm.includes('ob') && !norm.includes('coal')) return false;
        return norm === kw || norm.startsWith(kw) || norm.includes(kw);
      });
      if (match) return match;
    }
  }

  return null;
};

export const fetchTabWithCandidates = async (
  spreadsheetId: string,
  apiKey: string,
  candidateTabs: string[]
): Promise<{ tabName: string; rows: string[][] } | null> => {
  for (const tab of candidateTabs) {
    try {
      const rows = await fetchGoogleSheetData(spreadsheetId, apiKey, tab);
      if (rows && rows.length > 0) {
        const hasData = rows.some(r => r && r.some(c => c && String(c).trim() !== ''));
        if (hasData) {
          return { tabName: tab, rows };
        }
      }
    } catch {
      // try next candidate
    }
  }
  return null;
};

export const fetchGoogleSheetData = async (
  spreadsheetId: string,
  apiKey: string,
  tabName: string
): Promise<string[][]> => {
  const cleanSpreadsheetId = extractSpreadsheetId(spreadsheetId);
  const cleanApiKey = apiKey ? apiKey.trim() : '';
  const cleanTabName = tabName ? tabName.trim() : '';

  if (!cleanSpreadsheetId || !cleanTabName) {
    return [];
  }

  // 1. Try Google Sheets REST API v4 (if apiKey is provided)
  if (cleanApiKey) {
    const escapedTab = cleanTabName.includes(' ') || cleanTabName.includes('&') || cleanTabName.includes('-') || cleanTabName.includes('/') || cleanTabName.includes('+')
      ? `'${cleanTabName.replace(/'/g, "''")}'` 
      : cleanTabName;
    const range = `${escapedTab}!A:ZZ`; // Fetch all rows
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanSpreadsheetId)}/values/${encodeURIComponent(range)}?key=${encodeURIComponent(cleanApiKey)}&quotaUser=${Date.now()}`;

    try {
      const response = await fetch(url, {
        cache: 'no-store'
      });
      if (response.ok) {
        const data = await response.json();
        if (data.values && Array.isArray(data.values)) {
          return data.values;
        }
      }
    } catch {
      // Ignore and proceed to public fallback
    }
  }

  // 2. Fallback: Google Visualization API (works on publicly shared sheets "Anyone with link can view" without API key)
  try {
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(cleanSpreadsheetId)}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(cleanTabName)}&_nc=${Date.now()}`;
    const gvizResponse = await fetch(gvizUrl, { cache: 'no-store' });
    if (gvizResponse.ok) {
      const text = await gvizResponse.text();
      const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S\w]+)\);/);
      if (match && match[1]) {
        const parsed = JSON.parse(match[1]);
        if (parsed && parsed.table) {
          const cols = parsed.table.cols || [];
          const rows = parsed.table.rows || [];
          const headers = cols.map((c: any) => (c && c.label ? String(c.label).trim() : ''));
          
          const dataRows: string[][] = rows.map((r: any) => {
            if (!r || !r.c) return [];
            return r.c.map((cell: any) => {
              if (!cell || cell.v === null || cell.v === undefined) return '';
              if (cell.f !== undefined && cell.f !== null) return String(cell.f).trim();
              return String(cell.v).trim();
            });
          });

          // Check if first row is already headers or if cols has headers
          const hasColLabels = headers.some(h => Boolean(h));
          if (hasColLabels) {
            return [headers, ...dataRows];
          }
          return dataRows;
        }
      }
    }
  } catch {
    // Proceed to return empty array or error
  }

  return [];
};

// Mappings for each model

export const parseDieselPurchases = (values: string[][]): DieselPurchase[] => {
  return parseSheetData<DieselPurchase>(values, [
    { key: 'date', keywords: ['date', 'tarikh', 'dt', 'selectdate'], defaultIdx: 1, parser: val => normalizeDateToYYYYMMDD(val) },
    { key: 'vendor', keywords: ['suppliers', 'supplier', 'vendor', 'seller', 'company', 'dukan', 'source', 'pump', 'pumpname', 'receivedfrom', 'purchasedfrom'], defaultIdx: 3, parser: val => val || 'LIPL' },
    { key: 'quantity', keywords: ['diesel qty.', 'diesel qty', 'dieselquantity', 'dieselqty', 'quantity', 'qty', 'liter', 'litre', 'liters', 'litres', 'matra'], defaultIdx: 4, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'rate', keywords: ['rate', 'price', 'dar', 'bhav', 'dieselrate', 'diesel price'], defaultIdx: 5, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['old'] },
    { key: 'totalAmount', keywords: ['amount', 'totalamount', 'total', 'rupee', 'rs', 'amountpaid', 'cost', 'totalcost'], defaultIdx: 6, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'slipNumber', keywords: ['challan/invoice', 'challan', 'invoice', 'slip', 'bill', 'receipt', 'slipno', 'slipnumber', 'billnumber', 'billno'], defaultIdx: 7, parser: val => val || '-' },
    { key: 'vehicleNo', keywords: ['party', 'vehicle', 'gadi', 'bowser', 'truck', 'dumper', 'vehicleno', 'gadi_no', 'gadino', 'bowserno', 'site'], defaultIdx: 11, parser: val => val || '-' },
    { key: 'remarks', keywords: ['person', 'remark', 'remarks', 'note', 'details', 'vivran', 'operator', 'driver'], defaultIdx: 8, parser: val => val || '' },
  ]).map(item => {
    // If total amount is 0, auto-calculate it
    if (item.totalAmount === 0 && item.quantity > 0 && item.rate > 0) {
      item.totalAmount = item.quantity * item.rate;
    }
    return item;
  }).filter(item => {
    // Filter out rows that are effectively empty or don't have a valid date
    return item.date && item.quantity > 0;
  });
};

export const parseEquipmentReadings = (values: string[][]): EquipmentReading[] => {
  const { headers, rows: rawRows } = getHeaderAndDataRows(values);
  if (headers.length === 0) return [];

  const rows = rawRows.filter(row => {
    if (!row || row.length === 0) return false;
    if (isSummaryRow(row)) return false;
    return row.some(cell => cell !== undefined && cell !== null && String(cell).trim() !== '');
  });

  // Find standard columns
  const dateIdx = findColumnIndex(headers, ['date', 'tarikh', 'timestamp', 'selectdate', 'dt'], 2);
  const typeIdx = findColumnIndex(headers, ['equipment', 'type', 'equipmenttype', 'kind', 'shreni'], 3);
  const kmsIdx = findColumnIndex(headers, ['kms', 'km', 'kilometer', 'kilometers', 'odometer', 'kms rea', 'kms reading'], 10);
  const hrsIdx = findColumnIndex(headers, ['hrs', 'hours', 'hour', 'hmr', 'hrs rea', 'hrs reading'], 11);
  const operatorIdx = findColumnIndex(headers, ['operator', 'driver', 'chalak', 'name'], 12);
  const remarksIdx = findColumnIndex(headers, ['remark', 'remarks', 'note'], -1);

  // Find equipment-specific columns (handling Form's separate column per type layout)
  const eqCols = [
    { type: 'Excavator', idx: findColumnIndex(headers, ['excavator', 'shovel', 'poclain'], -1) },
    { type: 'Dozer', idx: findColumnIndex(headers, ['dozer', 'bull dozer'], -1) },
    { type: 'Grader', idx: findColumnIndex(headers, ['grader', 'motor grader'], -1) },
    { type: 'JCB & Loader', idx: findColumnIndex(headers, ['jcb & loader', 'jcb and loader', 'jcb & loaders', 'jcb', 'loader', 'wheel loader'], -1) },
    { type: 'Drill Machine', idx: findColumnIndex(headers, ['drill machine', 'drill', 'compressor'], -1) },
    { type: 'Water Tanker', idx: findColumnIndex(headers, ['water tanker', 'sprinkler'], -1) },
    { type: 'Diesel Tanker', idx: findColumnIndex(headers, ['diesel tanker', 'diesel bowser', 'bowser'], -1) },
    { type: 'Lmv & Utilities', idx: findColumnIndex(headers, ['lmv & utilities', 'lmv & utility', 'lmv utilities', 'lmv', 'utilities', 'utility'], -1) },
    { type: 'Other', idx: findColumnIndex(headers, ['other', 'others', 'misc'], -1) },
    { type: 'Tipper', idx: findColumnIndex(headers, ['tipper', 'dumper', 'hyva'], -1) },
  ].filter(c => c.idx !== -1);

  return rows.map((row, rIdx) => {
    const rawDate = row[dateIdx] !== undefined ? String(row[dateIdx]).trim() : '';
    const rawType = row[typeIdx] !== undefined ? String(row[typeIdx]).trim() : '';
    const rawKms = row[kmsIdx] !== undefined ? String(row[kmsIdx]).trim() : '';
    const rawHrs = row[hrsIdx] !== undefined ? String(row[hrsIdx]).trim() : '';
    const rawOperator = row[operatorIdx] !== undefined ? String(row[operatorIdx]).trim() : '';
    const rawRemarks = remarksIdx !== -1 && row[remarksIdx] !== undefined ? String(row[remarksIdx]).trim() : '';

    // Find the equipment ID from equipment-specific columns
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

    // Fallback: if no value found in specific columns, try using the primary "Equipment" column if it's not a generic category name
    if (!equipmentNo) {
      const fallbackIdx = findColumnIndex(headers, ['equipmentno', 'gadino', 'machineno', 'no', 'gadi', 'vehicle', 'vehicleno', 'machine', 'equipment', 'dumper', 'tipper', 'machinename', 'gadinumber'], -1);
      if (fallbackIdx !== -1 && row[fallbackIdx] !== undefined) {
        equipmentNo = String(row[fallbackIdx]).trim();
      }
    }

    // Determine finalized type
    const finalType = inferredType || ((): string => {
      const t = rawType.toLowerCase();
      const n = (equipmentNo || '').toLowerCase();

      if (t.includes('drill') || t.includes('compressor') || n.startsWith('dm-') || n.startsWith('dm ') || n.startsWith('dr-') || n.includes('drill') || n.includes('compressor')) return 'Drill Machine';
      if (t.includes('excavator') || t.includes('poclain') || n.includes('zaxis') || n.startsWith('ex-') || n.startsWith('ex ')) return 'Excavator';
      if (t.includes('dozer') || n.startsWith('doz') || n.startsWith('dz-') || n.includes('sem 818') || n.includes('sem 816')) return 'Dozer';
      if (t.includes('grader') || n.startsWith('mg-') || n.startsWith('gr-') || n.includes('motor grader')) return 'Grader';
      if (t.includes('jcb') || t.includes('loader') || n.startsWith('wl-') || n.startsWith('ld-') || n.includes('jcb') || n.includes('loader') || n.includes('payloader')) return 'JCB & Loader';
      if (t.includes('water') || n.startsWith('wt-') || n.includes('water tanker')) return 'Water Tanker';
      if (t.includes('diesel') || t.includes('bowser') || n.startsWith('db-') || n.startsWith('dt-') || n.includes('bowser')) return 'Diesel Bowser';
      if (t.includes('lmv') || t.includes('utilit') || n.includes('9699') || n.includes('499') || n.includes('bolero') || n.includes('camper') || n.includes('scorpio')) return 'Lmv & Utilities';
      if (t.includes('dumper') || t.includes('tipper') || n.startsWith('tp-') || n.startsWith('dp-') || n.startsWith('dmp') || n.includes('hyva')) return 'Tipper';
      return 'Other';
    })();

    const item: EquipmentReading = {
      id: `gs-er-${rIdx}`,
      date: normalizeDateToYYYYMMDD(rawDate),
      equipmentNo: equipmentNo || 'Unspecified Gadi',
      type: finalType,
      kms: parseFloat(rawKms.replace(/,/g, '')) || 0,
      hrs: parseFloat(rawHrs.replace(/,/g, '')) || 0,
      operatorName: rawOperator || 'Unknown Operator',
      remarks: rawRemarks,
    };

    // If hours is 0 but kms is > 0 for an hour-meter type (Excavators, Dozers, etc.), copy it over
    const hourMeterTypes = ['Excavator', 'Dozer', 'Grader', 'Loader', 'JCB & Loader', 'Drill Machine', 'Diesel Bowser'];
    const isHourType = hourMeterTypes.some(t => (item.type || '').toLowerCase().includes(t.toLowerCase()));
    if (isHourType) {
      if (item.hrs === 0 && item.kms > 0) {
        item.hrs = item.kms;
        item.kms = 0;
      }
    }

    // Tipper distance (KMs) vs engine running hours (Hrs) consistency ONLY for actual Tippers
    const isTipper = (item.type || '').toLowerCase().includes('tipper') ||
                     (((item.equipmentNo || '').toLowerCase().includes('tipper') ||
                       (item.equipmentNo || '').toLowerCase().includes('hyva') ||
                       (item.equipmentNo || '').toLowerCase().includes('dumper')) &&
                      !isHourType);

    if (isTipper) {
      // For any Tipper / Dumper, if operator entered them inverted (Hrs > KMs), swap them so KMs gets distance and Hrs gets engine time
      if (item.hrs > item.kms && item.kms > 0) {
        const temp = item.kms;
        item.kms = item.hrs;
        item.hrs = temp;
      }
    }

    return item;
  }).filter(item => {
    return item.date && (item.kms > 0 || item.hrs > 0);
  });
};

export const parseDieselConsumptions = (values: string[][]): DieselConsumption[] => {
  const { headers, rows: rawRows } = getHeaderAndDataRows(values);
  if (headers.length === 0) return [];

  const rows = rawRows.filter(row => {
    if (!row || row.length === 0) return false;
    if (isSummaryRow(row)) return false;
    return row.some(cell => cell !== undefined && cell !== null && String(cell).trim() !== '');
  });

  // Find standard columns
  const dateIdx = findColumnIndex(headers, ['date', 'tarikh', 'timestamp', 'selectdate', 'dt'], 2);
  const qtyIdx = findColumnIndex(headers, ['quantity', 'qty', 'liter', 'litre', 'matra', 'diesel'], 5);
  const hmrIdx = findColumnIndex(headers, ['hmr', 'initialreading', 'initial', 'start', 'startreading', 'hourmeter', 'hrs', 'hours'], 6);
  const kmrIdx = findColumnIndex(headers, ['kmr', 'km', 'kms', 'odometer', 'finalreading', 'final', 'end', 'endreading', 'kilometer'], 7);
  const typeIdx = findColumnIndex(headers, ['equipment type', 'equipmenttype', 'type', 'equiptype', 'shreni', 'machinetype'], 8);
  const timeIdx = findColumnIndex(headers, ['time', 'fuelingtime', 'samay', 'diesel fill up time', 'fill up time'], 3);
  const personIdx = findColumnIndex(headers, ['personname', 'person', 'officer', 'staff', 'naam', 'fueledby', 'fueled by', 'operator', 'person i'], 4);
  const ownerIdx = findColumnIndex(headers, ['ownername', 'owner', 'malik', 'owners', 'ownership'], 19);
  const remarksIdx = findColumnIndex(headers, ['remark', 'remarks', 'note'], -1);

  // Find equipment-specific columns (handling Form's separate column per type layout)
  const eqCols = [
    { type: 'Excavator', idx: findColumnIndex(headers, ['excavator', 'shovel', 'poclain'], -1) },
    { type: 'Dozer', idx: findColumnIndex(headers, ['dozer', 'bull dozer'], -1) },
    { type: 'Grader', idx: findColumnIndex(headers, ['grader', 'motor grader'], -1) },
    { type: 'JCB & Loader', idx: findColumnIndex(headers, ['jcb & loader', 'jcb and loader', 'jcb & loaders', 'jcb', 'loader', 'wheel loader'], -1) },
    { type: 'Drill Machine', idx: findColumnIndex(headers, ['drill machine', 'drill', 'compressor'], -1) },
    { type: 'Water Tanker', idx: findColumnIndex(headers, ['water tanker', 'sprinkler'], -1) },
    { type: 'Diesel Tanker', idx: findColumnIndex(headers, ['diesel tanker', 'diesel bowser', 'bowser'], -1) },
    { type: 'Lmv & Utilities', idx: findColumnIndex(headers, ['lmv & utilities', 'lmv & utility', 'lmv utilities', 'lmv', 'utilities', 'utility'], -1) },
    { type: 'Other', idx: findColumnIndex(headers, ['other', 'others', 'misc'], -1) },
    { type: 'Tipper', idx: findColumnIndex(headers, ['tipper', 'dumper', 'hyva'], -1) },
  ].filter(c => c.idx !== -1);

  return rows.map((row, rIdx) => {
    const rawDate = row[dateIdx] !== undefined ? String(row[dateIdx]).trim() : '';
    const rawQty = row[qtyIdx] !== undefined ? String(row[qtyIdx]).trim() : '';
    const rawHmr = row[hmrIdx] !== undefined ? String(row[hmrIdx]).trim() : '';
    const rawKmr = row[kmrIdx] !== undefined ? String(row[kmrIdx]).trim() : '';
    const rawType = row[typeIdx] !== undefined ? String(row[typeIdx]).trim() : '';
    const rawTime = row[timeIdx] !== undefined ? String(row[timeIdx]).trim() : '';
    const rawPerson = row[personIdx] !== undefined ? String(row[personIdx]).trim() : '';
    const rawOwner = ownerIdx !== -1 && row[ownerIdx] !== undefined ? String(row[ownerIdx]).trim() : '';
    const rawRemarks = remarksIdx !== -1 && row[remarksIdx] !== undefined ? String(row[remarksIdx]).trim() : '';

    // Find the equipment ID from equipment-specific columns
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

    // Fallback: use generic equipmentNo column
    if (!equipmentNo) {
      const fallbackIdx = findColumnIndex(headers, ['equipmentno', 'gadino', 'machineno', 'no', 'gadi', 'vehicle', 'vehicleno', 'machine', 'equipment', 'dumper', 'tipper', 'machinename', 'gadinumber'], -1);
      if (fallbackIdx !== -1 && row[fallbackIdx] !== undefined) {
        equipmentNo = String(row[fallbackIdx]).trim();
      }
    }

    // Determine finalized type
    let finalType = inferredType || rawType || '';
    if (!finalType) {
      const lowerNo = (equipmentNo || '').toLowerCase();
      if (lowerNo.includes('dr-') || lowerNo.includes('dm-') || lowerNo.startsWith('dm') || lowerNo.includes('drill') || lowerNo.includes('compressor')) {
        finalType = 'Drill Machine';
      } else if (lowerNo.includes('exc') || lowerNo.includes('sany') || lowerNo.includes('kob') || lowerNo.includes('zaxis') || lowerNo.includes('volvo') || lowerNo.includes('poclain')) {
        finalType = 'Excavator';
      } else if (lowerNo.includes('doz') || lowerNo.includes('dz-') || lowerNo.includes('sem')) {
        finalType = 'Dozer';
      } else if (lowerNo.includes('jcb') || lowerNo.includes('loader') || lowerNo.includes('backhoe') || lowerNo.includes('wl-') || lowerNo.includes('ld-')) {
        finalType = 'JCB & Loader';
      } else if (lowerNo.includes('gr-') || lowerNo.includes('mg-') || lowerNo.includes('grader') || lowerNo.includes('motor grader')) {
        finalType = 'Grader';
      } else if (lowerNo.includes('water') || lowerNo.includes('wt-')) {
        finalType = 'Water Tanker';
      } else if (lowerNo.includes('diesel tanker') || lowerNo.includes('dt-') || lowerNo.includes('db-') || lowerNo.includes('bowser')) {
        finalType = 'Diesel Tanker';
      } else if (lowerNo.includes('lmv') || lowerNo.includes('9699') || lowerNo.includes('499') || lowerNo.includes('bolero') || lowerNo.includes('camper') || lowerNo.includes('scorpio')) {
        finalType = 'Lmv & Utilities';
      } else if (lowerNo.startsWith('door-') || lowerNo.startsWith('tp-') || lowerNo.startsWith('dp-') || lowerNo.startsWith('dmp') || lowerNo.includes('tipper') || lowerNo.includes('hyva') || lowerNo.includes('dumper')) {
        finalType = 'Tipper';
      } else {
        finalType = 'Other';
      }
    }

    const item: DieselConsumption = {
      id: `gs-dc-${rIdx}`,
      date: normalizeDateToYYYYMMDD(rawDate),
      equipmentNo: equipmentNo || 'Unspecified Gadi',
      quantity: parseFloat(rawQty.replace(/,/g, '')) || 0,
      hmr: parseFloat(rawHmr.replace(/,/g, '')) || 0,
      kmr: parseFloat(rawKmr.replace(/,/g, '')) || 0,
      equipmentType: finalType,
      time: rawTime,
      personName: rawPerson,
      ownerName: rawOwner,
      remarks: rawRemarks,
      initialReading: 0,
      finalReading: 0,
      person: rawPerson,
    };

    // If hour-meter type and hmr is 0 but kmr is > 0, swap
    const hourMeterTypes = ['Excavator', 'Dozer', 'Grader', 'Loader', 'JCB & Loader', 'Drill Machine', 'Diesel Bowser'];
    const isHourType = hourMeterTypes.some(t => finalType.toLowerCase().includes(t.toLowerCase()));

    if (isHourType) {
      if ((item.hmr === 0 || !item.hmr) && item.kmr > 0) {
        item.hmr = item.kmr;
        item.kmr = 0;
      }
    }

    // Tipper HMR (Engine Hours) and KMR (Kilometers) handling ONLY for actual Tippers
    const isTipper = (finalType || '').toLowerCase().includes('tipper') ||
                     (((equipmentNo || '').toLowerCase().includes('tipper') ||
                       (equipmentNo || '').toLowerCase().includes('hyva') ||
                       (equipmentNo || '').toLowerCase().includes('dumper')) &&
                      !isHourType);

    if (isTipper) {
      if (item.hmr > item.kmr && item.kmr > 0) {
        const temp = item.kmr;
        item.kmr = item.hmr;
        item.hmr = temp;
      }
      item.initialReading = item.kmr || 0;
      item.finalReading = item.kmr || 0;
    } else if (isHourType) {
      item.initialReading = item.hmr || 0;
      item.finalReading = item.hmr || 0;
    } else {
      item.initialReading = item.kmr || item.hmr || 0;
      item.finalReading = item.kmr || item.hmr || 0;
    }

    return item;
  }).filter(item => {
    return item.date && item.quantity > 0;
  });
};

export const parseCoalProduction = (values: string[][]): CoalProduction[] => {
  return parseSheetData<CoalProduction>(values, [
    { key: 'date', keywords: ['date', 'tarikh', 'timestamp', 'selectdate', 'dt'], defaultIdx: 0, parser: val => normalizeDateToYYYYMMDD(val) },
    { key: 'doorNo', keywords: ['door', 'doorno', 'tipper', 'tipperno', 'dumper', 'dumperno', 'gadi', 'gadino', 'selecttipper'], defaultIdx: 1, parser: val => val || 'Unspecified Tipper' },
    { key: 'trip1st', keywords: ['trip1st', '1stshift_trips', 'shift1_trips', 't1', 'trip(1stshift)', 'trip(1stsh', '1stshifttrips', '1stshift', 'shift1', 'trip1', 'firsttrip', 'firstshifttrip', '1stshifttrip'], defaultIdx: 2, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'trip2nd', keywords: ['trip2nd', '2ndshift_trips', 'shift2_trips', 't2', 'trip(2ndshift)', 'trip(2nds', '2ndshifttrips', '2ndshift', 'shift2', 'trip2', 'secondtrip', 'secondshifttrip', '2ndshifttrip'], defaultIdx: 3, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'trip3rd', keywords: ['trip3rd', '3rdshift_trips', 'shift3_trips', 't3', 'trip(3rdshift)', 'trip(3rds', '3rdshifttrips', '3rdshift', 'shift3', 'trip3', 'thirdtrip', 'thirdshifttrip', '3rdshifttrip'], defaultIdx: 4, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'tones1st', keywords: ['tones1st', '1stshift_tonnes', 'shift1_tonnes', 'to1', 'tones(1stshift)', '1stshifttonnes', '1stshifttones', '1sttonnes', '1sttones', 'qty1st', 'quantity1st', '1stshiftqty', 'firstshifttonnes', '1stshiftton'], defaultIdx: 5, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'tones2nd', keywords: ['tones2nd', '2ndshift_tonnes', 'shift2_tonnes', 'to2', 'tones(2ndsh', '2ndshifttonnes', '2ndshifttones', '2ndtonnes', '2ndtones', 'qty2nd', 'quantity2nd', '2ndshiftqty', 'secondshifttonnes', '2ndshiftton'], defaultIdx: 6, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'tones3rd', keywords: ['tones3rd', '3rdshift_tonnes', 'shift3_tonnes', 'to3', 'tones(3rdsh', '3rdshifttonnes', '3rdshifttones', '3rdtonnes', '3rdtones', 'qty3rd', 'quantity3rd', '3rdshiftqty', 'thirdshifttonnes', '3rdshiftton'], defaultIdx: 7, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'tripCount', keywords: ['tripcount', 'trips', 'tot_trips', 'total_trips', 'total', 'total_trip', 'totaltrip', 'totaltrips'], defaultIdx: 8, parser: val => parseInt(val.replace(/,/g, '')) || 0, excludeSubstrings: ['1st', '2nd', '3rd', 'first', 'second', 'third'] },
    { key: 'quantity', keywords: ['quantity', 'tonnes', 'qty', 'total_tonnes', 't. tones', 'totaltonnes', 'totaltones', 'totalquantity', 'totalqty', 'tones'], defaultIdx: 9, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['1st', '2nd', '3rd', 'first', 'second', 'third'] },
    { key: 'remarks', keywords: ['remark', 'remarks', 'note', 'details'], defaultIdx: 10, parser: val => val || '' },
  ]).map(item => {
    if (item.tripCount === 0) {
      item.tripCount = (item.trip1st || 0) + (item.trip2nd || 0) + (item.trip3rd || 0);
    }
    if (item.quantity === 0) {
      item.quantity = (item.tones1st || 0) + (item.tones2nd || 0) + (item.tones3rd || 0);
    }
    return item;
  }).filter(item => {
    return item.date && (item.tripCount > 0 || item.quantity > 0);
  });
};

export const parseOverburdenRemovals = (values: string[][]): OverburdenRemoval[] => {
  return parseSheetData<OverburdenRemoval>(values, [
    { key: 'date', keywords: ['date', 'tarikh', 'timestamp', 'selectdate', 'dt'], defaultIdx: 0, parser: val => normalizeDateToYYYYMMDD(val) },
    { key: 'doorNo', keywords: ['door', 'doorno', 'tipper', 'tipperno', 'dumper', 'dumperno', 'gadi', 'gadino', 'selecttipper'], defaultIdx: 1, parser: val => val || 'Unspecified Tipper' },
    { key: 'trip1st', keywords: ['trip1st', 'shift1_trips', '1st_trips', 'trip (1st shift)', 'trip', '1stshifttrip', '1sttrip', 'shift1', 'trip1', 'firsttrip', 'firstshifttrip'], defaultIdx: 2, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'trip2nd', keywords: ['trip2nd', 'shift2_trips', '2nd_trips', 'trip (2nd shift)', '2ndshifttrip', '2ndtrip', 'shift2', 'trip2', 'secondtrip', 'secondshifttrip'], defaultIdx: 3, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'trip3rd', keywords: ['trip3rd', 'shift3_trips', '3rd_trips', 'trip (3rd shift)', '3rdshifttrip', '3rdtrip', 'shift3', 'trip3', 'thirdtrip', 'thirdshifttrip'], defaultIdx: 4, parser: val => parseFloat(val.replace(/,/g, '')) || 0 },
    { key: 'tripCount', keywords: ['tripcount', 'trips', 'total_trips', 'total', 'total_trip', 'totaltrip', 'totaltrips'], defaultIdx: 5, parser: val => parseInt(val.replace(/,/g, '')) || 0, excludeSubstrings: ['1st', '2nd', '3rd', 'first', 'second', 'third'] },
    { key: 'name', keywords: ['name', 'operator', 'driver', 'staff', 'supervisor', 'incharge'], defaultIdx: 6, parser: val => val || 'Unknown' },
    { key: 'remarks', keywords: ['remark', 'remarks', 'note', 'details'], defaultIdx: 7, parser: val => val || '' },
  ]).map(item => {
    if (item.tripCount === 0) {
      item.tripCount = (item.trip1st || 0) + (item.trip2nd || 0) + (item.trip3rd || 0);
    }
    return item;
  }).filter(item => {
    return item.date && item.tripCount > 0;
  });
};

export const parseProductionTrips = (values: string[][]): ProductionTrip[] => {
  return parseSheetData<ProductionTrip>(values, [
    { key: 'date', keywords: ['date', 'tarikh', 'timestamp', 'selectdate', 'dt'], defaultIdx: 2, parser: val => normalizeDateToYYYYMMDD(val) },
    { key: 'shift', keywords: ['shift', 'time', 'selectshift', 'shifttype', 'sh'], defaultIdx: 3, parser: val => val || '1st Shift' },
    { key: 'hardTrip', keywords: ['hard', 'hardtrip', 'ob_hard', 'obhard', 'hard ob', 'hardob'], defaultIdx: 4, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['total', 'coal', 'sum'] },
    { key: 'softTrip', keywords: ['soft', 'softtrip', 'ob_soft', 'obsoft', 'soft ob', 'softob'], defaultIdx: 5, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['total', 'coal', 'sum'] },
    { key: 'rhTrip', keywords: ['rh', 'rhtrip', 'ob_rh', 'obrh', 'rh ob', 'rhob'], defaultIdx: 6, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['total', 'coal', 'sum'] },
    { key: 'nallahTrip', keywords: ['nallah', 'nallahtrip', 'ob_nallah', 'obnallah', 'nallah ob', 'nallahob'], defaultIdx: 7, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['total', 'coal', 'sum'] },
    { key: 'totalOB', keywords: ['totalob', 'total ob', 'ob_trips', 'ob_total', 'obtrips', 'obtotal', 'totalobtrips'], defaultIdx: 8, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['coal', 'tones', 'tonnes'] },
    { key: 'coalTrip', keywords: ['coaltrip', 'coal', 'coal_trips', 'coaltrips', 'coal trip'], defaultIdx: 9, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['ob', 'hard', 'soft', 'rh', 'nallah', 'total ob'] },
    { key: 'tonesCoal', keywords: ['tonescoal', 'coal_tonnes', 'tonnes', 'tones', 'coal tonnes', 'coal tones', 'qty', 'quantity'], defaultIdx: 10, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: ['ob', 'hard', 'soft', 'rh', 'nallah', 'total ob'] },
    { key: 'obCoal', keywords: ['obcoal', 'totalobcoal', 'totalob+coal', 'ob+coal', 'ob coal', 'total ob + coal', 'total ob+coal', 'total_trips', 'ob_coal'], defaultIdx: 11, parser: val => parseFloat(val.replace(/,/g, '')) || 0, excludeSubstrings: [] },
    { key: 'name', keywords: ['name', 'operator', 'driver', 'staff', 'supervisor', 'incharge'], defaultIdx: 12, parser: val => val || 'Unknown' },
    { key: 'remarks', keywords: ['remark', 'remarks', 'note', 'details'], defaultIdx: 13, parser: val => val || '' },
  ]).map(item => {
    if (item.totalOB === 0) {
      item.totalOB = (item.hardTrip || 0) + (item.softTrip || 0) + (item.rhTrip || 0) + (item.nallahTrip || 0);
    }
    if (item.obCoal === 0) {
      item.obCoal = item.totalOB + (item.coalTrip || 0);
    }
    return item;
  }).filter(item => {
    return item.date && (item.totalOB > 0 || item.coalTrip > 0 || item.tonesCoal > 0);
  });
};

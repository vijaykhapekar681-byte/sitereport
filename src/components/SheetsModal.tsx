import React, { useState, useEffect } from 'react';
import {
  X,
  FileSpreadsheet,
  Key,
  HelpCircle,
  CheckCircle,
  AlertCircle,
  Copy,
  ExternalLink,
  BookOpen,
  Send,
} from 'lucide-react';
import { extractSpreadsheetId } from '../utils/sheets';

const DEFAULT_API_KEY = 'AIzaSyCrGR8ICFev5u6aD5NecjOMG7vqmfrsjw4';

interface SheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnect: (apiKey: string, spreadsheetId: string, scriptUrl?: string) => Promise<boolean>;
  onDisconnect: () => void;
  currentApiKey: string;
  currentSpreadsheetId: string;
  currentScriptUrl: string;
  isConnected: boolean;
  localEntriesCount?: number;
  onUploadLocalEntries?: () => Promise<void>;
  isUploadingLocal?: boolean;
  onClearLocalEntries?: () => void;
}

export default function SheetsModal({
  isOpen,
  onClose,
  onConnect,
  onDisconnect,
  currentApiKey,
  currentSpreadsheetId,
  currentScriptUrl,
  isConnected,
  localEntriesCount = 0,
  onUploadLocalEntries,
  isUploadingLocal = false,
  onClearLocalEntries,
}: SheetsModalProps) {
  const [apiKey, setApiKey] = useState(currentApiKey || DEFAULT_API_KEY);
  const [spreadsheetId, setSpreadsheetId] = useState(currentSpreadsheetId || '');
  const [scriptUrl, setScriptUrl] = useState(currentScriptUrl || '');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState(false);
  const [activeGuide, setActiveGuide] = useState<'hinglish' | 'english'>('hinglish');
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    setApiKey(currentApiKey || (currentSpreadsheetId ? currentApiKey : DEFAULT_API_KEY));
    setSpreadsheetId(currentSpreadsheetId || '');
    setScriptUrl(currentScriptUrl || '');
    setErrorMsg('');
    setSuccess(false);
  }, [isOpen, currentApiKey, currentSpreadsheetId, currentScriptUrl]);

  const appsScriptCode = `function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetNames = ss.getSheets().map(function(s) { return s.getName(); });
  
  // Return all sheet contents if requested, or if action is 'read'
  var target = (e && e.parameter && e.parameter.sheet) ? e.parameter.sheet : null;
  if (target) {
    var sh = ss.getSheetByName(target);
    var values = sh ? sh.getDataRange().getValues() : [];
    return ContentService.createTextOutput(JSON.stringify({
      status: 'success',
      sheet: target,
      values: values
    })).setMimeType(ContentService.MimeType.JSON);
  }

  // Also include full snapshot of sheets data for instant 100% reliable zero-API-key sync
  var allData = {};
  var sheets = ss.getSheets();
  var tz = ss.getSpreadsheetTimeZone() || "Asia/Kolkata";
  for (var i = 0; i < sheets.length; i++) {
    var sName = sheets[i].getName();
    var rawValues = sheets[i].getDataRange().getValues();
    allData[sName] = rawValues.map(function(row) {
      return row.map(function(cell) {
        if (cell instanceof Date) {
          return Utilities.formatDate(cell, tz, "yyyy-MM-dd");
        }
        return cell;
      });
    });
  }

  return ContentService.createTextOutput(JSON.stringify({
    status: 'success',
    title: ss.getName(),
    sheets: sheetNames,
    data: allData
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var params = JSON.parse(e.postData.contents);
  var target = (params.sheetName || '').toString().trim();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // Smart Sheet Tab Matcher (finds tab even if named "Reading" vs "Equipment Reading", etc.)
  var getSheet = function(category) {
    var direct = ss.getSheetByName(category);
    if (direct) return direct;
    
    var allSheets = ss.getSheets();
    var normTarget = category.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (var i = 0; i < allSheets.length; i++) {
      var sName = allSheets[i].getName().toLowerCase().replace(/[^a-z0-9]/g, '');
      if (sName === normTarget) return allSheets[i];
    }
    
    var candidateKeywords = [];
    if (normTarget.indexOf('reading') !== -1) candidateKeywords = ['reading', 'equipmentreading', 'readings'];
    else if (normTarget.indexOf('dieselconsume') !== -1 || normTarget.indexOf('dieselconsumption') !== -1 || normTarget.indexOf('consume') !== -1) candidateKeywords = ['dieselconsume', 'dieselconsumption', 'consume', 'consumption', 'hsd'];
    else if (normTarget.indexOf('purchase') !== -1) candidateKeywords = ['purchase', 'dieselpurchase', 'hsdpurchase'];
    else if (normTarget.indexOf('coal') !== -1) candidateKeywords = ['coal', 'coalproduction'];
    else if (normTarget.indexOf('ob') !== -1) candidateKeywords = ['ob', 'overburden'];
    else if (normTarget.indexOf('trip') !== -1 || normTarget.indexOf('production') !== -1) candidateKeywords = ['tripproduction', 'tripandproduction', 'productiontrip', 'trips', 'production'];

    for (var k = 0; k < candidateKeywords.length; k++) {
      for (var s = 0; s < allSheets.length; s++) {
        var sName = allSheets[s].getName().toLowerCase().replace(/[^a-z0-9]/g, '');
        if (sName === candidateKeywords[k] || sName.indexOf(candidateKeywords[k]) !== -1) {
          if (sName.indexOf('chart') === -1 && sName.indexOf('factor') === -1 && sName.indexOf('costing') === -1 && sName.indexOf('dpr') === -1) {
            return allSheets[s];
          }
        }
      }
    }
    return ss.getSheetByName(category);
  };

  var sheet = getSheet(target);
  if (!sheet) {
    return ContentService.createTextOutput(JSON.stringify({status: 'error', message: 'Sheet tab not found: ' + target}))
                         .setMimeType(ContentService.MimeType.JSON);
  }
  
  var data = params.data || {};
  var lastCol = sheet.getLastColumn() || 1;
  var headersRange = sheet.getRange(1, 1, 1, lastCol);
  var headers = headersRange.getValues()[0].map(function(h) {
    return h ? h.toString().toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  });
  
  var normalize = function(str) {
    return str ? str.toString().toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  };
  
  var findColIdx = function(keywords) {
    for (var i = 0; i < keywords.length; i++) {
      var kw = normalize(keywords[i]);
      for (var j = 0; j < headers.length; j++) {
        if (headers[j] === kw) return j;
      }
    }
    for (var i = 0; i < keywords.length; i++) {
      var kw = normalize(keywords[i]);
      for (var j = 0; j < headers.length; j++) {
        if (headers[j].indexOf(kw) !== -1) return j;
      }
    }
    return -1;
  };
  
  var row = new Array(lastCol);
  for (var i = 0; i < lastCol; i++) {
    row[i] = '';
  }
  
  var normSheetName = sheet.getName().toLowerCase().replace(/[^a-z0-9]/g, '');
  
  if (normSheetName.indexOf('reading') !== -1) {
    var dateIdx = findColIdx(['date', 'tarikh']);
    var eqTypeIdx = findColIdx(['equipmenttype', 'type', 'equiptype', 'shreni']);
    var odoIdx = findColIdx(['kmsreading', 'odometer', 'kms', 'km', 'kilometer']);
    var hrIdx = findColIdx(['hrsreading', 'hourmeter', 'hrs', 'hours', 'hmr']);
    var opIdx = findColIdx(['operatorname', 'operator', 'name', 'driver', 'chalak']);
    var remIdx = findColIdx(['remark', 'remarks', 'note']);

    if (dateIdx !== -1) row[dateIdx] = data.date || '';
    if (eqTypeIdx !== -1) row[eqTypeIdx] = data.type || '';
    if (opIdx !== -1) row[opIdx] = data.operatorName || data.name || '';
    if (remIdx !== -1) row[remIdx] = data.remarks || '';
    if (odoIdx !== -1) row[odoIdx] = data.kms || data.odometer || 0;
    if (hrIdx !== -1) row[hrIdx] = data.hrs || data.hours || 0;

    // Put equipment number into its specific category column if present
    var typeLower = (data.type || '').toLowerCase();
    var eqNo = data.equipmentNo || '';
    var placedInSpecificCol = false;
    
    if (typeLower.indexOf('tipper') !== -1 || eqNo.toLowerCase().indexOf('door-') !== -1) {
      var col = findColIdx(['tipper', 'dumper', 'hyva']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('excavator') !== -1) {
      var col = findColIdx(['excavator', 'shovel', 'poclain']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('dozer') !== -1) {
      var col = findColIdx(['dozer', 'bulldozer']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('grader') !== -1) {
      var col = findColIdx(['grader', 'motorgrader']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('loader') !== -1 || typeLower.indexOf('jcb') !== -1) {
      var col = findColIdx(['jcbloader', 'loader', 'jcb']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('drill') !== -1) {
      var col = findColIdx(['drillmachine', 'drill', 'compressor']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    }
    
    if (!placedInSpecificCol) {
      var fallbackEq = findColIdx(['equipmentno', 'equipment', 'gadi', 'machineno', 'no']);
      if (fallbackEq !== -1 && !row[fallbackEq]) row[fallbackEq] = eqNo;
    }
  } else if (normSheetName.indexOf('consume') !== -1 || normSheetName.indexOf('consumption') !== -1 || normSheetName.indexOf('diesel') !== -1 && normSheetName.indexOf('purchase') === -1) {
    var dateIdx = findColIdx(['date', 'tarikh']);
    var timeIdx = findColIdx(['time', 'fuelingtime', 'samay', 'dieselfilluptime']);
    var qtyIdx = findColIdx(['dieselqty', 'quantity', 'qty', 'liter', 'litre']);
    var hmrIdx = findColIdx(['hmrhourreading', 'hmr', 'initialreading', 'hourmeter', 'hrs']);
    var kmrIdx = findColIdx(['kmrkilometer', 'kmr', 'finalreading', 'odometer', 'kms', 'km']);
    var eqTypeIdx = findColIdx(['equipmenttype', 'type', 'equiptype', 'shreni']);
    var persIdx = findColIdx(['personname', 'person', 'officer', 'staff', 'naam', 'fueledby']);
    var ownIdx = findColIdx(['owners', 'ownername', 'owner', 'malik']);
    var remIdx = findColIdx(['remark', 'remarks', 'note']);
    
    if (dateIdx !== -1) row[dateIdx] = data.date || '';
    if (timeIdx !== -1) row[timeIdx] = data.time || '';
    if (qtyIdx !== -1) row[qtyIdx] = data.quantity || 0;
    if (hmrIdx !== -1) row[hmrIdx] = data.hmr || 0;
    if (kmrIdx !== -1) row[kmrIdx] = data.kmr || 0;
    if (eqTypeIdx !== -1) row[eqTypeIdx] = data.equipmentType || '';
    if (persIdx !== -1) row[persIdx] = data.personName || data.person || '';
    if (ownIdx !== -1) row[ownIdx] = data.ownerName || '';
    if (remIdx !== -1) row[remIdx] = data.remarks || '';
    
    var typeLower = (data.equipmentType || '').toLowerCase();
    var eqNo = data.equipmentNo || '';
    var placedInSpecificCol = false;
    
    if (typeLower.indexOf('tipper') !== -1 || eqNo.toLowerCase().indexOf('door-') !== -1) {
      var col = findColIdx(['tipper', 'dumper', 'hyva']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('excavator') !== -1) {
      var col = findColIdx(['excavator', 'shovel', 'poclain']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('dozer') !== -1) {
      var col = findColIdx(['dozer']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('grader') !== -1) {
      var col = findColIdx(['grader']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('loader') !== -1 || typeLower.indexOf('jcb') !== -1) {
      var col = findColIdx(['jcbloader', 'loader', 'jcb']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('drill') !== -1) {
      var col = findColIdx(['drillmachine', 'drill']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('tanker') !== -1 && typeLower.indexOf('diesel') !== -1) {
      var col = findColIdx(['dieseltanker', 'bowser']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('water') !== -1) {
      var col = findColIdx(['watertanker']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else if (typeLower.indexOf('lmv') !== -1 || typeLower.indexOf('utility') !== -1) {
      var col = findColIdx(['lmvutilities', 'lmv']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    } else {
      var col = findColIdx(['other', 'others']);
      if (col !== -1) { row[col] = eqNo; placedInSpecificCol = true; }
    }
    
    if (!placedInSpecificCol) {
      var fallbackEq = findColIdx(['equipmentno', 'equipment', 'gadi', 'machineno']);
      if (fallbackEq !== -1 && !row[fallbackEq]) row[fallbackEq] = eqNo;
    }
  } else if (normSheetName.indexOf('purchase') !== -1) {
    var dateIdx = findColIdx(['date', 'tarikh']);
    var vendIdx = findColIdx(['vendor', 'supplier', 'seller']);
    var qtyIdx = findColIdx(['quantity', 'qty', 'liter', 'litre']);
    var rateIdx = findColIdx(['rate', 'price', 'dar', 'bhav']);
    var totIdx = findColIdx(['totalamount', 'total']);
    var slipIdx = findColIdx(['slipnumber', 'slip']);
    var vehIdx = findColIdx(['vehicleno', 'vehicle']);
    var remIdx = findColIdx(['remark', 'remarks', 'note']);
    
    if (dateIdx !== -1) row[dateIdx] = data.date || '';
    if (vendIdx !== -1) row[vendIdx] = data.vendor || '';
    if (qtyIdx !== -1) row[qtyIdx] = data.quantity || 0;
    if (rateIdx !== -1) row[rateIdx] = data.rate || 0;
    if (totIdx !== -1) row[totIdx] = data.totalAmount || (data.quantity * data.rate) || 0;
    if (slipIdx !== -1) row[slipIdx] = data.slipNumber || '';
    if (vehIdx !== -1) row[vehIdx] = data.vehicleNo || '';
    if (remIdx !== -1) row[remIdx] = data.remarks || '';
  } else if (normSheetName.indexOf('coal') !== -1) {
    var dateIdx = findColIdx(['date', 'tarikh']);
    var doorIdx = findColIdx(['tipperno', 'tipper', 'doorno', 'door', 'dumper']);
    var t1Idx = findColIdx(['1stshifttrips', 'trip1st', 'shift1_trips']);
    var t2Idx = findColIdx(['2ndshifttrips', 'trip2nd', 'shift2_trips']);
    var t3Idx = findColIdx(['3rdshifttrips', 'trip3rd', 'shift3_trips']);
    var n1Idx = findColIdx(['1stshifttonnes', 'tones1st']);
    var n2Idx = findColIdx(['2ndshifttonnes', 'tones2nd']);
    var n3Idx = findColIdx(['3rdshifttonnes', 'tones3rd']);
    var ttIdx = findColIdx(['totaltrips', 'tripcount']);
    var tqIdx = findColIdx(['totaltonnes', 'quantity']);
    var remIdx = findColIdx(['remark', 'remarks', 'note']);
    
    if (dateIdx !== -1) row[dateIdx] = data.date || '';
    if (doorIdx !== -1) row[doorIdx] = data.doorNo || '';
    if (t1Idx !== -1) row[t1Idx] = data.trip1st || 0;
    if (t2Idx !== -1) row[t2Idx] = data.trip2nd || 0;
    if (t3Idx !== -1) row[t3Idx] = data.trip3rd || 0;
    if (n1Idx !== -1) row[n1Idx] = data.tones1st || 0;
    if (n2Idx !== -1) row[n2Idx] = data.tones2nd || 0;
    if (n3Idx !== -1) row[n3Idx] = data.tones3rd || 0;
    if (ttIdx !== -1) row[ttIdx] = data.tripCount || 0;
    if (tqIdx !== -1) row[tqIdx] = data.quantity || 0;
    if (remIdx !== -1) row[remIdx] = data.remarks || '';
  } else if (normSheetName.indexOf('ob') !== -1) {
    var dateIdx = findColIdx(['date', 'tarikh']);
    var doorIdx = findColIdx(['tipperno', 'tipper', 'doorno', 'door', 'dumper']);
    var t1Idx = findColIdx(['1stshifttrips', 'trip1st', 'shift1_trips']);
    var t2Idx = findColIdx(['2ndshifttrips', 'trip2nd', 'shift2_trips']);
    var t3Idx = findColIdx(['3rdshifttrips', 'trip3rd', 'shift3_trips']);
    var ttIdx = findColIdx(['totaltrips', 'tripcount']);
    var stfIdx = findColIdx(['staffname', 'name', 'operator']);
    var remIdx = findColIdx(['remark', 'remarks', 'note']);
    
    if (dateIdx !== -1) row[dateIdx] = data.date || '';
    if (doorIdx !== -1) row[doorIdx] = data.doorNo || '';
    if (t1Idx !== -1) row[t1Idx] = data.trip1st || 0;
    if (t2Idx !== -1) row[t2Idx] = data.trip2nd || 0;
    if (t3Idx !== -1) row[t3Idx] = data.trip3rd || 0;
    if (ttIdx !== -1) row[ttIdx] = data.tripCount || 0;
    if (stfIdx !== -1) row[stfIdx] = data.name || '';
    if (remIdx !== -1) row[remIdx] = data.remarks || '';
  } else {
    // Production & Trip or other register
    var dateIdx = findColIdx(['date', 'tarikh']);
    var shfIdx = findColIdx(['shift']);
    var hardIdx = findColIdx(['hardobtrips', 'hardtrip', 'ob_hard']);
    var softIdx = findColIdx(['softobtrips', 'softtrip', 'ob_soft']);
    var rhIdx = findColIdx(['rhobtrips', 'rhtrip']);
    var nalIdx = findColIdx(['nallahobtrips', 'nallahtrip']);
    var tobIdx = findColIdx(['totalobtrips', 'totalob']);
    var ctpIdx = findColIdx(['coaltrips', 'coaltrip']);
    var tclIdx = findColIdx(['coaltonnes', 'tonescoal']);
    var tbcIdx = findColIdx(['totalobcoaltrips', 'obcoal']);
    var stfIdx = findColIdx(['staffname', 'name']);
    var remIdx = findColIdx(['remark', 'remarks', 'note']);
    
    if (dateIdx !== -1) row[dateIdx] = data.date || '';
    if (shfIdx !== -1) row[shfIdx] = data.shift || '';
    if (hardIdx !== -1) row[hardIdx] = data.hardTrip || 0;
    if (softIdx !== -1) row[softIdx] = data.softTrip || 0;
    if (rhIdx !== -1) row[rhIdx] = data.rhTrip || 0;
    if (nalIdx !== -1) row[nalIdx] = data.nallahTrip || 0;
    if (tobIdx !== -1) row[tobIdx] = data.totalOB || 0;
    if (ctpIdx !== -1) row[ctpIdx] = data.coalTrip || 0;
    if (tclIdx !== -1) row[tclIdx] = data.tonesCoal || 0;
    if (tbcIdx !== -1) row[tbcIdx] = data.obCoal || 0;
    if (stfIdx !== -1) row[stfIdx] = data.name || '';
    if (remIdx !== -1) row[remIdx] = data.remarks || '';
  }
  
  sheet.appendRow(row);
  return ContentService.createTextOutput(JSON.stringify({status: 'success'}))
                       .setMimeType(ContentService.MimeType.JSON);
}`;

  const copyScriptToClipboard = () => {
    navigator.clipboard.writeText(appsScriptCode);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  if (!isOpen) return null;

  const handleClearFields = () => {
    setSpreadsheetId('');
    setScriptUrl('');
    setApiKey(DEFAULT_API_KEY);
    setErrorMsg('');
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    let rawSheet = (spreadsheetId || '').trim();
    let rawScript = (scriptUrl || '').trim();

    // Auto-swap if user pasted Apps Script URL in spreadsheet ID field
    if (rawSheet.includes('script.google.com') && !rawScript) {
      rawScript = rawSheet;
      rawSheet = '';
    }

    const cleanId = extractSpreadsheetId(rawSheet);
    const cleanScript = rawScript;

    if (!cleanId && !cleanScript) {
      setErrorMsg('Kripya valid Google Spreadsheet ID / Browser URL ya Apps Script Web App URL paste karein.');
      return;
    }

    const keyToUse = (apiKey && apiKey.trim()) ? apiKey.trim() : DEFAULT_API_KEY;

    setIsLoading(true);
    setErrorMsg('');
    setSuccess(false);

    try {
      const isOk = await onConnect(keyToUse, cleanId || '', cleanScript);
      if (isOk) {
        setSuccess(true);
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setErrorMsg('Google Sheet connect nahi ho saki.\n\nKripya sunishchit karein:\n1. Spreadsheet ID sahi hai aur Google Sheet "Anyone with the link can view" par shared hai.\n2. Agar Apps Script Web App banaya hai, toh Deploy karte samay "Who has access" ko "Anyone" par rakhein.\n3. Sheet ke tabs (jaise Reading, Diesel Consume, Purchase, Coal, OB, Trip & Production) check karein.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Connection failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = () => {
    onDisconnect();
    setApiKey(DEFAULT_API_KEY);
    setSpreadsheetId('');
    setScriptUrl('');
    setSuccess(false);
    setErrorMsg('');
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col animate-scale-up">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h3 className="font-sans font-bold text-lg text-slate-900">Connect Google Sheets</h3>
              <p className="text-xs text-slate-500">Sync all your coal mine registers and entries instantly.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form and Guide Split Layout */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-2">
          {/* Left Column: Form Settings */}
          <div className="p-8 border-b lg:border-b-0 lg:border-r border-slate-100 flex flex-col justify-between">
            <form onSubmit={handleConnect} className="space-y-6">
              {/* API Key */}
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Key className="w-3.5 h-3.5 text-slate-400" />
                  <span>Google Sheets API Key</span>
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  placeholder="Paste your Google API Key here..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-200"
                  disabled={isLoading}
                />
              </div>

              {/* Spreadsheet ID */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400" />
                    <span>Spreadsheet ID ya Google Sheet URL</span>
                  </label>
                  {(spreadsheetId || scriptUrl) && (
                    <button
                      type="button"
                      onClick={handleClearFields}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline"
                    >
                      Clear Form (खाली करें)
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={spreadsheetId}
                  onChange={e => setSpreadsheetId(e.target.value)}
                  placeholder="Paste Spreadsheet ID ya Browser URL..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-200 font-mono"
                  disabled={isLoading}
                />
                <p className="text-[10px] text-indigo-600 mt-1.5 flex items-center space-x-1">
                  <span>URL Format:</span>
                  <span className="font-mono bg-indigo-50 px-1 py-0.5 rounded text-slate-500">docs.google.com/spreadsheets/d/<b>YOUR_ID</b>/edit</span>
                </p>
              </div>

              {/* Apps Script Web App URL */}
              <div>
                <label className="block text-xs font-bold text-indigo-600 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Send className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Google Apps Script Web App URL (Optional - For Entry Saving)</span>
                </label>
                <input
                  type="text"
                  value={scriptUrl}
                  onChange={e => setScriptUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-4 py-2.5 rounded-xl border border-indigo-100 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-200 font-mono"
                  disabled={isLoading}
                />
                <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                  Is URL ko fill karne se app se ki gayi naye entries automatic aur permanent tarike se aapke Google Sheet mein save ho jayengi.
                </p>
              </div>

              {/* Status Section */}
              {errorMsg && (
                <div className="p-4 bg-rose-50 text-rose-700 text-xs font-semibold rounded-2xl border border-rose-100 flex items-start space-x-2.5">
                  <AlertCircle className="w-4.5 h-4.5 text-rose-500 shrink-0 mt-0.5" />
                  <p className="leading-normal">{errorMsg}</p>
                </div>
              )}

              {success && (
                <div className="p-4 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-2xl border border-emerald-100 flex items-center space-x-2.5">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Successfully connected! Fetching your live sheets data...</span>
                </div>
              )}

              {isConnected && !success && (
                <div className="space-y-4">
                  <div className="p-4 bg-emerald-50/50 text-emerald-700 text-xs font-semibold rounded-2xl border border-emerald-100/50 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>Google Sheets are connected & active!</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      className="text-xs text-rose-600 hover:text-rose-700 font-bold underline transition-colors font-sans"
                    >
                      Disconnect
                    </button>
                  </div>

                  {localEntriesCount > 0 && (
                    <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl flex flex-col space-y-3">
                      <div className="flex items-start space-x-2.5">
                        <AlertCircle className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-bold text-indigo-950">Pending App Entries ({localEntriesCount})</p>
                          <p className="text-[11px] text-indigo-700 leading-normal mt-0.5">
                            Aapne is app se entries ki hain jo abhi Google Sheet mein save nahi hui hain. Agar aapne Apps Script config kiya hai, toh aap unhe directly sheet mein upload kar sakte hain!
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        {scriptUrl ? (
                          <button
                            type="button"
                            disabled={isUploadingLocal}
                            onClick={onUploadLocalEntries}
                            className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-all flex items-center justify-center space-x-2 shadow-xs font-sans"
                          >
                            {isUploadingLocal ? 'Uploading...' : 'Save All Pending to Sheet'}
                          </button>
                        ) : (
                          <div className="flex-1 py-2 px-3 bg-indigo-50 border border-dashed border-indigo-200 rounded-lg text-[10px] text-indigo-700 font-semibold italic flex items-center justify-center text-center">
                            * Save Apps Script URL first to upload entries
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Kya aap sach mein saari pending local entries ko clear karna chahte hain?')) {
                              onClearLocalEntries?.();
                            }
                          }}
                          className="py-2 px-3 bg-white hover:bg-rose-50 hover:text-rose-600 border border-slate-200 text-slate-600 font-bold text-xs rounded-lg transition-all flex items-center justify-center font-sans shrink-0"
                        >
                          Clear Pending
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              {!isConnected ? (
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl transition-all duration-200 shadow-md shadow-emerald-100 flex items-center justify-center space-x-2 font-sans ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  {isLoading ? 'Verifying & Syncing...' : 'Link Google Sheets'}
                </button>
              ) : (
                <div className="flex space-x-3">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl transition-all duration-200 shadow-xs font-sans"
                  >
                    {isLoading ? 'Saving...' : 'Update Settings'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-xl transition-all duration-200 flex items-center justify-center font-sans"
                  >
                    Close
                  </button>
                </div>
              )}
            </form>

            <div className="mt-6 pt-6 border-t border-slate-100 text-center">
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest block">
                Security & Isolation
              </span>
              <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto">
                Keys are stored only in your browser's local storage and used directly to communicate with Google Sheets.
              </p>
            </div>
          </div>

          {/* Right Column: Step-by-Step Guide */}
          <div className="p-8 bg-slate-50/80 overflow-y-auto max-h-[60vh] lg:max-h-full">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <h4 className="font-bold font-sans text-slate-800 text-sm">How to Connect? Setup Guide</h4>
              </div>
              <div className="flex bg-slate-200 p-0.5 rounded-lg text-[10px] font-bold">
                <button
                  onClick={() => setActiveGuide('hinglish')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${activeGuide === 'hinglish' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500'}`}
                >
                  Hinglish / हिंदी
                </button>
                <button
                  onClick={() => setActiveGuide('english')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${activeGuide === 'english' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500'}`}
                >
                  English
                </button>
              </div>
            </div>

            {activeGuide === 'hinglish' ? (
              <div className="space-y-5 text-xs text-slate-600 leading-relaxed">
                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">1</span>
                    <span>Google Sheet ko setup karein</span>
                  </h5>
                  <p className="pl-6 text-slate-500">
                    Apne Google Drive mein ek Sheet banayein jismein yeh tabs bilkul isi spelling ke sath ho:
                  </p>
                  <div className="pl-6 mt-1.5 flex flex-wrap gap-1.5">
                    {['Diesel Purchase', 'Equipment Reading', 'Diesel Consumption', 'Coal', 'OB', 'Production & Trip'].map(t => (
                      <span key={t} className="bg-white px-2 py-0.5 rounded border border-slate-200 text-[10px] font-semibold text-slate-700">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">2</span>
                    <span>Spreadsheet ID nikalna</span>
                  </h5>
                  <p className="pl-6 text-slate-500">
                    Apni sheet ke browser link (URL) mein se ID copy karein. Link kuch aisa hota hai:
                  </p>
                  <div className="pl-6 mt-1.5 font-mono bg-white p-2 rounded border border-slate-200 text-[10px] break-all">
                    https://docs.google.com/spreadsheets/d/<span className="bg-indigo-50 font-bold text-indigo-600 px-0.5">1zXyW7_k-YOUR_SPREADSHEET_ID_HERE</span>/edit...
                  </div>
                </div>

                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">3</span>
                    <span>Google Sheets ko Share karein (Jaruri!)</span>
                  </h5>
                  <p className="pl-6 text-slate-500">
                    Sheet ke upar right side mein <b>Share</b> button dabayein, aur "General Access" mein Restricted ko badalkar <b>"Anyone with the link" (Koi bhi is link se dekh sakta hai)</b> kar de aur role ko <b>Viewer</b> rakhein.
                  </p>
                </div>

                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">4</span>
                    <span>API Key banana</span>
                  </h5>
                  <ul className="pl-6 list-disc space-y-1 text-slate-500">
                    <li>Google Cloud Console (<a href="https://console.cloud.google.com" target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline inline-flex items-center">console.cloud.google.com <ExternalLink className="w-3 h-3 ml-0.5" /></a>) par jayein.</li>
                    <li>Ek naya Project banayein, aur library mein <b>Google Sheets API</b> search karke use <b>Enable</b> karein.</li>
                    <li><b>Credentials</b> tab mein jayein, aur fir <b>+ Create Credentials &rarr; API Key</b> par click karein. Aapko ek naya key mil jayega.</li>
                  </ul>
                </div>

                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">5</span>
                    <span>Bidirectional Write Sync (Apps Script)</span>
                  </h5>
                  <p className="pl-6 text-slate-500">
                    Google Sheets API Key read-only hoti hai. Agar aap chahte hain ki is App se ki gayi entries turant aapke Google Sheet mein save ho jayein, toh:
                  </p>
                  <ul className="pl-6 mt-1.5 list-decimal space-y-1 text-slate-500">
                    <li>Google Sheet mein <b>Extensions &rarr; Apps Script</b> par click karein.</li>
                    <li>Pehle se likhe code ko delete karein aur humara complete script code paste karein:</li>
                    <li className="list-none my-2">
                      <button
                        type="button"
                        onClick={copyScriptToClipboard}
                        className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold transition-all shadow-xs"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedScript ? 'Copied!' : 'Copy Apps Script Code'}</span>
                      </button>
                    </li>
                    <li>Upar right mein <b>Deploy &rarr; New deployment</b> dabayein, gear icon se <b>Web app</b> chunein.</li>
                    <li><b>Execute as</b> mein <b>"Me (Aapki Gmail)"</b> aur <b>Who has access</b> mein <b>"Anyone" (Koi bhi)</b> select karein.</li>
                    <li><b>Deploy</b> dabayein aur permission grant karein (Advanced &rarr; Go to... par click karke).</li>
                    <li>Milne wale <b>Web app URL</b> ko copy karke left side mein paste karke "Update Settings" kar dein!</li>
                  </ul>
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-100 flex items-start space-x-2">
                  <HelpCircle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-amber-800">
                    <strong>Kya yeh bidirectional sync karega?</strong><br />
                    Haan! Jab aap app se entry karenge toh woh Apps Script ke zariye sheet mein automatic chali jayegi. Aur jab sheet mein directly entry karenge toh sync dabane par app mein load ho jayegi!
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5 text-xs text-slate-600 leading-relaxed">
                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">1</span>
                    <span>Setup your Google Sheet</span>
                  </h5>
                  <p className="pl-6 text-slate-500">
                    Ensure your Google Sheet contains these tab names with exact matching casing:
                  </p>
                  <div className="pl-6 mt-1.5 flex flex-wrap gap-1.5">
                    {['Diesel Purchase', 'Equipment Reading', 'Diesel Consumption', 'Coal', 'OB', 'Production & Trip'].map(t => (
                      <span key={t} className="bg-white px-2 py-0.5 rounded border border-slate-200 text-[10px] font-semibold text-slate-700">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">2</span>
                    <span>Extract Spreadsheet ID</span>
                  </h5>
                  <p className="pl-6 text-slate-500">
                    Copy the long string from your sheet URL in your browser:
                  </p>
                  <div className="pl-6 mt-1.5 font-mono bg-white p-2 rounded border border-slate-200 text-[10px] break-all">
                    https://docs.google.com/spreadsheets/d/<span className="bg-indigo-50 font-bold text-indigo-600 px-0.5">1zXyW7_k-YOUR_SPREADSHEET_ID_HERE</span>/edit...
                  </div>
                </div>

                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">3</span>
                    <span>Share Google Sheet publicly</span>
                  </h5>
                  <p className="pl-6 text-slate-500">
                    In your Google Sheet, click <b>Share</b> in top-right. Under General Access, change "Restricted" to <b>"Anyone with the link"</b> and set access permission to <b>"Viewer"</b>.
                  </p>
                </div>

                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">4</span>
                    <span>Obtain an API Key</span>
                  </h5>
                  <ul className="pl-6 list-disc space-y-1 text-slate-500">
                    <li>Go to Google Cloud Console (<a href="https://console.cloud.google.com" target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline inline-flex items-center">console.cloud.google.com <ExternalLink className="w-3 h-3 ml-0.5" /></a>).</li>
                    <li>Create a project, search for <b>Google Sheets API</b> and enable it.</li>
                    <li>Go to <b>APIs &amp; Services &rarr; Credentials</b>, click <b>+ Create Credentials &rarr; API Key</b>.</li>
                  </ul>
                </div>

                <div>
                  <h5 className="font-bold text-slate-800 flex items-center space-x-1.5 mb-1.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">5</span>
                    <span>Bidirectional Write Sync (Apps Script)</span>
                  </h5>
                  <p className="pl-6 text-slate-500">
                    Google Sheets API keys are read-only. To allow operators to submit entries directly from this App to Google Sheets permanently:
                  </p>
                  <ul className="pl-6 mt-1.5 list-decimal space-y-1 text-slate-500">
                    <li>In your Google Sheet, click <b>Extensions &rarr; Apps Script</b>.</li>
                    <li>Delete any existing code and paste our pre-built script:</li>
                    <li className="list-none my-2">
                      <button
                        type="button"
                        onClick={copyScriptToClipboard}
                        className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold transition-all shadow-xs"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedScript ? 'Copied!' : 'Copy Apps Script Code'}</span>
                      </button>
                    </li>
                    <li>Click <b>Deploy &rarr; New deployment</b> in the top right, choose <b>Web app</b> from gear icon.</li>
                    <li>Set <b>Execute as</b> to <b>"Me"</b> and <b>Who has access</b> to <b>"Anyone"</b>.</li>
                    <li>Click <b>Deploy</b> and grant necessary access permissions (Advanced &rarr; Go to... if asked).</li>
                    <li>Copy the generated <b>Web App URL</b> and paste it on the left!</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

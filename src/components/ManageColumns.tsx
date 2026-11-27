import React, { useState } from 'react';
import { Copy, Check, FileSpreadsheet, Sparkles, HelpCircle } from 'lucide-react';

interface SchemaInfo {
  tabName: string;
  description: string;
  headers: string[];
  hinglishDesc: string;
  sampleRow: string[];
}

export default function ManageColumns() {
  const [copiedTab, setCopiedTab] = useState<string | null>(null);

  const schemas: SchemaInfo[] = [
    {
      tabName: 'Diesel Purchase',
      description: 'Records for high-speed diesel bulk storage tank refills from vendors.',
      hinglishDesc: 'Vendor se diesel bulk purchase aur filling tanks ki entry.',
      headers: ['Date', 'Vendor', 'Quantity', 'Rate', 'Total Amount', 'Slip Number', 'Vehicle No', 'Remarks'],
      sampleRow: ['2026-07-01', 'Reliance Petroleum', '12000', '89.5', '1074000', 'SL-8821', 'Bowser BR-01', 'Bulk refilled'],
    },
    {
      tabName: 'Equipment Reading',
      description: 'Run hours and odometer meter logs for heavy machinery.',
      hinglishDesc: 'Heavy machines (Excavator, Dumper) ke running hours aur odometer readings.',
      headers: ['Date', 'Equipment No', 'Type', 'Odometer (KMs)', 'Hour Meter (Hrs)', 'Operator Name', 'Remarks'],
      sampleRow: ['2026-07-08', 'EXC-101', 'Excavator', '0', '12450.5', 'Rajesh Kumar', 'Healthy engine'],
    },
    {
      tabName: 'Diesel Consumption',
      description: 'Diesel fueling amounts and reading logs for equipment refuels.',
      hinglishDesc: 'Kon si machine ne kitna diesel consume kiya aur us waqt meter kya tha.',
      headers: ['Date', 'Time (Diesel Fill Up Time)', 'Qty', 'Hmr', 'Kmr', 'Equipment Type', 'Equipment No', 'Person Name', 'Owner Name', 'Remarks'],
      sampleRow: ['2026-07-01', '05:53 PM', '338', '2426.6', '0', 'Excavator', 'DOZ-1 SEM 818 F', 'Vijay Khapekar', 'LIPL', 'Refueled'],
    },
    {
      tabName: 'Coal',
      description: 'Coal production extraction tonnages and dumper trip sheets.',
      hinglishDesc: 'Mine se nikala gaya koyla (Coal) production aur dumper trips.',
      headers: ['Date', 'Tipper No', '1st Shift Trips', '2nd Shift Trips', '3rd Shift Trips', '1st Shift Tonnes', '2nd Shift Tonnes', '3rd Shift Tonnes', 'Total Trips', 'Total Tonnes', 'Remarks'],
      sampleRow: ['2026-07-01', 'DMP-201', '12', '15', '8', '300', '375', '200', '35', '875', 'High grade steam'],
    },
    {
      tabName: 'OB',
      description: 'Overburden removal volumes and dump cycles.',
      hinglishDesc: 'Mitti aur patthar (Overburden) removal aur dumping ki entry.',
      headers: ['Date', 'Tipper No', '1st Shift Trips', '2nd Shift Trips', '3rd Shift Trips', 'Total Trips', 'Staff Name', 'Remarks'],
      sampleRow: ['2026-07-01', 'DMP-203', '25', '30', '25', '80', 'Ramesh Rao', 'Waste sandstone'],
    },
    {
      tabName: 'Production & Trip',
      description: 'Consolidated material trips, OB types, and coal net weights.',
      hinglishDesc: 'Detailed material trip sheet (OB details aur Coal trips/vajan).',
      headers: ['Date', 'Shift', 'Hard OB Trips', 'Soft OB Trips', 'RH OB Trips', 'Nallah OB Trips', 'Total OB Trips', 'Coal Trips', 'Coal Tonnes', 'Total OB & Coal Trips', 'Staff Name', 'Remarks'],
      sampleRow: ['2026-07-01', '1st Shift', '10', '15', '5', '8', '38', '12', '300', '50', 'Anil Verma', 'Shift target met'],
    },
  ];

  const handleCopyHeaders = (tabName: string, headers: string[]) => {
    const headerString = headers.join('\t'); // Tab-separated is perfect to paste directly into Google Sheets!
    navigator.clipboard.writeText(headerString);
    setCopiedTab(tabName);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Title */}
      <div>
        <h2 className="text-2xl font-bold font-sans text-slate-900 tracking-tight">Google Sheets Columns Schema</h2>
        <p className="text-sm text-slate-500 mt-1">
          Apne Google Sheet ko setup karne ke liye niche diye gaye rules aur columns copy karein.
        </p>
      </div>

      {/* Info Warning */}
      <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5 flex items-start space-x-3">
        <Sparkles className="w-5 h-5 text-indigo-600 mt-0.5 shrink-0" />
        <div className="text-sm text-indigo-800 leading-normal">
          <p className="font-bold">Sync setup complete karne ke niyam:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-xs">
            <li>Google Sheet mein alag-alag tabs banayein jin ke naam niche <b>Tab Name</b> se match hone chahiye (जैसे: <code>Diesel Purchase</code>).</li>
            <li>Har tab ke pahle row (Row 1) mein niche diye gaye columns daalein. Columns ki order badal sakti hai par spelling same honi chahiye.</li>
            <li>Aap kisi bhi tab ke samne <b>Copy Headers</b> button par click karke pure headings ko direct copy karke Google Sheet mein pehli row par paste kar sakte hain!</li>
          </ul>
        </div>
      </div>

      {/* Schemas List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {schemas.map(schema => (
          <div key={schema.tabName} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-sans font-bold text-slate-900 text-base">{schema.tabName}</h3>
                </div>
                <button
                  onClick={() => handleCopyHeaders(schema.tabName, schema.headers)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center space-x-1 transition-all duration-200 ${
                    copiedTab === schema.tabName
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {copiedTab === schema.tabName ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Copy Headers</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-3 mb-4">
                <p className="text-xs text-slate-500 italic leading-relaxed">
                  <strong>Description:</strong> {schema.description}
                </p>
                <p className="text-xs text-indigo-700 leading-normal bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100/30">
                  <strong>विवरण:</strong> {schema.hinglishDesc}
                </p>
              </div>

              {/* Headers pill grid */}
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 block">Required Row 1 Headers:</span>
                <div className="flex flex-wrap gap-1.5">
                  {schema.headers.map(header => (
                    <span key={header} className="bg-slate-50 border border-slate-200 px-2 py-0.5 rounded text-[11px] font-mono font-semibold text-slate-700">
                      {header}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Preview Box */}
            <div className="mt-6 pt-4 border-t border-slate-100 bg-slate-50/50 p-3 rounded-xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 block">Example Row 2 Data:</span>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[10px] text-slate-500">
                  <thead>
                    <tr>
                      {schema.headers.slice(0, 4).map(h => (
                        <th key={h} className="pb-1 pr-3 font-semibold text-slate-400 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {schema.sampleRow.slice(0, 4).map((r, idx) => (
                        <td key={idx} className="pr-3 text-slate-700 font-bold">{r}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

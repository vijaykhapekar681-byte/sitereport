import React, { useState } from 'react';
import { Plus, Table, Trash2, Calendar, FileText, Sparkles, CheckCircle, X } from 'lucide-react';
import {
  TabType,
  DieselPurchase,
  EquipmentReading,
  DieselConsumption,
  CoalProduction,
  OverburdenRemoval,
  ProductionTrip,
  DropdownOptions,
  formatNumber,
} from '../types';

interface DataLogViewProps {
  category: TabType;
  data: any[];
  onAddEntry: (entry: any) => void;
  onDeleteEntry: (id: string) => void;
  sheetsConnected: boolean;
  options: DropdownOptions;
  onUpdateOptions: (options: DropdownOptions) => void;
}

// Plus button inline option adder component
const AddOptionButton = ({ onAdd, placeholder }: { onAdd: (val: string) => void, placeholder: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [val, setVal] = useState('');

  if (isOpen) {
    return (
      <div className="flex items-center space-x-1 shrink-0 animate-fade-in z-10 bg-white">
        <input
          type="text"
          placeholder={placeholder}
          value={val}
          onChange={e => setVal(e.target.value)}
          className="w-28 px-2 py-1 text-xs rounded-lg border border-indigo-200 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          autoFocus
        />
        <button
          type="button"
          onClick={() => {
            if (val.trim()) {
              onAdd(val.trim());
              setVal('');
              setIsOpen(false);
            }
          }}
          className="p-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors"
          title="Save option"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setVal('');
            setIsOpen(false);
          }}
          className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-lg transition-colors"
          title="Cancel"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setIsOpen(true)}
      className="p-2.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 hover:border-indigo-300 text-indigo-600 rounded-xl transition-all duration-200 flex items-center justify-center hover:scale-105 shrink-0"
      title="Add custom option"
    >
      <Plus className="w-4 h-4" />
    </button>
  );
};

export default function DataLogView({
  category,
  data,
  onAddEntry,
  onDeleteEntry,
  sheetsConnected,
  options,
  onUpdateOptions,
}: DataLogViewProps) {
  // Common states
  const [successMsg, setSuccessMsg] = useState(false);
  const [formData, setFormData] = useState<any>({
    date: new Date().toISOString().split('T')[0],
    remarks: '',
  });

  // Category specific headers & details
  const getCategoryDetails = () => {
    switch (category) {
      case 'diesel_purchase':
        return {
          title: 'Diesel Purchase Logs',
          desc: 'Manage and record high-speed diesel bulk storage refills.',
          initial: { vendor: 'LIPL', quantity: '', rate: '', slipNumber: '', vehicleNo: 'Bowser BR-01' },
        };
      case 'equipment_reading':
        return {
          title: 'Equipment Readings',
          desc: 'Monitor equipment current run hours and odometer meters.',
          initial: { equipmentNo: '', type: 'Excavator', kms: '', hrs: '', operatorName: '', isMeterReset: false, manualHrs: '', manualKms: '' },
        };
      case 'diesel_consumption':
        return {
          title: 'Diesel Consumption Logs',
          desc: 'Record diesel fueling amounts and meter hours for individual machinery.',
          initial: {
            equipmentType: 'Excavator',
            equipmentNo: '',
            quantity: '',
            hmr: '',
            kmr: '',
            time: new Date().toTimeString().slice(0, 5),
            personName: '',
            ownerName: 'LIPL',
          },
        };
      case 'coal':
        return {
          title: 'Coal Production (कोयला उत्पादन)',
          desc: 'Track coal extraction volumes from active seams with shift breakdowns.',
          initial: { doorNo: '', trip1st: '', trip2nd: '', trip3rd: '', tones1st: '', tones2nd: '', tones3rd: '' },
        };
      case 'ob':
        return {
          title: 'Overburden Removal (OB)',
          desc: 'Record waste overburden removal volumes and dumping cycles.',
          initial: { doorNo: '', trip1st: '', trip2nd: '', trip3rd: '', name: '' },
        };
      case 'production_trip':
        return {
          title: 'Production & Trip Sheet',
          desc: 'Detailed trip sheet log tracing OB types, coal trips, and net weights.',
          initial: { shift: '1st Shift', hardTrip: '', softTrip: '', rhTrip: '', nallahTrip: '', coalTrip: '', tonesCoal: '', name: '' },
        };
      default:
        return { title: '', desc: '', initial: {} };
    }
  };

  const details = getCategoryDetails();

  // Reset form with category specific values
  React.useEffect(() => {
    setFormData({
      date: new Date().toISOString().split('T')[0],
      remarks: '',
      ...details.initial,
    });
  }, [category]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev: any) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Field casting
    const entry: any = {
      id: `local-${Date.now()}`,
      date: formData.date || new Date().toISOString().split('T')[0],
      remarks: formData.remarks || '',
    };

    // Generic mapping
    Object.keys(formData).forEach(key => {
      if (key === 'date' || key === 'remarks') return;
      const val = formData[key];
      entry[key] = val;
    });

    // Custom Category Specific Casting & Calculations
    if (category === 'diesel_purchase') {
      entry.quantity = parseFloat(formData.quantity) || 0;
      entry.rate = parseFloat(formData.rate) || 0;
      entry.totalAmount = entry.quantity * entry.rate;
    } else if (category === 'equipment_reading') {
      entry.kms = parseFloat(formData.kms) || 0;
      entry.hrs = parseFloat(formData.hrs) || 0;
      entry.isMeterReset = !!formData.isMeterReset;
      if (formData.isMeterReset) {
        entry.manualHrs = formData.manualHrs ? parseFloat(formData.manualHrs) : undefined;
        entry.manualKms = formData.manualKms ? parseFloat(formData.manualKms) : undefined;
      }
    } else if (category === 'diesel_consumption') {
      entry.quantity = parseFloat(formData.quantity) || 0;
      entry.hmr = parseFloat(formData.hmr) || 0;
      entry.kmr = parseFloat(formData.kmr) || 0;
      entry.equipmentType = formData.equipmentType || '';
      entry.equipmentNo = formData.equipmentNo || '';
      entry.personName = formData.personName || '';
      entry.ownerName = formData.ownerName || '';
      entry.time = formData.time || '';
      // Backwards compatibility mapping:
      entry.initialReading = entry.hmr;
      entry.finalReading = entry.kmr;
      entry.person = entry.personName;
    } else if (category === 'coal') {
      const t1 = parseFloat(formData.trip1st) || 0;
      const t2 = parseFloat(formData.trip2nd) || 0;
      const t3 = parseFloat(formData.trip3rd) || 0;
      const n1 = parseFloat(formData.tones1st) || 0;
      const n2 = parseFloat(formData.tones2nd) || 0;
      const n3 = parseFloat(formData.tones3rd) || 0;

      entry.trip1st = t1;
      entry.trip2nd = t2;
      entry.trip3rd = t3;
      entry.tones1st = n1;
      entry.tones2nd = n2;
      entry.tones3rd = n3;

      entry.tripCount = t1 + t2 + t3;
      entry.quantity = n1 + n2 + n3; // Total tonnes
    } else if (category === 'ob') {
      const t1 = parseFloat(formData.trip1st) || 0;
      const t2 = parseFloat(formData.trip2nd) || 0;
      const t3 = parseFloat(formData.trip3rd) || 0;

      entry.trip1st = t1;
      entry.trip2nd = t2;
      entry.trip3rd = t3;
      entry.tripCount = t1 + t2 + t3; // Total trips
    } else if (category === 'production_trip') {
      const hard = parseFloat(formData.hardTrip) || 0;
      const soft = parseFloat(formData.softTrip) || 0;
      const rh = parseFloat(formData.rhTrip) || 0;
      const nal = parseFloat(formData.nallahTrip) || 0;
      const coal = parseFloat(formData.coalTrip) || 0;
      const tones = parseFloat(formData.tonesCoal) || 0;

      entry.hardTrip = hard;
      entry.softTrip = soft;
      entry.rhTrip = rh;
      entry.nallahTrip = nal;
      entry.coalTrip = coal;
      entry.tonesCoal = tones;

      entry.totalOB = hard + soft + rh + nal;
      entry.obCoal = entry.totalOB + coal;
    }

    onAddEntry(entry);
    setSuccessMsg(true);
    setTimeout(() => setSuccessMsg(false), 3000);

    // Reset fields while keeping date and common fields
    setFormData({
      date: new Date().toISOString().split('T')[0],
      remarks: '',
      ...details.initial,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title section */}
      <div>
        <h2 className="text-2xl font-bold font-sans text-slate-900 tracking-tight">{details.title}</h2>
        <p className="text-sm text-slate-500 mt-1">{details.desc}</p>
      </div>

      <div className="w-full">
        {/* List Grid View Container */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <Table className="w-5 h-5 text-slate-400" />
              <h3 className="font-semibold font-sans text-slate-900">Latest Logs</h3>
            </div>
            <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-semibold">
              {data.length} entries total
            </span>
          </div>

          <div className="flex-1 overflow-x-auto min-h-[400px]">
            {data.length > 0 ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Date</th>
                    {category === 'diesel_purchase' && (
                      <>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Vendor</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Liters</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Total (₹)</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Receipt/Slip</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Bowser/Vehicle</th>
                      </>
                    )}
                    {category === 'equipment_reading' && (
                      <>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider font-sans">Equip No</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Type</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Odometer (KMs)</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Hour Meter (Hrs)</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Operator</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Remarks</th>
                      </>
                    )}
                    {category === 'diesel_consumption' && (
                      <>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider font-sans">Equip No</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Qty (L)</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right font-sans">Hmr</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right font-sans">Kmr</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Owner</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Person Name</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Time</th>
                      </>
                    )}
                    {category === 'coal' && (
                      <>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Tipper No</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">1st (Trips/T)</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">2nd (Trips/T)</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">3rd (Trips/T)</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right font-sans">Total Trips</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Total Tonnes</th>
                      </>
                    )}
                    {category === 'ob' && (
                      <>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Tipper No</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">1st Shift</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">2nd Shift</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">3rd Shift</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right font-sans">Total Trips</th>
                        <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Operator</th>
                      </>
                    )}
                    {category === 'production_trip' && (
                      <>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">Shift</th>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Hard</th>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Soft</th>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">RH</th>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Nallah</th>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Total OB</th>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Coal</th>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Tones</th>
                        <th className="py-3 px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Total OB+Coal</th>
                      </>
                    )}
                    <th className="py-3 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
                  {data.slice(-10).reverse().map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700">
                        <div className="font-semibold text-slate-800">
                          {new Date(item.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        </div>
                        {item.id && String(item.id).startsWith('gs-') ? (
                          <span className="inline-flex items-center text-[9px] font-bold text-emerald-600 mt-1 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-100/50">
                            Sheet Entry
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[9px] font-bold text-amber-600 mt-1 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-100/50">
                            Local Draft
                          </span>
                        )}
                      </td>
                      {category === 'diesel_purchase' && (
                        <>
                          <td className="py-3 px-4 font-semibold text-slate-800">{item.vendor}</td>
                          <td className="py-3 px-4 text-right">{formatNumber(item.quantity)} L</td>
                          <td className="py-3 px-4 text-right font-semibold text-slate-900">₹{formatNumber(item.totalAmount)}</td>
                          <td className="py-3 px-4 text-center font-mono text-xs text-slate-500">{item.slipNumber || '-'}</td>
                          <td className="py-3 px-4 text-slate-700">{item.vehicleNo || '-'}</td>
                        </>
                      )}
                      {category === 'equipment_reading' && (
                        <>
                          <td className="py-3 px-4 font-mono font-bold text-slate-700">
                            <div className="flex flex-col">
                              <span className="font-semibold">{item.equipmentNo}</span>
                              {item.isMeterReset && (
                                <span className="inline-block self-start text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded border border-amber-200 mt-1">
                                  🔄 Meter Reset
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                              {item.type}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-800">
                            <div>{item.kms ? formatNumber(item.kms, 1) : '-'}</div>
                            {item.isMeterReset && item.manualKms !== undefined && (
                              <div className="text-[10px] text-amber-600 font-sans font-medium">Actual run: {formatNumber(item.manualKms, 1)} km</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-800">
                            <div>{item.hrs ? formatNumber(item.hrs, 1) : '-'}</div>
                            {item.isMeterReset && item.manualHrs !== undefined && (
                              <div className="text-[10px] text-amber-600 font-sans font-medium">Actual run: {formatNumber(item.manualHrs, 1)} hr</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-700">{item.operatorName || '-'}</td>
                          <td className="py-3 px-4 text-xs text-slate-400 max-w-xs truncate">{item.remarks || '-'}</td>
                        </>
                      )}
                      {category === 'diesel_consumption' && (
                        <>
                          <td className="py-3 px-4 font-mono font-bold text-slate-700">
                            <div>{item.equipmentNo}</div>
                            {item.equipmentType && (
                              <div className="text-[10px] text-slate-400 font-sans font-medium">{item.equipmentType}</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-indigo-600">{formatNumber(item.quantity)} L</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-800">{item.hmr !== undefined ? formatNumber(item.hmr, 1) : (item.initialReading ? formatNumber(item.initialReading, 1) : '-')}</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-800">{item.kmr !== undefined ? formatNumber(item.kmr, 1) : (item.finalReading ? formatNumber(item.finalReading, 1) : '-')}</td>
                          <td className="py-3 px-4">
                            <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-700">
                              {item.ownerName || '-'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            <div className="font-medium text-slate-800">{item.personName || item.person || '-'}</div>
                          </td>
                          <td className="py-3 px-4 text-center text-slate-400 font-mono text-xs">{item.time || '-'}</td>
                        </>
                      )}
                      {category === 'coal' && (
                        <>
                          <td className="py-3 px-4 font-semibold text-slate-800 font-mono">{item.doorNo || item.seam || '-'}</td>
                          <td className="py-3 px-4 text-center whitespace-nowrap text-xs text-slate-500">
                            <span className="font-semibold text-slate-700">{item.trip1st ?? 0} tr</span> / <span className="font-semibold text-indigo-600">{formatNumber(item.tones1st ?? 0)} T</span>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap text-xs text-slate-500">
                            <span className="font-semibold text-slate-700">{item.trip2nd ?? 0} tr</span> / <span className="font-semibold text-indigo-600">{formatNumber(item.tones2nd ?? 0)} T</span>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap text-xs text-slate-500">
                            <span className="font-semibold text-slate-700">{item.trip3rd ?? 0} tr</span> / <span className="font-semibold text-indigo-600">{formatNumber(item.tones3rd ?? 0)} T</span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-700">{item.tripCount ?? 0}</td>
                          <td className="py-3 px-4 text-right font-bold text-cyan-600">{formatNumber(item.quantity ?? 0)} T</td>
                        </>
                      )}
                      {category === 'ob' && (
                        <>
                          <td className="py-3 px-4 font-semibold text-slate-800 font-mono">{item.doorNo || item.bench || '-'}</td>
                          <td className="py-3 px-4 text-right font-mono">{item.trip1st ?? 0}</td>
                          <td className="py-3 px-4 text-right font-mono">{item.trip2nd ?? 0}</td>
                          <td className="py-3 px-4 text-right font-mono">{item.trip3rd ?? 0}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">{item.tripCount ?? 0}</td>
                          <td className="py-3 px-4 text-slate-700">{item.name || '-'}</td>
                        </>
                      )}
                      {category === 'production_trip' && (
                        <>
                          <td className="py-3 px-2 text-slate-700 font-semibold">{item.shift}</td>
                          <td className="py-3 px-2 text-right font-mono">{formatNumber(item.hardTrip ?? 0)}</td>
                          <td className="py-3 px-2 text-right font-mono">{formatNumber(item.softTrip ?? 0)}</td>
                          <td className="py-3 px-2 text-right font-mono">{formatNumber(item.rhTrip ?? 0)}</td>
                          <td className="py-3 px-2 text-right font-mono">{formatNumber(item.nallahTrip ?? 0)}</td>
                          <td className="py-3 px-2 text-right font-mono font-bold text-emerald-600">{formatNumber(item.totalOB ?? 0)}</td>
                          <td className="py-3 px-2 text-right font-mono font-bold text-cyan-600">{formatNumber(item.coalTrip ?? 0)}</td>
                          <td className="py-3 px-2 text-right font-bold text-indigo-600">{formatNumber(item.tonesCoal ?? 0)} T</td>
                          <td className="py-3 px-2 text-right font-mono font-bold text-slate-800">{formatNumber(item.obCoal ?? 0)}</td>
                        </>
                      )}
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => onDeleteEntry(item.id)}
                          className="p-1.5 hover:bg-rose-50 text-rose-500 rounded-lg transition-colors hover:text-rose-600"
                          title="Delete entry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="h-full min-h-[300px] flex flex-col justify-center items-center text-slate-400">
                <Table className="w-12 h-12 text-slate-200 mb-3" />
                <p className="text-sm font-medium">No logs recorded yet.</p>
                <p className="text-xs text-slate-400 mt-1">Fill out the form to save the first entry.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useMemo } from 'react';
import { Search, Download, Table, Calendar, Eye, Filter, Fuel, Droplet, Activity, Flame, Layers, X, RefreshCw, Truck } from 'lucide-react';
import { formatNumber } from '../types';

interface DataViewerProps {
  dieselPurchases: any[];
  equipmentReadings: any[];
  dieselConsumptions: any[];
  coalProduction: any[];
  overburdenRemovals: any[];
  productionTrips: any[];
}

type ViewableTab =
  | 'diesel_purchase'
  | 'equipment_reading'
  | 'diesel_consumption'
  | 'coal'
  | 'ob'
  | 'production_trip';

export default function DataViewer({
  dieselPurchases,
  equipmentReadings,
  dieselConsumptions,
  coalProduction,
  overburdenRemovals,
  productionTrips,
}: DataViewerProps) {
  const [activeView, setActiveView] = useState<ViewableTab>('diesel_purchase');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const views = [
    { id: 'diesel_purchase', label: 'Diesel Purchases', count: dieselPurchases.length, data: dieselPurchases },
    { id: 'equipment_reading', label: 'Equipment Readings', count: equipmentReadings.length, data: equipmentReadings },
    { id: 'diesel_consumption', label: 'Diesel Consumptions', count: dieselConsumptions.length, data: dieselConsumptions },
    { id: 'coal', label: 'Coal Production', count: coalProduction.length, data: coalProduction },
    { id: 'ob', label: 'OB Removals', count: overburdenRemovals.length, data: overburdenRemovals },
    { id: 'production_trip', label: 'Production Trips', count: productionTrips.length, data: productionTrips },
  ] as const;

  const currentViewData = useMemo(() => {
    return views.find(v => v.id === activeView)?.data || [];
  }, [activeView, dieselPurchases, equipmentReadings, dieselConsumptions, coalProduction, overburdenRemovals, productionTrips]);

  // Combined filters (Search keywords + date range)
  const filteredData = useMemo(() => {
    return currentViewData.filter(item => {
      // Date filter
      if (startDate && item.date < startDate) return false;
      if (endDate && item.date > endDate) return false;

      // Search keyword filter
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return Object.values(item).some(val => {
        if (val === null || val === undefined) return false;
        return String(val).toLowerCase().includes(query);
      });
    });
  }, [currentViewData, searchQuery, startDate, endDate]);

  // Date-filtered calculations for Diesel Purchase & Diesel Consume (Calculation Box)
  const filteredPurchases = useMemo(() => {
    return dieselPurchases.filter(item => {
      if (startDate && item.date < startDate) return false;
      if (endDate && item.date > endDate) return false;
      return true;
    });
  }, [dieselPurchases, startDate, endDate]);

  const filteredConsumptions = useMemo(() => {
    return dieselConsumptions.filter(item => {
      if (startDate && item.date < startDate) return false;
      if (endDate && item.date > endDate) return false;
      return true;
    });
  }, [dieselConsumptions, startDate, endDate]);

  const totalPurchasedLiters = useMemo(() => {
    return filteredPurchases.reduce((sum, p) => sum + (Number(p.quantity) || 0), 0);
  }, [filteredPurchases]);

  const totalPurchasedAmount = useMemo(() => {
    return filteredPurchases.reduce((sum, p) => sum + (Number(p.totalAmount) || 0), 0);
  }, [filteredPurchases]);

  const supplierBreakdown = useMemo(() => {
    const map: Record<string, { vendor: string; quantity: number; totalAmount: number; count: number }> = {};
    filteredPurchases.forEach(p => {
      const vendor = (p.vendor || p.vendorName || p.supplier || 'Other / Direct').trim();
      if (!map[vendor]) {
        map[vendor] = { vendor, quantity: 0, totalAmount: 0, count: 0 };
      }
      map[vendor].quantity += Number(p.quantity) || 0;
      map[vendor].totalAmount += Number(p.totalAmount) || 0;
      map[vendor].count += 1;
    });
    return Object.values(map)
      .map(item => ({
        ...item,
        avgRate: item.quantity > 0 ? item.totalAmount / item.quantity : 0,
        percentage: totalPurchasedLiters > 0 ? (item.quantity / totalPurchasedLiters) * 100 : 0
      }))
      .sort((a, b) => b.quantity - a.quantity);
  }, [filteredPurchases, totalPurchasedLiters]);

  const totalConsumedLiters = useMemo(() => {
    return filteredConsumptions.reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);
  }, [filteredConsumptions]);

  const netFuelDifference = totalPurchasedLiters - totalConsumedLiters;

  const activeTabTotalQty = useMemo(() => {
    if (activeView === 'diesel_purchase') {
      return filteredData.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    }
    if (activeView === 'diesel_consumption') {
      return filteredData.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    }
    if (activeView === 'coal') {
      return filteredData.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    }
    if (activeView === 'ob') {
      return filteredData.reduce((sum, item) => sum + (Number(item.tripCount) || 0), 0);
    }
    if (activeView === 'production_trip') {
      return filteredData.reduce((sum, item) => sum + (Number(item.tonesCoal) || 0), 0);
    }
    return filteredData.length;
  }, [filteredData, activeView]);

  // CSV Export Utility
  const handleExportCSV = () => {
    if (filteredData.length === 0) return;

    const headers = Object.keys(filteredData[0]).filter(k => k !== 'id');
    const csvRows = [
      headers.join(','), // Header row
      ...filteredData.map(row =>
        headers
          .map(header => {
            const val = row[header];
            // Format numbers or escape quotes/commas
            if (typeof val === 'number') return val;
            const escaped = String(val).replace(/"/g, '""');
            return `"${escaped}"`;
          })
          .join(',')
      ),
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `MineMS_Export_${activeView}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Dynamic headers rendering based on active log
  const renderTable = () => {
    if (filteredData.length === 0) {
      return (
        <div className="py-20 flex flex-col justify-center items-center text-slate-400">
          <Table className="w-12 h-12 text-slate-200 mb-3" />
          <p className="text-sm font-semibold">No entries match your filter criteria.</p>
          <p className="text-xs text-slate-400 mt-1">Try clearing search text or adjusting dates.</p>
        </div>
      );
    }

    switch (activeView) {
      case 'diesel_purchase':
        return (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Vendor</th>
                <th className="py-3 px-4 text-right">Quantity (L)</th>
                <th className="py-3 px-4 text-right">Rate (₹/L)</th>
                <th className="py-3 px-4 text-right">Total (₹)</th>
                <th className="py-3 px-4 font-mono">Slip No</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
              {filteredData.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{item.date}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{item.vendor}</td>
                  <td className="py-3 px-4 text-right font-semibold">{formatNumber(item.quantity)} L</td>
                  <td className="py-3 px-4 text-right">₹{formatNumber(item.rate, 2)}</td>
                  <td className="py-3 px-4 text-right font-bold text-slate-900">₹{formatNumber(item.totalAmount)}</td>
                  <td className="py-3 px-4 font-mono text-slate-500">{item.slipNumber}</td>
                  <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={item.remarks}>{item.remarks || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 'equipment_reading':
        return (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 font-mono">Equip No</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Odometer (KMs)</th>
                <th className="py-3 px-4 text-right">Hour Meter (Hrs)</th>
                <th className="py-3 px-4">Operator</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
              {filteredData.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{item.date}</td>
                  <td className="py-3 px-4 font-mono font-bold text-indigo-600">{item.equipmentNo}</td>
                  <td className="py-3 px-4">
                    <span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-medium text-slate-600">{item.type}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">{item.kms ? formatNumber(item.kms, 1) : '-'}</td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">{item.hrs ? formatNumber(item.hrs, 1) : '-'}</td>
                  <td className="py-3 px-4 font-semibold text-slate-700">{item.operatorName}</td>
                  <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={item.remarks}>{item.remarks || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 'diesel_consumption':
        return (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4 font-mono">Equip No</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Quantity (L)</th>
                <th className="py-3 px-4 text-right font-sans">Hmr</th>
                <th className="py-3 px-4 text-right font-sans">Kmr</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4">Person Name</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
              {filteredData.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{item.date}</td>
                  <td className="py-3 px-4 font-mono text-slate-500">{item.time || '-'}</td>
                  <td className="py-3 px-4 font-mono font-bold text-indigo-600">{item.equipmentNo}</td>
                  <td className="py-3 px-4">
                    <span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-medium text-slate-600">
                      {item.equipmentType || 'Excavator'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-indigo-600">{formatNumber(item.quantity)} L</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-800">
                    {item.hmr !== undefined ? formatNumber(item.hmr, 1) : (item.initialReading ? formatNumber(item.initialReading, 1) : '-')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-slate-800">
                    {item.kmr !== undefined ? formatNumber(item.kmr, 1) : (item.finalReading ? formatNumber(item.finalReading, 1) : '-')}
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-700">
                      {item.ownerName || '-'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700 font-medium">
                    {item.personName || item.person || '-'}
                  </td>
                  <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={item.remarks}>{item.remarks || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 'coal':
        return (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Door No (Tipper)</th>
                <th className="py-3 px-4 text-center">1st Shift (Tr/T)</th>
                <th className="py-3 px-4 text-center">2nd Shift (Tr/T)</th>
                <th className="py-3 px-4 text-center">3rd Shift (Tr/T)</th>
                <th className="py-3 px-4 text-right">Total Trips</th>
                <th className="py-3 px-4 text-right">Total Tonnes (T)</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
              {filteredData.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{item.date}</td>
                  <td className="py-3 px-4 font-bold text-slate-800">{item.doorNo}</td>
                  <td className="py-3 px-4 text-center text-xs font-mono">{item.trip1st} Tr / {item.tones1st} T</td>
                  <td className="py-3 px-4 text-center text-xs font-mono">{item.trip2nd} Tr / {item.tones2nd} T</td>
                  <td className="py-3 px-4 text-center text-xs font-mono">{item.trip3rd} Tr / {item.tones3rd} T</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-700">{item.tripCount}</td>
                  <td className="py-3 px-4 text-right font-bold text-cyan-600">{formatNumber(item.quantity)} T</td>
                  <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={item.remarks}>{item.remarks || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 'ob':
        return (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Door No (Tipper)</th>
                <th className="py-3 px-4 text-right">1st Shift Trips</th>
                <th className="py-3 px-4 text-right">2nd Shift Trips</th>
                <th className="py-3 px-4 text-right">3rd Shift Trips</th>
                <th className="py-3 px-4 text-right">Total Trips</th>
                <th className="py-3 px-4">Operator Name</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
              {filteredData.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{item.date}</td>
                  <td className="py-3 px-4 font-bold text-slate-800">{item.doorNo}</td>
                  <td className="py-3 px-4 text-right font-mono">{item.trip1st}</td>
                  <td className="py-3 px-4 text-right font-mono">{item.trip2nd}</td>
                  <td className="py-3 px-4 text-right font-mono">{item.trip3rd}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">{item.tripCount}</td>
                  <td className="py-3 px-4 font-semibold text-slate-700">{item.name}</td>
                  <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={item.remarks}>{item.remarks || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 'production_trip':
        return (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 font-semibold">Shift</th>
                <th className="py-3 px-4 text-right">Hard Trip</th>
                <th className="py-3 px-4 text-right">Soft Trip</th>
                <th className="py-3 px-4 text-right">RH Trip</th>
                <th className="py-3 px-4 text-right">Nallah Trip</th>
                <th className="py-3 px-4 text-right font-bold text-emerald-700">Total OB</th>
                <th className="py-3 px-4 text-right text-cyan-700">Coal Trip</th>
                <th className="py-3 px-4 text-right text-cyan-600">Tones (Coal)</th>
                <th className="py-3 px-4 text-right font-bold">OB+Coal Trips</th>
                <th className="py-3 px-4">Operator / Name</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
              {filteredData.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{item.date}</td>
                  <td className="py-3 px-4 font-semibold text-indigo-700">{item.shift}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-600">{item.hardTrip}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-600">{item.softTrip}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-600">{item.rhTrip}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-600">{item.nallahTrip}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">{item.totalOB}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-cyan-600">{item.coalTrip}</td>
                  <td className="py-3 px-4 text-right font-bold text-cyan-700">{formatNumber(item.tonesCoal)} T</td>
                  <td className="py-3 px-4 text-right font-mono font-extrabold text-slate-800">{item.obCoal}</td>
                  <td className="py-3 px-4 font-semibold text-slate-700">{item.name}</td>
                  <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={item.remarks}>{item.remarks || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold font-sans text-slate-900 tracking-tight">Dynamic Data Viewer</h2>
        <p className="text-sm text-slate-500">Query, inspect, filter, and export all your records instantly.</p>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto gap-2 pb-2 border-b border-slate-200">
        {views.map(v => (
          <button
            key={v.id}
            id={`viewer-tab-${v.id}`}
            onClick={() => {
              setActiveView(v.id);
              setSearchQuery('');
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-xl whitespace-nowrap transition-all duration-200 ${
              activeView === v.id
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>{v.label}</span>
            <span className={`ml-2 px-1.5 py-0.5 text-xs rounded-full ${activeView === v.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
              {v.count}
            </span>
          </button>
        ))}
      </div>

      {/* Filter and search panel */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        {/* Keywords */}
        <div className="md:col-span-5 relative">
          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center space-x-1">
            <Search className="w-3.5 h-3.5" />
            <span>Search Keywords</span>
          </label>
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by vendor, equipment plate, operators, remarks..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-200"
            />
            <Eye className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          </div>
        </div>

        {/* Date From */}
        <div className="md:col-span-3">
          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center space-x-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Date From</span>
          </label>
          <input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-200"
          />
        </div>

        {/* Date To */}
        <div className="md:col-span-3">
          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center space-x-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Date To</span>
          </label>
          <input
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-200"
          />
        </div>

        {/* Export CSV button */}
        <div className="md:col-span-1">
          <button
            id="export-csv-btn"
            onClick={handleExportCSV}
            title="Download CSV"
            className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold flex items-center justify-center space-x-2 shadow-sm transition-all duration-200"
          >
            <Download className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>

      {/* Date Filtered Diesel Calculation Summary Box */}
      <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-md border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Activity className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-sm tracking-wide text-white uppercase">
              Diesel & Grid Summary Calculation (डीजल व ग्रिड कुल गणना बॉक्स)
            </h3>
          </div>
          <div className="flex items-center space-x-2">
            {(startDate || endDate || searchQuery) && (
              <button
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setSearchQuery('');
                }}
                className="text-[10px] font-extrabold uppercase bg-rose-900/60 hover:bg-rose-900 text-rose-200 px-2.5 py-1 rounded-md border border-rose-700/50 flex items-center space-x-1 transition"
              >
                <X className="w-3 h-3" />
                <span>Reset Filters</span>
              </button>
            )}
            <div className="text-xs text-slate-400 font-medium">
              {startDate || endDate ? (
                <span className="bg-indigo-900/60 text-indigo-300 px-2.5 py-1 rounded-md border border-indigo-700/50">
                  Range: {startDate || 'Start'} to {endDate || 'End'}
                </span>
              ) : (
                <span className="bg-slate-800 text-slate-300 px-2.5 py-1 rounded-md">
                  Showing All-Time Summary
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {/* Card 1: Purchase */}
          <div className="bg-emerald-950/80 p-4 rounded-xl border border-emerald-800/80 relative">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-extrabold uppercase text-emerald-300 tracking-wider">
                डीजल कुल खरीद (Purchased)
              </span>
              <Fuel className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-white font-sans">
              {formatNumber(totalPurchasedLiters)} <span className="text-xs font-semibold text-emerald-300">L</span>
            </div>
            <div className="text-[10px] text-emerald-200/80 font-medium mt-1">
              Total Amount: ₹{formatNumber(totalPurchasedAmount)} ({filteredPurchases.length} bills)
            </div>
          </div>

          {/* Card 2: Consume */}
          <div className="bg-indigo-950/80 p-4 rounded-xl border border-indigo-800/80 relative">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-extrabold uppercase text-indigo-300 tracking-wider">
                डीजल कुल खपत (Consumed)
              </span>
              <Droplet className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl font-black text-white font-sans">
              {formatNumber(totalConsumedLiters)} <span className="text-xs font-semibold text-indigo-300">L</span>
            </div>
            <div className="text-[10px] text-indigo-200/80 font-medium mt-1">
              Across {filteredConsumptions.length} equipment refills
            </div>
          </div>

          {/* Card 3: Difference */}
          <div className={`p-4 rounded-xl border relative ${
            netFuelDifference >= 0 
              ? 'bg-emerald-900/40 border-emerald-700/60 text-emerald-100' 
              : 'bg-rose-950/80 border-rose-800/80 text-rose-100'
          }`}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider">
                {netFuelDifference >= 0 ? 'निवल वृद्धि (+ Excess Stock)' : 'निवल कमी (- Stock Used)'}
              </span>
              <Activity className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black font-sans">
              {netFuelDifference >= 0 ? '+' : ''}{formatNumber(netFuelDifference)} <span className="text-xs font-semibold">L</span>
            </div>
            <div className="text-[10px] font-medium opacity-80 mt-1">
              (Sourced {formatNumber(totalPurchasedLiters)} L - Consumed {formatNumber(totalConsumedLiters)} L)
            </div>
          </div>

          {/* Card 4: Active Tab Metric */}
          <div className="bg-slate-800/90 p-4 rounded-xl border border-slate-700 relative">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-extrabold uppercase text-amber-300 tracking-wider">
                {views.find(v => v.id === activeView)?.label} Total
              </span>
              <Layers className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-black text-white font-sans">
              {typeof activeTabTotalQty === 'number' ? formatNumber(activeTabTotalQty) : activeTabTotalQty}
              <span className="text-xs font-semibold text-amber-300 ml-1">
                {activeView === 'diesel_purchase' || activeView === 'diesel_consumption' ? 'L' : activeView === 'coal' || activeView === 'production_trip' ? 'T' : 'Trips'}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 font-medium mt-1">
              Active grid entries: {filteredData.length} records
            </div>
          </div>
        </div>

        {/* Supplier Wise Breakdown Section */}
        {supplierBreakdown.length > 0 && (
          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-extrabold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-emerald-400" />
                <span>सप्लायर अनुसार डीजल प्राप्त विवरण (Supplier Wise Diesel Received)</span>
              </span>
              <span className="text-[10px] text-slate-400 font-semibold bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
                {supplierBreakdown.length} Supplier{supplierBreakdown.length > 1 ? 's' : ''}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {supplierBreakdown.map((sup, idx) => (
                <div key={idx} className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-3 flex flex-col justify-between space-y-2 hover:border-emerald-700/60 transition">
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-extrabold text-xs text-white truncate" title={sup.vendor}>
                      {sup.vendor}
                    </span>
                    <span className="bg-emerald-950 text-emerald-300 border border-emerald-700/60 text-[10px] font-black px-2 py-0.5 rounded-full shrink-0">
                      {sup.percentage.toFixed(1)}%
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-lg font-black text-emerald-400 font-sans">
                        {formatNumber(sup.quantity)}
                      </span>
                      <span className="text-xs font-bold text-slate-400 ml-1">L</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-200 block font-sans">
                        ₹{formatNumber(sup.totalAmount)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {sup.count} bill{sup.count > 1 ? 's' : ''} • ₹{sup.avgRate.toFixed(2)}/L
                      </span>
                    </div>
                  </div>

                  {/* Supplier share bar */}
                  <div className="w-full bg-slate-700/70 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(3, sup.percentage))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Grid table view container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1.5">
            <Filter className="w-4 h-4 text-indigo-600" />
            <span>Filtered Grid Results</span>
          </span>
          <span className="text-xs bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full font-bold">
            {filteredData.length} of {currentViewData.length} records shown
          </span>
        </div>
        <div className="overflow-x-auto">
          {renderTable()}
        </div>
      </div>
    </div>
  );
}

import React, { useMemo } from 'react';
import {
  Fuel,
  Flame,
  Layers,
  Truck,
  TrendingUp,
  Database,
  RefreshCw,
  TrendingDown,
  BarChart2,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  DieselPurchase,
  DieselConsumption,
  CoalProduction,
  OverburdenRemoval,
  ProductionTrip,
  EquipmentReading,
  formatNumber,
  DropdownOptions,
} from '../types';

interface DashboardViewProps {
  dieselPurchases: DieselPurchase[];
  dieselConsumptions: DieselConsumption[];
  coalProduction: CoalProduction[];
  overburdenRemovals: OverburdenRemoval[];
  productionTrips: ProductionTrip[];
  equipmentReadings: EquipmentReading[];
  sheetsConnected: boolean;
  onRefresh: () => void;
  isSyncing: boolean;
  options?: DropdownOptions;
  openingBalance?: number;
}

export default function DashboardView({
  dieselPurchases,
  dieselConsumptions,
  coalProduction,
  overburdenRemovals,
  productionTrips,
  equipmentReadings,
  sheetsConnected,
  onRefresh,
  isSyncing,
  options,
  openingBalance,
}: DashboardViewProps) {
  // 1. Core Diesel Stock Calculations
  const workOpeningBalance = openingBalance !== undefined ? openingBalance : 17352;
  const DIESEL_OPENING_BALANCE = workOpeningBalance;
  const totalDiesel = useMemo(() => dieselPurchases.reduce((acc, curr) => acc + curr.quantity, 0), [dieselPurchases]);
  const totalDieselConsumed = useMemo(() => dieselConsumptions.reduce((acc, curr) => acc + (curr.quantity || 0), 0), [dieselConsumptions]);
  const currentDieselStock = DIESEL_OPENING_BALANCE + totalDiesel - totalDieselConsumed;
  const totalDieselAmount = useMemo(() => dieselPurchases.reduce((acc, curr) => acc + (curr.totalAmount || (curr.quantity * (curr.rate || 0))), 0), [dieselPurchases]);

  // Trips and Coal/OB totals - dynamically aggregate from Production & Trip or Coal & OB tabs so data is never 0 or mismatched
  const totalCoal = useMemo(() => {
    const prodCoal = productionTrips.reduce((acc, curr) => acc + (curr.tonesCoal || 0), 0);
    const logCoal = coalProduction.reduce((acc, curr) => acc + (curr.quantity || (curr.tones1st || 0) + (curr.tones2nd || 0) + (curr.tones3rd || 0)), 0);
    return prodCoal > 0 ? prodCoal : logCoal;
  }, [productionTrips, coalProduction]);

  const totalOB = useMemo(() => {
    const prodOB = productionTrips.reduce((acc, curr) => acc + (curr.totalOB || (curr.hardTrip || 0) + (curr.softTrip || 0) + (curr.rhTrip || 0) + (curr.nallahTrip || 0)), 0);
    const logOB = overburdenRemovals.reduce((acc, curr) => acc + (curr.tripCount || (curr.trip1st || 0) + (curr.trip2nd || 0) + (curr.trip3rd || 0)), 0);
    return prodOB > 0 ? prodOB : logOB;
  }, [productionTrips, overburdenRemovals]);

  const totalCoalTrips = useMemo(() => {
    const prodCoalT = productionTrips.reduce((acc, curr) => acc + (curr.coalTrip || 0), 0);
    const logCoalT = coalProduction.reduce((acc, curr) => acc + (curr.tripCount || (curr.trip1st || 0) + (curr.trip2nd || 0) + (curr.trip3rd || 0)), 0);
    return prodCoalT > 0 ? prodCoalT : logCoalT;
  }, [productionTrips, coalProduction]);

  const totalDumperTrips = useMemo(() => {
    const prodTotal = productionTrips.reduce((acc, curr) => acc + (curr.obCoal || 0), 0);
    if (prodTotal > 0) return prodTotal;
    return totalOB + totalCoalTrips;
  }, [productionTrips, totalOB, totalCoalTrips]);

  // Chart 1: Group diesel purchases by date
  const dieselChartData = useMemo(() => {
    const grouped: { [date: string]: number } = {};
    dieselPurchases.forEach(p => {
      const d = p.date;
      if (d) {
        grouped[d] = (grouped[d] || 0) + p.quantity;
      }
    });
    return Object.keys(grouped)
      .sort()
      .map(date => ({
        date: new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        quantity: grouped[date],
      }));
  }, [dieselPurchases]);

  // Chart 2: Group diesel consumptions by date
  const consumptionChartData = useMemo(() => {
    const grouped: { [date: string]: number } = {};
    dieselConsumptions.forEach(c => {
      const d = c.date;
      if (d) {
        grouped[d] = (grouped[d] || 0) + (c.quantity || 0);
      }
    });
    return Object.keys(grouped)
      .sort()
      .map(date => ({
        date: new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        quantity: grouped[date],
      }));
  }, [dieselConsumptions]);

  // Chart 3: Group coal production by date
  const coalChartData = useMemo(() => {
    const grouped: { [date: string]: number } = {};
    if (productionTrips.length > 0) {
      productionTrips.forEach(p => {
        if (p.date) {
          grouped[p.date] = (grouped[p.date] || 0) + (p.tonesCoal || 0);
        }
      });
    }
    const hasProdTones = Object.values(grouped).some(v => v > 0);
    if (!hasProdTones && coalProduction.length > 0) {
      coalProduction.forEach(c => {
        if (c.date) {
          grouped[c.date] = (grouped[c.date] || 0) + (c.quantity || (c.tones1st || 0) + (c.tones2nd || 0) + (c.tones3rd || 0));
        }
      });
    }
    return Object.keys(grouped)
      .sort()
      .map(date => ({
        date: new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        tonnes: grouped[date],
      }));
  }, [productionTrips, coalProduction]);

  // Chart 4: Group Coal Trips and OB Trips by date
  const tripsChartData = useMemo(() => {
    const grouped: { [date: string]: { coalTrips: number; obTrips: number } } = {};
    if (productionTrips.length > 0) {
      productionTrips.forEach(p => {
        if (p.date) {
          if (!grouped[p.date]) {
            grouped[p.date] = { coalTrips: 0, obTrips: 0 };
          }
          grouped[p.date].coalTrips += (p.coalTrip || 0);
          grouped[p.date].obTrips += (p.totalOB || 0);
        }
      });
    }
    const hasProdTrips = Object.values(grouped).some(v => v.coalTrips > 0 || v.obTrips > 0);
    if (!hasProdTrips) {
      coalProduction.forEach(c => {
        if (c.date) {
          if (!grouped[c.date]) grouped[c.date] = { coalTrips: 0, obTrips: 0 };
          grouped[c.date].coalTrips += (c.tripCount || (c.trip1st || 0) + (c.trip2nd || 0) + (c.trip3rd || 0));
        }
      });
      overburdenRemovals.forEach(o => {
        if (o.date) {
          if (!grouped[o.date]) grouped[o.date] = { coalTrips: 0, obTrips: 0 };
          grouped[o.date].obTrips += (o.tripCount || (o.trip1st || 0) + (o.trip2nd || 0) + (o.trip3rd || 0));
        }
      });
    }
    return Object.keys(grouped)
      .sort()
      .map(date => ({
        date: new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        'Coal Trips': grouped[date].coalTrips,
        'OB Trips': grouped[date].obTrips,
      }));
  }, [productionTrips, coalProduction, overburdenRemovals]);

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Upper Status & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold font-sans text-slate-900 tracking-tight">Dashboard Overview</h2>
          <p className="text-sm text-slate-500">Live operational data and key mining indicators.</p>
        </div>
        <div className="flex items-center space-x-3">
          {sheetsConnected && (
            <button
              id="dashboard-refresh-btn"
              onClick={onRefresh}
              disabled={isSyncing}
              className={`flex items-center space-x-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-200 text-sm font-semibold transition-all duration-200 shadow-sm ${isSyncing ? 'opacity-50 pointer-events-none' : ''}`}
            >
              <RefreshCw className={`w-4 h-4 text-indigo-600 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Sheet'}</span>
            </button>
          )}
          <div className="flex items-center space-x-1 px-3 py-1.5 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-lg border border-indigo-100">
            <Database className="w-3.5 h-3.5" />
            <span>{sheetsConnected ? 'Google Sheets Data' : 'Local Sandbox Data'}</span>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-5">
        {/* Live Diesel Stock */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-indigo-50 rounded-xl group-hover:bg-indigo-100 transition-colors">
              <Fuel className="w-6 h-6 text-indigo-600" />
            </div>
            <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2.5 py-1 rounded-full">
              Live Stock
            </span>
          </div>
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">Live Diesel Stock</span>
          <div className="flex flex-col gap-1 mt-2">
            <div>
              <span className="text-2xl font-bold font-sans text-indigo-900">{formatNumber(currentDieselStock)}</span>
              <span className="text-xs font-semibold text-slate-400 ml-1">L</span>
            </div>
            <p className="text-[10px] text-slate-400 font-medium leading-normal mt-1">
              Opening: <b className="text-slate-600">17,352 L</b><br />
              In: <b className="text-emerald-600">+{formatNumber(totalDiesel)} L</b><br />
              Out: <b className="text-rose-600">-{formatNumber(totalDieselConsumed)} L</b>
            </p>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-indigo-500/5 to-transparent rounded-bl-full pointer-events-none" />
        </div>

        {/* Total Diesel Consumed */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-rose-50 rounded-xl group-hover:bg-rose-100 transition-colors">
              <Fuel className="w-6 h-6 text-rose-600" />
            </div>
            <span className="text-[10px] bg-rose-50 text-rose-700 font-bold px-2 py-1 rounded-full flex items-center space-x-0.5">
              <span>Consumed</span>
            </span>
          </div>
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">Total Consumption</span>
          <div className="flex flex-col gap-1 mt-2">
            <div>
              <span className="text-2xl font-bold font-sans text-rose-600">{formatNumber(totalDieselConsumed)}</span>
              <span className="text-xs font-semibold text-slate-400 ml-1">L</span>
            </div>
            <div className="flex items-center space-x-1 bg-rose-50/50 px-2.5 py-1 rounded-lg border border-rose-100/50 w-fit">
              <span className="text-[10px] font-bold text-rose-700">कुल डीजल खपत</span>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-rose-500/5 to-transparent rounded-bl-full pointer-events-none" />
        </div>

        {/* Total Diesel Purchased */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-pink-50 rounded-xl group-hover:bg-pink-100 transition-colors">
              <Fuel className="w-6 h-6 text-pink-600" />
            </div>
            <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2 py-1 rounded-full flex items-center space-x-0.5">
              <span>Purchased</span>
            </span>
          </div>
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">Total Purchase</span>
          <div className="flex flex-col gap-1 mt-2">
            <div>
              <span className="text-2xl font-bold font-sans text-slate-900">{formatNumber(totalDiesel)}</span>
              <span className="text-xs font-semibold text-slate-400 ml-1">L</span>
            </div>
            <div className="flex items-center space-x-1 bg-pink-50/50 px-2 py-1 rounded-lg border border-pink-100/50 w-fit">
              <span className="text-[10px] font-bold text-pink-700">₹{formatNumber(Math.round(totalDieselAmount))}</span>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-pink-500/5 to-transparent rounded-bl-full pointer-events-none" />
        </div>

        {/* Total Coal */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-cyan-50 rounded-xl group-hover:bg-cyan-100 transition-colors">
              <Flame className="w-6 h-6 text-cyan-600" />
            </div>
            <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-2.5 py-1 rounded-full">
              Today
            </span>
          </div>
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">Total Coal Produced</span>
          <div className="flex items-baseline mt-2">
            <span className="text-2xl font-bold font-sans text-slate-900">{formatNumber(totalCoal)}</span>
            <span className="text-xs font-semibold text-slate-400 ml-1">T</span>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-cyan-500/5 to-transparent rounded-bl-full pointer-events-none" />
        </div>

        {/* Total OB */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-emerald-50 rounded-xl group-hover:bg-emerald-100 transition-colors">
              <Layers className="w-6 h-6 text-emerald-600" />
            </div>
            <span className="text-[10px] bg-purple-50 text-purple-700 font-bold px-2.5 py-1 rounded-full">
              Active
            </span>
          </div>
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">Total OB Trips</span>
          <div className="flex items-baseline mt-2">
            <span className="text-2xl font-bold font-sans text-slate-900">{formatNumber(totalOB)}</span>
            <span className="text-xs font-semibold text-slate-400 ml-1">Trips</span>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-emerald-500/5 to-transparent rounded-bl-full pointer-events-none" />
        </div>

        {/* Total Coal Trips */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-amber-50 rounded-xl group-hover:bg-amber-100 transition-colors">
              <Truck className="w-6 h-6 text-amber-600" />
            </div>
            <span className="text-[10px] bg-amber-50 text-amber-700 font-bold px-2.5 py-1 rounded-full">
              Coal
            </span>
          </div>
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">Total Dumper Coal Trip</span>
          <div className="flex items-baseline mt-2">
            <span className="text-2xl font-bold font-sans text-slate-900">{formatNumber(totalCoalTrips)}</span>
            <span className="text-xs font-semibold text-slate-400 ml-1">Trips</span>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-amber-500/5 to-transparent rounded-bl-full pointer-events-none" />
        </div>

        {/* Total Trips */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-rose-50 rounded-xl group-hover:bg-rose-100 transition-colors">
              <Truck className="w-6 h-6 text-rose-600" />
            </div>
            <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2.5 py-1 rounded-full">
              All Shifts
            </span>
          </div>
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block font-sans">Total Dumper Trip OB+Coal</span>
          <div className="flex items-baseline mt-2">
            <span className="text-2xl font-bold font-sans text-slate-900">{formatNumber(totalDumperTrips)}</span>
            <span className="text-xs font-semibold text-slate-400 ml-1">Trips</span>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-rose-500/5 to-transparent rounded-bl-full pointer-events-none" />
        </div>
      </div>

      {/* Charts Bento Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Chart 1: Diesel Purchase Trend */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-96 transition-all duration-200 hover:shadow-md">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-semibold font-sans text-slate-900 text-base">Diesel Purchase Trend (डीजल खरीद)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Purchased diesel stock additions over time (Liters).</p>
            </div>
            <TrendingUp className="w-5 h-5 text-indigo-500 bg-indigo-50 p-1 rounded" />
          </div>
          <div className="flex-1 w-full min-h-0">
            {dieselChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dieselChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dieselGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ec4899" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#ec4899" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff' }}
                    labelStyle={{ fontWeight: 'bold', fontSize: '12px', color: '#94a3b8' }}
                  />
                  <Area type="monotone" dataKey="quantity" name="Purchased Liters" stroke="#ec4899" strokeWidth={2.5} fillOpacity={1} fill="url(#dieselGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                No purchase data available.
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Diesel Consumption Trend */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-96 transition-all duration-200 hover:shadow-md">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-semibold font-sans text-slate-900 text-base">Diesel Consumption Trend (डीजल खपत)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Diesel distributed to heavy equipment over time (Liters).</p>
            </div>
            <TrendingDown className="w-5 h-5 text-rose-500 bg-rose-50 p-1 rounded" />
          </div>
          <div className="flex-1 w-full min-h-0">
            {consumptionChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={consumptionChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="consumeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff' }}
                    labelStyle={{ fontWeight: 'bold', fontSize: '12px', color: '#94a3b8' }}
                  />
                  <Area type="monotone" dataKey="quantity" name="Consumed Liters" stroke="#f59e0b" strokeWidth={2.5} fillOpacity={1} fill="url(#consumeGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                No consumption data available.
              </div>
            )}
          </div>
        </div>

        {/* Chart 3: Coal Production Trend */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-96 transition-all duration-200 hover:shadow-md">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-semibold font-sans text-slate-900 text-base">Coal Production Trend (कोयला उत्पादन)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Output tracked in Metric Tonnes (Tones Coal).</p>
            </div>
            <BarChart2 className="w-5 h-5 text-cyan-500 bg-cyan-50 p-1 rounded" />
          </div>
          <div className="flex-1 w-full min-h-0">
            {coalChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={coalChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff' }}
                    labelStyle={{ fontWeight: 'bold', fontSize: '12px', color: '#94a3b8' }}
                  />
                  <Bar dataKey="tonnes" name="Tonnes" fill="#06b6d4" radius={[4, 4, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                No production data available.
              </div>
            )}
          </div>
        </div>

        {/* Chart 4: Trips Trend Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-96 transition-all duration-200 hover:shadow-md">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold font-sans text-slate-900 text-base">Dumper Trips Trend (डम्पर ट्रिप विवरण)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Coal vs OB (Overburden) trip metrics tracked daily.</p>
            </div>
            <Truck className="w-5 h-5 text-emerald-500 bg-emerald-50 p-1 rounded" />
          </div>
          <div className="flex-1 w-full min-h-0">
            {tripsChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tripsChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff' }}
                    labelStyle={{ fontWeight: 'bold', fontSize: '12px', color: '#94a3b8' }}
                  />
                  <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px', color: '#64748b' }} />
                  <Bar dataKey="Coal Trips" fill="#10b981" radius={[4, 4, 0, 0]} barSize={16} />
                  <Bar dataKey="OB Trips" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                No trip data available.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

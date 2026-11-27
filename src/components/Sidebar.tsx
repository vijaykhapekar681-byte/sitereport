import React from 'react';
import {
  LayoutDashboard,
  Fuel,
  Gauge,
  Droplet,
  Flame,
  Layers,
  Truck,
  Settings,
  Table,
  CloudCheck,
  CloudOff,
  List,
  FileSpreadsheet,
  TrendingUp,
  Calculator,
  ShieldAlert,
  Receipt,
  Wrench,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { TabType } from '../types';

interface SidebarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  sheetsConnected: boolean;
  onOpenSheetsModal: () => void;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  sheetsConnected,
  onOpenSheetsModal,
}: SidebarProps) {
  const categories = [
    {
      title: 'REPORTS & ANALYTICS',
      subtitle: 'रिपोर्ट और विश्लेषण',
      items: [
        { id: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard, tag: 'View' },
        { id: 'equipment_performance', label: 'Performance & Alerts', icon: ShieldAlert, tag: 'Alert' },
        { id: 'fuel_analytics', label: 'Fuel Analytics', icon: Fuel, tag: 'Fuel' },
        { id: 'daily_report', label: 'Daily Report', icon: FileSpreadsheet, tag: 'Report' },
        { id: 'dpr', label: 'DPR (Performance)', icon: TrendingUp, tag: 'DPR' },
        { id: 'hiring_billing', label: 'Hiring & Billing', icon: Receipt, tag: 'Bill' },
        { id: 'factor_production', label: 'Factor & Ratio', icon: Calculator, tag: 'WCL' },
        { id: 'data_viewer', label: 'All Data Grid', icon: Table, tag: 'Table' },
      ],
    },
    {
      title: 'DAILY DATA ENTRY',
      subtitle: 'दैनिक डेटा एंट्री',
      items: [
        { id: 'diesel_purchase', label: 'Diesel Purchase', icon: Fuel, tag: 'Form' },
        { id: 'equipment_reading', label: 'HMR / KM Reading', icon: Gauge, tag: 'Form' },
        { id: 'diesel_consumption', label: 'Diesel Consumption', icon: Droplet, tag: 'Form' },
        { id: 'coal', label: 'Coal Production', icon: Flame, tag: 'Form' },
        { id: 'ob', label: 'OB Trip', icon: Layers, tag: 'Form' },
        { id: 'production_trip', label: 'Production & Trip', icon: Truck, tag: 'Form' },
      ],
    },
    {
      title: 'CONTRACT & STATUTORY REPORTS',
      subtitle: 'अनुबंध, बिलिंग व विशिष्ट रिपोर्टें',
      items: [
        { id: 're', label: 'RE / Running Bill', icon: Receipt, tag: 'RE' },
        { id: 'diesel_reconciliation', label: 'Diesel Reconciliation', icon: Fuel, tag: 'HSD' },
        { id: 'measurement_book', label: 'Measurement Book (MB)', icon: BookOpen, tag: 'MB' },
        { id: 'equipment_utilization', label: 'Machine Availability', icon: Gauge, tag: 'MA%' },
        { id: 'subcontractor_billing', label: 'Subcontractor Billing', icon: Truck, tag: 'Sub-C' },
        { id: 'hindrance', label: 'Hindrance (बाधा पंजी)', icon: AlertTriangle, tag: 'EoT' },
        { id: 'escalation', label: 'Price Escalation', icon: TrendingUp, tag: 'मूल्य' },
      ],
    },
    {
      title: 'SYSTEM CONFIG',
      subtitle: 'सिस्टम सेटअप',
      items: [
        { id: 'equipment_master', label: 'Equipment & Serial No.', icon: Wrench, tag: 'Master' },
        { id: 'manage_lists', label: 'Manage Lists', icon: List, tag: 'Config' },
        { id: 'manage_columns', label: 'Manage Columns', icon: Settings, tag: 'Config' },
      ],
    },
  ] as const;

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col h-screen fixed left-0 top-0 text-slate-800 shadow-sm z-30">
      {/* Brand Section */}
      <div className="p-5 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-md shadow-indigo-100 shrink-0">
            <Truck className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <h1 className="font-sans font-bold text-lg text-slate-900 tracking-tight leading-none">MineMS</h1>
            <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">Coal & OB System</span>
          </div>
        </div>
      </div>

      {/* Navigation List grouped by Category */}
      <nav className="flex-1 px-4 py-4 space-y-6 overflow-y-auto custom-scrollbar">
        {categories.map((category, catIdx) => (
          <div key={catIdx} className="space-y-1.5">
            {/* Category Header */}
            <div className="px-3 flex flex-col mb-2">
              <span className="text-[10px] font-extrabold text-slate-400 tracking-wider uppercase">
                {category.title}
              </span>
              <span className="text-[9px] font-medium text-indigo-500/80 tracking-wide">
                {category.subtitle}
              </span>
            </div>

            {/* Category Items */}
            <div className="space-y-1">
              {category.items.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                
                // Customize active styles based on reporting vs forms
                const activeBg = catIdx === 0 
                  ? 'bg-indigo-50 text-indigo-600 border-l-4 border-indigo-600 font-semibold pl-3' 
                  : catIdx === 1 
                  ? 'bg-emerald-50 text-emerald-700 border-l-4 border-emerald-600 font-semibold pl-3' 
                  : 'bg-slate-100 text-slate-900 border-l-4 border-slate-700 font-semibold pl-3';

                const iconActiveColor = catIdx === 0
                  ? 'text-indigo-600'
                  : catIdx === 1
                  ? 'text-emerald-600'
                  : 'text-slate-700';

                return (
                  <button
                    key={item.id}
                    id={`nav-${item.id}`}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                      isActive
                        ? activeBg
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? iconActiveColor : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </div>

                    {/* Subtle tags for better visual categorization */}
                    {item.tag && (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider ${
                        isActive 
                          ? 'bg-white/90 shadow-2xs' 
                          : item.tag === 'View' || item.tag === 'Report' 
                          ? 'bg-indigo-50 text-indigo-500 text-[8px]' 
                          : item.tag === 'Form' 
                          ? 'bg-emerald-50 text-emerald-600 text-[8px]'
                          : 'bg-slate-100 text-slate-500 text-[8px]'
                      }`}>
                        {item.tag}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            
            {/* Separator line between sections except the last one */}
            {catIdx < categories.length - 1 && (
              <div className="pt-2 border-b border-slate-100" />
            )}
          </div>
        ))}
      </nav>

      {/* Connection Indicator in Footer */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/50">
        <div className="flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Sync Status</span>
            <div className="flex items-center space-x-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${sheetsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-pulse'}`} />
              <span className="text-xs font-semibold text-slate-700">
                {sheetsConnected ? 'Live Sheets' : 'Offline Mode'}
              </span>
            </div>
          </div>

          <button
            id="sidebar-sheets-toggle"
            onClick={onOpenSheetsModal}
            className={`w-full py-2 px-3 rounded-lg text-xs font-medium border flex items-center justify-center space-x-2 transition-all duration-200 ${
              sheetsConnected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm'
            }`}
          >
            {sheetsConnected ? (
              <>
                <CloudCheck className="w-4 h-4 text-emerald-600" />
                <span>Configure Sheets</span>
              </>
            ) : (
              <>
                <CloudOff className="w-4 h-4 text-slate-400" />
                <span>Connect Sheets</span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}

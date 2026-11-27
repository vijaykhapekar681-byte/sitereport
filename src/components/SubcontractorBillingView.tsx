import React, { useState, useMemo } from 'react';
import {
  Truck,
  DollarSign,
  Fuel,
  Download,
  Printer,
  Plus,
  Check,
  X,
  Edit2,
  Trash2,
  CheckCircle2,
  Clock,
  Building2,
  FileSpreadsheet,
  Layers,
  ArrowDownRight,
  ShieldCheck
} from 'lucide-react';
import { SubcontractorBillingRecord } from '../types';

interface SubcontractorBillingViewProps {
  records: SubcontractorBillingRecord[];
  onAddRecord: (record: SubcontractorBillingRecord) => void;
  onUpdateRecord: (record: SubcontractorBillingRecord) => void;
  onDeleteRecord: (id: string) => void;
  activeProjectName?: string;
}

export default function SubcontractorBillingView({
  records = [],
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  activeProjectName = 'Current Mining Tender'
}: SubcontractorBillingViewProps) {
  const [selectedRecord, setSelectedRecord] = useState<SubcontractorBillingRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<SubcontractorBillingRecord | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [vendorFilter, setVendorFilter] = useState<string>('All');

  // Form State
  const [formData, setFormData] = useState<Partial<SubcontractorBillingRecord>>({
    billNo: `SC-BILL-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`,
    billingPeriod: `${new Date().toLocaleString('default', { month: 'short' })} 01-15, ${new Date().getFullYear()}`,
    subcontractorName: 'Kailash Roadways & Logistics',
    workType: 'OB_TRANSPORT',
    rateType: 'PER_TRIP',
    rate: 185,
    leadKm: 2.5,
    tripsCount: 1420,
    measuredQuantity: 22720,
    grossAmount: 262700,
    dieselIssuedLiters: 1150,
    dieselRate: 95.50,
    dieselDeductionAmount: 109825,
    advanceDeductionAmount: 20000,
    retentionAmount: 13135,
    tdsAmount: 2627,
    netPayableAmount: 117113,
    status: 'Approved',
    vehicleNumbers: 'JH01-DB-4512, JH01-DB-4518, JH02-K-9082',
    remarks: 'Fortnightly tipper trip billing verified with pit weighbridge and token log sheets.',
  });

  const calculateBilling = (overrides: Partial<SubcontractorBillingRecord>) => {
    const rateType = overrides.rateType !== undefined ? overrides.rateType : (formData.rateType || 'PER_TRIP');
    const rate = overrides.rate !== undefined ? overrides.rate : (formData.rate || 0);
    const trips = overrides.tripsCount !== undefined ? overrides.tripsCount : (formData.tripsCount || 0);
    const qty = overrides.measuredQuantity !== undefined ? overrides.measuredQuantity : (formData.measuredQuantity || 0);

    let gross = 0;
    if (rateType === 'PER_TRIP') {
      gross = Math.round(trips * rate);
    } else if (rateType === 'PER_BCM' || rateType === 'PER_TONNE') {
      gross = Math.round(qty * rate);
    } else {
      gross = Math.round(qty * rate);
    }

    const dLiters = overrides.dieselIssuedLiters !== undefined ? overrides.dieselIssuedLiters : (formData.dieselIssuedLiters || 0);
    const dRate = overrides.dieselRate !== undefined ? overrides.dieselRate : (formData.dieselRate || 95.50);
    const dDeduction = Math.round(dLiters * dRate);

    const advDeduction = overrides.advanceDeductionAmount !== undefined ? overrides.advanceDeductionAmount : (formData.advanceDeductionAmount || 0);
    const retention = Math.round(gross * 0.05); // Standard 5% retention
    const tds = Math.round(gross * 0.01); // 1% TDS for transporters u/s 194C

    const totalDeductions = dDeduction + advDeduction + retention + tds;
    const net = Math.max(0, gross - totalDeductions);

    setFormData(prev => ({
      ...prev,
      ...overrides,
      rateType,
      rate,
      tripsCount: trips,
      measuredQuantity: qty,
      grossAmount: gross,
      dieselIssuedLiters: dLiters,
      dieselRate: dRate,
      dieselDeductionAmount: dDeduction,
      advanceDeductionAmount: advDeduction,
      retentionAmount: retention,
      tdsAmount: tds,
      netPayableAmount: net,
    }));
  };

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setFormData({
      billNo: `SC-BILL-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`,
      billingPeriod: `${new Date().toLocaleString('default', { month: 'short' })} 01-15, ${new Date().getFullYear()}`,
      subcontractorName: 'Kailash Roadways & Logistics',
      workType: 'OB_TRANSPORT',
      rateType: 'PER_TRIP',
      rate: 185,
      leadKm: 2.5,
      tripsCount: 1420,
      measuredQuantity: 22720,
      grossAmount: 262700,
      dieselIssuedLiters: 1150,
      dieselRate: 95.50,
      dieselDeductionAmount: 109825,
      advanceDeductionAmount: 20000,
      retentionAmount: 13135,
      tdsAmount: 2627,
      netPayableAmount: 117113,
      status: 'Approved',
      vehicleNumbers: 'JH01-DB-4512, JH01-DB-4518, JH02-K-9082',
      remarks: 'Fortnightly tipper trip billing verified with pit weighbridge and token log sheets.',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rec: SubcontractorBillingRecord) => {
    setEditingRecord(rec);
    setFormData({ ...rec });
    setIsModalOpen(true);
  };

  const getVendor = (r: SubcontractorBillingRecord) => r.subcontractorName || r.vendorName || 'Subcontractor';
  const getPeriod = (r: SubcontractorBillingRecord) => r.billingPeriod || (r.billingPeriodFrom ? `${r.billingPeriodFrom} to ${r.billingPeriodTo}` : 'Current Period');
  const getWork = (r: SubcontractorBillingRecord) => String(r.workType || r.materialType || 'HAULAGE').replace(/_/g, ' ');
  const getRateType = (r: SubcontractorBillingRecord) => r.rateType || 'PER_TRIP';
  const getRate = (r: SubcontractorBillingRecord) => r.rate !== undefined ? r.rate : (r.ratePerUnit !== undefined ? r.ratePerUnit : 0);
  const getLead = (r: SubcontractorBillingRecord) => r.leadKm !== undefined ? r.leadKm : (r.leadDistanceKm !== undefined ? r.leadDistanceKm : 0);
  const getTrips = (r: SubcontractorBillingRecord) => r.tripsCount !== undefined ? r.tripsCount : (r.totalTrips !== undefined ? r.totalTrips : 0);
  const getQty = (r: SubcontractorBillingRecord) => r.measuredQuantity !== undefined ? r.measuredQuantity : (r.totalQuantity !== undefined ? r.totalQuantity : 0);
  const getGross = (r: SubcontractorBillingRecord) => r.grossAmount || 0;
  const getDieselLiters = (r: SubcontractorBillingRecord) => r.dieselIssuedLiters !== undefined ? r.dieselIssuedLiters : (r.dieselAdvanceLiters !== undefined ? r.dieselAdvanceLiters : 0);
  const getDieselDeduction = (r: SubcontractorBillingRecord) => r.dieselDeductionAmount !== undefined ? r.dieselDeductionAmount : (r.dieselAdvanceAmount !== undefined ? r.dieselAdvanceAmount : 0);
  const getAdvanceDeduction = (r: SubcontractorBillingRecord) => r.advanceDeductionAmount !== undefined ? r.advanceDeductionAmount : (r.cashAdvanceAmount !== undefined ? r.cashAdvanceAmount : 0);
  const getRetention = (r: SubcontractorBillingRecord) => r.retentionAmount !== undefined ? r.retentionAmount : 0;
  const getTds = (r: SubcontractorBillingRecord) => r.tdsAmount !== undefined ? r.tdsAmount : 0;
  const getNet = (r: SubcontractorBillingRecord) => r.netPayableAmount || 0;
  const getStatus = (r: SubcontractorBillingRecord) => r.status || 'Draft';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = formData.subcontractorName || formData.vendorName;
    if (!formData.billNo || !vendor) return;

    const payload: SubcontractorBillingRecord = {
      ...(formData as SubcontractorBillingRecord),
      id: editingRecord ? editingRecord.id : `sc_${Date.now()}`,
      vendorName: vendor,
      subcontractorName: vendor,
      workType: formData.workType || 'OB_TRANSPORT',
      materialType: (formData.materialType || 'OVERBURDEN') as any,
      rateType: formData.rateType || 'PER_TRIP',
      rate: Number(formData.rate) || 0,
      ratePerUnit: Number(formData.rate) || 0,
      leadKm: Number(formData.leadKm) || 0,
      leadDistanceKm: Number(formData.leadKm) || 0,
      tripsCount: Number(formData.tripsCount) || 0,
      totalTrips: Number(formData.tripsCount) || 0,
      measuredQuantity: Number(formData.measuredQuantity) || 0,
      totalQuantity: Number(formData.measuredQuantity) || 0,
      grossAmount: Number(formData.grossAmount) || 0,
      dieselIssuedLiters: Number(formData.dieselIssuedLiters) || 0,
      dieselAdvanceLiters: Number(formData.dieselIssuedLiters) || 0,
      dieselRate: Number(formData.dieselRate) || 95.5,
      dieselDeductionAmount: Number(formData.dieselDeductionAmount) || 0,
      dieselAdvanceAmount: Number(formData.dieselDeductionAmount) || 0,
      advanceDeductionAmount: Number(formData.advanceDeductionAmount) || 0,
      cashAdvanceAmount: Number(formData.advanceDeductionAmount) || 0,
      maintenanceAdvanceAmount: Number(formData.maintenanceAdvanceAmount) || 0,
      retentionAmount: Number(formData.retentionAmount) || 0,
      tdsAmount: Number(formData.tdsAmount) || 0,
      tdsPercent: 1,
      penaltyAmount: 0,
      totalDeductions: (Number(formData.dieselDeductionAmount) || 0) + (Number(formData.advanceDeductionAmount) || 0) + (Number(formData.retentionAmount) || 0) + (Number(formData.tdsAmount) || 0),
      netPayableAmount: Number(formData.netPayableAmount) || 0,
      status: formData.status || 'Approved',
      billingPeriod: formData.billingPeriod || '',
      billingPeriodFrom: formData.billingPeriodFrom || new Date().toISOString().split('T')[0],
      billingPeriodTo: formData.billingPeriodTo || new Date().toISOString().split('T')[0],
      vehicleType: formData.vehicleType || 'Tipper',
      vehicleNumbers: formData.vehicleNumbers || '',
      remarks: formData.remarks || '',
      createdAt: editingRecord ? (editingRecord.createdAt || new Date().toISOString()) : new Date().toISOString(),
    };

    if (editingRecord) {
      onUpdateRecord(payload);
    } else {
      onAddRecord(payload);
    }
    setIsModalOpen(false);
  };

  const uniqueVendors = useMemo(() => {
    const list = records.map(r => getVendor(r)).filter(Boolean);
    return Array.from(new Set(list));
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const status = getStatus(r);
      const vendor = getVendor(r);
      const matchesStatus = activeFilter === 'All' || status === activeFilter;
      const matchesVendor = vendorFilter === 'All' || vendor === vendorFilter;
      return matchesStatus && matchesVendor;
    });
  }, [records, activeFilter, vendorFilter]);

  const kpis = useMemo(() => {
    const totalGross = records.reduce((sum, r) => sum + getGross(r), 0);
    const totalDieselDeduction = records.reduce((sum, r) => sum + getDieselDeduction(r), 0);
    const totalNetPayable = records.reduce((sum, r) => sum + getNet(r), 0);
    const totalTrips = records.reduce((sum, r) => sum + getTrips(r), 0);
    return { totalGross, totalDieselDeduction, totalNetPayable, totalTrips };
  }, [records]);

  // Export to CSV
  const handleExportCSV = () => {
    let csv = ['Bill No,Subcontractor,Period,Work Type,Trips,Quantity,Rate,Gross Amount,Diesel Issued (Ltr),Diesel Deduction,Advance Deduction,Retention,TDS,Net Payable,Status,Vehicles'];
    records.forEach(r => {
      csv.push([
        `"${r.billNo || ''}"`,
        `"${getVendor(r)}"`,
        `"${getPeriod(r)}"`,
        `"${getWork(r)}"`,
        getTrips(r),
        getQty(r),
        getRate(r),
        getGross(r),
        getDieselLiters(r),
        getDieselDeduction(r),
        getAdvanceDeduction(r),
        getRetention(r),
        getTds(r),
        getNet(r),
        getStatus(r),
        `"${r.vehicleNumbers || r.vehicleType || ''}"`
      ].join(','));
    });
    const blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Subcontractor_Tipper_Billing_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 bg-blue-500/10 text-blue-600 rounded-xl">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Subcontractor & Tipper Billing (सब-कॉन्ट्रैक्टर एवं टिपर बिलिंग)
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {activeProjectName} — Tipper Trip Invoicing, Fuel Recovery Deductions & Net Payout Certificates
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2.5 print:hidden">
          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Vendor Bill (नया बिल बनाएं)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-slate-400">Total Billed Gross (कुल देय राशि)</span>
          <h3 className="text-2xl font-black text-slate-900 font-mono mt-1">
            ₹{kpis.totalGross.toLocaleString('en-IN')}
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            Total subcontractor earnings before deductions
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-amber-600">Diesel Deductions (डीजल कटौती)</span>
          <h3 className="text-2xl font-black text-amber-700 font-mono mt-1">
            ₹{kpis.totalDieselDeduction.toLocaleString('en-IN')}
          </h3>
          <p className="text-[11px] text-amber-700/90 mt-1 font-medium">
            Fuel issued to subcontractor tippers
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-emerald-600">Net Payable (शुद्ध भुगतान राशि)</span>
          <h3 className="text-2xl font-black text-emerald-700 font-mono mt-1">
            ₹{kpis.totalNetPayable.toLocaleString('en-IN')}
          </h3>
          <p className="text-[11px] text-emerald-600/90 mt-1 font-medium">
            After Diesel, Advance, Retention & TDS
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-black tracking-wider uppercase text-blue-600">Total Tipper Trips (कुल ट्रिप्स)</span>
          <h3 className="text-2xl font-black text-blue-700 font-mono mt-1">
            {kpis.totalTrips.toLocaleString('en-IN')} <span className="text-xs font-bold text-blue-800 font-sans">Trips</span>
          </h3>
          <p className="text-[11px] text-blue-600/90 mt-1 font-medium">
            Recorded by pit weighbridge & token logs
          </p>
        </div>
      </div>

      {/* Filter and Vendor Select */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center space-x-2 overflow-x-auto">
          {['All', 'Approved', 'Paid', 'Partially_Paid', 'Draft'].map(st => (
            <button
              key={st}
              onClick={() => setActiveFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                activeFilter === st ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="flex items-center space-x-2">
          <label className="text-xs font-bold text-slate-500 whitespace-nowrap">Vendor:</label>
          <select
            value={vendorFilter}
            onChange={e => setVendorFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
          >
            <option value="All">All Subcontractors</option>
            {uniqueVendors.map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black tracking-wider uppercase text-[10px]">
                <th className="py-3 px-4">Bill No / Period</th>
                <th className="py-3 px-4">Subcontractor Name</th>
                <th className="py-3 px-4">Work / Rate</th>
                <th className="py-3 px-4 text-center">Trips / Qty</th>
                <th className="py-3 px-4 text-right">Gross Amount</th>
                <th className="py-3 px-4 text-right">Diesel Rec (₹)</th>
                <th className="py-3 px-4 text-right">Net Payable</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400 font-medium">
                    No subcontractor bills found. Click &quot;New Vendor Bill&quot; to generate an invoice.
                  </td>
                </tr>
              ) : (
                filteredRecords.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4">
                      <span className="font-extrabold text-slate-900">{r.billNo || 'N/A'}</span>
                      <p className="text-[10px] text-slate-500">{getPeriod(r)}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-black text-slate-800 flex items-center space-x-1">
                        <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{getVendor(r)}</span>
                      </span>
                      {(r.vehicleNumbers || r.vehicleType) && (
                        <p className="text-[10px] text-slate-400 font-mono truncate max-w-[180px]" title={r.vehicleNumbers || r.vehicleType}>
                          {r.vehicleNumbers || r.vehicleType}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-800">{getWork(r)}</span>
                      <p className="text-[10px] text-slate-500 font-mono">
                        @ ₹{getRate(r)}/{getRateType(r) === 'PER_TRIP' ? 'Trip' : getRateType(r) === 'PER_BCM' ? 'BCM' : 'MT'} ({getLead(r)}km lead)
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-800">
                      {getTrips(r) ? `${getTrips(r)} Trips` : `${getQty(r)} BCM`}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-800">
                      ₹{getGross(r).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-800">
                      -₹{getDieselDeduction(r).toLocaleString('en-IN')}
                      <span className="text-[9px] text-slate-400 block font-sans">({getDieselLiters(r)} L)</span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-black text-emerald-700 text-sm">
                      ₹{getNet(r).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black inline-block ${
                        getStatus(r) === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : getStatus(r) === 'Approved'
                          ? 'bg-blue-100 text-blue-800'
                          : getStatus(r) === 'Partially_Paid'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {getStatus(r).replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center print:hidden">
                      <div className="flex items-center justify-center space-x-1">
                        <button
                          onClick={() => setSelectedRecord(r)}
                          className="p-1.5 hover:bg-slate-100 text-blue-600 rounded-lg transition"
                          title="View Official Payment Voucher & Print"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(r)}
                          className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete bill ${r.billNo}?`)) {
                              onDeleteRecord(r.id);
                            }
                          }}
                          className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Printable Payment Certificate Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between print:hidden">
              <div className="flex items-center space-x-2">
                <Truck className="w-5 h-5 text-blue-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">
                  Subcontractor Payment Voucher (उप-ठेकेदार भुगतान प्रमाणक)
                </h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Voucher</span>
                </button>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 overflow-y-auto space-y-6 text-slate-900 font-sans">
              <div className="text-center border-b pb-4 border-slate-300">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">CONTRACTOR & TRANSPORTER SETTLEMENT STATEMENT</span>
                <h2 className="text-lg font-black tracking-tight uppercase mt-0.5">SUBCONTRACTOR PAYMENT VOUCHER</h2>
                <p className="text-xs text-slate-700 font-bold">{activeProjectName}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-600 mt-2 font-mono">
                  <span><strong>Bill No:</strong> {selectedRecord.billNo || 'N/A'}</span>
                  <span><strong>Period:</strong> {getPeriod(selectedRecord)}</span>
                  <span><strong>Vendor:</strong> {getVendor(selectedRecord)}</span>
                </div>
              </div>

              {/* Bill Details */}
              <div className="border border-slate-300 rounded-xl overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-black text-slate-800">
                      <th className="py-2.5 px-3 text-left">Description of Work</th>
                      <th className="py-2.5 px-3 text-center">Volume / Trips</th>
                      <th className="py-2.5 px-3 text-right">Agreed Rate</th>
                      <th className="py-2.5 px-3 text-right">Gross Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    <tr>
                      <td className="py-3 px-3 font-sans">
                        <strong className="text-slate-900">{getWork(selectedRecord)}</strong>
                        <p className="text-[10px] text-slate-500 mt-0.5">Lead: {getLead(selectedRecord)} km | Rate Type: {getRateType(selectedRecord)}</p>
                        {(selectedRecord.vehicleNumbers || selectedRecord.vehicleType) && (
                          <p className="text-[10px] text-slate-400 mt-0.5 font-mono">Vehicles: {selectedRecord.vehicleNumbers || selectedRecord.vehicleType}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-bold">
                        {getTrips(selectedRecord) ? `${getTrips(selectedRecord)} Trips` : `${getQty(selectedRecord)} BCM`}
                      </td>
                      <td className="py-3 px-3 text-right font-bold">
                        ₹{getRate(selectedRecord)}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-slate-900">
                        ₹{getGross(selectedRecord).toLocaleString('en-IN')}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-black text-slate-900 border-t-2 border-slate-300">
                      <td colSpan={3} className="py-2.5 px-3 text-right uppercase tracking-wider text-[11px] font-sans">
                        Total Gross Earnings (A):
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-sm">
                        ₹{getGross(selectedRecord).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Deductions Breakdown */}
              <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-200 text-xs space-y-2">
                <span className="font-bold text-rose-950 uppercase tracking-wider text-[10px]">
                  Authorized Recoveries & Deductions (B):
                </span>
                <div className="grid grid-cols-2 gap-3 text-slate-700 font-mono">
                  <div className="flex justify-between border-b pb-1 border-rose-100">
                    <span>1. Diesel Issue ({getDieselLiters(selectedRecord)} L @ ₹{selectedRecord.dieselRate || 95.5}):</span>
                    <span className="font-bold text-rose-700">-₹{getDieselDeduction(selectedRecord).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between border-b pb-1 border-rose-100">
                    <span>2. Cash / Site Advance:</span>
                    <span className="font-bold text-rose-700">-₹{getAdvanceDeduction(selectedRecord).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between border-b pb-1 border-rose-100">
                    <span>3. Security Retention (5%):</span>
                    <span className="font-bold text-rose-700">-₹{getRetention(selectedRecord).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between border-b pb-1 border-rose-100">
                    <span>4. TDS on Transport (1%):</span>
                    <span className="font-bold text-rose-700">-₹{getTds(selectedRecord).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Net Payout Banner */}
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center justify-between text-emerald-950">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider">NET PAYABLE AMOUNT (A - B)</span>
                  <h3 className="text-2xl font-black font-mono mt-0.5">
                    ₹{getNet(selectedRecord).toLocaleString('en-IN')}
                  </h3>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-black uppercase tracking-wider">Payment Status</span>
                  <span className="block px-3 py-1 bg-emerald-600 text-white rounded-xl text-xs font-black mt-1">
                    {getStatus(selectedRecord).replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              {selectedRecord.remarks && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                  <strong>Billing Remarks:</strong> {selectedRecord.remarks}
                </div>
              )}

              {/* Signatures */}
              <div className="pt-12 grid grid-cols-3 gap-8 text-center text-xs font-bold text-slate-700">
                <div className="border-t border-slate-400 pt-2">
                  <p>Prepared By</p>
                  <p className="text-[10px] text-slate-400 font-normal">Site Billing Clerk</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p>Verified & Checked</p>
                  <p className="text-[10px] text-slate-400 font-normal">Project Manager / Accounts</p>
                </div>
                <div className="border-t border-slate-400 pt-2">
                  <p>Receiver Signature</p>
                  <p className="text-[10px] text-slate-400 font-normal">{getVendor(selectedRecord)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Truck className="w-5 h-5 text-blue-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">
                  {editingRecord ? 'Edit Subcontractor Bill' : 'New Subcontractor & Tipper Bill (नया बिल बनाएं)'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Bill No</label>
                  <input
                    type="text"
                    required
                    value={formData.billNo || ''}
                    onChange={e => setFormData({ ...formData, billNo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subcontractor / Transporter Name</label>
                  <input
                    type="text"
                    required
                    value={formData.subcontractorName || ''}
                    onChange={e => setFormData({ ...formData, subcontractorName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Billing Period</label>
                  <input
                    type="text"
                    required
                    value={formData.billingPeriod || ''}
                    onChange={e => setFormData({ ...formData, billingPeriod: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Work Type</label>
                  <select
                    value={formData.workType || 'OB_TRANSPORT'}
                    onChange={e => setFormData({ ...formData, workType: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  >
                    <option value="OB_TRANSPORT">OB Transport (डंपर ट्रिप)</option>
                    <option value="COAL_HAULAGE">Coal Haulage (कोयला ढुलाई)</option>
                    <option value="DRILL_BLAST">Drilling & Blasting Subcontract</option>
                    <option value="DOZER_HIRING">Dozer / Machinery Hiring</option>
                    <option value="WATER_TANKER">Water Sprinkling Tanker</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Rate Type</label>
                  <select
                    value={formData.rateType || 'PER_TRIP'}
                    onChange={e => calculateBilling({ rateType: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  >
                    <option value="PER_TRIP">Per Trip (प्रति ट्रिप)</option>
                    <option value="PER_BCM">Per BCM</option>
                    <option value="PER_TONNE">Per Metric Tonne</option>
                    <option value="HOURLY">Per Hour</option>
                  </select>
                </div>
              </div>

              {/* Quantity & Rate */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <span className="text-xs font-black text-slate-800 flex items-center space-x-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-blue-600" />
                  <span>Production Quantity & Agreed Rate</span>
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Trips Count</label>
                    <input
                      type="number"
                      value={formData.tripsCount || 0}
                      onChange={e => calculateBilling({ tripsCount: parseInt(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Rate (₹)</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      value={formData.rate || 0}
                      onChange={e => calculateBilling({ rate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Gross Amount (A)</label>
                    <div className="px-2.5 py-1.5 bg-blue-50 border border-blue-200 text-blue-900 rounded-lg text-xs font-mono font-black">
                      ₹{(formData.grossAmount || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Deductions Section */}
              <div className="p-3.5 bg-rose-50/50 rounded-xl border border-rose-200/80 space-y-2">
                <span className="text-xs font-black text-rose-950 flex items-center space-x-1.5">
                  <ArrowDownRight className="w-3.5 h-3.5 text-rose-600" />
                  <span>Deductions & Recoveries (कटौती विवरण)</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Diesel Issued (Ltrs)</label>
                    <input
                      type="number"
                      value={formData.dieselIssuedLiters || 0}
                      onChange={e => calculateBilling({ dieselIssuedLiters: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Diesel Rec (₹)</label>
                    <div className="px-2 py-1 bg-white border border-slate-200 text-rose-700 rounded-lg text-xs font-mono font-bold">
                      -₹{(formData.dieselDeductionAmount || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Advance Rec (₹)</label>
                    <input
                      type="number"
                      value={formData.advanceDeductionAmount || 0}
                      onChange={e => calculateBilling({ advanceDeductionAmount: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">TDS + Ret (₹)</label>
                    <div className="px-2 py-1 bg-white border border-slate-200 text-rose-700 rounded-lg text-xs font-mono font-bold">
                      -₹{((formData.retentionAmount || 0) + (formData.tdsAmount || 0)).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Payable Highlight */}
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center justify-between text-emerald-950">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider">NET PAYABLE (शुद्ध भुगतान)</span>
                  <h4 className="text-xl font-black font-mono mt-0.5">
                    ₹{(formData.netPayableAmount || 0).toLocaleString('en-IN')}
                  </h4>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Status</label>
                  <select
                    value={formData.status || 'Approved'}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="px-3 py-1 bg-white border border-emerald-300 rounded-xl text-xs font-bold text-slate-800"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Approved">Approved</option>
                    <option value="Partially_Paid">Partially Paid</option>
                    <option value="Paid">Paid (भुगतान पूर्ण)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Vehicle Numbers</label>
                <input
                  type="text"
                  placeholder="e.g. JH01-DB-4512, JH01-DB-4518"
                  value={formData.vehicleNumbers || ''}
                  onChange={e => setFormData({ ...formData, vehicleNumbers: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={formData.remarks || ''}
                  onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center space-x-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Vendor Bill (बिल सेव करें)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

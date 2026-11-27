import React, { useState, useMemo } from 'react';
import {
  Wrench,
  Search,
  Plus,
  Edit2,
  Trash2,
  Check,
  X,
  ShieldCheck,
  Download,
  Upload,
  AlertCircle,
  Clock,
  Sparkles,
  Layers,
  Filter,
  ArrowUpDown,
  Tag,
  Hash
} from 'lucide-react';
import { EquipmentMaster, DropdownOptions } from '../types';

interface EquipmentMasterViewProps {
  equipmentMaster?: EquipmentMaster[];
  equipmentList?: EquipmentMaster[];
  onUpdateEquipmentMaster?: (newList: EquipmentMaster[]) => void;
  onUpdateEquipmentList?: (newList: EquipmentMaster[]) => void;
  options: DropdownOptions;
  onUpdateOptions?: (newOptions: DropdownOptions) => void;
  onNavigateToDpr?: () => void;
}

export default function EquipmentMasterView({
  equipmentMaster,
  equipmentList: propEquipmentList,
  onUpdateEquipmentMaster,
  onUpdateEquipmentList,
  options,
  onUpdateOptions,
  onNavigateToDpr,
}: EquipmentMasterViewProps) {
  const equipmentList = equipmentMaster || propEquipmentList || [];
  const handleUpdate = (newList: EquipmentMaster[]) => {
    if (onUpdateEquipmentMaster) onUpdateEquipmentMaster(newList);
    if (onUpdateEquipmentList) onUpdateEquipmentList(newList);
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [onlyMissingSerial, setOnlyMissingSerial] = useState<boolean>(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentMaster | null>(null);

  // Form State
  const [formEquipmentNo, setFormEquipmentNo] = useState('');
  const [formType, setFormType] = useState('Excavator');
  const [formSerialNo, setFormSerialNo] = useState('');
  const [formModel, setFormModel] = useState('');
  const [formMake, setFormMake] = useState('');
  const [formOwner, setFormOwner] = useState('');
  const [formRemarks, setFormRemarks] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const categories = useMemo(() => {
    const list = [
      'All',
      'Excavator',
      'Dozer',
      'Grader',
      'Drill Machine',
      'JCB & Loader',
      'Tipper',
      'Water Tanker',
      'Diesel Tanker',
      'Lmv & Utilities',
      'Other'
    ];
    if (options?.equipmentTypes) {
      options.equipmentTypes.forEach(t => {
        if (t.toLowerCase() !== 'lmv' && !list.includes(t)) {
          list.push(t);
        }
      });
    }
    return list;
  }, [options?.equipmentTypes]);

  const equipmentTypeOptions = useMemo(() => {
    const fromOptions = (options?.equipmentTypes || []).filter(t => t.toLowerCase() !== 'lmv');
    const base = [
      'Excavator',
      'Dozer',
      'Grader',
      'Drill Machine',
      'JCB & Loader',
      'Tipper',
      'Water Tanker',
      'Diesel Tanker',
      'Lmv & Utilities',
      'Other'
    ];
    const set = new Set([...base, ...fromOptions]);
    if (formType && formType.toLowerCase() !== 'lmv') set.add(formType);
    return Array.from(set);
  }, [options?.equipmentTypes, formType]);

  // Quick statistics
  const stats = useMemo(() => {
    const total = equipmentList.length;
    const withSerial = equipmentList.filter(x => (x.serialNo || '').trim().length > 0).length;
    const missingSerial = total - withSerial;
    const heavyCount = equipmentList.filter(x => 
      ['Excavator', 'Dozer', 'Grader', 'Drill Machine', 'JCB & Loader'].includes(x.type)
    ).length;

    return { total, withSerial, missingSerial, heavyCount };
  }, [equipmentList]);

  // Filtered Equipment list
  const filteredList = useMemo(() => {
    return equipmentList.filter(item => {
      // Type filter
      if (selectedType !== 'All') {
        if (selectedType === 'Other') {
          const standard = ['Excavator', 'Dozer', 'Grader', 'Drill Machine', 'JCB & Loader', 'Tipper'];
          if (standard.includes(item.type)) return false;
        } else if (item.type !== selectedType) {
          return false;
        }
      }

      // Missing serial filter
      if (onlyMissingSerial && (item.serialNo || '').trim().length > 0) {
        return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchNo = item.equipmentNo.toLowerCase().includes(q);
        const matchSerial = (item.serialNo || '').toLowerCase().includes(q);
        const matchModel = (item.model || '').toLowerCase().includes(q);
        const matchMake = (item.make || '').toLowerCase().includes(q);
        const matchOwner = (item.owner || '').toLowerCase().includes(q);
        const matchType = item.type.toLowerCase().includes(q);
        return matchNo || matchSerial || matchModel || matchMake || matchOwner || matchType;
      }

      return true;
    });
  }, [equipmentList, selectedType, onlyMissingSerial, searchQuery]);

  const handleOpenAddModal = (initialType?: string) => {
    setEditingItem(null);
    setFormEquipmentNo('');
    setFormType(initialType && initialType !== 'All' ? initialType : 'Excavator');
    setFormSerialNo('');
    setFormModel('');
    setFormMake('');
    setFormOwner('LIPL');
    setFormRemarks('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: EquipmentMaster) => {
    setEditingItem(item);
    setFormEquipmentNo(item.equipmentNo);
    setFormType(item.type);
    setFormSerialNo(item.serialNo || '');
    setFormModel(item.model || '');
    setFormMake(item.make || '');
    setFormOwner(item.owner || '');
    setFormRemarks(item.remarks || '');
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formEquipmentNo.trim()) {
      alert('कृपया मशीन का नाम / Equipment No दर्ज करें');
      return;
    }

    const trimmedNo = formEquipmentNo.trim();
    const trimmedSerial = formSerialNo.trim();

    if (editingItem) {
      // Update existing
      const updated = equipmentList.map(item => {
        if (item.id === editingItem.id) {
          return {
            ...item,
            equipmentNo: trimmedNo,
            type: formType,
            serialNo: trimmedSerial,
            model: formModel.trim(),
            make: formMake.trim(),
            owner: formOwner.trim(),
            remarks: formRemarks.trim(),
            updatedAt: new Date().toISOString(),
          };
        }
        return item;
      });
      handleUpdate(updated);
      showToast(`${trimmedNo} का सीरियल नंबर और विवरण अपडेट हो गया!`);
    } else {
      // Check duplicate
      const exists = equipmentList.some(
        x => x.equipmentNo.trim().toLowerCase() === trimmedNo.toLowerCase()
      );
      if (exists) {
        alert('इस नाम का Equipment पहले से लिस्ट में मौजूद है!');
        return;
      }

      const newItem: EquipmentMaster = {
        id: `eq_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        equipmentNo: trimmedNo,
        type: formType,
        serialNo: trimmedSerial,
        model: formModel.trim(),
        make: formMake.trim(),
        owner: formOwner.trim(),
        remarks: formRemarks.trim(),
        updatedAt: new Date().toISOString(),
      };

      handleUpdate([...equipmentList, newItem]);

      // Also ensure it is present in DropdownOptions for that type
      if (onUpdateOptions && options) {
        const currentTypeNos = options.equipmentNos[formType] || [];
        if (!currentTypeNos.some(n => n.toLowerCase() === trimmedNo.toLowerCase())) {
          const updatedOptions = {
            ...options,
            equipmentNos: {
              ...options.equipmentNos,
              [formType]: [...currentTypeNos, trimmedNo],
            },
          };
          onUpdateOptions(updatedOptions);
        }
      }

      showToast(`नई मशीन ${trimmedNo} सफलतापूर्वक जुड़ गई!`);
    }

    setIsModalOpen(false);
  };

  const handleDelete = (id: string, equipNo: string) => {
    if (!window.confirm(`क्या आप ${equipNo} को मास्टर लिस्ट से हटाना चाहते हैं?`)) {
      return;
    }
    const updated = equipmentList.filter(x => x.id !== id);
    handleUpdate(updated);
    showToast(`${equipNo} लिस्ट से हटा दी गई`);
  };

  // Export CSV of Equipment Master
  const handleExportCSV = () => {
    const headers = ['S.No.', 'Equipment No', 'Category/Type', 'Serial No', 'Model', 'Make', 'Owner', 'Remarks'];
    const rows = equipmentList.map((item, idx) => [
      (idx + 1).toString(),
      `"${item.equipmentNo.replace(/"/g, '""')}"`,
      `"${item.type.replace(/"/g, '""')}"`,
      `"${(item.serialNo || '').replace(/"/g, '""')}"`,
      `"${(item.model || '').replace(/"/g, '""')}"`,
      `"${(item.make || '').replace(/"/g, '""')}"`,
      `"${(item.owner || '').replace(/"/g, '""')}"`,
      `"${(item.remarks || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Equipment_Master_Serial_Numbers_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center space-x-2 text-xs font-bold border border-slate-700 animate-bounce">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-start space-x-3.5">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl shrink-0 mt-0.5">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Equipment & Serial Number Master (मशीनरी एवं सीरियल नंबर मास्टर)
              </h2>
              <span className="hidden sm:inline-flex items-center space-x-1 px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-extrabold uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3" />
                <span>App-Only Safe Storage</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium mt-1 max-w-3xl leading-relaxed">
              Excavator, Dozer, Grader, Drill Machine आदि सभी मशीनों के <strong>सीरियल नंबर (Chassis/Sl No)</strong> और <strong>टाइप</strong> को यहाँ जोड़ें और अपडेट करें। यह विवरण <strong>DPR (Daily Production Report)</strong> और सभी रिपोर्टों में लाइव दिखाई देगा। यह सुरक्षित रूप से ऐप में सेव रहता है और Google Sheets को बिल्कुल भी डिस्टर्ब नहीं करेगा।
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {onNavigateToDpr && (
            <button
              onClick={onNavigateToDpr}
              className="flex items-center space-x-1.5 px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition shadow-2xs"
              title="Open DPR Report"
            >
              <span>View DPR (DPR देखें)</span>
            </button>
          )}

          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold transition shadow-2xs"
            title="Download Equipment Master CSV"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => handleOpenAddModal(selectedType)}
            className="flex items-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Equipment (+ नई मशीन)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center space-x-3.5">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Machinery</span>
            <span className="text-xl font-black text-slate-900 font-mono">{stats.total}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center space-x-3.5">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Heavy Equipment</span>
            <span className="text-xl font-black text-emerald-700 font-mono">{stats.heavyCount}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center space-x-3.5">
          <div className="p-2.5 bg-sky-50 text-sky-600 rounded-xl">
            <Check className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Serial No. Filled</span>
            <span className="text-xl font-black text-sky-700 font-mono">{stats.withSerial}</span>
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-2xs flex items-center space-x-3.5 transition-all ${
          stats.missingSerial > 0 ? 'bg-amber-50/50 border-amber-200' : 'bg-white border-slate-200/80'
        }`}>
          <div className={`p-2.5 rounded-xl ${stats.missingSerial > 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Serial No. Pending</span>
            <span className={`text-xl font-black font-mono ${stats.missingSerial > 0 ? 'text-amber-800' : 'text-slate-700'}`}>
              {stats.missingSerial}
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedType(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedType === cat
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}

          <div className="h-4 w-[1px] bg-slate-200 mx-1 hidden sm:block" />

          {/* Missing Serial Toggle */}
          <button
            onClick={() => setOnlyMissingSerial(!onlyMissingSerial)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all ${
              onlyMissingSerial
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Missing Serial No Only ({stats.missingSerial})</span>
          </button>
        </div>

        {/* Search input and counter */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Machine No, Serial No, Make or Model..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="text-xs text-slate-500 font-semibold self-end sm:self-center">
            Showing <strong className="text-slate-800 font-mono">{filteredList.length}</strong> of {equipmentList.length} machines
          </div>
        </div>
      </div>

      {/* Equipment Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4 w-12 text-center">S.No.</th>
                <th className="py-3 px-4">Machinery / Equipment No</th>
                <th className="py-3 px-4">Category (प्रकार)</th>
                <th className="py-3 px-4 min-w-[170px]">Serial No (सीरियल नं.)</th>
                <th className="py-3 px-4">Model & Make</th>
                <th className="py-3 px-4">Owner / Contractor</th>
                <th className="py-3 px-4">Remarks</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                    कोई मशीनरी नहीं मिली। ऊपर "+ Add Equipment" बटन पर क्लिक करके जोड़ें।
                  </td>
                </tr>
              ) : (
                filteredList.map((item, index) => {
                  const hasSerial = (item.serialNo || '').trim().length > 0;
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-indigo-50/30 transition-colors group"
                    >
                      <td className="py-3 px-4 text-center font-mono text-slate-400 text-[11px]">
                        {index + 1}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-900 text-xs">
                          {item.equipmentNo}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className={`inline-block px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider ${
                          item.type === 'Excavator' ? 'bg-amber-100 text-amber-800' :
                          item.type === 'Dozer' ? 'bg-orange-100 text-orange-800' :
                          item.type === 'Grader' ? 'bg-purple-100 text-purple-800' :
                          item.type === 'Drill Machine' ? 'bg-cyan-100 text-cyan-800' :
                          item.type === 'JCB & Loader' ? 'bg-yellow-100 text-yellow-800' :
                          item.type === 'Tipper' ? 'bg-blue-100 text-blue-800' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {item.type}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        {hasSerial ? (
                          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl font-mono font-black text-xs">
                            <Hash className="w-3 h-3 text-emerald-600" />
                            <span>{item.serialNo}</span>
                          </span>
                        ) : (
                          <button
                            onClick={() => handleOpenEditModal(item)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 border-dashed rounded-xl text-[11px] font-bold transition"
                            title="Click to add serial number"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Serial No</span>
                          </button>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">
                          {item.model || '-'}
                        </div>
                        {item.make && (
                          <div className="text-[10px] text-slate-400 font-semibold">
                            {item.make}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 font-bold text-slate-600">
                        {item.owner || '-'}
                      </td>

                      <td className="py-3 px-4 text-slate-500 text-[11px] max-w-xs truncate">
                        {item.remarks || '-'}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center space-x-1">
                          <button
                            onClick={() => handleOpenEditModal(item)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                            title="Edit Equipment Details (विवरण बदलें)"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id, item.equipmentNo)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Delete Equipment (लिस्ट से हटाएं)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
                  <Wrench className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    {editingItem ? `Edit Equipment: ${editingItem.equipmentNo}` : 'Add New Equipment & Serial No'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">मशीन का नाम, प्रकार और सीरियल नंबर दर्ज करें</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSave} className="p-6 space-y-4">
              {/* Equipment No */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Equipment / Machine No (मशीन का नाम/नंबर) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Door-1 ZAXIS 470, DOZ-1 SEM 818 F, MG-1 SDLG 9190"
                  value={formEquipmentNo}
                  onChange={e => setFormEquipmentNo(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Type and Owner in 2 columns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Equipment Type (मशीन का प्रकार) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formType}
                    onChange={e => setFormType(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {equipmentTypeOptions.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Owner / Contractor (मालिक/कंपनी)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. LIPL, SVP, TUT, SDC"
                    value={formOwner}
                    onChange={e => setFormOwner(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {/* Serial Number - Highlighted */}
              <div className="p-3.5 bg-indigo-50/50 border border-indigo-200 rounded-2xl">
                <label className="block text-xs font-black text-indigo-950 mb-1 flex items-center space-x-1.5">
                  <Hash className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Machine Serial Number / Sl. No. (सीरियल नंबर / चेसिस नं.)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. HCM123456, SEM818F202301, 14002938"
                  value={formSerialNo}
                  onChange={e => setFormSerialNo(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-indigo-300 rounded-xl text-xs font-mono font-bold text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 shadow-2xs"
                />
                <p className="text-[10px] text-indigo-700 mt-1 font-medium">
                  * यह सीरियल नंबर DPR और सभी मशीनरी रिपोर्ट्स में प्रदर्शित होगा।
                </p>
              </div>

              {/* Model and Make */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Model (मॉडल)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ZAXIS 470 LCH, SEM 818F"
                    value={formModel}
                    onChange={e => setFormModel(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Make / Manufacturer (निर्माता)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Tata Hitachi, Volvo, SEM"
                    value={formMake}
                    onChange={e => setFormMake(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Remarks / Notes (टिप्पणी)
                </label>
                <input
                  type="text"
                  placeholder="Optional notes..."
                  value={formRemarks}
                  onChange={e => setFormRemarks(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel (रद्द करें)
                </button>
                <button
                  type="submit"
                  className="flex items-center space-x-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Details (सुरक्षित करें)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

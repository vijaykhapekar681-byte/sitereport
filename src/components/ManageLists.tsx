import React, { useState } from 'react';
import { Plus, Trash2, Edit2, List, ShieldAlert, Check, X, Sparkles, ChevronRight } from 'lucide-react';
import { DropdownOptions } from '../types';

interface ManageListsProps {
  options: DropdownOptions;
  onUpdateOptions: (options: DropdownOptions) => void;
}

type ListKey = keyof Omit<DropdownOptions, 'equipmentNos'>;

export default function ManageLists({ options, onUpdateOptions }: ManageListsProps) {
  const [selectedList, setSelectedList] = useState<ListKey | 'equipmentNos'>('vendors');
  const [selectedEquipType, setSelectedEquipType] = useState<string>('Excavator');
  const [newItem, setNewItem] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  const listConfig = [
    { key: 'vendors', label: 'Suppliers / Vendors (विक्रेता / सप्लायर)', desc: 'Used in Diesel Purchase logs' },
    { key: 'operators', label: 'Operators / Drivers (चालक / ऑपरेटर)', desc: 'Used in Equipment Reading & logs' },
    { key: 'shifts', label: 'Shifts (शिफ्ट)', desc: 'Used in all logs to track shifts' },
    { key: 'seams', label: 'Coal Seams (कोयला सीम)', desc: 'Used in Coal Production logs' },
    { key: 'benches', label: 'OB Benches / Locations (ओबी बेंच)', desc: 'Used in Overburden Removal logs' },
    { key: 'materials', label: 'Material Types (सामग्री प्रकार)', desc: 'Used in Production & Trip sheets' },
    { key: 'sources', label: 'Load Sources (लोडिंग पॉइंट)', desc: 'Used in Production & Trip sheets' },
    { key: 'destinations', label: 'Dump Destinations (डंपिंग पॉइंट)', desc: 'Used in Production & Trip sheets' },
    { key: 'persons', label: 'Persons (सज्जन / कर्मचारी)', desc: 'Used in Diesel Consumption logs' },
    { key: 'equipmentTypes', label: 'Equipment Types (मशीनरी के प्रकार)', desc: 'Types like Excavator, Tipper, Dozer' },
    { key: 'equipmentNos', label: 'Equipment Numbers (गाड़ी / मशीन नंबर)', desc: 'Specific vehicles grouped by machinery type' },
  ] as const;

  const currentListLabel = listConfig.find(l => l.key === selectedList)?.label || '';

  // Get current items to show
  const getItems = (): string[] => {
    if (selectedList === 'equipmentNos') {
      return options.equipmentNos[selectedEquipType] || [];
    }
    return options[selectedList] as string[];
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;

    const trimmed = newItem.trim();
    const currentItems = getItems();

    if (currentItems.includes(trimmed)) {
      alert('This item already exists in the list!');
      return;
    }

    const updatedOptions = { ...options };

    if (selectedList === 'equipmentNos') {
      if (!updatedOptions.equipmentNos[selectedEquipType]) {
        updatedOptions.equipmentNos[selectedEquipType] = [];
      }
      updatedOptions.equipmentNos[selectedEquipType] = [...updatedOptions.equipmentNos[selectedEquipType], trimmed];
    } else {
      updatedOptions[selectedList] = [...(updatedOptions[selectedList] as string[]), trimmed] as any;
    }

    onUpdateOptions(updatedOptions);
    setNewItem('');
    triggerSuccess();
  };

  const handleDeleteItem = (index: number) => {
    const updatedOptions = { ...options };

    if (selectedList === 'equipmentNos') {
      const list = [...(updatedOptions.equipmentNos[selectedEquipType] || [])];
      list.splice(index, 1);
      updatedOptions.equipmentNos[selectedEquipType] = list;
    } else if (selectedList === 'equipmentTypes') {
      const itemToDelete = (updatedOptions.equipmentTypes || [])[index];
      const list = [...(updatedOptions.equipmentTypes || [])];
      list.splice(index, 1);
      updatedOptions.equipmentTypes = list;
      if (itemToDelete && updatedOptions.equipmentNos && updatedOptions.equipmentNos[itemToDelete]) {
        const nextNos = { ...updatedOptions.equipmentNos };
        delete nextNos[itemToDelete];
        updatedOptions.equipmentNos = nextNos;
      }
      if (selectedEquipType === itemToDelete) {
        setSelectedEquipType(list[0] || 'Excavator');
      }
    } else {
      const list = [...(updatedOptions[selectedList] as string[])];
      list.splice(index, 1);
      updatedOptions[selectedList] = list as any;
    }

    onUpdateOptions(updatedOptions);
    triggerSuccess();
  };

  const handleStartEdit = (index: number, val: string) => {
    setEditingIndex(index);
    setEditingValue(val);
  };

  const handleSaveEdit = (index: number) => {
    if (!editingValue.trim()) return;
    const trimmed = editingValue.trim();
    const updatedOptions = { ...options };

    if (selectedList === 'equipmentNos') {
      const list = [...(updatedOptions.equipmentNos[selectedEquipType] || [])];
      list[index] = trimmed;
      updatedOptions.equipmentNos[selectedEquipType] = list;
    } else {
      const list = [...(updatedOptions[selectedList] as string[])];
      list[index] = trimmed as any;
      updatedOptions[selectedList] = list as any;
    }

    onUpdateOptions(updatedOptions);
    setEditingIndex(null);
    triggerSuccess();
  };

  const triggerSuccess = () => {
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 2000);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold font-sans text-slate-900 tracking-tight">Manage Dropdown Lists (ड्रॉपडाउन लिस्ट मैनेजर)</h2>
        <p className="text-sm text-slate-500 mt-1">
          App mein use hone wali saari dropdown lists ko yahan se badlein, naye items jodien ya delete karein.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Selector */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 h-fit">
          <div className="flex items-center space-x-2 pb-3 mb-3 border-b border-slate-100">
            <List className="w-4 h-4 text-indigo-600" />
            <h3 className="font-semibold text-slate-900 text-sm">Select List to Manage</h3>
          </div>
          <div className="space-y-1">
            {listConfig.map(list => (
              <button
                key={list.key}
                onClick={() => {
                  setSelectedList(list.key);
                  setEditingIndex(null);
                  setNewItem('');
                }}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-200 ${
                  selectedList === list.key
                    ? 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-100'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="flex flex-col">
                  <span>{list.label}</span>
                  <span className="text-[10px] text-slate-400 font-normal mt-0.5">{list.desc}</span>
                </div>
                <ChevronRight className={`w-3.5 h-3.5 ${selectedList === list.key ? 'text-indigo-600' : 'text-slate-300'}`} />
              </button>
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col min-h-[500px]">
          {/* Header */}
          <div className="pb-4 mb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-lg font-sans">{currentListLabel}</h3>
              <p className="text-xs text-slate-400 mt-0.5">Edit options which display in dropdown lists.</p>
            </div>

            {/* Special category filter for equipment numbers */}
            {selectedList === 'equipmentNos' && (
              <div className="flex items-center space-x-2 bg-slate-50 p-1.5 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase px-2">Type:</span>
                <select
                  value={selectedEquipType}
                  onChange={(e) => {
                    setSelectedEquipType(e.target.value);
                    setEditingIndex(null);
                    setNewItem('');
                  }}
                  className="bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 rounded-lg border border-slate-200 focus:outline-none"
                >
                  {options.equipmentTypes.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Add Item Form */}
          <form onSubmit={handleAddItem} className="mb-6 flex gap-3">
            <input
              type="text"
              required
              placeholder={
                selectedList === 'equipmentNos'
                  ? `Add new No for ${selectedEquipType} (e.g. Door-68)`
                  : `Add new item to ${currentListLabel}`
              }
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all duration-200"
            />
            <button
              type="submit"
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm rounded-xl transition-all duration-200 shadow-sm flex items-center space-x-2 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Option</span>
            </button>
          </form>

          {/* Success toast */}
          {showSuccess && (
            <div className="mb-4 p-2 px-3 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-100 flex items-center space-x-1.5 animate-fade-in self-start">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>List updated successfully!</span>
            </div>
          )}

          {/* List Items Grid */}
          <div className="flex-1 overflow-y-auto max-h-[380px] border border-slate-100 rounded-xl bg-slate-50/30 p-4">
            {getItems().length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {getItems().map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between bg-white px-4 py-3 rounded-xl border border-slate-200 shadow-sm hover:border-slate-300 transition-all duration-200"
                  >
                    {editingIndex === idx ? (
                      <div className="flex-1 flex items-center space-x-2 mr-2">
                        <input
                          type="text"
                          required
                          value={editingValue}
                          onChange={(e) => setEditingValue(e.target.value)}
                          className="w-full px-2 py-1 rounded-md border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          autoFocus
                        />
                        <button
                          onClick={() => handleSaveEdit(idx)}
                          className="p-1 hover:bg-emerald-50 text-emerald-600 rounded"
                          title="Save"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingIndex(null)}
                          className="p-1 hover:bg-slate-100 text-slate-400 rounded"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-sm font-semibold text-slate-700">{item}</span>
                        <div className="flex items-center space-x-1.5 shrink-0 ml-4">
                          <button
                            onClick={() => handleStartEdit(idx, item)}
                            className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                            title="Edit option"
                          >
                            <Edit2 className="w-3..5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(idx)}
                            className="p-1.5 hover:bg-rose-50 text-rose-400 hover:text-rose-600 rounded-lg transition-colors"
                            title="Delete option"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full min-h-[250px] flex flex-col justify-center items-center text-slate-400">
                <Sparkles className="w-10 h-10 text-indigo-100 mb-2" />
                <p className="text-xs font-semibold text-slate-400">No options in this list yet.</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Use the input above to add your first option.</p>
              </div>
            )}
          </div>

          {/* Quick Notice */}
          <div className="mt-4 p-3.5 bg-indigo-50/50 rounded-xl border border-indigo-50/80 flex items-start space-x-2.5">
            <ShieldAlert className="w-4.5 h-4.5 text-indigo-500 mt-0.5 shrink-0" />
            <p className="text-[11px] text-indigo-700 leading-normal">
              <strong>Tip:</strong> dynamic dropdown management values are persisted locally in your browser cache. Make sure to update the matching cell entries in your main Google Sheet columns to prevent discrepancy warnings.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

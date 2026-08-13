import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { useAppContext, Workspace } from '@/components/daily-evaluation/context/AppContext';

export function CreateWorkspaceModal({ isOpen, onClose, data }: { isOpen: boolean, onClose: () => void, data?: Workspace }) {
  const { addWorkspace, updateWorkspace } = useAppContext();
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('Technology & Software');

  useEffect(() => {
    if (data) {
      setName(data.name);
    } else {
      setName('');
      setIndustry('Technology & Software');
    }
  }, [data, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (data?.id) {
      updateWorkspace(data.id, { name });
    } else {
      addWorkspace({
        name,
        color: 'bg-violet-500',
        members: 1,
        lastActive: new Date().toISOString(),
        tasks: 0,
        health: 100,
        healthStatus: 'Good',
        memberAvatars: [],
        channels: ['general']
      });
    }
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={data ? "Edit Workspace" : "Create New Workspace"}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Workspace Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Creative Studio"
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-800 font-medium"
            autoFocus
          />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Industry</label>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium"
          >
            <option>Technology & Software</option>
            <option>Design & Creative</option>
            <option>Marketing & Sales</option>
            <option>Other</option>
          </select>
        </div>
        <div className="pt-4 flex justify-end gap-4">
          <button type="button" onClick={onClose} className="px-6 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" className="px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm">
            {data ? "Save Changes" : "Create Workspace"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

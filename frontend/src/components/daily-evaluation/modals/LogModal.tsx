import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { useAppContext, Log } from '@/components/daily-evaluation/context/AppContext';

export function LogModal({ isOpen, onClose, data }: { isOpen: boolean, onClose: () => void, data?: Log }) {
  const { addLog, updateLog } = useAppContext();
  const [formData, setFormData] = useState<Partial<Log>>({
    title: '',
    project: '',
    time: '09:00 AM - 10:00 AM',
    duration: '1h',
    durationMs: 3600000,
    status: 'pending',
    type: 'work'
  });

  useEffect(() => {
    if (data) {
      setFormData(data);
    } else {
      setFormData({
        title: '',
        project: '',
        time: '09:00 AM - 10:00 AM',
        duration: '1h',
        durationMs: 3600000,
        status: 'pending',
        type: 'work'
      });
    }
  }, [data, isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title) return;

    if (data?.id) {
      updateLog(data.id, formData);
    } else {
      addLog(formData as Omit<Log, 'id'>);
    }
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={data ? "Edit Log Entry" : "New Log Entry"}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Title</label>
          <input 
            type="text" 
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="e.g. Morning Standup" 
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
            autoFocus
          />
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Project</label>
            <input 
              type="text" 
              name="project"
              value={formData.project}
              onChange={handleChange}
              placeholder="e.g. Internal" 
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Type</label>
            <select 
              name="type"
              value={formData.type}
              onChange={handleChange}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium"
            >
              <option value="work">Work</option>
              <option value="meeting">Meeting</option>
              <option value="break">Break</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Time Window</label>
            <input 
              type="text" 
              name="time"
              value={formData.time}
              onChange={handleChange}
              placeholder="e.g. 09:00 AM - 10:00 AM" 
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Duration</label>
            <input 
              type="text" 
              name="duration"
              value={formData.duration}
              onChange={handleChange}
              placeholder="e.g. 1h 30m" 
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
            />
          </div>
        </div>
        <div className="pt-4 flex justify-end gap-4">
          <button type="button" onClick={onClose} className="px-6 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm">
            {data ? "Save Changes" : "Add Entry"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

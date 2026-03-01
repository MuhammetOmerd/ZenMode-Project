import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { useAppContext, Task } from '@/components/daily-evaluation/context/AppContext';

export function TaskModal({ isOpen, onClose, data }: { isOpen: boolean, onClose: () => void, data?: Task }) {
  const { addTask, updateTask } = useAppContext();
  const [formData, setFormData] = useState<Partial<Task>>({
    title: '',
    project: '',
    status: 'In Progress',
    dueDate: '',
    color: 'bg-indigo-500'
  });

  useEffect(() => {
    if (data) {
      setFormData(data);
    } else {
      setFormData({
        title: '',
        project: '',
        status: 'In Progress',
        dueDate: '',
        color: 'bg-indigo-500'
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
      updateTask(data.id, formData);
    } else {
      addTask(formData as Omit<Task, 'id'>);
    }
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={data ? "Edit Task" : "New Task"}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Task Name</label>
          <input 
            type="text" 
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="e.g. Design System Updates" 
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
            autoFocus
          />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Project</label>
          <input 
            type="text" 
            name="project"
            value={formData.project}
            onChange={handleChange}
            placeholder="e.g. Website Redesign" 
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
          />
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Status</label>
            <select 
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium"
            >
              <option>In Progress</option>
              <option>Completed</option>
              <option>High Priority</option>
              <option>Planning</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Due Date</label>
            <input 
              type="text" 
              name="dueDate"
              value={formData.dueDate}
              onChange={handleChange}
              placeholder="e.g. Today, 5:00 PM" 
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
            />
          </div>
        </div>
        <div className="pt-4 flex justify-end gap-4">
          <button type="button" onClick={onClose} className="px-6 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm">
            {data ? "Save Changes" : "Create Task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

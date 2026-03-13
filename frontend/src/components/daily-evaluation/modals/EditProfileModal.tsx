import React, { useState } from 'react';
import { Modal } from './Modal';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

export function EditProfileModal({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const { user, setUser } = useAppContext();
  const [formData, setFormData] = useState({ ...user });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setUser(formData);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Profile">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Name</label>
          <input 
            type="text" 
            name="name"
            value={formData.name}
            onChange={handleChange}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
          />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Role</label>
          <input 
            type="text" 
            name="role"
            value={formData.role}
            onChange={handleChange}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
          />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Current Status</label>
          <input 
            type="text" 
            name="status"
            value={formData.status}
            onChange={handleChange}
            placeholder="What are you working on?"
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" 
          />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">Bio</label>
          <textarea 
            name="bio"
            rows={4} 
            value={formData.bio}
            onChange={handleChange}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium resize-none" 
          />
        </div>
        <div className="pt-4 flex justify-end gap-4">
          <button type="button" onClick={onClose} className="px-6 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm">
            Save Changes
          </button>
        </div>
      </form>
    </Modal>
  );
}

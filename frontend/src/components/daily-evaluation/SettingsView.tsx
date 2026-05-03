import React, { useState } from 'react';
import Image from 'next/image';
import { Bell, Lock, User, Palette, Globe, Shield } from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

export function SettingsView() {
  const { user, setUser } = useAppContext();
  const [formData, setFormData] = useState({
    firstName: user.name.split(' ')[0] || '',
    lastName: user.name.split(' ')[1] || '',
    email: user.email,
    role: user.role,
    bio: user.bio,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setUser({
      ...user,
      name: `${formData.firstName} ${formData.lastName}`.trim(),
      email: formData.email,
      role: formData.role,
      bio: formData.bio,
    });
    alert('Settings saved successfully!');
  };

  return (
    <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col md:flex-row min-h-[600px]">
      {/* Settings Navigation */}
      <div className="w-full md:w-64 bg-slate-50/50 border-r border-slate-100 p-6">
        <h2 className="text-lg font-bold text-slate-800 mb-6">Settings</h2>
        <nav className="space-y-1">
          <NavItem icon={<User size={18} />} label="Account Profile" active />
          <NavItem icon={<Bell size={18} />} label="Notifications" />
          <NavItem icon={<Lock size={18} />} label="Privacy & Security" />
          <NavItem icon={<Palette size={18} />} label="Appearance" />
          <NavItem icon={<Globe size={18} />} label="Language & Region" />
          <NavItem icon={<Shield size={18} />} label="Advanced" />
        </nav>
      </div>

      {/* Settings Content */}
      <div className="flex-1 p-8">
        <div className="max-w-xl">
          <h3 className="text-xl font-bold text-slate-800 mb-6">Account Profile</h3>
          
          <div className="flex items-center gap-6 mb-8 pb-8 border-b border-slate-100">
            <Image
              src={user.avatar}
              alt="Profile"
              width={96}
              height={96}
              className="w-24 h-24 rounded-full border-4 border-white shadow-sm object-cover"
              unoptimized
            />
            <div>
              <button className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2 rounded-xl text-sm font-semibold transition-colors shadow-sm mb-2">
                Change Avatar
              </button>
              <p className="text-xs text-slate-500 font-medium">JPG, GIF or PNG. Max size of 800K</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">First Name</label>
                <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Last Name</label>
                <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Email Address</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Role / Title</label>
              <input type="text" name="role" value={formData.role} onChange={handleChange} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium" />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Bio</label>
              <textarea rows={4} name="bio" value={formData.bio} onChange={handleChange} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium resize-none"></textarea>
            </div>

            <div className="pt-4 flex justify-end gap-4">
              <button type="button" onClick={() => setFormData({
                firstName: user.name.split(' ')[0] || '',
                lastName: user.name.split(' ')[1] || '',
                email: user.email,
                role: user.role,
                bio: user.bio,
              })} className="px-6 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
                Cancel
              </button>
              <button type="submit" className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function NavItem({ icon, label, active = false }: { icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <button className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
      <span className={active ? 'text-indigo-600' : 'text-slate-400'}>{icon}</span>
      {label}
    </button>
  );
}

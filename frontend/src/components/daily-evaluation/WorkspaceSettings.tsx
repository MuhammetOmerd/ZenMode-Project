import React, { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, Search, Plus, MoreVertical, Link as LinkIcon, Copy, Shield, ShieldAlert, User, Clock, CheckCircle } from 'lucide-react';
import { useAppContext, Workspace } from '@/components/daily-evaluation/context/AppContext';

export function WorkspaceSettings({ workspace, onBack }: { workspace: Workspace, onBack: () => void }) {
  const { teamMembers } = useAppContext();
  const [activeTab, setActiveTab] = useState('Members');
  const [searchQuery, setSearchQuery] = useState('');

  const tabs = ['General', 'Members', 'Integrations', 'Advanced'];

  const filteredMembers = teamMembers.filter(member => 
    member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    member.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
          <ChevronLeft size={20} className="text-slate-500" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Workspace Settings</h1>
          <p className="text-slate-500 text-sm">Manage {workspace.name} preferences and team access.</p>
        </div>
      </div>

      <div className="flex border-b border-slate-200">
        {tabs.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === tab 
                ? 'border-blue-600 text-blue-600' 
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Members' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800">Manage Members</h3>
                <p className="text-sm text-slate-500">Add or remove members and set their roles.</p>
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input 
                    type="text" 
                    placeholder="Search members..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500 transition-all"
                  />
                </div>
                <button className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 transition-colors shadow-sm whitespace-nowrap">
                  <Plus size={16} />
                  Add Member
                </button>
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left text-slate-500">
                <thead className="text-xs text-slate-400 uppercase bg-slate-50/50">
                  <tr>
                    <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Name</th>
                    <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Role</th>
                    <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Status</th>
                    <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Added Date</th>
                    <th scope="col" className="px-6 py-4 font-semibold tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMembers.length > 0 ? (
                    filteredMembers.map((member, idx) => (
                      <tr key={member.id} className="bg-white hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <Image src={member.avatar} alt={member.name} width={32} height={32} className="rounded-full object-cover border border-slate-200" unoptimized />
                            <div className="font-bold text-slate-800">{member.name}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <select 
                            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-violet-500 focus:border-violet-500 block p-2 font-medium"
                            defaultValue={idx === 0 ? 'Admin' : idx === 1 ? 'Staff' : 'Member'}
                          >
                            <option value="Admin">Admin</option>
                            <option value="Staff">Staff</option>
                            <option value="Member">Member</option>
                          </select>
                        </td>
                        <td className="px-6 py-4">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg w-fit">
                            <CheckCircle size={14} /> Active
                          </span>
                        </td>
                        <td className="px-6 py-4 font-medium">Oct 12, 2023</td>
                        <td className="px-6 py-4 text-right">
                          <button className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                        No members found matching "{searchQuery}"
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
              <div className="flex items-center gap-2 mb-4">
                <LinkIcon className="text-blue-500" size={20} />
                <h3 className="text-lg font-bold text-slate-800">Workspace URL</h3>
              </div>
              <p className="text-sm text-slate-500 mb-4">Customize your workspace URL for easier sharing.</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-all">
                  <span className="px-4 text-slate-400 text-sm border-r border-slate-200 bg-slate-100 font-medium">protrack.app/</span>
                  <input type="text" defaultValue={workspace.name.toLowerCase().replace(/\s+/g, '-')} className="w-full px-4 py-2 bg-transparent text-sm font-bold text-slate-700 outline-none" />
                </div>
                <button className="p-2.5 bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-xl transition-colors">
                  <Copy size={18} />
                </button>
              </div>
              <button className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 transition-colors shadow-sm">
                Save URL
              </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
              <div className="flex items-center gap-2 mb-4">
                <ShieldAlert className="text-orange-500" size={20} />
                <h3 className="text-lg font-bold text-slate-800">Audit Log</h3>
              </div>
              <p className="text-sm text-slate-500 mb-4">Recent critical changes to workspace settings.</p>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg mt-0.5"><User size={14} /></div>
                  <div>
                    <p className="text-sm text-slate-700"><span className="font-bold">Admin User</span> changed <span className="font-bold">Sarah Jenkins</span> role to <span className="font-bold">Staff</span>.</p>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1"><Clock size={12} /> 2 hours ago</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg mt-0.5"><Plus size={14} /></div>
                  <div>
                    <p className="text-sm text-slate-700"><span className="font-bold">Admin User</span> invited <span className="font-bold">mike@example.com</span>.</p>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1"><Clock size={12} /> Yesterday at 4:30 PM</p>
                  </div>
                </div>
              </div>
              <button className="mt-4 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors">
                View Full Log
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab !== 'Members' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-12 text-center">
          <h3 className="text-lg font-bold text-slate-800 mb-2">{activeTab} Settings</h3>
          <p className="text-slate-500">This section is under construction.</p>
        </div>
      )}
    </div>
  );
}

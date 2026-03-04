import React, { useState } from 'react';
import { Users, Mail, Phone, Calendar, Star, TrendingUp, Filter, AlertTriangle, ShieldCheck, UserPlus, FileText, CheckCircle2 } from 'lucide-react';

const INITIAL_TEAM_MEMBERS = [
    {
        id: 'u1',
        name: 'Ahmet Yılmaz',
        role: 'Frontend Developer',
        email: 'ahmet.y@example.com',
        avatar: 'https://i.pravatar.cc/150?u=dev1',
        status: 'active',
        workload: 85, // percentage
        activeTasks: 12,
        completedTasks: 45,
        rating: 4.8,
        skills: ['React', 'TypeScript', 'Tailwind'],
    },
    {
        id: 'u2',
        name: 'Ayşe Kaya',
        role: 'Backend Developer',
        email: 'ayse.k@example.com',
        avatar: 'https://i.pravatar.cc/150?u=dev2',
        status: 'away',
        workload: 40,
        activeTasks: 5,
        completedTasks: 89,
        rating: 4.9,
        skills: ['Node.js', 'Python', 'PostgreSQL'],
    },
    {
        id: 'u3',
        name: 'Mehmet Demir',
        role: 'UX Designer',
        email: 'mehmet.d@example.com',
        avatar: 'https://i.pravatar.cc/150?u=dev3',
        status: 'active',
        workload: 95,
        activeTasks: 8,
        completedTasks: 34,
        rating: 4.7,
        skills: ['Figma', 'Prototyping', 'User Research'],
    },
    {
        id: 'u4',
        name: 'Zeynep Çelik',
        role: 'Product Manager',
        email: 'zeynep.c@example.com',
        avatar: 'https://i.pravatar.cc/150?u=dev4',
        status: 'offline',
        workload: 60,
        activeTasks: 15,
        completedTasks: 120,
        rating: 5.0,
        skills: ['Agile', 'Scrum', 'Strategy'],
    },
    {
        id: 'u5',
        name: 'Can Aslan',
        role: 'QA Engineer',
        email: 'can.a@example.com',
        avatar: 'https://i.pravatar.cc/150?u=dev5',
        status: 'active',
        workload: 20,
        activeTasks: 3,
        completedTasks: 210,
        rating: 4.6,
        skills: ['Cypress', 'Jest', 'Automation'],
    }
];

import NewMemberModal from '../components/NewMemberModal';

export default function TeamManagement() {
    const [teamMembers, setTeamMembers] = useState(INITIAL_TEAM_MEMBERS);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterRole, setFilterRole] = useState('All');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    const filteredMembers = teamMembers.filter(member => {
        const matchesSearch = member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            member.role.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesRole = filterRole === 'All' || member.role.includes(filterRole);
        return matchesSearch && matchesRole;
    });

    const totalTasks = teamMembers.reduce((acc, curr) => acc + curr.activeTasks, 0);
    const avgWorkload = Math.round(teamMembers.reduce((acc, curr) => acc + curr.workload, 0) / teamMembers.length);
    const overloadedMembers = teamMembers.filter(m => m.workload > 80).length;

    return (
        <div className="h-full flex flex-col pt-0 pb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header section */}
            <div className="flex justify-between items-center mb-6 px-1">
                <div>
                    <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Takım Yönetimi</h1>
                    <p className="text-sm font-medium text-zinc-500 mt-1">Ekip üyeleri, iş yükü analizi ve performans takibi</p>
                </div>
                <div className="flex items-center gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200 text-zinc-700 rounded-lg text-sm font-medium hover:bg-zinc-50 transition-colors shadow-sm">
                        <FileText size={16} /> Rapor Al
                    </button>
                    <button onClick={() => setIsAddModalOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white rounded-lg text-sm font-medium hover:bg-zinc-800 transition-colors shadow-sm ring-1 ring-zinc-900/5">
                        <UserPlus size={16} /> Yeni Üye
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 px-1 shrink-0">
                <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-blue-200 transition-colors group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="bg-blue-50 p-2.5 rounded-xl border border-blue-100 text-blue-600 group-hover:scale-110 transition-transform">
                            <Users size={20} strokeWidth={2} />
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">+2 Yeni</span>
                    </div>
                    <div>
                        <h3 className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">Toplam Üye</h3>
                        <div className="text-2xl font-bold text-zinc-900">{teamMembers.length}</div>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-amber-200 transition-colors group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-100 text-amber-600 group-hover:scale-110 transition-transform">
                            <TrendingUp size={20} strokeWidth={2} />
                        </div>
                        {avgWorkload > 70 && <span className="text-[11px] font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100">Yüksek</span>}
                    </div>
                    <div>
                        <h3 className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">Ortalama İş Yükü</h3>
                        <div className="text-2xl font-bold text-zinc-900">%{avgWorkload}</div>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-red-200 transition-colors group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="bg-red-50 p-2.5 rounded-xl border border-red-100 text-red-600 group-hover:scale-110 transition-transform">
                            <AlertTriangle size={20} strokeWidth={2} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">Kritik Kapasite</h3>
                        <div className="text-2xl font-bold text-zinc-900">{overloadedMembers} <span className="text-sm text-zinc-400 font-medium">kişi &gt; %80</span></div>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-emerald-200 transition-colors group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-100 text-emerald-600 group-hover:scale-110 transition-transform">
                            <CheckCircle2 size={20} strokeWidth={2} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">Aktif Görevler</h3>
                        <div className="text-2xl font-bold text-zinc-900">{totalTasks}</div>
                    </div>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 bg-white rounded-2xl border border-zinc-200/80 shadow-sm overflow-hidden flex flex-col mx-1">
                {/* Toolbar */}
                <div className="p-4 border-b border-zinc-100 bg-zinc-50/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="relative w-full sm:w-80">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Users className="h-4 w-4 text-zinc-400" />
                        </div>
                        <input
                            type="text"
                            className="block w-full pl-10 pr-3 py-2 border border-zinc-200 rounded-lg bg-white text-sm placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-300 transition-shadow"
                            placeholder="İsim veya role göre ara..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <div className="relative flex-1 sm:w-48">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Filter className="h-4 w-4 text-zinc-400" />
                            </div>
                            <select
                                className="block w-full pl-10 pr-8 py-2 border border-zinc-200 rounded-lg bg-white text-sm text-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-300 appearance-none"
                                value={filterRole}
                                onChange={(e) => setFilterRole(e.target.value)}
                            >
                                <option value="All">Tüm Roller</option>
                                <option value="Developer">Developers</option>
                                <option value="Designer">Designers</option>
                                <option value="Manager">Managers</option>
                                <option value="QA">QA</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* User List */}
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-white sticky top-0 z-10 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
                            <tr>
                                <th className="py-3 px-6 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider w-[35%]">Çalışan</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">İş Yükü</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider text-center">Görevler</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Uzmanlık</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider text-right">Durum</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {filteredMembers.map((member) => (
                                <tr key={member.id} className="hover:bg-zinc-50/50 transition-colors group cursor-pointer">
                                    <td className="py-4 px-6">
                                        <div className="flex items-center gap-4">
                                            <div className="relative">
                                                <img className="h-10 w-10 rounded-full object-cover border border-zinc-200/50" src={member.avatar} alt="" />
                                                <span className={`absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-white
                          ${member.status === 'active' ? 'bg-emerald-500' :
                                                        member.status === 'away' ? 'bg-amber-500' : 'bg-zinc-400'}`}
                                                />
                                            </div>
                                            <div>
                                                <div className="font-semibold text-zinc-900 text-sm">{member.name}</div>
                                                <div className="text-[12px] text-zinc-500">{member.role}</div>
                                            </div>
                                        </div>
                                    </td>

                                    <td className="py-4 px-6">
                                        <div className="flex items-center gap-3">
                                            <div className="flex-1 h-2 bg-zinc-100 rounded-full overflow-hidden max-w-[120px]">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-500 ${member.workload > 85 ? 'bg-red-500' :
                                                        member.workload > 60 ? 'bg-amber-500' : 'bg-emerald-500'
                                                        }`}
                                                    style={{ width: `${member.workload}%` }}
                                                ></div>
                                            </div>
                                            <span className={`text-xs font-semibold w-9 ${member.workload > 85 ? 'text-red-600' :
                                                member.workload > 60 ? 'text-amber-600' : 'text-emerald-600'
                                                }`}>
                                                %{member.workload}
                                            </span>
                                        </div>
                                    </td>

                                    <td className="py-4 px-6 text-center">
                                        <div className="inline-flex flex-col items-center justify-center">
                                            <span className="text-sm font-bold text-zinc-900">{member.activeTasks}</span>
                                            <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-semibold">Aktif</span>
                                        </div>
                                    </td>

                                    <td className="py-4 px-6">
                                        <div className="flex gap-1.5 flex-wrap max-w-[200px]">
                                            {member.skills.slice(0, 3).map(skill => (
                                                <span key={skill} className="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-100 text-zinc-600 border border-zinc-200/60">
                                                    {skill}
                                                </span>
                                            ))}
                                            {member.skills.length > 3 && (
                                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-zinc-50 text-zinc-400 border border-zinc-200/40">
                                                    +{member.skills.length - 3}
                                                </span>
                                            )}
                                        </div>
                                    </td>

                                    <td className="py-4 px-6 text-right">
                                        <button className="px-3 py-1.5 bg-white border border-zinc-200 hover:border-zinc-300 text-zinc-700 rounded-lg text-xs font-medium transition-all shadow-sm opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0">
                                            Profili Gör
                                        </button>
                                        <div className="group-hover:hidden flex items-center justify-end gap-1 text-zinc-400">
                                            <Star className="fill-amber-400 text-amber-400 h-3.5 w-3.5" />
                                            <span className="text-sm font-semibold text-zinc-700">{member.rating}</span>
                                        </div>
                                    </td>
                                </tr>
                            ))}

                            {filteredMembers.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-zinc-500">
                                        <Users size={32} className="mx-auto text-zinc-300 mb-3" />
                                        <p className="text-sm font-medium">Arama kriterlerine uygun üye bulunamadı.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            {/* New Member Modal */}
            <NewMemberModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onAdd={(newMember) => setTeamMembers(prev => [...prev, newMember])}
            />
        </div>
    );
}

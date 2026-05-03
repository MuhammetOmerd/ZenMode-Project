import React, { useState } from 'react';
import Image from 'next/image';
import { Users, Activity, Target, Zap, MoreVertical, TrendingUp, AlertTriangle, Trophy, Search, Bell, Download, ChevronLeft, ChevronRight, CheckCircle, Flame, Bot, Filter } from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  Legend
} from 'recharts';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

const dailyTaskData = [
  { name: 'Mon', completed: 45, goal: 50 },
  { name: 'Tue', completed: 52, goal: 50 },
  { name: 'Wed', completed: 48, goal: 50 },
  { name: 'Thu', completed: 61, goal: 50 },
  { name: 'Fri', completed: 55, goal: 50 },
  { name: 'Sat', completed: 20, goal: 20 },
  { name: 'Sun', completed: 15, goal: 20 },
];

export function TeamPerformanceView() {
  const { teamMembers, workspaces } = useAppContext();
  const [timeRange, setTimeRange] = useState('Weekly');
  const [selectedDepartment, setSelectedDepartment] = useState('All Teams');
  const [selectedWorkspace, setSelectedWorkspace] = useState('All Workspaces');

  const departments = ['All Teams', 'Engineering', 'Design', 'Marketing', 'Product'];

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Team Reports</h1>
          <p className="text-slate-500 text-sm">Overview of team productivity and performance metrics.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Workspace Filter */}
          <div className="relative group">
            <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
              <Filter size={16} className="text-slate-400" />
              {selectedWorkspace}
            </button>
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-100 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
              <div className="p-2 space-y-1">
                <button 
                  onClick={() => setSelectedWorkspace('All Workspaces')}
                  className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${selectedWorkspace === 'All Workspaces' ? 'bg-blue-50 text-blue-600 font-bold' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  All Workspaces
                </button>
                {workspaces.map(ws => (
                  <button 
                    key={ws.id}
                    onClick={() => setSelectedWorkspace(ws.name)}
                    className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${selectedWorkspace === ws.name ? 'bg-blue-50 text-blue-600 font-bold' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    {ws.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Department Filter */}
          <div className="relative group">
            <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
              <Filter size={16} className="text-slate-400" />
              {selectedDepartment}
            </button>
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-100 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
              <div className="p-2 space-y-1">
                {departments.map(dept => (
                  <button
                    key={dept}
                    onClick={() => setSelectedDepartment(dept)}
                    className={`w-full text-left px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                      selectedDepartment === dept 
                        ? 'bg-blue-50 text-blue-700' 
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {dept}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-xl">
            {['Daily', 'Weekly', 'Monthly', 'Custom'].map(range => (
              <button 
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors ${timeRange === range ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {range}
              </button>
            ))}
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm">
            <Download size={16} />
            Export
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Average Score" value="8.4" trend="+2.1%" isPositive={true} subtitle="vs. last week" icon={<Activity className="text-blue-500" size={20} />} />
        <StatCard title="Submission Rate" value="94%" trend="+5%" isPositive={true} subtitle="vs. last week" icon={<CheckCircle className="text-blue-500" size={20} />} />
        <StatCard title="Active Streak" value="5 Days" trend="avg per user" isPositive={undefined} subtitle="Daily consistency metric" icon={<Flame className="text-orange-500" size={20} />} />
        <StatCard title="Tasks Completed" value="142" trend="+12%" isPositive={true} subtitle="Total output volume" icon={<Target className="text-blue-500" size={20} />} />
      </div>

      {/* Weekly AI Insight */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-2xl border border-blue-100">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 bg-blue-600 text-white rounded-lg"><Bot size={20} /></div>
          <h3 className="text-lg font-bold text-slate-800">Weekly AI Insight</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white/60 p-4 rounded-xl border border-white">
            <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm mb-2">
              <TrendingUp size={16} /> Productivity Surge
            </div>
            <p className="text-sm text-slate-600">Team productivity is up <span className="font-bold text-emerald-600">12%</span> compared to last week, driven by faster code reviews.</p>
          </div>
          <div className="bg-white/60 p-4 rounded-xl border border-white">
            <div className="flex items-center gap-2 text-orange-600 font-bold text-sm mb-2">
              <AlertTriangle size={16} /> Bottleneck Detected
            </div>
            <p className="text-sm text-slate-600">QA stage reported blocked tasks on Tuesday. 3 tickets are pending manager approval.</p>
          </div>
          <div className="bg-white/60 p-4 rounded-xl border border-white">
            <div className="flex items-center gap-2 text-blue-600 font-bold text-sm mb-2">
              <Trophy size={16} /> Top Performer
            </div>
            <p className="text-sm text-slate-600"><span className="font-bold text-slate-800">Sarah Jenkins</span> has the highest completion rate (98%) and consistently detailed reports.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-800">Daily Task Completion</h3>
            <div className="flex items-center gap-4 text-sm font-medium">
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-blue-600"></div> Completed</div>
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-slate-200"></div> Goal</div>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyTaskData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} dx={-10} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Line type="monotone" dataKey="completed" name="Completed" stroke="#2563eb" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                <Line type="monotone" dataKey="goal" name="Goal" stroke="#cbd5e1" strokeWidth={2} strokeDasharray="5 5" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Needs Attention */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
          <div className="flex items-center gap-2 mb-6">
            <AlertTriangle className="text-rose-500" size={20} />
            <h3 className="text-lg font-bold text-slate-800">Needs Attention</h3>
          </div>
          
          <div className="space-y-4 flex-1">
            <div className="p-4 rounded-xl border border-rose-100 bg-rose-50 flex items-start gap-3">
              <Image src="https://picsum.photos/seed/salih/100/100" alt="Salih" width={40} height={40} className="rounded-full object-cover border-2 border-white" unoptimized />
              <div>
                <h4 className="font-bold text-slate-800 text-sm">Salih Yasar</h4>
                <p className="text-xs text-rose-600 mt-1 mb-2">Consistently vague reports flagged by AI.</p>
                <button className="text-xs font-bold text-slate-700 underline hover:text-slate-900">Review logs</button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-rose-100 bg-rose-50 flex items-start gap-3">
              <Image src="https://picsum.photos/seed/rachel/100/100" alt="Rachel" width={40} height={40} className="rounded-full object-cover border-2 border-white" unoptimized />
              <div>
                <h4 className="font-bold text-slate-800 text-sm">Rachel Zane</h4>
                <p className="text-xs text-rose-600 mt-1 mb-2">Missed 2 submission deadlines this week.</p>
                <button className="text-xs font-bold text-slate-700 underline hover:text-slate-900">Review logs</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* All Team Members Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-800">All Team Members</h3>
          <button className="text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
            View All
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-500">
            <thead className="text-xs text-slate-400 uppercase bg-slate-50/50">
              <tr>
                <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Member</th>
                <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Avg. Score</th>
                <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Submission Rate</th>
                <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Streak</th>
                <th scope="col" className="px-6 py-4 font-semibold tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teamMembers.slice(0, 3).map((member, idx) => (
                <tr key={member.id} className="bg-white hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <Image src={member.avatar} alt={member.name} width={40} height={40} className="rounded-full object-cover border border-slate-200" unoptimized />
                      <div>
                        <div className="font-bold text-slate-800">{member.name}</div>
                        <div className="text-xs text-slate-500">{member.role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${idx === 0 ? 'bg-emerald-100 text-emerald-700' : idx === 1 ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                      {idx === 0 ? '9.8 / 10' : idx === 1 ? '8.5 / 10' : '7.2 / 10'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-700 w-10">{idx === 0 ? '100%' : idx === 1 ? '92%' : '75%'}</span>
                      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${idx === 0 ? 'bg-blue-600' : idx === 1 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: idx === 0 ? '100%' : idx === 1 ? '92%' : '75%' }}></div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 font-bold text-orange-500">
                      <Flame size={16} />
                      {idx === 0 ? '12 Days' : idx === 1 ? '3 Days' : '0 Days'}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
                      <MoreVertical size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-sm text-slate-500">
          <div>Showing 1 to 3 of 12 results</div>
          <div className="flex gap-2">
            <button className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50">Previous</button>
            <button className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, trend, isPositive, subtitle, icon }: {
  title: string
  value: string | number
  trend?: string
  isPositive?: boolean
  subtitle?: string
  icon?: React.ReactNode
}) {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h4 className="text-slate-500 text-sm font-medium mb-1">{title}</h4>
          <div className="text-3xl font-bold text-slate-800 tracking-tight">{value}</div>
        </div>
        <div className="p-2 rounded-xl bg-slate-50">
          {icon}
        </div>
      </div>
      <div className="flex items-center gap-2 mt-2">
        {isPositive !== null && (
          <span className={`text-xs font-bold ${isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
            {trend}
          </span>
        )}
        {isPositive === null && (
          <span className="text-xs font-bold text-slate-600">{trend}</span>
        )}
        <span className="text-xs text-slate-400">{subtitle}</span>
      </div>
    </div>
  );
}


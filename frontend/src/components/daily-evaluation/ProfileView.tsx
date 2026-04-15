import React, { useState } from 'react';
import Image from 'next/image';
import { Mail, MapPin, Link as LinkIcon, Calendar, Briefcase, Award, Flame, Star, Rocket, Medal, Clock, Filter, Users, Edit2 } from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

export function ProfileView() {
  const { user, setActiveModal } = useAppContext();
  const [activeTab, setActiveTab] = useState('Overview');

  const tabs = ['Overview', 'Submission history', 'Settings'];

  // Generate mock contribution data
  const generateContributionData = () => {
    const weeks = [];
    for (let i = 0; i < 52; i++) {
      const days = [];
      for (let j = 0; j < 7; j++) {
        // Randomly assign a level 0-4
        const level = Math.random() > 0.3 ? Math.floor(Math.random() * 4) + 1 : 0;
        days.push(level);
      }
      weeks.push(days);
    }
    return weeks;
  };

  const contributionData = generateContributionData();

  const getLevelColor = (level: number) => {
    switch (level) {
      case 0: return 'bg-slate-100';
      case 1: return 'bg-blue-200';
      case 2: return 'bg-blue-400';
      case 3: return 'bg-blue-600';
      case 4: return 'bg-blue-800';
      default: return 'bg-slate-100';
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 h-full max-w-7xl mx-auto">
      {/* Left Sidebar */}
      <div className="w-full md:w-80 flex-shrink-0 space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col items-center text-center relative">
          <div className="relative mb-4">
            <Image
              src={user.avatar}
              alt={user.name}
              width={96}
              height={96}
              className="w-24 h-24 rounded-full border-4 border-white shadow-md object-cover"
              unoptimized
            />
            <div className="absolute bottom-1 right-1 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full"></div>
            <div className="absolute -right-6 bottom-4 w-8 h-8 rounded-full border-2 border-white overflow-hidden shadow-sm">
              <Image src="https://picsum.photos/seed/manager/100/100" alt="Manager" width={100} height={100} className="w-full h-full object-cover" unoptimized />
            </div>
          </div>
          
          <h1 className="text-xl font-bold text-slate-800">{user.name}</h1>
          <p className="text-blue-500 font-medium text-sm mb-1">{user.role}</p>
          <p className="text-slate-400 text-xs mb-6">{user.email}</p>

          <div className="w-full bg-slate-50 rounded-xl p-4 mb-6 text-left border border-slate-100">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Current Status</div>
            <p className="text-sm text-slate-700 font-medium">"Focusing on backend optimization for Q4."</p>
          </div>

          <div className="w-full grid grid-cols-3 gap-2 mb-6">
            <div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
              <div className="text-xl font-black text-slate-800">142</div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Reports</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
              <div className="text-xl font-black text-slate-800">94</div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Avg Score</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
              <div className="text-xl font-black text-blue-600">12</div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Streak</div>
            </div>
          </div>

          <button 
            onClick={() => setActiveModal('edit-profile')}
            className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-sm font-bold transition-colors border border-slate-200 flex items-center justify-center gap-2"
          >
            <Edit2 size={16} />
            Edit Profile
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-4">
          <div className="flex items-center gap-3 text-slate-600 text-sm font-medium">
            <Calendar size={18} className="text-slate-400" />
            Joined March 2026
          </div>
          <div className="flex items-center gap-3 text-slate-600 text-sm font-medium">
            <MapPin size={18} className="text-slate-400" />
            Türkiye, İstanbul
          </div>
          <div className="flex items-center gap-3 text-slate-600 text-sm font-medium">
            <Users size={18} className="text-slate-400" />
            Zen Mod
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 space-y-6">
        <div className="flex border-b border-slate-200">
          {tabs.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-3 text-sm font-bold border-b-2 transition-colors ${
                activeTab === tab 
                  ? 'border-blue-600 text-blue-600' 
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'Overview' && (
          <div className="space-y-8">
            {/* Personal Achievements */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-800">Personal Achievements</h2>
                <button className="text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors">View All</button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-orange-50/50 border border-orange-100 rounded-2xl p-4 text-center">
                  <div className="w-12 h-12 bg-orange-500 text-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm shadow-orange-200">
                    <Flame size={20} />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm mb-1">30-Day Fire</h3>
                  <p className="text-xs text-slate-500">Submitted 30 reports in a row</p>
                </div>
                
                <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-4 text-center">
                  <div className="w-12 h-12 bg-blue-500 text-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm shadow-blue-200">
                    <Star size={20} />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm mb-1">Perfect Week</h3>
                  <p className="text-xs text-slate-500">7 days of 90+ AI scores</p>
                </div>

                <div className="bg-purple-50/50 border border-purple-100 rounded-2xl p-4 text-center">
                  <div className="w-12 h-12 bg-purple-500 text-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm shadow-purple-200">
                    <Rocket size={20} />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm mb-1">Top Performer</h3>
                  <p className="text-xs text-slate-500">Ranked #1 in team monthly</p>
                </div>

                <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-4 text-center opacity-60 grayscale hover:grayscale-0 hover:opacity-100 transition-all cursor-pointer">
                  <div className="w-12 h-12 bg-slate-300 text-white rounded-full flex items-center justify-center mx-auto mb-3">
                    <Medal size={20} />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm mb-1">Veteran</h3>
                  <p className="text-xs text-slate-500">Submit 365 reports total</p>
                </div>
              </div>
            </div>

            {/* Submission History */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-slate-800">Submission History (2023)</h2>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                  <span>Less</span>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3, 4].map(level => (
                      <div key={level} className={`w-3 h-3 rounded-sm ${getLevelColor(level)}`}></div>
                    ))}
                  </div>
                  <span>More</span>
                </div>
              </div>
              
              <div className="flex gap-2 overflow-x-auto pb-2">
                <div className="flex flex-col gap-2 text-[10px] font-medium text-slate-400 justify-between py-1 pr-2">
                  <span>Mon</span>
                  <span>Wed</span>
                  <span>Fri</span>
                </div>
                <div className="flex gap-1 flex-1">
                  {contributionData.map((week, weekIdx) => (
                    <div key={weekIdx} className="flex flex-col gap-1">
                      {week.map((level, dayIdx) => (
                        <div 
                          key={dayIdx} 
                          className={`w-3 h-3 rounded-sm ${getLevelColor(level)}`}
                          title={`Contributions on day ${dayIdx} of week ${weekIdx}`}
                        ></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Recent Activity */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-800">Recent Activity</h2>
                <button className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-colors">
                  <Filter size={18} />
                </button>
              </div>
              
              <div className="space-y-4">
                {/* Activity Item 1 */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col sm:flex-row gap-6 hover:border-blue-200 transition-colors">
                  <div className="flex flex-col items-center justify-center w-16 h-16 bg-slate-50 rounded-xl border border-slate-100 flex-shrink-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Oct</span>
                    <span className="text-xl font-black text-slate-800">24</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-800">Sprint Review Log</h3>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md w-fit">Score: 92</span>
                    </div>
                    <p className="text-sm text-slate-600 mb-3">
                      Documented the backend optimization progress for the payment gateway. Resolved 3 critical bugs.
                    </p>
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-400">
                      <span className="flex items-center gap-1"><Clock size={14} /> 4:30 PM</span>
                      <span className="flex items-center gap-1"><Briefcase size={14} /> Development</span>
                    </div>
                  </div>
                </div>

                {/* Activity Item 2 */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col sm:flex-row gap-6 hover:border-blue-200 transition-colors">
                  <div className="flex flex-col items-center justify-center w-16 h-16 bg-slate-50 rounded-xl border border-slate-100 flex-shrink-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Oct</span>
                    <span className="text-xl font-black text-slate-800">23</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-800">API Documentation Update</h3>
                      <span className="text-xs font-bold text-blue-700 bg-blue-100 px-2.5 py-1 rounded-md w-fit">Score: 88</span>
                    </div>
                    <p className="text-sm text-slate-600 mb-3">
                      Updated Swagger docs for the new user authentication endpoints. Added example responses.
                    </p>
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-400">
                      <span className="flex items-center gap-1"><Clock size={14} /> 10:15 AM</span>
                      <span className="flex items-center gap-1"><Briefcase size={14} /> Documentation</span>
                    </div>
                  </div>
                </div>

                {/* Activity Item 3 */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col sm:flex-row gap-6 hover:border-blue-200 transition-colors">
                  <div className="flex flex-col items-center justify-center w-16 h-16 bg-slate-50 rounded-xl border border-slate-100 flex-shrink-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Oct</span>
                    <span className="text-xl font-black text-slate-800">22</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-800">Team Sync Meeting</h3>
                      <span className="text-xs font-bold text-orange-700 bg-orange-100 px-2.5 py-1 rounded-md w-fit">Score: 78</span>
                    </div>
                    <p className="text-sm text-slate-600 mb-3">
                      Participated in weekly sync. Discussed Q4 roadmap and resource allocation challenges.
                    </p>
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-400">
                      <span className="flex items-center gap-1"><Clock size={14} /> 2:00 PM</span>
                      <span className="flex items-center gap-1"><Users size={14} /> Meeting</span>
                    </div>
                  </div>
                </div>

                <button className="w-full py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm">
                  View More Activity
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab !== 'Overview' && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-12 text-center">
            <h3 className="text-lg font-bold text-slate-800 mb-2">{activeTab}</h3>
            <p className="text-slate-500">This section is under construction.</p>
          </div>
        )}
      </div>
    </div>
  );
}

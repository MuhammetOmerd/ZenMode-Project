import React from 'react';
import Image from 'next/image';
import { Trophy, Medal, Star, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

export function LeaderboardView() {
  const { user } = useAppContext();

  const leaderboardData = [
    { rank: 1, name: 'Sarah Jenkins', role: 'Senior Developer', score: 9850, trend: 'up', avatar: 'https://picsum.photos/seed/sarah/100/100' },
    { rank: 2, name: user.name, role: user.role, score: 9240, trend: 'up', avatar: user.avatar, isYou: true },
    { rank: 3, name: 'David Chen', role: 'Marketing Lead', score: 8750, trend: 'down', avatar: 'https://picsum.photos/seed/david/100/100' },
    { rank: 4, name: 'Emily Carter', role: 'Project Manager', score: 8120, trend: 'up', avatar: 'https://picsum.photos/seed/emily/100/100' },
    { rank: 5, name: 'Michael Ross', role: 'Frontend Engineer', score: 7950, trend: 'same', avatar: 'https://picsum.photos/seed/michael/100/100' },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-3xl p-8 text-white shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-10 rounded-full blur-3xl -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white opacity-10 rounded-full blur-2xl -ml-10 -mb-10"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-3xl font-bold mb-2">Weekly Leaderboard</h2>
            <p className="text-indigo-100 font-medium max-w-md">Compete with your team members by completing tasks, logging hours, and maintaining high productivity scores.</p>
          </div>
          <div className="bg-white/20 backdrop-blur-md border border-white/30 p-6 rounded-2xl text-center min-w-[200px]">
            <div className="text-indigo-100 text-sm font-semibold uppercase tracking-wider mb-1">Your Rank</div>
            <div className="text-5xl font-black mb-2 flex items-center justify-center gap-2">
              #2 <Trophy size={32} className="text-yellow-400" />
            </div>
            <div className="text-sm font-medium text-white/90">Top 5% this week!</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h3 className="text-lg font-bold text-slate-800">Top Performers</h3>
          <select className="bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-xl focus:ring-indigo-500 focus:border-indigo-500 block p-2.5 shadow-sm">
            <option>This Week</option>
            <option>This Month</option>
            <option>All Time</option>
          </select>
        </div>
        
        <div className="divide-y divide-slate-100">
          {leaderboardData.map((item) => (
            <div key={item.rank} className={cn(
              "p-6 flex items-center gap-6 transition-colors hover:bg-slate-50",
              item.isYou && "bg-indigo-50/30"
            )}>
              <div className="flex-shrink-0 w-12 text-center">
                {item.rank === 1 ? <Trophy size={32} className="mx-auto text-yellow-500" /> :
                 item.rank === 2 ? <Medal size={32} className="mx-auto text-slate-400" /> :
                 item.rank === 3 ? <Medal size={32} className="mx-auto text-amber-600" /> :
                 <span className="text-2xl font-bold text-slate-400">#{item.rank}</span>}
              </div>
              
              <div className="flex items-center gap-4 flex-1">
                <Image src={item.avatar} alt={item.name} width={48} height={48} className="rounded-full border-2 border-white shadow-sm object-cover" unoptimized />
                <div>
                  <h4 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                    {item.name}
                    {item.isYou && <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">You</span>}
                  </h4>
                  <p className="text-sm text-slate-500 font-medium">{item.role}</p>
                </div>
              </div>

              <div className="text-right">
                <div className="text-2xl font-black text-slate-800 tracking-tight flex items-center justify-end gap-1">
                  {item.score.toLocaleString()} <Star size={16} className="text-yellow-500 fill-yellow-500" />
                </div>
                <div className={cn(
                  "text-sm font-bold flex items-center justify-end gap-1 mt-1",
                  item.trend === 'up' ? "text-emerald-500" :
                  item.trend === 'down' ? "text-rose-500" : "text-slate-400"
                )}>
                  {item.trend === 'up' ? <TrendingUp size={14} /> :
                   item.trend === 'down' ? <TrendingDown size={14} /> : null}
                  {item.trend === 'up' ? '+12%' :
                   item.trend === 'down' ? '-4%' : '0%'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

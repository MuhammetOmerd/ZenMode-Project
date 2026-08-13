import React, { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, UploadCloud, Bot, Activity, Target, CheckCircle, Rocket, Info, ArrowRight, AlertTriangle, Flame, Plus, Users } from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

interface CreateWorkspaceWizardProps {
  onClose: () => void;
}

export function CreateWorkspaceWizard({ onClose }: CreateWorkspaceWizardProps) {
  const { addWorkspace } = useAppContext();
  const [step, setStep] = useState(1);

  // Form State
  const [name, setName] = useState('Acme Corp Marketing');
  const [industry, setIndustry] = useState('Technology & Software');
  const [strictness, setStrictness] = useState('Balanced');
  const [autoScoring, setAutoScoring] = useState(true);
  const [vagueDetection, setVagueDetection] = useState(true);
  const [weeklySummaries, setWeeklySummaries] = useState(false);
  const [tasksPerDay, setTasksPerDay] = useState('3');
  const [publicLeaderboards, setPublicLeaderboards] = useState(true);
  const [badgeRewards, setBadgeRewards] = useState(true);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);

  const handleNext = () => {
    if (step < 5) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
    else onClose();
  };

  const handleLaunch = () => {
    addWorkspace({
      name,
      color: 'bg-violet-600',
      members: 12,
      lastActive: new Date().toISOString(),
      tasks: 0,
      health: 100,
      healthStatus: 'Good',
      memberAvatars: [],
      channels: ['general']
    });
    onClose();
  };

  const renderProgressBar = () => {
    const stepTitles = [
      'Workspace Setup',
      'Invite Team',
      'Configure AI Analysis',
      'Gamification & Goals',
      'Review & Launch'
    ];
    return (
      <div className="mb-8">
        <div className="flex justify-between items-end mb-2">
          <span className="text-sm font-medium text-slate-800">Step {step} of 5</span>
          <span className="text-sm text-slate-500">{stepTitles[step - 1]}</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex">
          <div className="bg-violet-600 h-full transition-all duration-300" style={{ width: `${(step / 5) * 100}%` }}></div>
        </div>
      </div>
    );
  };

  const renderStep1 = () => (
    <div className="flex flex-col lg:flex-row gap-12">
      <div className="flex-1 space-y-8">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">Create Your Workspace</h1>
          <p className="text-slate-500 text-lg leading-relaxed">Give your workspace a name and a personality. This is what your team will see when they log in.</p>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-2">Workspace Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-800"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-2">Industry</label>
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-800 appearance-none"
            >
              <option>Select an industry</option>
              <option>Technology & Software</option>
              <option>Design & Creative</option>
              <option>Marketing & Sales</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-2">Workspace Logo</label>
            <div className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer">
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <UploadCloud size={20} />
              </div>
              <p className="text-sm font-bold text-slate-800 mb-1">Click to upload or drag and drop</p>
              <p className="text-xs text-slate-500">SVG, PNG, JPG or GIF (max. 800x400px)</p>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full lg:w-[400px] flex flex-col gap-4">
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">LIVE PREVIEW</h3>
        <div className="bg-[#111827] rounded-2xl p-4 shadow-xl border border-slate-800 h-[320px] flex flex-col relative overflow-hidden">
          <div className="flex items-center gap-3 mb-6 relative z-10">
            <div className="w-10 h-10 bg-violet-500 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-sm">
              {name ? name.substring(0, 2).toUpperCase() : 'AC'}
            </div>
            <div className="flex-1">
              <div className="text-white font-bold text-sm truncate pr-4">{name || 'Acme Corp Marketing'}</div>
            </div>
          </div>
          <div className="space-y-4 relative z-10">
            <div className="flex items-center gap-3 opacity-50">
              <div className="w-6 h-6 rounded bg-slate-800"></div>
              <div className="h-2 w-24 bg-slate-800 rounded"></div>
            </div>
            <div className="flex items-center gap-3 opacity-50">
              <div className="w-6 h-6 rounded bg-slate-800"></div>
              <div className="h-2 w-20 bg-slate-800 rounded"></div>
            </div>
            <div className="flex items-center gap-3 opacity-50">
              <div className="w-6 h-6 rounded bg-slate-800"></div>
              <div className="h-2 w-24 bg-slate-800 rounded"></div>
            </div>
          </div>

          {/* Tooltip */}
          <div className="absolute top-16 left-16 bg-white text-slate-800 text-xs font-medium px-3 py-2 rounded-lg shadow-lg z-20 flex items-center gap-2">
            This is how your workspace appears
            <div className="absolute -top-1 left-4 w-2 h-2 bg-white transform rotate-45"></div>
          </div>
        </div>

        <div className="bg-blue-50 rounded-xl p-4 flex gap-3 text-sm text-slate-600">
          <Info className="text-blue-600 flex-shrink-0 mt-0.5" size={16} />
          <p>Your workspace name is unique to your company. You can change this later in settings.</p>
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="flex flex-col lg:flex-row gap-12">
      <div className="flex-1 space-y-8">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">Invite Your Team</h1>
          <p className="text-slate-500 text-lg leading-relaxed">Add team members to your workspace. You can always add more people later.</p>
        </div>
        <div className="space-y-4">
          <div className="flex gap-2">
            <input type="email" placeholder="name@company.com" className="flex-1 px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
            <button className="px-6 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl text-sm hover:bg-slate-200 transition-colors">Invite</button>
          </div>
          <div className="flex gap-2">
            <input type="email" placeholder="name@company.com" className="flex-1 px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
            <button className="px-6 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl text-sm hover:bg-slate-200 transition-colors">Invite</button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="flex flex-col lg:flex-row gap-12">
      <div className="flex-1 space-y-8">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">Configure AI Analysis</h1>
          <p className="text-slate-500 text-lg leading-relaxed">Customize how the AI evaluates team reports. Adjust strictness levels and enable specific detection features to match your management style.</p>
        </div>

        <div className="space-y-8">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800">Strictness Level</h3>
              <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold">{strictness}</span>
            </div>
            <div className="relative pt-2 pb-6">
              <div className="h-2 bg-slate-100 rounded-full w-full"></div>
              <div className="absolute top-2 left-0 h-2 bg-violet-500 rounded-full" style={{ width: strictness === 'Friendly' ? '0%' : strictness === 'Balanced' ? '50%' : '100%' }}></div>
              <div className="absolute top-0 w-full flex justify-between px-1">
                <button onClick={() => setStrictness('Friendly')} className={`w-6 h-6 rounded-full -ml-3 flex items-center justify-center transition-colors ${strictness === 'Friendly' ? 'bg-violet-600 shadow-md' : 'bg-transparent'}`}>
                  {strictness === 'Friendly' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                </button>
                <button onClick={() => setStrictness('Balanced')} className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${strictness === 'Balanced' ? 'bg-violet-600 shadow-md' : 'bg-transparent'}`}>
                  {strictness === 'Balanced' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                </button>
                <button onClick={() => setStrictness('Strict')} className={`w-6 h-6 rounded-full -mr-3 flex items-center justify-center transition-colors ${strictness === 'Strict' ? 'bg-violet-600 shadow-md' : 'bg-transparent'}`}>
                  {strictness === 'Strict' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                </button>
              </div>
              <div className="flex justify-between text-xs text-slate-500 font-medium mt-4">
                <span>Friendly</span>
                <span>Balanced</span>
                <span>Strict</span>
              </div>
            </div>
            <p className="text-sm text-slate-600">Determines the tone and criteria the AI uses when flagging issues. Higher strictness will flag minor inconsistencies.</p>
          </div>

          <div>
            <h3 className="text-lg font-bold text-slate-800 mb-4">Detection Features</h3>
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">Daily Auto-Scoring</h4>
                  <p className="text-sm text-slate-500 mt-1">Automatically assign a quality score to every daily update.</p>
                </div>
                <button
                  onClick={() => setAutoScoring(!autoScoring)}
                  className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${autoScoring ? 'bg-violet-600' : 'bg-slate-200'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${autoScoring ? 'translate-x-6.5' : 'translate-x-0.5'}`}></div>
                </button>
              </div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">Vague Entry Detection</h4>
                  <p className="text-sm text-slate-500 mt-1">Flag updates like "Worked on stuff" or "Meetings" as needing more detail.</p>
                </div>
                <button
                  onClick={() => setVagueDetection(!vagueDetection)}
                  className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${vagueDetection ? 'bg-violet-600' : 'bg-slate-200'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${vagueDetection ? 'translate-x-6.5' : 'translate-x-0.5'}`}></div>
                </button>
              </div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">Weekly Insight Summaries</h4>
                  <p className="text-sm text-slate-500 mt-1">Generate an email summary of team blockers and wins every Friday.</p>
                </div>
                <button
                  onClick={() => setWeeklySummaries(!weeklySummaries)}
                  className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${weeklySummaries ? 'bg-violet-600' : 'bg-slate-200'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${weeklySummaries ? 'translate-x-6.5' : 'translate-x-0.5'}`}></div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full lg:w-[400px]">
        <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
              <Bot className="text-blue-600" size={18} /> ANALYSIS PREVIEW
            </div>
            <span className="text-xs font-medium text-slate-500 border border-slate-200 px-2 py-1 rounded-md bg-white">Moderate Mode</span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm relative overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400"></div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-full bg-slate-200"></div>
              <div className="space-y-1.5">
                <div className="h-2.5 w-24 bg-slate-200 rounded"></div>
                <div className="h-2 w-16 bg-slate-100 rounded"></div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-sm italic text-slate-600 mb-4">
              "Updated the client files."
            </div>

            <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 flex gap-3">
              <AlertTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={16} />
              <div>
                <h5 className="text-xs font-bold text-amber-800 mb-1">Vague Entry Detected</h5>
                <p className="text-xs text-amber-700 leading-relaxed">This update lacks specific details. Consider asking: Which client? What files were changed?</p>
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 mt-6 flex items-center justify-center gap-1.5">
            <Info size={12} /> Preview updates as you change settings
          </p>
        </div>
      </div>
    </div>
  );

  const renderStep4 = () => (
    <div className="flex flex-col lg:flex-row gap-12">
      <div className="flex-1 space-y-8">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">Gamification & Goals</h1>
          <p className="text-slate-500 text-lg leading-relaxed">Motivate your team with streaks, badges, and friendly competition. Customize how achievements are tracked.</p>
        </div>

        <div className="space-y-8">
          <div>
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
              <Flame className="text-orange-500" size={20} /> Streak Configuration
            </h3>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
              <p className="font-bold text-slate-800 text-sm mb-2">What counts as an "Active Day"?</p>

              <label className="flex items-start gap-3 cursor-pointer">
                <div className="mt-0.5 w-4 h-4 rounded-full border-2 border-blue-600 flex items-center justify-center">
                  <div className="w-2 h-2 bg-violet-600 rounded-full"></div>
                </div>
                <div>
                  <span className="text-sm font-medium text-slate-700 block mb-2">Completing minimum tasks</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={tasksPerDay}
                      onChange={(e) => setTasksPerDay(e.target.value)}
                      className="w-16 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-center focus:outline-none focus:border-blue-500"
                    />
                    <span className="text-sm text-slate-500">tasks per day</span>
                  </div>
                </div>
              </label>

              <label className="flex items-center gap-3 cursor-pointer opacity-50">
                <div className="w-4 h-4 rounded-full border-2 border-slate-300"></div>
                <span className="text-sm font-medium text-slate-700">Logging minimum hours</span>
              </label>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold text-slate-800 mb-4">Rewards & Visibility</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 border border-slate-200 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                    <Activity size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">Public Leaderboards</h4>
                    <p className="text-xs text-slate-500 mt-0.5">Show top performers to the whole team</p>
                  </div>
                </div>
                <button
                  onClick={() => setPublicLeaderboards(!publicLeaderboards)}
                  className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${publicLeaderboards ? 'bg-violet-600' : 'bg-slate-200'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${publicLeaderboards ? 'translate-x-6.5' : 'translate-x-0.5'}`}></div>
                </button>
              </div>

              <div className="flex items-center justify-between p-4 border border-slate-200 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center">
                    <Target size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">Badge Rewards</h4>
                    <p className="text-xs text-slate-500 mt-0.5">Auto-award badges for milestones</p>
                  </div>
                </div>
                <button
                  onClick={() => setBadgeRewards(!badgeRewards)}
                  className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${badgeRewards ? 'bg-violet-600' : 'bg-slate-200'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${badgeRewards ? 'translate-x-6.5' : 'translate-x-0.5'}`}></div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full lg:w-[400px]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">LIVE PREVIEW</h3>
          <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded uppercase tracking-wider">Mockup</span>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
          <div className="h-32 bg-gradient-to-r from-blue-500 to-purple-500"></div>
          <div className="px-6 pb-6 relative">
            <div className="w-20 h-20 rounded-full border-4 border-white bg-orange-100 absolute -top-10 left-6 flex items-center justify-center overflow-hidden">
              <Image src="https://picsum.photos/seed/sarah/200/200" alt="Avatar" width={200} height={200} className="w-full h-full object-cover" unoptimized />
            </div>
            <div className="absolute top-6 left-20 bg-white px-2 py-0.5 rounded-full shadow-sm border border-slate-100 flex items-center gap-1 text-xs font-bold text-slate-700">
              <Flame size={12} className="text-orange-500" /> 12
            </div>

            <div className="pt-12">
              <h3 className="font-bold text-slate-900 text-lg">Sarah Designer</h3>
              <p className="text-xs text-slate-500">Product Design Lead</p>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-6 py-4 border-y border-slate-100">
              <div className="text-center">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Tasks</p>
                <p className="text-lg font-black text-slate-800">142</p>
              </div>
              <div className="text-center border-x border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Streak</p>
                <p className="text-lg font-black text-orange-500">12 Days</p>
              </div>
              <div className="text-center">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Rank</p>
                <p className="text-lg font-black text-blue-500">#3</p>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">Recent Badges</p>
              <div className="flex gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-500"><Target size={14} /></div>
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-500"><Activity size={14} /></div>
                <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-500"><Rocket size={14} /></div>
                <div className="w-8 h-8 rounded-full border border-dashed border-slate-300 flex items-center justify-center text-slate-300"><Plus size={14} /></div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 rounded-xl p-4 flex gap-3 text-sm text-slate-600 mt-6">
          <Bot className="text-blue-600 flex-shrink-0 mt-0.5" size={16} />
          <p>Gamification increases engagement by up to 40%. You can adjust these thresholds later in Settings.</p>
        </div>
      </div>
    </div>
  );

  const renderStep5 = () => (
    <div className="flex flex-col lg:flex-row gap-12">
      <div className="flex-1 space-y-8">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">Review & Launch</h1>
          <p className="text-slate-500 text-lg leading-relaxed">You're almost there! Review your settings below and launch your new workspace.</p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2">
          <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm flex items-start justify-between mb-2">
            <div className="flex gap-4">
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center flex-shrink-0">
                <Activity size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium mb-0.5">Workspace Name</p>
                <h4 className="font-bold text-slate-800 text-lg">{name || 'Acme Product Team'}</h4>
                <p className="text-xs text-slate-400 mt-1">{name ? name.toLowerCase().replace(/\s+/g, '-') : 'acme-product'}.workspacely.com</p>
              </div>
            </div>
            <button onClick={() => setStep(1)} className="text-sm font-medium text-blue-600 hover:text-blue-700">Edit</button>
          </div>

          <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm flex items-start justify-between mb-2">
            <div className="flex gap-4">
              <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center flex-shrink-0">
                <Users size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium mb-0.5">Team Members</p>
                <h4 className="font-bold text-slate-800 text-lg">12 Invited</h4>
                <div className="flex -space-x-2 mt-2">
                  <div className="w-6 h-6 rounded-full bg-blue-100 border-2 border-white flex items-center justify-center text-[8px] font-bold text-blue-700">JD</div>
                  <div className="w-6 h-6 rounded-full bg-purple-100 border-2 border-white flex items-center justify-center text-[8px] font-bold text-purple-700">SA</div>
                  <div className="w-6 h-6 rounded-full bg-orange-100 border-2 border-white flex items-center justify-center text-[8px] font-bold text-orange-700">MI</div>
                  <div className="w-6 h-6 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center text-[8px] font-bold text-slate-600">+9</div>
                </div>
              </div>
            </div>
            <button onClick={() => setStep(2)} className="text-sm font-medium text-blue-600 hover:text-blue-700">Edit</button>
          </div>

          <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm flex items-start justify-between">
            <div className="flex gap-4">
              <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
                <Bot size={20} />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium mb-0.5">AI & Gamification</p>
                <div className="flex gap-2 mt-1.5">
                  <span className="px-2 py-1 bg-purple-100 text-purple-700 text-[10px] font-bold rounded uppercase tracking-wider">AI Assistant On</span>
                  <span className="px-2 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold rounded uppercase tracking-wider">Leaderboards Active</span>
                </div>
              </div>
            </div>
            <button onClick={() => setStep(3)} className="text-sm font-medium text-blue-600 hover:text-blue-700">Edit</button>
          </div>
        </div>

        <label className="flex items-center gap-3 cursor-pointer">
          <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${sendWelcomeEmail ? 'bg-violet-600 border-blue-600' : 'border-slate-300 bg-white'}`}>
            {sendWelcomeEmail && <CheckCircle size={14} className="text-white" />}
          </div>
          <span className="text-sm font-medium text-slate-700">Send a welcome email to the team immediately</span>
        </label>
      </div>

      <div className="w-full lg:w-[400px]">
        <div className="bg-blue-50 rounded-2xl p-8 border border-blue-100 h-full flex flex-col items-center justify-center text-center">
          <div className="w-24 h-24 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-6">
            <Rocket size={48} className="text-blue-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-3">Ready for liftoff!</h2>
          <p className="text-slate-600">Your workspace environment has been configured and is ready to deploy.</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-slate-50 z-50 flex flex-col overflow-y-auto">
      <div className="max-w-5xl w-full mx-auto p-6 md:p-12 flex-1 flex flex-col">
        {renderProgressBar()}

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col flex-1">
          <div className="p-8 md:p-12 flex-1">
            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}
            {step === 4 && renderStep4()}
            {step === 5 && renderStep5()}
          </div>

          <div className="px-8 py-6 border-t border-slate-100 flex items-center justify-between bg-slate-50/50 rounded-b-xl">
            <button
              onClick={handleBack}
              className="flex items-center gap-2 text-slate-500 hover:text-slate-800 font-medium transition-colors"
            >
              <ChevronLeft size={20} /> Back
            </button>

            {step < 5 ? (
              <button
                onClick={handleNext}
                className="px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold transition-colors shadow-sm flex items-center gap-2"
              >
                Continue <ArrowRight size={18} />
              </button>
            ) : (
              <button
                onClick={handleLaunch}
                className="px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold transition-colors shadow-sm flex items-center gap-2"
              >
                <Rocket size={18} /> Launch Workspace
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

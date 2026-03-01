import React, { useState, useRef, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  CheckCircle2, 
  Clock, 
  ArrowUpRight, 
  ArrowDownRight,
  MoreHorizontal,
  Flame,
  FileText,
  Bot,
  Calendar,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  Lightbulb,
  ShieldAlert,
  Users,
  ChevronLeft,
  Plus,
  Sparkles,
  ExternalLink,
  Edit2,
  Activity,
  Target,
  AlertTriangle,
  Play,
  Pause,
  Filter
} from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

const activityData = [
  { name: 'Mon', completion: 65 },
  { name: 'Tue', completion: 70 },
  { name: 'Wed', completion: 60 },
  { name: 'Thu', completion: 85 },
  { name: 'Fri', completion: 75 },
  { name: 'Sat', completion: 90 },
  { name: 'Sun', completion: 80 },
];

const projectData = [
  { name: 'Website Redesign', progress: 75, status: 'On Track', color: 'bg-indigo-500' },
  { name: 'Mobile App Launch', progress: 40, status: 'At Risk', color: 'bg-rose-500' },
  { name: 'Q3 Marketing Plan', progress: 90, status: 'Completed', color: 'bg-emerald-500' },
  { name: 'Client Onboarding', progress: 15, status: 'Planning', color: 'bg-amber-500' },
];

export function DashboardView() {
  const { user, tasks, setActiveModal, setModalData, isAdmin, logs } = useAppContext();
  const [showAIFeedback, setShowAIFeedback] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [chartFilter, setChartFilter] = useState('Weekly');
  const carouselRef = useRef<HTMLDivElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  // Dynamic Chart Data based on filter
  const getChartData = () => {
    switch(chartFilter) {
      case 'Daily':
        return [
          { name: '9 AM', completion: 20 },
          { name: '11 AM', completion: 45 },
          { name: '1 PM', completion: 30 },
          { name: '3 PM', completion: 80 },
          { name: '5 PM', completion: 65 },
        ];
      case 'Monthly':
        return [
          { name: 'Week 1', completion: 60 },
          { name: 'Week 2', completion: 85 },
          { name: 'Week 3', completion: 70 },
          { name: 'Week 4', completion: 90 },
        ];
      case 'Custom':
        return [
          { name: 'Oct 1', completion: 50 },
          { name: 'Oct 2', completion: 60 },
          { name: 'Oct 3', completion: 40 },
          { name: 'Oct 4', completion: 85 },
          { name: 'Oct 5', completion: 92 },
        ];
      case 'Weekly':
      default:
        return activityData;
    }
  };

  const currentChartData = getChartData();

  // Handle scroll to snap points
  const handleScroll = () => {
    if (carouselRef.current) {
      const scrollPosition = carouselRef.current.scrollLeft;
      const slideWidth = carouselRef.current.offsetWidth;
      const newSlide = Math.round(scrollPosition / slideWidth);
      if (newSlide !== activeSlide) {
        setActiveSlide(newSlide);
      }
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!carouselRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - carouselRef.current.offsetLeft);
    setScrollLeft(carouselRef.current.scrollLeft);
    // Disable smooth scrolling during drag for immediate response
    carouselRef.current.style.scrollBehavior = 'auto';
    carouselRef.current.style.scrollSnapType = 'none';
  };

  const handleMouseLeave = () => {
    if (!isDragging) return;
    setIsDragging(false);
    snapToNearestSlide();
  };

  const handleMouseUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    snapToNearestSlide();
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !carouselRef.current) return;
    e.preventDefault();
    const x = e.pageX - carouselRef.current.offsetLeft;
    const walk = (x - startX) * 1.5; // Adjusted multiplier for a more natural, smooth feel
    carouselRef.current.scrollLeft = scrollLeft - walk;
  };

  const snapToNearestSlide = () => {
    if (!carouselRef.current) return;
    carouselRef.current.style.scrollBehavior = 'smooth';
    carouselRef.current.style.scrollSnapType = 'x mandatory';
    
    const scrollPosition = carouselRef.current.scrollLeft;
    const slideWidth = carouselRef.current.offsetWidth;
    const nearestSlide = Math.round(scrollPosition / slideWidth);
    
    scrollToSlide(nearestSlide);
  };

  const scrollToSlide = (index: number) => {
    if (carouselRef.current) {
      const slideWidth = carouselRef.current.offsetWidth;
      carouselRef.current.scrollTo({
        left: slideWidth * index,
        behavior: 'smooth'
      });
      setActiveSlide(index);
    }
  };

  const handleEditTask = (task: any) => {
    setModalData(task);
    setActiveModal('task');
  };

  // Calendar mock data
  const daysOfWeek = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const dates = [
    { date: 29, status: 'empty', currentMonth: false },
    { date: 30, status: 'empty', currentMonth: false },
    { date: 1, status: 'submitted', currentMonth: true },
    { date: 2, status: 'submitted', currentMonth: true },
    { date: 3, status: 'submitted', currentMonth: true },
    { date: 4, status: 'submitted', currentMonth: true },
    { date: 5, status: 'active', currentMonth: true },
    { date: 6, status: 'submitted', currentMonth: true },
    { date: 7, status: 'empty', currentMonth: true },
    { date: 8, status: 'flagged', currentMonth: true },
    { date: 9, status: 'submitted', currentMonth: true },
    { date: 10, status: 'submitted', currentMonth: true },
    { date: 11, status: 'empty', currentMonth: true },
    { date: 12, status: 'empty', currentMonth: true },
    { date: 13, status: 'empty', currentMonth: true },
    { date: 14, status: 'empty', currentMonth: true },
    { date: 15, status: 'empty', currentMonth: true },
    { date: 16, status: 'empty', currentMonth: true },
    { date: 17, status: 'empty', currentMonth: true },
    { date: 18, status: 'empty', currentMonth: true },
    { date: 19, status: 'empty', currentMonth: true },
    { date: 20, status: 'empty', currentMonth: true },
    { date: 21, status: 'empty', currentMonth: true },
  ];

  if (isAdmin) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-1">Admin Overview</h1>
            <p className="text-slate-500 font-medium">Company-wide performance and health metrics.</p>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-600 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm">
            <Calendar size={16} />
            <span>Oct 24, 2023</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
            <div className="flex items-center gap-2 text-blue-500 font-bold text-sm mb-4 relative z-10">
              <Users size={18} />
              TOTAL USERS
            </div>
            <div className="text-4xl font-black text-slate-900 tracking-tight relative z-10">124</div>
            <div className="text-emerald-500 text-sm font-bold mt-2 flex items-center gap-1"><TrendingUp size={14}/> +12 this month</div>
          </div>
          
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
            <div className="flex items-center gap-2 text-purple-500 font-bold text-sm mb-4 relative z-10">
              <Activity size={18} />
              ACTIVE WORKSPACES
            </div>
            <div className="text-4xl font-black text-slate-900 tracking-tight relative z-10">18</div>
            <div className="text-emerald-500 text-sm font-bold mt-2 flex items-center gap-1"><TrendingUp size={14}/> +3 this week</div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
            <div className="flex items-center gap-2 text-emerald-500 font-bold text-sm mb-4 relative z-10">
              <Target size={18} />
              AVG TEAM HEALTH
            </div>
            <div className="text-4xl font-black text-slate-900 tracking-tight relative z-10">88%</div>
            <div className="text-emerald-500 text-sm font-bold mt-2 flex items-center gap-1"><TrendingUp size={14}/> +2% from last week</div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-orange-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
            <div className="flex items-center gap-2 text-orange-500 font-bold text-sm mb-4 relative z-10">
              <FileText size={18} />
              REPORTS TODAY
            </div>
            <div className="text-4xl font-black text-slate-900 tracking-tight relative z-10">96</div>
            <div className="text-slate-500 text-sm font-medium mt-2">78% submission rate</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Recent Company Activity</h3>
              <button className="text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">View All</button>
            </div>
            <div className="divide-y divide-slate-100">
              {[1, 2, 3, 4].map((_, idx) => (
                <div key={idx} className="p-4 sm:p-6 flex items-center justify-between hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl ${idx % 2 === 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'} flex items-center justify-center`}>
                      {idx % 2 === 0 ? <CheckCircle size={20} /> : <FileText size={20} />}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800">{idx % 2 === 0 ? 'Project Alpha Completed' : 'New Workspace Created'}</h4>
                      <p className="text-sm text-slate-500 font-medium">
                        {idx % 2 === 0 ? 'By Design Team' : 'By Marketing Dept'} • {idx + 1}h ago
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col">
            <div className="flex items-center gap-2 mb-6">
              <Bot className="text-blue-500" size={20} />
              <h3 className="text-lg font-bold text-slate-800">AI System Insights</h3>
            </div>
            
            <div className="space-y-4 flex-1">
              <div className="p-4 rounded-xl border border-orange-100 bg-orange-50 flex items-start gap-3">
                <div className="mt-0.5 text-orange-500"><AlertTriangle size={18} /></div>
                <div>
                  <h4 className="font-bold text-slate-800 text-sm mb-1">Low Engagement Detected</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">The 'Sales Dept' workspace has shown a 20% drop in daily report submissions over the last 3 days.</p>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-emerald-100 bg-emerald-50 flex items-start gap-3">
                <div className="mt-0.5 text-emerald-500"><Activity size={18} /></div>
                <div>
                  <h4 className="font-bold text-slate-800 text-sm mb-1">High Performance</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">The 'Dev Squad Alpha' has maintained a 100% submission rate and average AI score of 92/100 this week.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col xl:flex-row gap-6 h-full relative">
      {/* Left Sidebar */}
      <div className="w-full xl:w-72 flex-shrink-0 space-y-6">
        {/* Calendar Widget */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-slate-800">October</h3>
              <p className="text-sm font-bold text-slate-500">2028</p>
            </div>
            <div className="flex items-center gap-1">
              <button className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-colors">
                <ChevronLeft size={16} />
              </button>
              <button className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-colors">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-y-4 mb-4">
            {daysOfWeek.map((day, i) => (
              <div key={i} className="text-center text-xs font-bold text-slate-400">
                {day}
              </div>
            ))}
            {dates.map((d, i) => (
              <div key={i} className="flex flex-col items-center justify-center gap-1">
                <div className={`
                  w-8 h-8 flex items-center justify-center rounded-full text-sm font-medium
                  ${!d.currentMonth ? 'text-slate-300' : 'text-slate-700'}
                  ${d.status === 'active' ? 'bg-blue-600 text-white font-bold shadow-sm shadow-blue-200' : 'hover:bg-slate-50 cursor-pointer'}
                `}>
                  {d.date}
                </div>
                {d.status === 'submitted' && <div className="w-1 h-1 rounded-full bg-emerald-500"></div>}
                {d.status === 'flagged' && <div className="w-1 h-1 rounded-full bg-orange-500"></div>}
                {d.status === 'empty' && <div className="w-1 h-1 rounded-full bg-transparent"></div>}
                {d.status === 'active' && <div className="w-1 h-1 rounded-full bg-transparent"></div>}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-4 pt-4 border-t border-slate-100 text-xs font-medium text-slate-500">
            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> Submitted</div>
            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-orange-500"></div> Flagged</div>
            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-slate-200"></div> Empty</div>
          </div>
        </div>

        {/* Monthly Average */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center gap-2 text-slate-500 font-bold text-sm mb-2">
            <BarChart3 size={16} />
            Monthly Average
          </div>
          <div className="flex items-end gap-3">
            <div className="text-4xl font-black text-slate-900 tracking-tight">85<span className="text-xl text-slate-400 font-bold">/100</span></div>
            <div className="text-emerald-600 font-bold text-xs bg-emerald-50 px-2 py-1 rounded-md mb-1">+5%</div>
          </div>
        </div>

        {/* Current Streak */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center gap-2 text-slate-500 font-bold text-sm mb-2">
            <Flame size={16} />
            Current Streak
          </div>
          <div className="flex items-end gap-3">
            <div className="text-4xl font-black text-slate-900 tracking-tight">12 Days</div>
            <div className="text-slate-400 font-medium text-xs mb-1.5">Personal best!</div>
          </div>
        </div>

        <button 
          onClick={() => {
            setModalData(null);
            setActiveModal('log');
          }}
          className="w-full py-3 border border-slate-200 border-dashed rounded-2xl text-sm font-bold text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-colors flex items-center justify-center gap-2"
        >
          <Plus size={16} />
          New Entry for Today
        </button>
      </div>

      {/* Middle Column - Swipeable Carousel */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header (Static) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-slate-500 font-bold text-sm mb-1">
              <Calendar size={16} />
              Week 41
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Wednesday, October 5th</h1>
          </div>
          <div className="flex items-center gap-3">
            <button className="px-4 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors bg-white shadow-sm">
              Request Re-evaluation
            </button>
            <button 
              onClick={() => setShowAIFeedback(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-colors shadow-sm flex items-center gap-2"
            >
              <Edit2 size={16} />
              Edit Report
            </button>
          </div>
        </div>

        {/* Carousel Wrapper */}
        <div className="relative group flex-1 flex flex-col min-h-0">
          {/* Navigation Arrows */}
          <button 
            onClick={() => activeSlide > 0 && scrollToSlide(activeSlide - 1)}
            className={`absolute left-2 top-1/2 -translate-y-1/2 z-10 bg-white/90 backdrop-blur-sm shadow-lg border border-slate-100 rounded-full p-2 text-slate-600 hover:text-blue-600 hover:scale-110 transition-all duration-300 ${activeSlide === 0 ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover:opacity-100'}`}
          >
            <ChevronLeft size={24} />
          </button>
          
          <button 
            onClick={() => activeSlide < 2 && scrollToSlide(activeSlide + 1)}
            className={`absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-white/90 backdrop-blur-sm shadow-lg border border-slate-100 rounded-full p-2 text-slate-600 hover:text-blue-600 hover:scale-110 transition-all duration-300 ${activeSlide === 2 ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover:opacity-100'}`}
          >
            <ChevronRight size={24} />
          </button>

          {/* Carousel Container */}
          <div 
            ref={carouselRef}
            onScroll={handleScroll}
            onMouseDown={handleMouseDown}
            onMouseLeave={handleMouseLeave}
            onMouseUp={handleMouseUp}
            onMouseMove={handleMouseMove}
            className={`flex-1 flex overflow-x-auto snap-x snap-mandatory hide-scrollbar pb-4 scroll-smooth ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {/* Slide 1: Original View (Score + Entry) */}
            <div className={`w-full flex-shrink-0 snap-center space-y-6 px-1 transition-transform duration-300 ease-out ${isDragging ? 'scale-[0.98]' : 'scale-100'} select-none`}>
            {/* Score Card */}
            <div className="bg-blue-50/50 rounded-2xl border border-blue-100 p-6 flex flex-col md:flex-row items-center gap-8">
              <div className="relative w-24 h-24 flex-shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="40" fill="transparent" stroke="#e0e7ff" strokeWidth="8" />
                  <circle cx="50" cy="50" r="40" fill="transparent" stroke="#2563eb" strokeWidth="8" strokeDasharray="251.2" strokeDashoffset="20.096" strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-3xl font-black text-blue-600">92</span>
                </div>
              </div>
              
              <div className="flex-1 text-center md:text-left">
                <h2 className="text-xl font-bold text-slate-800 mb-1">Excellent Work</h2>
                <p className="text-slate-500 text-sm">Your report demonstrates high clarity and strong impact.</p>
              </div>

              <div className="flex gap-6 border-t md:border-t-0 md:border-l border-blue-200/50 pt-6 md:pt-0 md:pl-8">
                <div className="text-center">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Clarity</div>
                  <div className="text-xl font-black text-slate-800">10<span className="text-sm text-slate-400 font-bold">/10</span></div>
                </div>
                <div className="text-center">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Impact</div>
                  <div className="text-xl font-black text-slate-800">8<span className="text-sm text-slate-400 font-bold">/10</span></div>
                </div>
                <div className="text-center">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Collab</div>
                  <div className="text-xl font-black text-slate-800">9<span className="text-sm text-slate-400 font-bold">/10</span></div>
                </div>
              </div>
            </div>

            {/* Original Entry */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2 text-slate-800 font-bold">
                  <FileText size={18} className="text-slate-400" />
                  Original Entry
                </div>
                <div className="text-xs font-medium text-slate-400">
                  Submitted at 5:45 PM
                </div>
              </div>
              <div className="p-8 prose prose-slate max-w-none text-slate-600 leading-relaxed text-[15px]">
                <p>
                  Today I primarily focused on the API integration for the new client dashboard. I managed to complete the `GET` and `POST` endpoints for the user settings module, ensuring that data validation is handled correctly on the server side.
                </p>
                <p className="mt-4">
                  I also spent about an hour debugging a race condition in the notification service that was causing duplicate alerts. The fix involved implementing a locking mechanism in Redis.
                </p>
                <p className="mt-4">
                  In the afternoon, I synced with Sarah from the design team to review the upcoming changes to the mobile layout. We agreed on adjusting the padding for the card components to improve touch targets.
                </p>
                <p className="mt-4">
                  Tomorrow, I plan to start writing the unit tests for the new endpoints and update the Swagger documentation.
                </p>
              </div>
            </div>
          </div>

            {/* Slide 2: Daily Log Demo */}
            <div className={`w-full flex-shrink-0 snap-center space-y-6 px-1 transition-transform duration-300 ease-out ${isDragging ? 'scale-[0.98]' : 'scale-100'} select-none`}>
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-full flex flex-col">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2 text-slate-800 font-bold">
                  <Clock size={18} className="text-slate-400" />
                  Daily Activity Log
                </div>
                <button 
                  onClick={() => {
                    setModalData(null);
                    setActiveModal('log');
                  }}
                  className="text-sm font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <Plus size={14} /> Add Entry
                </button>
              </div>
              <div className="p-6 flex-1 overflow-y-auto">
                <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                  {logs.map((log, index) => (
                    <div key={log.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 ${
                        log.status === 'completed' ? 'bg-emerald-100 text-emerald-600' :
                        log.status === 'in-progress' ? 'bg-blue-100 text-blue-600' :
                        'bg-slate-100 text-slate-500'
                      }`}>
                        {log.status === 'completed' ? <CheckCircle2 size={18} /> : 
                         log.status === 'in-progress' ? <Play size={18} className="ml-0.5" /> : 
                         <Pause size={18} />}
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-4 rounded-2xl border border-slate-100 shadow-sm hover:border-blue-200 transition-colors cursor-pointer" onClick={() => { setModalData(log); setActiveModal('log'); }}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="font-bold text-slate-800">{log.title}</div>
                          <div className="text-xs font-bold text-slate-500">{log.duration}</div>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
                          <span className="flex items-center gap-1"><Clock size={12} /> {log.time}</span>
                          <span className="flex items-center gap-1"><FileText size={12} /> {log.project}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

            {/* Slide 3: Performance Graph */}
            <div className={`w-full flex-shrink-0 snap-center space-y-6 px-1 transition-transform duration-300 ease-out ${isDragging ? 'scale-[0.98]' : 'scale-100'} select-none`}>
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-full flex flex-col">
              <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
                <div className="flex items-center gap-2 text-slate-800 font-bold">
                  <TrendingUp size={18} className="text-slate-400" />
                  Performance Trends
                </div>
                <div className="flex items-center gap-2 bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
                  {['Daily', 'Weekly', 'Monthly', 'Custom'].map(filter => (
                    <button
                      key={filter}
                      onClick={() => setChartFilter(filter)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${
                        chartFilter === filter ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-6 flex-1 flex flex-col justify-end relative min-h-[300px]">
                {/* Mock Graph */}
                <div className="absolute inset-0 p-6 flex items-end justify-between gap-2">
                  {currentChartData.map((data, i) => (
                    <div 
                      key={i} 
                      className="w-full flex flex-col items-center gap-2 group cursor-pointer"
                      onClick={() => {
                        // In a real app, this might navigate to a detailed log view for this specific date/time
                        console.log(`Viewing detailed logs for ${data.name}`);
                        setActiveModal('log');
                      }}
                    >
                      <div className="w-full relative flex justify-center h-[200px] items-end">
                        <div 
                          className="w-full max-w-[40px] bg-blue-100 rounded-t-md relative group-hover:bg-blue-300 transition-all duration-500 ease-out group-hover:shadow-md"
                          style={{ height: `${data.completion}%` }}
                        >
                          <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-center px-3 py-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap z-20 shadow-xl pointer-events-none transform group-hover:-translate-y-1">
                            <div className="text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-0.5">{data.name}</div>
                            <div className="text-sm font-black">{data.completion} pts</div>
                            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-slate-800 rotate-45"></div>
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-400 group-hover:text-blue-600 transition-colors">{data.name}</span>
                    </div>
                  ))}
                </div>
                {/* Grid Lines */}
                <div className="absolute inset-x-6 inset-y-6 flex flex-col justify-between pointer-events-none">
                  {[100, 75, 50, 25, 0].map(val => (
                    <div key={val} className="w-full border-t border-slate-100 border-dashed flex items-center">
                      <span className="text-[10px] font-bold text-slate-300 -mt-2 -ml-6 w-5 text-right">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>

        {/* Carousel Indicators */}
        <div className="flex items-center justify-center gap-3 mt-4">
          {[0, 1, 2].map((index) => (
            <button
              key={index}
              onClick={() => scrollToSlide(index)}
              className={`relative h-2.5 rounded-full transition-all duration-300 ease-out ${
                activeSlide === index 
                  ? 'w-8 bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.5)]' 
                  : 'w-2.5 bg-slate-300 hover:bg-slate-400 hover:scale-110'
              }`}
              aria-label={`Go to slide ${index + 1}`}
            >
              {activeSlide === index && (
                <span className="absolute inset-0 rounded-full bg-blue-400 animate-ping opacity-25"></span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Right Column */}
      <div className="w-full xl:w-80 flex-shrink-0 space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border border-blue-100 overflow-hidden relative">
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500"></div>
          
          <div className="p-6 border-b border-slate-100 flex items-center gap-2">
            <Sparkles className="text-blue-500" size={20} />
            <h3 className="text-lg font-bold text-slate-800">AI Deep Dive</h3>
          </div>

          <div className="p-6 space-y-8">
            {/* Technical Clarity */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-bold text-slate-800 text-sm">Technical Clarity</h4>
                <span className="text-[10px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">High</span>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed">
                Excellent use of specific terminology (Redis, Swagger, Race condition). This makes the report very searchable and valuable for future audits.
              </p>
            </div>

            <div className="h-px bg-slate-100 w-full"></div>

            {/* Collaboration Detail */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-bold text-slate-800 text-sm">Collaboration Detail</h4>
                <span className="text-[10px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-700">Good</span>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed">
                Mentions specific teammates (Sarah) and outcomes (agreed on padding). Adding a link to the design ticket would make this perfect.
              </p>
            </div>

            <div className="h-px bg-slate-100 w-full"></div>

            {/* Impact Assessment */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-bold text-slate-800 text-sm">Impact Assessment</h4>
                <span className="text-[10px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">Average</span>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed">
                Clear tasks completed, but could better articulate how fixing the race condition improves the overall system stability metrics.
              </p>
            </div>

            {/* Actionable Suggestions */}
            <div className="pt-6 border-t border-slate-100">
              <h4 className="font-bold text-slate-800 text-sm mb-3 flex items-center gap-2">
                <Lightbulb size={16} className="text-amber-500" />
                Actionable Suggestions
              </h4>
              <ul className="space-y-3">
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <div className="mt-1 w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></div>
                  <span>Include a link to the design ticket for the mobile layout changes.</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <div className="mt-1 w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></div>
                  <span>Quantify the impact of the Redis locking mechanism on system stability.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="p-4 border-t border-slate-100 bg-slate-50/50">
            <button 
              onClick={() => setShowAIFeedback(true)}
              className="w-full py-2 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors flex items-center justify-center gap-2"
            >
              <ExternalLink size={14} />
              Bütün Analizi Gör
            </button>
          </div>
        </div>
      </div>

      {/* AI Feedback Modal Overlay */}
      {showAIFeedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                  <Bot size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-800">AI Feedback: Improve Your Report</h2>
                  <p className="text-sm text-slate-500">Your entry is a bit vague. Let's make it impactful.</p>
                </div>
              </div>
              <button onClick={() => setShowAIFeedback(false)} className="text-slate-400 hover:text-slate-600">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Analysis</h3>
                  <span className="text-xs font-bold text-orange-500 flex items-center gap-1 bg-orange-50 px-2 py-1 rounded-md">
                    <AlertCircle size={12} /> Needs Detail
                  </span>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 text-sm">
                  "I worked on <span className="bg-yellow-200 px-1 rounded">stuff</span> today and fixed some bugs."
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm">
                  <div className="text-blue-500 mb-2"><FileText size={16} /></div>
                  <h4 className="font-bold text-slate-800 text-sm mb-1">Project Name</h4>
                  <p className="text-xs text-slate-500">Mention specific project (e.g., Alpha Launch)</p>
                </div>
                <div className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm">
                  <div className="text-emerald-500 mb-2"><TrendingUp size={16} /></div>
                  <h4 className="font-bold text-slate-800 text-sm mb-1">Key Metrics</h4>
                  <p className="text-xs text-slate-500">Quantify achievements (e.g., Reduced latency by 20%)</p>
                </div>
                <div className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm">
                  <div className="text-purple-500 mb-2"><Users size={16} /></div>
                  <h4 className="font-bold text-slate-800 text-sm mb-1">Collaborators</h4>
                  <p className="text-xs text-slate-500">Who did you work with? (@Salih, @ZenMod)</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Your Draft</h3>
                  <button className="text-xs font-bold text-blue-600 flex items-center gap-1 hover:text-blue-700">
                    <Bot size={12} /> Rewrite with AI
                  </button>
                </div>
                <textarea 
                  className="w-full p-4 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none h-32"
                  defaultValue="I worked on the Q3 Marketing Dashboard backend API today. I specifically optimized the user fetch query, reducing load time by 150ms. Collaborated with @Sarah on the schema design."
                ></textarea>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <button onClick={() => setShowAIFeedback(false)} className="text-sm font-semibold text-slate-500 hover:text-slate-700">
                Skip and submit anyway
              </button>
              <div className="flex gap-3">
                <button className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                  <Bot size={16} /> Smart Fill
                </button>
                <button onClick={() => setShowAIFeedback(false)} className="px-6 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 flex items-center gap-2 shadow-sm">
                  <CheckCircle2 size={16} /> Update Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

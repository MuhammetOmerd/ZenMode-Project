import React, { useState, useRef, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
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
  Filter,
  Crown,
  Shield,
  Award,
  Eye,
  MessageSquare,
  Download,
  UserPlus,
  Briefcase,
  Building2,
  MoreVertical,
  ArrowRight,
  Zap,
  Settings
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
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

// --- Admin Dashboard Data ---
const adminSubmissionTrend = [
  { name: 'Mon', submissions: 82, avgScore: 78 },
  { name: 'Tue', submissions: 88, avgScore: 81 },
  { name: 'Wed', submissions: 76, avgScore: 79 },
  { name: 'Thu', submissions: 91, avgScore: 85 },
  { name: 'Fri', submissions: 85, avgScore: 83 },
  { name: 'Sat', submissions: 42, avgScore: 80 },
  { name: 'Sun', submissions: 35, avgScore: 77 },
];

const departmentPerformance = [
  { name: 'Engineering', score: 92, submissions: 98, members: 34 },
  { name: 'Design', score: 88, submissions: 95, members: 12 },
  { name: 'Marketing', score: 79, submissions: 82, members: 18 },
  { name: 'Sales', score: 71, submissions: 68, members: 22 },
  { name: 'HR', score: 95, submissions: 100, members: 8 },
  { name: 'Support', score: 84, submissions: 90, members: 23 },
];

const topPerformers = [
  { id: 1, name: 'Sarah Jenkins', role: 'Senior Developer', avatar: 'https://picsum.photos/seed/sarah/100/100', score: 98, streak: 24, submissions: '100%' },
  { id: 2, name: 'Emily Carter', role: 'Project Manager', avatar: 'https://picsum.photos/seed/emily/100/100', score: 95, streak: 18, submissions: '100%' },
  { id: 3, name: 'David Chen', role: 'Marketing Lead', avatar: 'https://picsum.photos/seed/david/100/100', score: 92, streak: 12, submissions: '96%' },
  { id: 4, name: 'Jessica Wong', role: 'UX Researcher', avatar: 'https://picsum.photos/seed/jessica/100/100', score: 91, streak: 10, submissions: '94%' },
  { id: 5, name: 'Michael Ross', role: 'Frontend Engineer', avatar: 'https://picsum.photos/seed/michael/100/100', score: 89, streak: 8, submissions: '92%' },
];

const pendingActions = [
  { id: 1, type: 'review', title: 'Review flagged report', user: 'Salih Yasar', team: 'Sales Dept', time: '2h ago', severity: 'high' },
  { id: 2, type: 'approval', title: 'Workspace creation request', user: 'David Chen', team: 'Marketing', time: '4h ago', severity: 'medium' },
  { id: 3, type: 'alert', title: 'Low engagement alert', user: 'Sales Dept', team: '3 members', time: '1d ago', severity: 'high' },
  { id: 4, type: 'review', title: 'Weekly report review', user: 'Design Team', team: '9 members', time: '1d ago', severity: 'low' },
];

const recentAdminActivity = [
  { id: 1, action: 'New member joined', detail: 'Rachel Zane joined Sales Dept', time: '15 min ago', icon: 'user', color: 'blue' },
  { id: 2, action: 'Report flagged by AI', detail: 'Vague content detected in daily log', time: '1h ago', icon: 'alert', color: 'orange' },
  { id: 3, action: 'Milestone reached', detail: 'Dev Squad Alpha hit 100% weekly submission', time: '2h ago', icon: 'trophy', color: 'emerald' },
  { id: 4, action: 'Workspace health drop', detail: 'Sales Dept dropped below 80% health', time: '3h ago', icon: 'warning', color: 'rose' },
  { id: 5, action: 'Task completed', detail: 'Website Redesign sprint review done', time: '4h ago', icon: 'check', color: 'emerald' },
  { id: 6, action: 'New workspace created', detail: 'Product Analytics workspace is live', time: '5h ago', icon: 'workspace', color: 'purple' },
];

const healthDistribution = [
  { name: 'Excellent', value: 3, color: '#10b981' },
  { name: 'Good', value: 2, color: '#3b82f6' },
  { name: 'Needs Focus', value: 1, color: '#f59e0b' },
];

export function DashboardView() {
  const { user, tasks, setActiveModal, setModalData, isAdmin, logs } = useAppContext();
  const [showAIFeedback, setShowAIFeedback] = useState(false);
  const [draftReport, setDraftReport] = useState("I worked on the Q3 Marketing Dashboard backend API today. I specifically optimized the user fetch query, reducing load time by 150ms. Collaborated with @Sarah on the schema design.");
  const [isSmartFilling, setIsSmartFilling] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [chartFilter, setChartFilter] = useState('Weekly');

  const handleSmartFill = async () => {
    setIsSmartFilling(true);
    try {
      const response = await fetch('http://localhost:8000/api/daily-reports/smart-fill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft: draftReport })
      });
      const data = await response.json();
      if (data.enhanced_draft) {
        setDraftReport(data.enhanced_draft);
      }
    } catch (err) {
      console.error("Smart fill failed", err);
    } finally {
      setIsSmartFilling(false);
    }
  };

  const handleUpdateReport = async () => {
    try {
      const payload = {
        report_date: new Date().toISOString().split('T')[0],
        summary: draftReport,
        team_id: "default_team",
        tasks_completed: {}
      };
      const response = await fetch('http://localhost:8000/api/daily-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        setShowAIFeedback(false);
      }
    } catch (err) {
      console.error("Update report failed", err);
    }
  };
  const carouselRef = useRef<HTMLDivElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  // Dynamic Chart Data based on filter
  const getChartData = () => {
    switch (chartFilter) {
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
    const walk = (x - startX) * 1.5;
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
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="p-1.5 bg-blue-600 text-white rounded-lg">
                <Shield size={14} />
              </div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Admin Panel</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Company Overview</h1>
            <p className="text-slate-500 font-medium text-sm mt-0.5">Real-time performance and health metrics across all teams.</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm">
              <Download size={14} />
              Export
            </button>
            <button className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors shadow-sm">
              <UserPlus size={14} />
              Invite Member
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
            <div className="flex items-center justify-between mb-3 relative z-10">
              <div className="flex items-center gap-2 text-blue-500 font-bold text-[10px] uppercase tracking-wider">
                <Users size={14} />
                Total Employees
              </div>
              <div className="p-1.5 bg-blue-50 rounded-lg text-blue-500">
                <ArrowUpRight size={12} />
              </div>
            </div>
            <div className="text-3xl font-black text-slate-900 tracking-tight relative z-10">124</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-emerald-600 text-[10px] font-bold bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5"><TrendingUp size={10} /> +12</span>
              <span className="text-slate-400 text-[10px] font-medium">this month</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
            <div className="flex items-center justify-between mb-3 relative z-10">
              <div className="flex items-center gap-2 text-purple-500 font-bold text-[10px] uppercase tracking-wider">
                <Building2 size={14} />
                Active Workspaces
              </div>
              <div className="p-1.5 bg-purple-50 rounded-lg text-purple-500">
                <ArrowUpRight size={12} />
              </div>
            </div>
            <div className="text-3xl font-black text-slate-900 tracking-tight relative z-10">18</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-emerald-600 text-[10px] font-bold bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5"><TrendingUp size={10} /> +3</span>
              <span className="text-slate-400 text-[10px] font-medium">this week</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
            <div className="flex items-center justify-between mb-3 relative z-10">
              <div className="flex items-center gap-2 text-emerald-500 font-bold text-[10px] uppercase tracking-wider">
                <Target size={14} />
                Avg Team Health
              </div>
              <div className="p-1.5 bg-emerald-50 rounded-lg text-emerald-500">
                <ArrowUpRight size={12} />
              </div>
            </div>
            <div className="text-3xl font-black text-slate-900 tracking-tight relative z-10">88<span className="text-lg text-slate-400 font-bold">%</span></div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-emerald-600 text-[10px] font-bold bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5"><TrendingUp size={10} /> +2%</span>
              <span className="text-slate-400 text-[10px] font-medium">from last week</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 bg-orange-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
            <div className="flex items-center justify-between mb-3 relative z-10">
              <div className="flex items-center gap-2 text-orange-500 font-bold text-[10px] uppercase tracking-wider">
                <FileText size={14} />
                Reports Today
              </div>
              <div className="p-1.5 bg-orange-50 rounded-lg text-orange-500">
                <BarChart3 size={12} />
              </div>
            </div>
            <div className="text-3xl font-black text-slate-900 tracking-tight relative z-10">96</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-blue-600 text-[10px] font-bold bg-blue-50 px-1.5 py-0.5 rounded">78% rate</span>
              <span className="text-slate-400 text-[10px] font-medium">of 124 employees</span>
            </div>
          </div>
        </div>

        {/* Submission Trends + Workspace Health Pie */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp size={16} className="text-blue-500" />
                <h3 className="text-sm font-bold text-slate-800">Submission Trends</h3>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-50 p-0.5 rounded-lg border border-slate-200">
                {['Daily', 'Weekly', 'Monthly'].map(f => (
                  <button key={f} className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors ${f === 'Weekly' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-5 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={adminSubmissionTrend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="submissionGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} dx={-10} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgb(0 0 0 / 0.1)', fontSize: '12px' }} />
                  <Area type="monotone" dataKey="submissions" name="Submissions %" stroke="#3b82f6" strokeWidth={2.5} fill="url(#submissionGrad)" dot={{ r: 3, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 5 }} />
                  <Area type="monotone" dataKey="avgScore" name="Avg Score" stroke="#10b981" strokeWidth={2} fill="url(#scoreGrad)" dot={{ r: 3, strokeWidth: 2, fill: '#fff' }} strokeDasharray="5 5" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="px-5 pb-4 flex items-center gap-5 text-[10px] font-bold text-slate-500">
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-blue-500"></div> Submission Rate</div>
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div> Avg AI Score</div>
            </div>
          </div>

          {/* Workspace Health Distribution */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Activity size={16} className="text-emerald-500" />
                <h3 className="text-sm font-bold text-slate-800">Health Distribution</h3>
              </div>
            </div>
            <div className="flex-1 flex items-center justify-center p-4">
              <div className="w-full flex flex-col items-center">
                <div className="h-44 w-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={healthDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value" strokeWidth={0}>
                        {healthDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 12px rgb(0 0 0 / 0.1)', fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center gap-4 mt-3">
                  {healthDistribution.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }}></div>
                      {item.name} ({item.value})
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pending Actions + Top Performers */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Pending Actions */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle size={16} className="text-orange-500" />
                <h3 className="text-sm font-bold text-slate-800">Pending Actions</h3>
                <span className="bg-orange-100 text-orange-600 text-[10px] font-black px-1.5 py-0.5 rounded-full">{pendingActions.length}</span>
              </div>
              <button className="text-[11px] font-bold text-blue-600 hover:text-blue-700">View All</button>
            </div>
            <div className="divide-y divide-slate-50">
              {pendingActions.map((action) => (
                <div key={action.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/50 transition-colors group">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${action.severity === 'high' ? 'bg-rose-50 text-rose-500' : action.severity === 'medium' ? 'bg-orange-50 text-orange-500' : 'bg-slate-50 text-slate-400'}`}>
                      {action.type === 'review' ? <Eye size={14} /> : action.type === 'approval' ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">{action.title}</h4>
                      <p className="text-[10px] text-slate-500 font-medium mt-0.5">{action.user} &middot; {action.team} &middot; {action.time}</p>
                    </div>
                  </div>
                  <button className="opacity-0 group-hover:opacity-100 transition-opacity px-2.5 py-1 bg-blue-50 text-blue-600 rounded-lg text-[10px] font-bold hover:bg-blue-100">
                    Review
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Top Performers */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown size={16} className="text-amber-500" />
                <h3 className="text-sm font-bold text-slate-800">Top Performers</h3>
              </div>
              <button className="text-[11px] font-bold text-blue-600 hover:text-blue-700">Leaderboard</button>
            </div>
            <div className="divide-y divide-slate-50">
              {topPerformers.map((person, idx) => (
                <div key={person.id} className="px-5 py-3 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <span className={`absolute -top-1 -left-1 w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-black text-white z-10 ${idx === 0 ? 'bg-amber-400' : idx === 1 ? 'bg-slate-400' : idx === 2 ? 'bg-orange-400' : 'bg-slate-300'}`}>{idx + 1}</span>
                      <img src={person.avatar} alt={person.name} className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-sm" referrerPolicy="no-referrer" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">{person.name}</h4>
                      <p className="text-[10px] text-slate-500 font-medium">{person.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <div className="text-[9px] font-bold text-slate-400 uppercase">Score</div>
                      <div className="text-xs font-black text-slate-800">{person.score}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-[9px] font-bold text-slate-400 uppercase">Streak</div>
                      <div className="text-xs font-black text-orange-500 flex items-center gap-0.5"><Flame size={10} />{person.streak}d</div>
                    </div>
                    <div className="text-center">
                      <div className="text-[9px] font-bold text-slate-400 uppercase">Rate</div>
                      <div className="text-xs font-black text-emerald-600">{person.submissions}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Department Performance */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase size={16} className="text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-800">Department Performance</h3>
            </div>
            <button className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 hover:text-blue-700">
              Details <ArrowRight size={12} />
            </button>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {departmentPerformance.map((dept) => {
                const textColorClass = dept.score >= 90 ? 'text-emerald-600' : dept.score >= 80 ? 'text-blue-600' : dept.score >= 70 ? 'text-amber-600' : 'text-rose-600';
                const barColorClass = dept.score >= 90 ? 'bg-emerald-500' : dept.score >= 80 ? 'bg-blue-500' : dept.score >= 70 ? 'bg-amber-500' : 'bg-rose-500';
                return (
                  <div key={dept.name} className="p-4 rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-sm transition-all group cursor-pointer">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-bold text-slate-800 text-xs">{dept.name}</h4>
                      <span className="text-[10px] font-medium text-slate-400">{dept.members} members</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div className={`h-full ${barColorClass} rounded-full`} style={{ width: `${dept.score}%` }}></div>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[10px] font-bold text-slate-500">Score</span>
                      <span className={`text-xs font-black ${textColorClass}`}>{dept.score}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Section: Activity & AI */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-slate-400" />
                <h3 className="text-base font-bold text-slate-800">Recent Platform Activity</h3>
              </div>
              <div className="flex items-center gap-2">
                <button className="text-slate-400 hover:text-slate-600"><Filter size={16} /></button>
                <button className="text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">View All</button>
              </div>
            </div>
            <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[350px]">
              {[
                { title: 'New Workspace Created', desc: 'Marketing Dept invited 12 new members to "Q4 Launch".', time: '12 mins ago', type: 'workspace', icon: Briefcase, color: 'text-purple-600 border-purple-200 bg-purple-50' },
                { title: 'Project Alpha Completed', desc: 'Design Team marked all milestones as complete with average score 94.', time: '1h ago', type: 'project', icon: CheckCircle, color: 'text-emerald-600 border-emerald-200 bg-emerald-50' },
                { title: 'Weekly Reports Missing', desc: '3 members from Sales Force have not submitted friday reports.', time: '3h ago', type: 'alert', icon: AlertCircle, color: 'text-orange-600 border-orange-200 bg-orange-50' },
                { title: 'System Maintenance Scheduled', desc: 'Database migration planned for Sunday 02:00 AM UTC.', time: '5h ago', type: 'system', icon: Settings, color: 'text-blue-600 border-blue-200 bg-blue-50' },
                { title: 'New Achievement Unlocked', desc: 'Dev Squad Alpha achieved "7-Day Perfect Streak".', time: 'Yesterday', type: 'achievement', icon: Flame, color: 'text-rose-600 border-rose-200 bg-rose-50' },
                { title: 'Bulk User Import', desc: 'HR Admin imported 45 new employee accounts into system.', time: 'Yesterday', type: 'user', icon: Users, color: 'text-cyan-600 border-cyan-200 bg-cyan-50' },
              ].map((activity, idx) => (
                <div key={idx} className="p-4 sm:p-5 flex items-start gap-4 hover:bg-slate-50 transition-colors">
                  <div className={`w-10 h-10 rounded-xl border ${activity.color} flex items-center justify-center shrink-0`}>
                    <activity.icon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="font-bold text-slate-800 text-sm truncate">{activity.title}</h4>
                      <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap ml-2">{activity.time}</span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed pr-4">{activity.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 sm:p-6 flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 rounded-xl text-blue-600">
                  <Bot size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">AI Admin Assistant</h3>
                  <p className="text-xs text-slate-500">Proactive alerts and system recommendations</p>
                </div>
              </div>
              <button className="text-sm font-bold text-blue-600 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">
                Run Analysis
              </button>
            </div>

            <div className="space-y-4 flex-1">
              <div className="p-4 rounded-xl border border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50/30 flex items-start gap-3.5 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-1 h-full bg-orange-400"></div>
                <div className="mt-0.5 p-2 bg-white rounded-lg shadow-sm text-orange-500"><AlertTriangle size={18} /></div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-bold text-slate-800 text-sm">Burnout Risk Detected</h4>
                    <span className="text-[10px] font-bold text-orange-600 bg-orange-100 px-2 py-0.5 rounded">High Priority</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-[90%]">The 'Backend Devs' workspace has logged an average of 10.5 hours/day for the past two weeks. AI recommends suggesting a team off-day.</p>
                  <div className="mt-3 flex items-center gap-2">
                    <button className="text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 px-3 py-1.5 rounded transition-colors">Send Alert</button>
                    <button className="text-xs font-bold text-slate-500 hover:bg-white px-3 py-1.5 border border-slate-200 rounded transition-colors">Dismiss</button>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-sky-50/30 flex items-start gap-3.5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-1 h-full bg-blue-400"></div>
                <div className="mt-0.5 p-2 bg-white rounded-lg shadow-sm text-blue-500"><Lightbulb size={18} /></div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-bold text-slate-800 text-sm">Reward Opportunity</h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-[90%]">Team 'Marketing Pro' has improved their weekly score by 15%. Consider sending them the "Month's Best Improvers" automated badge.</p>
                  <button className="mt-3 text-xs font-bold text-blue-600 flex items-center gap-1 hover:text-blue-700">
                    <CheckCircle2 size={14} /> Grant Badge Now
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50/30 flex items-start gap-3.5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-1 h-full bg-emerald-400"></div>
                <div className="mt-0.5 p-2 bg-white rounded-lg shadow-sm text-emerald-500"><ShieldAlert size={18} /></div>
                <div className="flex-1">
                  <h4 className="font-bold text-slate-800 text-sm mb-1">System Resource Check</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">Redis caching is operating normally. Database connections at 40% capacity. No bottlenecks anticipated.</p>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-center">
              <button className="text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors flex items-center gap-1">
                View Past Recommendations <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col xl:flex-row gap-8 h-full relative">
      {/* Left Sidebar */}
      <div className="w-full xl:w-64 flex-shrink-0 space-y-5">
        {/* Calendar Widget */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-800">October</h3>
              <p className="text-xs font-bold text-slate-500">2028</p>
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

          <div className="grid grid-cols-7 gap-y-3 mb-4">
            {daysOfWeek.map((day, i) => (
              <div key={i} className="text-center text-[10px] font-bold text-slate-400">
                {day}
              </div>
            ))}
            {dates.map((d, i) => (
              <div key={i} className="flex flex-col items-center justify-center gap-0.5">
                <div className={`
                  w-7 h-7 flex items-center justify-center rounded-full text-xs font-medium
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

          <div className="flex items-center justify-center gap-4 pt-3 border-t border-slate-100 text-[10px] font-medium text-slate-500">
            <div className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div> Submitted</div>
            <div className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-orange-500"></div> Flagged</div>
            <div className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-slate-200"></div> Empty</div>
          </div>
        </div>

        {/* Monthly Average */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="flex items-center gap-2 text-slate-500 font-bold text-xs mb-2">
            <BarChart3 size={14} />
            Monthly Average
          </div>
          <div className="flex items-end gap-2">
            <div className="text-3xl font-black text-slate-900 tracking-tight">85<span className="text-lg text-slate-400 font-bold">/100</span></div>
            <div className="text-emerald-600 font-bold text-[10px] bg-emerald-50 px-2 py-0.5 rounded-md mb-1">+5%</div>
          </div>
        </div>

        {/* Current Streak */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="flex items-center gap-2 text-slate-500 font-bold text-xs mb-2">
            <Flame size={14} />
            Current Streak
          </div>
          <div className="flex items-end gap-2">
            <div className="text-3xl font-black text-slate-900 tracking-tight">12 Days</div>
            <div className="text-slate-400 font-medium text-[10px] mb-1">Personal best!</div>
          </div>
        </div>

        <button
          onClick={() => {
            setModalData(null);
            setActiveModal('log');
          }}
          className="w-full py-2.5 border border-slate-200 border-dashed rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-colors flex items-center justify-center gap-2"
        >
          <Plus size={14} />
          New Entry for Today
        </button>
      </div>

      {/* Middle Column - Swipeable Carousel */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header (Static) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-slate-500 font-bold text-xs mb-1">
              <Calendar size={14} />
              Week 41
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Wednesday, October 5th</h1>
          </div>
          <div className="flex items-center gap-2">
            <button className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors bg-white shadow-sm">
              Request Re-evaluation
            </button>
            <button
              onClick={() => setShowAIFeedback(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm flex items-center gap-1.5"
            >
              <Edit2 size={13} />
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
            <ChevronLeft size={20} />
          </button>

          <button
            onClick={() => activeSlide < 2 && scrollToSlide(activeSlide + 1)}
            className={`absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-white/90 backdrop-blur-sm shadow-lg border border-slate-100 rounded-full p-2 text-slate-600 hover:text-blue-600 hover:scale-110 transition-all duration-300 ${activeSlide === 2 ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover:opacity-100'}`}
          >
            <ChevronRight size={20} />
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
            <div className={`w-full flex-shrink-0 snap-center space-y-5 px-1 transition-transform duration-300 ease-out ${isDragging ? 'scale-[0.98]' : 'scale-100'} select-none`}>
              {/* Score Card */}
              <div className="bg-blue-50/50 rounded-2xl border border-blue-100 p-5 flex flex-col md:flex-row items-center gap-6">
                <div className="relative w-20 h-20 flex-shrink-0">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" fill="transparent" stroke="#e0e7ff" strokeWidth="8" />
                    <circle cx="50" cy="50" r="40" fill="transparent" stroke="#2563eb" strokeWidth="8" strokeDasharray="251.2" strokeDashoffset="20.096" strokeLinecap="round" />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl font-black text-blue-600">92</span>
                  </div>
                </div>

                <div className="flex-1 text-center md:text-left">
                  <h2 className="text-lg font-bold text-slate-800 mb-0.5">Excellent Work</h2>
                  <p className="text-slate-500 text-xs">Your report demonstrates high clarity and strong impact.</p>
                </div>

                <div className="flex gap-5 border-t md:border-t-0 md:border-l border-blue-200/50 pt-4 md:pt-0 md:pl-6">
                  <div className="text-center">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Clarity</div>
                    <div className="text-lg font-black text-slate-800">10<span className="text-xs text-slate-400 font-bold">/10</span></div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Impact</div>
                    <div className="text-lg font-black text-slate-800">8<span className="text-xs text-slate-400 font-bold">/10</span></div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Collab</div>
                    <div className="text-lg font-black text-slate-800">9<span className="text-xs text-slate-400 font-bold">/10</span></div>
                  </div>
                </div>
              </div>

              {/* Original Entry */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                    <FileText size={15} className="text-slate-400" />
                    Original Entry
                  </div>
                  <div className="text-[10px] font-medium text-slate-400">
                    Submitted at 5:45 PM
                  </div>
                </div>
                <div className="p-6 prose prose-sm prose-slate max-w-none text-slate-600 leading-relaxed text-[13px]">
                  <p>
                    Today I primarily focused on the API integration for the new client dashboard. I managed to complete the `GET` and `POST` endpoints for the user settings module, ensuring that data validation is handled correctly on the server side.
                  </p>
                  <p className="mt-3">
                    I also spent about an hour debugging a race condition in the notification service that was causing duplicate alerts. The fix involved implementing a locking mechanism in Redis.
                  </p>
                  <p className="mt-3">
                    In the afternoon, I synced with Sarah from the design team to review the upcoming changes to the mobile layout. We agreed on adjusting the padding for the card components to improve touch targets.
                  </p>
                  <p className="mt-3">
                    Tomorrow, I plan to start writing the unit tests for the new endpoints and update the Swagger documentation.
                  </p>
                </div>
              </div>
            </div>

            {/* Slide 2: Daily Log Demo */}
            <div className={`w-full flex-shrink-0 snap-center space-y-5 px-1 transition-transform duration-300 ease-out ${isDragging ? 'scale-[0.98]' : 'scale-100'} select-none`}>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-full flex flex-col">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                    <Clock size={15} className="text-slate-400" />
                    Daily Activity Log
                  </div>
                  <button
                    onClick={() => {
                      setModalData(null);
                      setActiveModal('log');
                    }}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus size={12} /> Add Entry
                  </button>
                </div>
                <div className="p-5 flex-1 overflow-y-auto">
                  <div className="space-y-3 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                    {logs.map((log, index) => (
                      <div key={log.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                        <div className={`flex items-center justify-center w-8 h-8 rounded-xl border-4 border-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 ${log.status === 'completed' ? 'bg-emerald-100 text-emerald-600' :
                          log.status === 'in-progress' ? 'bg-blue-100 text-blue-600' :
                            'bg-slate-100 text-slate-500'
                          }`}>
                          {log.status === 'completed' ? <CheckCircle2 size={15} /> :
                            log.status === 'in-progress' ? <Play size={15} className="ml-0.5" /> :
                              <Pause size={15} />}
                        </div>
                        <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-3.5 rounded-2xl border border-slate-100 shadow-sm hover:border-blue-200 transition-colors cursor-pointer" onClick={() => { setModalData(log); setActiveModal('log'); }}>
                          <div className="flex items-center justify-between mb-0.5">
                            <div className="font-bold text-slate-800 text-sm">{log.title}</div>
                            <div className="text-[10px] font-bold text-slate-500">{log.duration}</div>
                          </div>
                          <div className="flex items-center gap-3 text-[10px] font-medium text-slate-500">
                            <span className="flex items-center gap-1"><Clock size={10} /> {log.time}</span>
                            <span className="flex items-center gap-1"><FileText size={10} /> {log.project}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Slide 3: Performance Graph */}
            <div className={`w-full flex-shrink-0 snap-center space-y-5 px-1 transition-transform duration-300 ease-out ${isDragging ? 'scale-[0.98]' : 'scale-100'} select-none`}>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-full flex flex-col">
                <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
                  <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                    <TrendingUp size={15} className="text-slate-400" />
                    Performance Trends
                  </div>
                  <div className="flex items-center gap-1.5 bg-white p-0.5 rounded-lg border border-slate-200 shadow-sm">
                    {['Daily', 'Weekly', 'Monthly', 'Custom'].map(filter => (
                      <button
                        key={filter}
                        onClick={() => setChartFilter(filter)}
                        className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-colors ${chartFilter === filter ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                          }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-end relative min-h-[280px]">
                  {/* Mock Graph */}
                  <div className="absolute inset-0 p-5 flex items-end justify-between gap-2">
                    {currentChartData.map((data, i) => (
                      <div
                        key={i}
                        className="w-full flex flex-col items-center gap-2 group cursor-pointer"
                        onClick={() => {
                          console.log(`Viewing detailed logs for ${data.name}`);
                          setActiveModal('log');
                        }}
                      >
                        <div className="w-full relative flex justify-center h-[180px] items-end">
                          <div
                            className="w-full max-w-[36px] bg-blue-100 rounded-t-md relative group-hover:bg-blue-300 transition-all duration-500 ease-out group-hover:shadow-md"
                            style={{ height: `${data.completion}%` }}
                          >
                            <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-center px-2.5 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap z-20 shadow-xl pointer-events-none transform group-hover:-translate-y-1">
                              <div className="text-[9px] font-bold text-slate-300 uppercase tracking-wider mb-0.5">{data.name}</div>
                              <div className="text-xs font-black">{data.completion} pts</div>
                              <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-slate-800 rotate-45"></div>
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-slate-400 group-hover:text-blue-600 transition-colors">{data.name}</span>
                      </div>
                    ))}
                  </div>
                  {/* Grid Lines */}
                  <div className="absolute inset-x-5 inset-y-5 flex flex-col justify-between pointer-events-none">
                    {[100, 75, 50, 25, 0].map(val => (
                      <div key={val} className="w-full border-t border-slate-100 border-dashed flex items-center">
                        <span className="text-[9px] font-bold text-slate-300 -mt-2 -ml-5 w-4 text-right">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Carousel Indicators */}
        <div className="flex items-center justify-center gap-2.5 mt-4">
          {[0, 1, 2].map((index) => (
            <button
              key={index}
              onClick={() => scrollToSlide(index)}
              className={`relative h-2 rounded-full transition-all duration-300 ease-out ${activeSlide === index
                ? 'w-7 bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.5)]'
                : 'w-2 bg-slate-300 hover:bg-slate-400 hover:scale-110'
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
      <div className="w-full xl:w-72 flex-shrink-0 space-y-5">
        <div className="bg-white rounded-2xl shadow-sm border border-blue-100 overflow-hidden relative">
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500"></div>

          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <Sparkles className="text-blue-500" size={17} />
            <h3 className="text-base font-bold text-slate-800">AI Deep Dive</h3>
          </div>

          <div className="px-5 py-5 space-y-6">
            {/* Technical Clarity */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h4 className="font-bold text-slate-800 text-xs">Technical Clarity</h4>
                <span className="text-[9px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">High</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Excellent use of specific terminology (Redis, Swagger, Race condition). This makes the report very searchable and valuable for future audits.
              </p>
            </div>

            <div className="h-px bg-slate-100 w-full"></div>

            {/* Collaboration Detail */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h4 className="font-bold text-slate-800 text-xs">Collaboration Detail</h4>
                <span className="text-[9px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-700">Good</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Mentions specific teammates (Sarah) and outcomes (agreed on padding). Adding a link to the design ticket would make this perfect.
              </p>
            </div>

            <div className="h-px bg-slate-100 w-full"></div>

            {/* Impact Assessment */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h4 className="font-bold text-slate-800 text-xs">Impact Assessment</h4>
                <span className="text-[9px] font-black tracking-wider uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">Average</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Clear tasks completed, but could better articulate how fixing the race condition improves the overall system stability metrics.
              </p>
            </div>

            {/* Actionable Suggestions */}
            <div className="pt-5 border-t border-slate-100">
              <h4 className="font-bold text-slate-800 text-xs mb-2.5 flex items-center gap-1.5">
                <Lightbulb size={13} className="text-amber-500" />
                Actionable Suggestions
              </h4>
              <ul className="space-y-2">
                <li className="flex items-start gap-2 text-xs text-slate-600">
                  <div className="mt-1 w-1 h-1 rounded-full bg-blue-500 flex-shrink-0"></div>
                  <span>Include a link to the design ticket for the mobile layout changes.</span>
                </li>
                <li className="flex items-start gap-2 text-xs text-slate-600">
                  <div className="mt-1 w-1 h-1 rounded-full bg-blue-500 flex-shrink-0"></div>
                  <span>Quantify the impact of the Redis locking mechanism on system stability.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="p-3.5 border-t border-slate-100 bg-slate-50/50">
            <button
              onClick={() => setShowAIFeedback(true)}
              className="w-full py-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors flex items-center justify-center gap-1.5"
            >
              <ExternalLink size={12} />
              Bütün Analizi Gör
            </button>
          </div>
        </div>
      </div>

      {/* AI Feedback Modal Overlay */}
      {showAIFeedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                  <Bot size={18} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-800">AI Feedback: Improve Your Report</h2>
                  <p className="text-xs text-slate-500">Your entry is a bit vague. Let's make it impactful.</p>
                </div>
              </div>
              <button onClick={() => setShowAIFeedback(false)} className="text-slate-400 hover:text-slate-600">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Analysis</h3>
                  <span className="text-[10px] font-bold text-orange-500 flex items-center gap-1 bg-orange-50 px-2 py-0.5 rounded-md">
                    <AlertCircle size={10} /> Needs Detail
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 text-xs">
                  "I worked on <span className="bg-yellow-200 px-1 rounded">stuff</span> today and fixed some bugs."
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 border border-slate-100 rounded-xl bg-white shadow-sm">
                  <div className="text-blue-500 mb-1.5"><FileText size={14} /></div>
                  <h4 className="font-bold text-slate-800 text-xs mb-0.5">Project Name</h4>
                  <p className="text-[10px] text-slate-500">Mention specific project (e.g., Alpha Launch)</p>
                </div>
                <div className="p-3.5 border border-slate-100 rounded-xl bg-white shadow-sm">
                  <div className="text-emerald-500 mb-1.5"><TrendingUp size={14} /></div>
                  <h4 className="font-bold text-slate-800 text-xs mb-0.5">Key Metrics</h4>
                  <p className="text-[10px] text-slate-500">Quantify achievements (e.g., Reduced latency by 20%)</p>
                </div>
                <div className="p-3.5 border border-slate-100 rounded-xl bg-white shadow-sm">
                  <div className="text-purple-500 mb-1.5"><Users size={14} /></div>
                  <h4 className="font-bold text-slate-800 text-xs mb-0.5">Collaborators</h4>
                  <p className="text-[10px] text-slate-500">Who did you work with? (@Salih, @ZenMod)</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Your Draft</h3>
                  <button className="text-[10px] font-bold text-blue-600 flex items-center gap-1 hover:text-blue-700">
                    <Bot size={10} /> Rewrite with AI
                  </button>
                </div>
                <textarea
                  className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none h-28"
                  value={draftReport}
                  onChange={(e) => setDraftReport(e.target.value)}
                ></textarea>
              </div>
            </div>

            <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <button onClick={() => setShowAIFeedback(false)} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
                Skip and submit anyway
              </button>
              <div className="flex gap-2">
                <button onClick={handleSmartFill} disabled={isSmartFilling} className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 disabled:opacity-50 transition-opacity">
                  <Bot size={14} /> {isSmartFilling ? 'Filling...' : 'Smart Fill'}
                </button>
                <button onClick={handleUpdateReport} className="px-4 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 flex items-center gap-1.5 shadow-sm">
                  <CheckCircle2 size={14} /> Update Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { ChevronLeft, Search, Plus, MoreVertical, Flame, CheckCircle, Clock, Activity, Target, Bot, AlertTriangle, FileText, Users, Send, Edit2, Hash, Video, Smile, Paperclip, Bold, Italic, Strikethrough, Link, List, Info, MessageSquare, Bell, Rocket, Check } from 'lucide-react';
import { useAppContext, Workspace } from '@/components/daily-evaluation/context/AppContext';

export function WorkspaceDetailView({ workspace, onBack, initialTab = 'Overview' }: { workspace: Workspace, onBack: () => void, initialTab?: string }) {
  const { teamMembers, tasks, updateTask, user, workspaceMessages, addWorkspaceMessage, setCurrentView, setImageToEdit, setActiveModal, updateWorkspace, activeWorkspaceChannel, setActiveWorkspaceChannel } = useAppContext();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [chatMessage, setChatMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [taskSortBy, setTaskSortBy] = useState<'dueDate' | 'priority' | 'status' | null>(null);

  const channels = workspace.channels || ['general', 'daily-updates', 'project-alpha', 'announcements'];
  const activeChannel = activeWorkspaceChannel;

  const messages = (workspaceMessages[workspace.id] || []).filter(m => (m.channel || 'project-alpha') === activeChannel);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const tabs = ['Overview', 'Tasks', 'Members', 'Reports', 'Chat'];
  const lastScrollTimeRef = useRef(0);

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (activeTab === 'Chat') {
        return; // Disable tab switching via scroll completely when in Chat tab
      }

      // Check if the target is scrollable or an input element
      const target = e.target as HTMLElement;

      if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || (target.closest && target.closest('.no-tab-scroll'))) {
        return; // Don't switch tabs when scrolling inside inputs or specific areas
      }

      const isScrollable = (el: HTMLElement | null): boolean => {
        if (!el || el === document.body || el === document.documentElement) return false;
        if (el.scrollHeight > el.clientHeight) {
          const overflowY = window.getComputedStyle(el).overflowY;
          if (overflowY === 'auto' || overflowY === 'scroll') {
            // If it's a scrollable container, trap the scroll so it doesn't switch tabs
            // even if we are at the top/bottom boundary.
            return true;
          }
        }
        return isScrollable(el.parentElement);
      };

      if (isScrollable(target)) {
        return; // Let the native scroll happen, don't switch tabs
      }

      const now = Date.now();
      if (now - lastScrollTimeRef.current < 500) return; // Debounce 500ms

      if (Math.abs(e.deltaY) > 30) {
        const currentIndex = tabs.indexOf(activeTab);
        if (e.deltaY > 0 && currentIndex < tabs.length - 1) {
          setActiveTab(tabs[currentIndex + 1]);
          lastScrollTimeRef.current = now;
        } else if (e.deltaY < 0 && currentIndex > 0) {
          setActiveTab(tabs[currentIndex - 1]);
          lastScrollTimeRef.current = now;
        }
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [activeTab, tabs]);

  // Mock data for the workspace
  const workspaceMembers = teamMembers.slice(0, workspace.members);
  const workspaceTasks = tasks.filter((_, i) => i % 2 === 0).map((task, idx) => ({
    ...task,
    assignee: workspaceMembers[idx % workspaceMembers.length] || { id: 'unassigned', name: 'Unassigned', avatar: 'https://picsum.photos/seed/user/100/100' }
  }));

  const filteredTasks = workspaceTasks.filter(task => {
    const matchesStatus = statusFilter === 'All' || task.status === statusFilter;
    const matchesAssignee = assigneeFilter === 'All' || task.assignee.name === assigneeFilter;
    return matchesStatus && matchesAssignee;
  }).sort((a, b) => {
    if (taskSortBy === 'dueDate') {
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    }
    if (taskSortBy === 'priority') {
      const priorityOrder: Record<string, number> = { 'High Priority': 1, 'In Progress': 2, 'Planning': 3, 'Completed': 4 };
      return (priorityOrder[a.status] || 99) - (priorityOrder[b.status] || 99);
    }
    if (taskSortBy === 'status') {
      return a.status.localeCompare(b.status);
    }
    return 0;
  });

  const uniqueStatuses = ['All', ...Array.from(new Set(workspaceTasks.map(t => t.status)))];
  const uniqueAssignees = ['All', ...Array.from(new Set(workspaceTasks.map(t => t.assignee.name)))];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (activeTab === 'Chat') {
      scrollToBottom();
    }
  }, [messages, activeTab]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;

    addWorkspaceMessage(workspace.id, {
      senderId: user.id,
      text: chatMessage,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      channel: activeChannel
    });

    setChatMessage('');
  };

  const handleAddChannel = () => {
    const name = prompt('Enter new channel name:');
    if (name && name.trim()) {
      const formattedName = name.trim().toLowerCase().replace(/\s+/g, '-');
      if (!channels.includes(formattedName)) {
        updateWorkspace(workspace.id, { channels: [...channels, formattedName] });
        setActiveWorkspaceChannel(formattedName);
      }
    }
  };

  const insertFormatting = (prefix: string, suffix: string = prefix) => {
    if (!textareaRef.current) return;
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const text = chatMessage;
    const before = text.substring(0, start);
    const selected = text.substring(start, end) || 'text';
    const after = text.substring(end);

    const newText = `${before}${prefix}${selected}${suffix}${after}`;
    setChatMessage(newText);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
      }
    });
  };

  const handleShareReport = () => {
    const reportTemplate = `**Daily Report**\n- What I did yesterday: \n- What I will do today: \n- Blockers: None`;
    setChatMessage(reportTemplate);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        // Move cursor to the end of the first line
        textareaRef.current.setSelectionRange(reportTemplate.indexOf('yesterday: ') + 11, reportTemplate.indexOf('yesterday: ') + 11);
      }
    });
  };

  const handleNewTask = () => {
    setActiveModal('task');
  };

  const getMemberById = (id: string) => {
    if (id === user.id) return user;
    return teamMembers.find(m => m.id === id) || { id: 'unknown', name: 'Unknown', avatar: 'https://picsum.photos/seed/unknown/100/100' };
  };

  const handleEditImage = (imageUrl: string) => {
    setImageToEdit(imageUrl);
    setCurrentView('image-editor');
  };

  return (
    <div className="space-y-6 h-[calc(100vh-120px)] flex flex-col">
      {activeTab !== 'Chat' && (
        <div className="flex items-center border-b border-slate-200">
          <button onClick={onBack} className="p-2 mr-2 hover:bg-slate-100 rounded-xl transition-colors flex items-center gap-1 text-slate-500 text-sm font-medium">
            <ChevronLeft size={18} />
            Back
          </button>
          <div className="w-px h-6 bg-slate-200 mr-2"></div>
          <div className="flex overflow-x-auto no-scrollbar">
            {tabs.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${activeTab === tab
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                  }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'Chat' ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-1 min-h-0 no-tab-scroll">
          {/* Left Sidebar - Channels */}
          <div className="w-64 border-r border-slate-200 bg-slate-50 flex flex-col hidden md:flex">
            <div className="p-4 border-b border-slate-200">
              <button onClick={onBack} className="flex items-center gap-2 text-slate-500 hover:text-slate-800 transition-colors mb-4 text-sm font-medium w-full">
                <ChevronLeft size={16} /> Back to Workspaces
              </button>
              <div className="space-y-1">
                {tabs.map(tab => {
                  let Icon = Activity;
                  if (tab === 'Tasks') Icon = CheckCircle;
                  if (tab === 'Members') Icon = Users;
                  if (tab === 'Reports') Icon = FileText;
                  if (tab === 'Chat') Icon = MessageSquare;

                  return (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === tab
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-200'
                        }`}
                    >
                      <Icon size={16} className={activeTab === tab ? 'text-blue-600' : 'text-slate-400'} />
                      {tab}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="p-4 border-b border-slate-200">
              <h2 className="font-bold text-slate-800">Channels</h2>
              <p className="text-xs text-slate-500">{workspace.name}</p>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-6">
              <div>
                <div className="space-y-1">
                  {channels.map((channel: string) => {
                    let ChannelIcon = Hash;
                    if (channel === 'daily-updates') ChannelIcon = Clock;
                    if (channel === 'project-alpha') ChannelIcon = Rocket;
                    if (channel === 'announcements') ChannelIcon = Bell;

                    return (
                      <button
                        key={channel}
                        onClick={() => setActiveWorkspaceChannel(channel)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${channel === activeChannel
                          ? 'bg-violet-600 text-white shadow-md shadow-violet-500/20 translate-x-1'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 hover:translate-x-0.5'
                          }`}
                      >
                        <ChannelIcon size={16} className={channel === activeChannel ? 'text-white' : 'text-slate-400'} />
                        <span className="truncate">{channel}</span>
                        {channel === activeChannel && (
                          <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white animate-pulse"></div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-3">Direct Messages</h3>
                <div className="space-y-1">
                  {workspaceMembers.slice(0, 2).map(member => (
                    <button key={member.id} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors">
                      <div className="relative">
                        <Image src={member.avatar} alt={member.name} width={24} height={24} className="rounded-full object-cover" unoptimized />
                        <div className="absolute bottom-0 right-0 w-2 h-2 bg-green-500 rounded-full border border-white"></div>
                      </div>
                      {member.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-slate-200">
              <button
                onClick={handleAddChannel}
                className="w-full py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <Plus size={16} /> New Channel
              </button>
            </div>
          </div>

          {/* Main Chat Area */}
          <div className="flex-1 flex flex-col min-w-0 bg-white no-tab-scroll">
            {/* Header */}
            <div className="h-16 border-b border-slate-200 flex items-center justify-between px-6 bg-white">
              <div className="flex items-center gap-3">
                {activeChannel === 'daily-updates' ? <Clock size={20} className="text-slate-400" /> :
                  activeChannel === 'project-alpha' ? <Rocket size={20} className="text-slate-400" /> :
                    activeChannel === 'announcements' ? <Bell size={20} className="text-slate-400" /> :
                      <Hash size={20} className="text-slate-400" />}
                <div>
                  <h2 className="font-bold text-slate-800">{activeChannel}</h2>
                  <p className="text-xs text-slate-500 hidden sm:block">
                    {activeChannel === 'project-alpha' ? 'Goal-focused discussions for Q4 launch' : `Discussion for #${activeChannel}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex -space-x-2">
                  {workspaceMembers.slice(0, 3).map(m => (
                    <Image key={m.id} src={m.avatar} alt={m.name} width={32} height={32} className="rounded-full border-2 border-white object-cover" unoptimized />
                  ))}
                  <div className="w-8 h-8 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-600 z-10">
                    +{Math.max(0, workspace.members - 3)}
                  </div>
                </div>
                <button className="text-slate-400 hover:text-slate-600">
                  <Info size={20} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="flex items-center justify-center">
                <div className="h-px bg-slate-200 flex-1"></div>
                <span className="px-4 text-xs font-medium text-slate-400">Today</span>
                <div className="h-px bg-slate-200 flex-1"></div>
              </div>

              {/* AI Bot Message */}
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white flex-shrink-0 shadow-sm mt-1">
                  <Bot size={20} />
                </div>
                <div className="flex flex-col items-start max-w-[80%]">
                  <div className="flex items-baseline gap-2 mb-1.5">
                    <span className="font-bold text-slate-800">Workspace AI</span>
                    <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase tracking-wider">Bot</span>
                    <span className="text-xs text-slate-400 font-medium">9:00 AM</span>
                  </div>
                  <div className="bg-indigo-50 border border-indigo-100 rounded-2xl rounded-tl-sm px-5 py-3.5 text-[15px] leading-relaxed text-slate-800 space-y-3 shadow-sm">
                    <p>🌟 Good morning team! Here is today's goal summary:</p>
                    <ul className="list-disc list-inside space-y-1 text-slate-700 ml-2">
                      <li>Review Q3 performance metrics before the noon meeting.</li>
                      <li>Finalize the UI components for the new dashboard.</li>
                      <li>Address the pending PRs in the repository.</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* User Messages */}
              {messages.map((msg) => {
                const sender = getMemberById(msg.senderId);
                const isCurrentUser = sender.id === user.id;

                return (
                  <div key={msg.id} className={`flex gap-4 ${isCurrentUser ? 'flex-row-reverse' : ''}`}>
                    <Image
                      src={sender.avatar}
                      alt={sender.name}
                      width={40}
                      height={40}
                      className="rounded-full object-cover border border-slate-200 flex-shrink-0 mt-1"
                      unoptimized
                    />
                    <div className={`flex flex-col ${isCurrentUser ? 'items-end' : 'items-start'} max-w-[80%]`}>
                      <div className={`flex items-baseline gap-2 mb-1.5 ${isCurrentUser ? 'flex-row-reverse' : ''}`}>
                        <span className="font-bold text-slate-800">{sender.name}</span>
                        <span className="text-xs text-slate-400 font-medium">{msg.time}</span>
                      </div>
                      <div className={`text-[15px] leading-relaxed ${isCurrentUser ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-800'} px-5 py-3.5 rounded-2xl ${isCurrentUser ? 'rounded-tr-sm' : 'rounded-tl-sm'} shadow-sm`}>
                        {msg.imageUrl && (
                          <div className="mb-3 relative group/img inline-block">
                            <Image src={msg.imageUrl} alt="Shared" width={400} height={300} className="max-w-sm rounded-xl border border-white/20 object-contain bg-black/5" unoptimized />
                            <button
                              onClick={() => handleEditImage(msg.imageUrl!)}
                              className="absolute top-2 right-2 p-2 bg-white/90 backdrop-blur-sm text-slate-700 rounded-lg shadow-sm opacity-0 group-hover/img:opacity-100 transition-opacity hover:text-blue-600"
                              title="Edit Image"
                            >
                              <Edit2 size={16} />
                            </button>
                          </div>
                        )}
                        {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-slate-100">
              <div className="border border-slate-200 rounded-2xl overflow-hidden focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all shadow-sm">
                <div className="flex items-center gap-1 p-2 border-b border-slate-100 bg-slate-50/50">
                  <button type="button" onClick={() => insertFormatting('**')} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded"><Bold size={16} /></button>
                  <button type="button" onClick={() => insertFormatting('*')} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded"><Italic size={16} /></button>
                  <button type="button" onClick={() => insertFormatting('~~')} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded"><Strikethrough size={16} /></button>
                  <div className="w-px h-4 bg-slate-300 mx-1"></div>
                  <button type="button" onClick={() => insertFormatting('[', '](url)')} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded"><Link size={16} /></button>
                  <button type="button" onClick={() => insertFormatting('- ')} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded"><List size={16} /></button>
                </div>
                <form onSubmit={handleSendMessage} className="flex flex-col bg-white">
                  <textarea
                    ref={textareaRef}
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    placeholder={`Message #${activeChannel}...`}
                    className="w-full px-4 py-3 text-[15px] outline-none resize-none min-h-[60px] bg-transparent text-slate-800 placeholder:text-slate-400"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage(e);
                      }
                    }}
                  />
                  <div className="flex items-center justify-between p-2 bg-white">
                    <div className="flex items-center gap-2">
                      <button type="button" className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full"><Plus size={18} /></button>
                      <button type="button" className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full"><Smile size={18} /></button>
                      <button
                        type="button"
                        onClick={handleShareReport}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition-colors ml-2"
                      >
                        <FileText size={14} /> Share My Daily Report
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={!chatMessage.trim()}
                      className="p-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </form>
              </div>
              <div className="text-center mt-2">
                <span className="text-[10px] text-slate-400"><strong>Return</strong> to send • <strong>Shift + Return</strong> for new line</span>
              </div>
            </div>
          </div>

          {/* Right Sidebar - Context */}
          <div className="w-80 border-l border-slate-200 bg-slate-50 flex flex-col p-6 overflow-y-auto hidden lg:flex">
            <h2 className="font-bold text-slate-800 mb-6 text-lg">Workspace Context</h2>

            <div className="bg-gradient-to-br from-orange-400 to-rose-500 rounded-2xl p-5 text-white shadow-sm mb-6 relative overflow-hidden">
              <Flame size={100} className="absolute -right-6 -top-6 text-white/20" />
              <div className="relative z-10">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/80 mb-1">Current Streak</p>
                <div className="flex items-baseline gap-2 mb-2">
                  <span className="text-4xl font-black">12</span>
                  <span className="text-lg font-bold">Days</span>
                </div>
                <p className="text-sm text-white/90 leading-tight">Team Alpha is on fire! Keep the momentum going.</p>
              </div>
            </div>

            <div className="mb-8">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4">
                <Target size={16} className="text-blue-500" /> Today's Focus
              </h3>
              <div className="space-y-3">
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition-colors cursor-pointer">
                  <div className="flex items-start gap-3">
                    <div className="mt-1 w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0"></div>
                    <div>
                      <p className="text-sm font-bold text-slate-700 leading-tight">Complete Q3 Analysis</p>
                      <p className="text-xs text-slate-500 mt-1">Due by 5:00 PM</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition-colors cursor-pointer">
                  <div className="flex items-start gap-3">
                    <div className="mt-1 w-2 h-2 rounded-full bg-blue-500 flex-shrink-0"></div>
                    <div>
                      <p className="text-sm font-bold text-slate-700 leading-tight">Team Sync</p>
                      <p className="text-xs text-slate-500 mt-1">1:00 PM - 2:00 PM</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-[10px] font-bold text-slate-400 mb-3 uppercase tracking-wider">Shortcuts</h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleNewTask}
                  className="flex flex-col items-center justify-center gap-2 p-4 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm group"
                >
                  <CheckCircle size={20} className="text-slate-400 group-hover:text-blue-600 transition-colors" />
                  <span className="text-xs font-bold text-slate-700">New Task</span>
                </button>
                <button
                  onClick={() => window.open('https://meet.google.com/new', '_blank')}
                  className="flex flex-col items-center justify-center gap-2 p-4 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm group"
                >
                  <Video size={20} className="text-slate-400 group-hover:text-blue-600 transition-colors" />
                  <span className="text-xs font-bold text-slate-700">Start Huddle</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
          {activeTab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
                  <div className="flex items-center gap-2 text-emerald-500 font-bold text-sm mb-4 relative z-10">
                    <Activity size={18} />
                    TEAM HEALTH
                  </div>
                  <div className="text-4xl font-black text-slate-900 tracking-tight relative z-10">{workspace.health}%</div>
                  <p className="text-sm text-slate-500 mt-2">{workspace.healthStatus}</p>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
                  <div className="flex items-center gap-2 text-blue-500 font-bold text-sm mb-4 relative z-10">
                    <Target size={18} />
                    TASKS COMPLETED
                  </div>
                  <div className="text-4xl font-black text-slate-900 tracking-tight relative z-10">128</div>
                  <p className="text-sm text-slate-500 mt-2">This month</p>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-orange-100 rounded-full blur-3xl -mr-10 -mt-10 opacity-50"></div>
                  <div className="flex items-center gap-2 text-orange-500 font-bold text-sm mb-4 relative z-10">
                    <Flame size={18} />
                    AVG STREAK
                  </div>
                  <div className="text-4xl font-black text-slate-900 tracking-tight relative z-10">4.2 Days</div>
                  <p className="text-sm text-slate-500 mt-2">Across all members</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-800">Recent Activity</h3>
                    <button className="text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">View All</button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {workspaceTasks.slice(0, 4).map((task, idx) => (
                      <div key={task.id} className="p-4 sm:p-6 flex items-center justify-between hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-xl ${idx % 2 === 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'} flex items-center justify-center`}>
                            {idx % 2 === 0 ? <CheckCircle size={20} /> : <FileText size={20} />}
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-800">{task.title}</h4>
                            <p className="text-sm text-slate-500 font-medium">
                              {idx % 2 === 0 ? 'Completed by Sarah' : 'Report submitted by David'} • {idx + 1}h ago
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
                    <h3 className="text-lg font-bold text-slate-800">AI Insights</h3>
                  </div>

                  <div className="space-y-4 flex-1">
                    <div className="p-4 rounded-xl border border-orange-100 bg-orange-50 flex items-start gap-3">
                      <div className="mt-0.5 text-orange-500"><AlertTriangle size={18} /></div>
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm mb-1">Burnout Risk</h4>
                        <p className="text-xs text-slate-600 leading-relaxed">2 team members have been working late for 3 consecutive days. Consider adjusting workloads.</p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-emerald-100 bg-emerald-50 flex items-start gap-3">
                      <div className="mt-0.5 text-emerald-500"><Activity size={18} /></div>
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm mb-1">High Efficiency</h4>
                        <p className="text-xs text-slate-600 leading-relaxed">Task completion rate is 15% higher than last week. Great momentum!</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Tasks' && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h3 className="text-lg font-bold text-slate-800">Workspace Tasks</h3>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  >
                    {uniqueStatuses.map(status => (
                      <option key={status} value={status}>{status === 'All' ? 'All Statuses' : status}</option>
                    ))}
                  </select>
                  <select
                    value={assigneeFilter}
                    onChange={(e) => setAssigneeFilter(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  >
                    {uniqueAssignees.map(assignee => (
                      <option key={assignee} value={assignee}>{assignee === 'All' ? 'All Assignees' : assignee}</option>
                    ))}
                  </select>
                  <select
                    value={taskSortBy || ''}
                    onChange={(e) => setTaskSortBy(e.target.value as any || null)}
                    className={`px-3 py-2 border rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all ${taskSortBy ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                  >
                    <option value="">Sort By...</option>
                    <option value="dueDate">Due Date</option>
                    <option value="priority">Priority</option>
                    <option value="status">Status</option>
                  </select>
                  <button className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 transition-colors shadow-sm">
                    <Plus size={16} />
                    New Task
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-500">
                  <thead className="text-xs text-slate-400 uppercase bg-slate-50/50">
                    <tr>
                      <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Task Name</th>
                      <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Assignee</th>
                      <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Status</th>
                      <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Progress</th>
                      <th scope="col" className="px-6 py-4 font-semibold tracking-wider">Due Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTasks.map((task, idx) => {
                      let progress = 0;
                      let progressColor = 'bg-blue-500';

                      if (task.status === 'Completed') {
                        progress = 100;
                        progressColor = 'bg-emerald-500';
                      } else if (task.status === 'High Priority' || task.status === 'In Progress') {
                        progress = 50;
                        progressColor = task.status === 'High Priority' ? 'bg-rose-500' : 'bg-blue-500';
                      } else if (task.status === 'Planning') {
                        progress = 0;
                        progressColor = 'bg-amber-500';
                      }

                      return (
                        <tr key={task.id} className="bg-white hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 font-bold text-slate-800">
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => {
                                  updateTask(task.id, {
                                    status: task.status === 'Completed' ? 'In Progress' : 'Completed'
                                  });
                                }}
                                className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all duration-300 flex-shrink-0 ${task.status === 'Completed'
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 text-transparent'
                                  }`}
                              >
                                <Check size={12} strokeWidth={3} className={`transition-all duration-500 ${task.status === 'Completed' ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`} />
                              </button>
                              <span className={`transition-all duration-300 ${task.status === 'Completed' ? 'line-through text-slate-400' : ''}`}>
                                {task.title}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <Image src={task.assignee.avatar} alt="Assignee" width={24} height={24} className="rounded-full object-cover" unoptimized />
                              <span className="font-medium text-slate-700">{task.assignee.name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-md ${task.status === 'Completed' ? 'bg-emerald-50 text-emerald-600' :
                              task.status === 'High Priority' ? 'bg-rose-50 text-rose-600' :
                                task.status === 'Planning' ? 'bg-amber-50 text-amber-600' :
                                  'bg-blue-50 text-blue-600'
                              }`}>
                              {task.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
                                  style={{ width: `${progress}%` }}
                                ></div>
                              </div>
                              <span className="text-xs font-bold text-slate-500">{progress}%</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-medium">{task.dueDate}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'Members' && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-800">Workspace Members</h3>
                <div className="relative w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="text"
                    placeholder="Search members..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
                {workspaceMembers.map(member => (
                  <div key={member.id} className="p-4 border border-slate-200 rounded-xl flex items-center gap-4 hover:border-blue-300 transition-colors cursor-pointer group">
                    <Image src={member.avatar} alt={member.name} width={48} height={48} className="rounded-full object-cover border-2 border-white shadow-sm" unoptimized />
                    <div>
                      <h4 className="font-bold text-slate-800 group-hover:text-blue-600 transition-colors">{member.name}</h4>
                      <p className="text-xs text-slate-500 font-medium">{member.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'Reports' && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-12 text-center">
              <FileText className="mx-auto text-slate-300 mb-4" size={48} />
              <h3 className="text-lg font-bold text-slate-800 mb-2">Workspace Reports</h3>
              <p className="text-slate-500 max-w-md mx-auto">View detailed reports and analytics for this specific workspace. This feature is coming soon.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

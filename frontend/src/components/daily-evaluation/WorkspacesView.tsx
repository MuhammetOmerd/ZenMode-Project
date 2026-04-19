import React, { useState, useRef } from 'react';
import Image from 'next/image';
import {
  Folder,
  MoreVertical,
  Users,
  Clock,
  Edit2,
  Trash2,
  Settings,
  Video,
  Search,
  Plus,
  Activity,
  ChevronRight,
  MessageSquare,
  ChevronLeft
} from 'lucide-react';
import { useAppContext, Workspace } from '@/components/daily-evaluation/context/AppContext';
import { WorkspaceSettings } from './WorkspaceSettings';
import { WorkspaceDetailView } from './WorkspaceDetailView';
import { CreateWorkspaceWizard } from './CreateWorkspaceWizard';

export function WorkspacesView() {
  const { workspaces, setActiveModal, setModalData, deleteWorkspace, isAdmin, activeWorkspaceId, setActiveWorkspaceId, activeWorkspaceTab, setActiveWorkspaceTab } = useAppContext();
  const [selectedWorkspace, setSelectedWorkspace] = useState<any>(null);
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);

  const activeWorkspace = workspaces.find(w => w.id === activeWorkspaceId);

  const handleCreate = () => {
    setIsCreatingWorkspace(true);
  };

  const handleEdit = (workspace: Workspace) => {
    setModalData(workspace);
    setActiveModal('create-workspace');
  };

  if (isCreatingWorkspace) {
    return <CreateWorkspaceWizard onClose={() => setIsCreatingWorkspace(false)} />;
  }

  if (selectedWorkspace) {
    return <WorkspaceSettings workspace={selectedWorkspace} onBack={() => setSelectedWorkspace(null)} />;
  }

  if (activeWorkspace) {
    return <WorkspaceDetailView workspace={activeWorkspace} onBack={() => setActiveWorkspaceId(null)} initialTab={activeWorkspaceTab} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Workspaces</h1>
          <p className="text-slate-500 text-sm">Manage your teams and view performance health scores.</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder="Search workspaces..." 
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm"
            />
          </div>
          {isAdmin && (
            <button 
              onClick={handleCreate}
              className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-sm font-bold transition-colors shadow-sm whitespace-nowrap"
            >
              <Plus size={16} />
              New Workspace
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {workspaces.map((workspace) => (
          <div 
            key={workspace.id} 
            onClick={() => {
              setActiveWorkspaceTab('Overview');
              setActiveWorkspaceId(workspace.id);
            }}
            className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all group/card cursor-pointer relative flex flex-col"
          >
            <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-xl ${workspace.color} flex items-center justify-center text-white shadow-sm`}>
                    <Folder size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 leading-tight">{workspace.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{workspace.lastActive}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <button 
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      setActiveWorkspaceTab('Chat');
                      setActiveWorkspaceId(workspace.id); 
                    }}
                    className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors"
                    title="Open Chat"
                  >
                    <MessageSquare size={18} />
                  </button>
                  <button 
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      window.open('https://meet.google.com/new', '_blank'); 
                    }}
                    className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
                    title="Start Google Meet"
                  >
                    <Video size={18} />
                  </button>
                  {isAdmin && (
                    <div className="relative group/menu">
                      <button className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-50 transition-colors opacity-0 group-hover/card:opacity-100">
                        <MoreVertical size={20} />
                      </button>
                      <div className="absolute right-0 mt-1 w-40 bg-white rounded-xl shadow-lg border border-slate-100 opacity-0 invisible group-hover/menu:opacity-100 group-hover/menu:visible transition-all z-10">
                        <button onClick={(e) => { e.stopPropagation(); setSelectedWorkspace(workspace); }} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-blue-600 flex items-center gap-2 rounded-t-xl">
                          <Settings size={14} /> Settings
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); handleEdit(workspace); }} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-blue-600 flex items-center gap-2">
                          <Edit2 size={14} /> Edit
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); deleteWorkspace(workspace.id); }} className="w-full text-left px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2 rounded-b-xl">
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            
            <div className="mb-6 flex-1">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
                  <Activity size={16} className="text-slate-400" />
                  Team Health
                </div>
                <div className={`text-xs font-bold ${
                  workspace.health >= 90 ? 'text-emerald-500' :
                  workspace.health >= 80 ? 'text-blue-500' :
                  'text-orange-500'
                }`}>
                  {workspace.health}% {workspace.healthStatus}
                </div>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5">
                <div 
                  className={`h-2.5 rounded-full ${
                    workspace.health >= 90 ? 'bg-emerald-500' :
                    workspace.health >= 80 ? 'bg-blue-500' :
                    'bg-orange-500'
                  }`} 
                  style={{ width: `${workspace.health}%` }}
                ></div>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="flex -space-x-2 mr-2">
                  {workspace.memberAvatars?.map((avatar, i) => (
                    <Image key={i} src={avatar} alt="Member" width={28} height={28} className="rounded-full border-2 border-white object-cover shadow-sm" unoptimized />
                  ))}
                </div>
                <span className="text-xs font-bold text-slate-500">+{workspace.members - (workspace.memberAvatars?.length || 0)} active</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-6">
              <button 
                onClick={(e) => { e.stopPropagation(); setSelectedWorkspace(workspace); }}
                className="py-2.5 px-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors text-center"
              >
                Manage Members
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); setActiveWorkspaceId(workspace.id); }}
                className="py-2.5 px-3 border border-slate-200 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 transition-colors text-center flex items-center justify-center gap-1"
              >
                View Reports <ChevronRight size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

'use client'

import React from 'react';
import { AppProvider, useAppContext } from '@/components/daily-evaluation/context/AppContext';
import { Sidebar as PrototipSidebar } from '@/components/daily-evaluation/Sidebar';
import { Topbar } from '@/components/daily-evaluation/Topbar';
import { DashboardView } from '@/components/daily-evaluation/DashboardView';
import { DailyLogView } from '@/components/daily-evaluation/DailyLogView';
import { LeaderboardView } from '@/components/daily-evaluation/LeaderboardView';
import { TeamPerformanceView } from '@/components/daily-evaluation/TeamPerformanceView';
import { WorkspacesView } from '@/components/daily-evaluation/WorkspacesView';
import { SettingsView } from '@/components/daily-evaluation/SettingsView';
import { InboxView } from '@/components/daily-evaluation/InboxView';
import { ProfileView } from '@/components/daily-evaluation/ProfileView';
import { ImageEditorView } from '@/components/daily-evaluation/ImageEditorView';
import { TeamRankingView } from '@/components/daily-evaluation/TeamRankingView';
import { LeaderDashboardView } from '@/components/daily-evaluation/LeaderDashboardView';
import { WorkloadView } from '@/components/daily-evaluation/WorkloadView';
import { ModalManager } from '@/components/daily-evaluation/modals/ModalManager';

function DailyEvaluationApp() {
    const { currentView, setCurrentView, isSidebarCollapsed, setIsSidebarCollapsed } = useAppContext();

    const renderView = () => {
        switch (currentView) {
            case 'dashboard': return <DashboardView />;
            case 'daily-log': return <DailyLogView />;
            case 'leaderboard': return <LeaderboardView />;
            case 'team': return <TeamPerformanceView />;
            case 'workspaces': return <WorkspacesView />;
            case 'settings': return <SettingsView />;
            case 'inbox': return <InboxView />;
            case 'profile': return <ProfileView />;
            case 'image-editor': return <ImageEditorView />;
            case 'ranking': return <TeamRankingView />;
            case 'leader-dashboard': return <LeaderDashboardView />;
            case 'workload': return <WorkloadView />;
            default: return <DashboardView />;
        }
    };

    return (
        <div className="flex h-screen w-full bg-[#f6f7f8] text-slate-900 font-sans overflow-hidden">
            <PrototipSidebar
                currentView={currentView}
                setCurrentView={setCurrentView}
                isCollapsed={isSidebarCollapsed}
                setIsCollapsed={setIsSidebarCollapsed}
            />
            <div className="flex-1 flex flex-col min-w-0 h-full">
                <Topbar currentView={currentView} setCurrentView={setCurrentView} />
                <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
                    {renderView()}
                </main>
            </div>
            <ModalManager />
        </div>
    );
}

export default function DailyEvaluationPage() {
    return (
        <AppProvider>
            <DailyEvaluationApp />
        </AppProvider>
    );
}

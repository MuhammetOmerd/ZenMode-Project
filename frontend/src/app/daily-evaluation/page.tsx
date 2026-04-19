'use client'

import React from 'react';
import dynamic from 'next/dynamic';
import { AppProvider, useAppContext } from '@/components/daily-evaluation/context/AppContext';
import { Sidebar as PrototipSidebar } from '@/components/daily-evaluation/Sidebar';
import { Topbar } from '@/components/daily-evaluation/Topbar';
import { DailyLogView } from '@/components/daily-evaluation/DailyLogView';
import { WorkspacesView } from '@/components/daily-evaluation/WorkspacesView';
import { SettingsView } from '@/components/daily-evaluation/SettingsView';
import { InboxView } from '@/components/daily-evaluation/InboxView';
import { ProfileView } from '@/components/daily-evaluation/ProfileView';
import { ModalManager } from '@/components/daily-evaluation/modals/ModalManager';

// Heavy chart/data components — lazy loaded
const DashboardView = dynamic(() => import('@/components/daily-evaluation/DashboardView').then(m => ({ default: m.DashboardView })), { ssr: false });
const TeamPerformanceView = dynamic(() => import('@/components/daily-evaluation/TeamPerformanceView').then(m => ({ default: m.TeamPerformanceView })), { ssr: false });
const LeaderboardView = dynamic(() => import('@/components/daily-evaluation/LeaderboardView').then(m => ({ default: m.LeaderboardView })), { ssr: false });
const ImageEditorView = dynamic(() => import('@/components/daily-evaluation/ImageEditorView').then(m => ({ default: m.ImageEditorView })), { ssr: false });
const TeamRankingView = dynamic(() => import('@/components/daily-evaluation/TeamRankingView').then(m => ({ default: m.TeamRankingView })), { ssr: false });
const LeaderDashboardView = dynamic(() => import('@/components/daily-evaluation/LeaderDashboardView').then(m => ({ default: m.LeaderDashboardView })), { ssr: false });
const WorkloadView = dynamic(() => import('@/components/daily-evaluation/WorkloadView').then(m => ({ default: m.WorkloadView })), { ssr: false });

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

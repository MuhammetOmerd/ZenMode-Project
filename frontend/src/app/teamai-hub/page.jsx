'use client'

import React, { useState } from 'react';
import Sidebar from '@/components/teamai-hub/components/Sidebar';
import Header from '@/components/teamai-hub/components/Header';
import Dashboard from '@/components/teamai-hub/pages/Dashboard';
import WorkflowIntelligence from '@/components/teamai-hub/pages/WorkflowIntelligence';
import HealthMatrix from '@/components/teamai-hub/pages/HealthMatrix';
import RiskDashboard from '@/components/teamai-hub/pages/RiskDashboard';
import TeamManagement from '@/components/teamai-hub/pages/TeamManagement';

import { ToastProvider } from '@/components/teamai-hub/components/Toast';

export default function TeamAIHubPage() {
    const [currentPage, setCurrentPage] = useState('dashboard');

    return (
        <ToastProvider>
            <div className="flex h-screen bg-[#0a0f1e] font-sans text-slate-50 selection:bg-slate-700">
                <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
                <div className="flex-1 flex flex-col overflow-hidden relative">
                    <Header />
                    <main className="flex-1 overflow-y-auto p-6">
                        <div className="max-w-[1600px] mx-auto h-full flex flex-col">
                            {currentPage === 'dashboard' && <Dashboard setCurrentPage={setCurrentPage} />}
                            {currentPage === 'workflow' && <WorkflowIntelligence />}
                            {currentPage === 'health-matrix' && <HealthMatrix />}
                            {currentPage === 'risk-dashboard' && <RiskDashboard />}
                            {currentPage === 'team' && <TeamManagement />}
                        </div>
                    </main>
                </div>
            </div>
        </ToastProvider>
    );
}

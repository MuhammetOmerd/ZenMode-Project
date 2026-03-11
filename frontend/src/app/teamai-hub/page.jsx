'use client'

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Sidebar from '@/components/teamai-hub/components/Sidebar';
import Header from '@/components/teamai-hub/components/Header';
import Dashboard from '@/components/teamai-hub/pages/Dashboard';
import WorkflowIntelligence from '@/components/teamai-hub/pages/WorkflowIntelligence';
import HealthMatrix from '@/components/teamai-hub/pages/HealthMatrix';
import RiskDashboard from '@/components/teamai-hub/pages/RiskDashboard';
import TeamManagement from '@/components/teamai-hub/pages/TeamManagement';

import { ToastProvider } from '@/components/teamai-hub/components/Toast';

const pageVariants = {
    initial: { opacity: 0, y: 12, filter: 'blur(4px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
    exit: { opacity: 0, y: -8, filter: 'blur(4px)', transition: { duration: 0.2 } },
};

const pages = {
    'dashboard': Dashboard,
    'workflow': WorkflowIntelligence,
    'health-matrix': HealthMatrix,
    'risk-dashboard': RiskDashboard,
    'team': TeamManagement,
};

export default function TeamAIHubPage() {
    const [currentPage, setCurrentPage] = useState('dashboard');

    const PageComponent = pages[currentPage];

    return (
        <ToastProvider>
            <div className="flex h-screen bg-[#0a0f1e] font-sans text-slate-50 selection:bg-slate-700">
                <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
                <div className="flex-1 flex flex-col overflow-hidden relative">
                    <Header />
                    <main className="flex-1 overflow-y-auto p-6">
                        <div className="max-w-[1600px] mx-auto h-full flex flex-col">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={currentPage}
                                    variants={pageVariants}
                                    initial="initial"
                                    animate="animate"
                                    exit="exit"
                                    className="h-full flex flex-col"
                                >
                                    {PageComponent && (
                                        currentPage === 'dashboard'
                                            ? <PageComponent setCurrentPage={setCurrentPage} />
                                            : <PageComponent />
                                    )}
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </main>
                </div>
            </div>
        </ToastProvider>
    );
}

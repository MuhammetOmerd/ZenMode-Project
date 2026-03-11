import { Router } from 'express';
import { getTable } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

router.get('/summary', asyncHandler(async (_req, res) => {
    const healthStats = getTable('health_stats');
    const bottlenecks = getTable('bottlenecks');
    const riskStats = getTable('risk_stats');
    const appConfig = getTable('app_config');
    const tasks = getTable('tasks');
    const notifications = getTable('notifications');

    const healthRow = healthStats.find(s => s.key === 'global_pulse');
    const bottleneckCount = bottlenecks.length;
    const riskRow = riskStats.find(s => s.key === 'ai_confidence');

    const globalScore = appConfig.find(c => c.key === 'global_health_score');
    const globalScoreTrend = appConfig.find(c => c.key === 'global_health_trend');
    const totalDelay = appConfig.find(c => c.key === 'total_delay_days');
    const xp = appConfig.find(c => c.key === 'user_xp');

    const totalTasks = tasks.length;
    const doneTasks = tasks.filter(t => t.column_id === 'done').length;
    const inProgressTasks = tasks.filter(t => t.column_id === 'in-progress').length;
    const unreadNotifications = notifications.filter(n => n.is_read === 0).length;

    res.json({
        health: {
            score: healthRow?.value || '0',
            trend: healthRow?.trend || '0%',
        },
        bottlenecks: {
            count: bottleneckCount,
        },
        risk: {
            confidence: riskRow?.value || '0%',
        },
        global: {
            healthScore: globalScore?.value || '0',
            healthTrend: globalScoreTrend?.value || '0%',
        },
        tasks: {
            total: totalTasks,
            done: doneTasks,
            inProgress: inProgressTasks,
            completionRate: totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0,
        },
        totalDelayDays: totalDelay?.value || '0',
        userXp: xp?.value || '0',
        unreadNotifications,
    });
}));

export default router;

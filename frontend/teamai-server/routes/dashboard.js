import { Router } from 'express';
import { getTable } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

// ─── Simple in-memory cache ───────────────────────────────────
let summaryCache = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 10 * 1000; // 10 seconds

function invalidateCache() {
    summaryCache = null;
    cacheTimestamp = 0;
}

// Hook: other routes can call this to invalidate cache after mutations
export { invalidateCache };

function buildSummary() {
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

    // Priority breakdown
    const highPriority = tasks.filter(t => t.priority === 'high' && t.column_id !== 'done').length;
    const recentlyCompleted = tasks
        .filter(t => t.column_id === 'done' && t.updated_at)
        .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
        .slice(0, 3)
        .map(t => ({ id: t.id, title: t.title, updated_at: t.updated_at }));

    return {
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
            highPriority,
            completionRate: totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0,
            recentlyCompleted,
        },
        totalDelayDays: totalDelay?.value || '0',
        userXp: xp?.value || '0',
        unreadNotifications,
        cached: false,
    };
}

router.get('/summary', asyncHandler(async (_req, res) => {
    const now = Date.now();
    if (summaryCache && (now - cacheTimestamp) < CACHE_TTL_MS) {
        return res.json({ ...summaryCache, cached: true });
    }

    summaryCache = buildSummary();
    cacheTimestamp = now;
    res.json(summaryCache);
}));

export default router;

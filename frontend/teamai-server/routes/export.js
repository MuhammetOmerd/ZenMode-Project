import { Router } from 'express';
import { getTable } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

// ─── Export Dashboard Data ─────────────────────────────────────
// GET /api/export/dashboard
router.get('/dashboard', asyncHandler(async (_req, res) => {
    const tasks = getTable('tasks');
    const columns = getTable('columns');
    const healthStats = getTable('health_stats');
    const riskStats = getTable('risk_stats');
    const bottlenecks = getTable('bottlenecks');

    const totalTasks = tasks.length;
    const doneTasks = tasks.filter(t => t.column_id === 'done').length;
    const inProgress = tasks.filter(t => t.column_id === 'in-progress').length;

    const lines = [
        '═══════════════════════════════════════════════════════',
        '            TEAMAI HUB — PROJE RAPORU',
        '═══════════════════════════════════════════════════════',
        '',
        `Tarih: ${new Date().toLocaleString('tr-TR')}`,
        '',
        '──────────────────────────────────────────────────────',
        '  GÖREV ÖZETİ',
        '──────────────────────────────────────────────────────',
        `  Toplam Görev     : ${totalTasks}`,
        `  Tamamlanan       : ${doneTasks} (${totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0}%)`,
        `  Devam Eden       : ${inProgress}`,
        `  Bekleyen         : ${tasks.filter(t => t.column_id === 'todo').length}`,
        `  İncelemede       : ${tasks.filter(t => t.column_id === 'review').length}`,
        '',
        '──────────────────────────────────────────────────────',
        '  SAĞLIK İSTATİSTİKLERİ',
        '──────────────────────────────────────────────────────',
        ...healthStats.map(s => `  ${s.title}: ${s.value}${s.sub_text || ''} (${s.trend})`),
        '',
        '──────────────────────────────────────────────────────',
        '  RİSK İSTATİSTİKLERİ',
        '──────────────────────────────────────────────────────',
        ...riskStats.map(s => `  ${s.title}: ${s.value} ${s.unit || ''} (${s.trend})`),
        '',
        '──────────────────────────────────────────────────────',
        '  DARBOĞAZLAR',
        '──────────────────────────────────────────────────────',
        ...bottlenecks.map(b => `  [${b.severity?.toUpperCase()}] ${b.name} — ${b.description}`),
        '',
        '──────────────────────────────────────────────────────',
        '  GÖREV DETAYLARI',
        '──────────────────────────────────────────────────────',
    ];

    // Group tasks by column
    for (const col of columns.sort((a, b) => (a.position || 0) - (b.position || 0))) {
        const colTasks = tasks.filter(t => t.column_id === col.id);
        if (colTasks.length === 0) continue;
        lines.push('');
        lines.push(`  ▸ ${col.title} (${colTasks.length})`);
        for (const task of colTasks) {
            const tags = typeof task.tags === 'string' ? JSON.parse(task.tags || '[]') : (task.tags || []);
            lines.push(`    • [${task.priority?.toUpperCase() || 'MEDIUM'}] ${task.title}`);
            if (tags.length > 0) lines.push(`      Etiketler: ${tags.join(', ')}`);
            if (task.progress) lines.push(`      İlerleme: %${task.progress}`);
        }
    }

    lines.push('');
    lines.push('═══════════════════════════════════════════════════════');
    lines.push('  Rapor TeamAI Hub tarafından otomatik oluşturulmuştur.');
    lines.push('═══════════════════════════════════════════════════════');

    const content = lines.join('\n');

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="teamai-rapor-${new Date().toISOString().slice(0, 10)}.txt"`);
    res.send(content);
}));

// ─── Export as JSON ────────────────────────────────────────────
// GET /api/export/json
router.get('/json', asyncHandler(async (_req, res) => {
    const tasks = getTable('tasks').map(t => ({
        ...t,
        tags: typeof t.tags === 'string' ? JSON.parse(t.tags || '[]') : (t.tags || []),
    }));
    const columns = getTable('columns');
    const healthStats = getTable('health_stats');
    const riskStats = getTable('risk_stats');

    const exportData = {
        exported_at: new Date().toISOString(),
        tasks,
        columns,
        health_stats: healthStats,
        risk_stats: riskStats,
        summary: {
            total_tasks: tasks.length,
            completed: tasks.filter(t => t.column_id === 'done').length,
            in_progress: tasks.filter(t => t.column_id === 'in-progress').length,
        },
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="teamai-export-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json(exportData);
}));

// ─── Export CSV ────────────────────────────────────────────────
// GET /api/export/csv
router.get('/csv', asyncHandler(async (_req, res) => {
    const tasks = getTable('tasks');

    const header = 'ID,Başlık,Kolon,Öncelik,İlerleme,Puan,Oluşturulma\n';
    const rows = tasks.map(t => {
        const title = (t.title || '').replace(/"/g, '""');
        return `"${t.id}","${title}","${t.column_id}","${t.priority || 'medium'}",${t.progress || 0},${t.points || 0},"${t.created_at || ''}"`;
    }).join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="teamai-tasks-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send('\uFEFF' + header + rows); // BOM for Excel UTF-8
}));

export default router;

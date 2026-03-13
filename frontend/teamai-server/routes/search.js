import { Router } from 'express';
import { getTable } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

// ─── Global Search ─────────────────────────────────────────────
// GET /api/search?q=...&type=tasks|pages|all
router.get('/', asyncHandler(async (req, res) => {
    const { q, type = 'all' } = req.query;

    if (!q || q.trim().length < 1) {
        return res.json({ tasks: [], pages: [], users: [], total: 0 });
    }

    const query = q.toLowerCase().trim();
    const results = { tasks: [], pages: [], users: [], total: 0 };

    // Search tasks
    if (type === 'all' || type === 'tasks') {
        const tasks = getTable('tasks');
        results.tasks = tasks
            .filter(t => {
                const title = (t.title || '').toLowerCase();
                const tags = typeof t.tags === 'string'
                    ? JSON.parse(t.tags || '[]').join(' ').toLowerCase()
                    : (t.tags || []).join(' ').toLowerCase();
                return title.includes(query) || tags.includes(query);
            })
            .slice(0, 8)
            .map(t => ({
                id: t.id,
                title: t.title,
                column_id: t.column_id,
                priority: t.priority,
                type: 'task',
            }));
    }

    // Search pages (static list)
    if (type === 'all' || type === 'pages') {
        const pages = [
            { id: 'dashboard', name: 'Ana Panel', description: 'Kanban board ve proje özeti', keywords: 'kanban görevler tasks board' },
            { id: 'workflow', name: 'İş Akışı & Bağımlılık', description: 'Bağımlılık haritası ve Gantt', keywords: 'workflow dependency gantt akış' },
            { id: 'health-matrix', name: 'Sağlık Matrisi', description: 'Departman sağlığı ve ROI', keywords: 'health sağlık departman roi nabız' },
            { id: 'risk-dashboard', name: 'Risk Simülasyonu', description: 'Risk analizi ve senaryo karşılaştırması', keywords: 'risk simülasyon senaryo heatmap' },
            { id: 'team', name: 'Takım Yönetimi', description: 'Ekip üyeleri ve performans', keywords: 'team takım ekip üye performans' },
        ];

        results.pages = pages
            .filter(p =>
                p.name.toLowerCase().includes(query) ||
                p.description.toLowerCase().includes(query) ||
                p.keywords.includes(query)
            )
            .map(p => ({ id: p.id, name: p.name, description: p.description, type: 'page' }));
    }

    // Search users
    if (type === 'all' || type === 'users') {
        const users = getTable('users');
        results.users = users
            .filter(u => {
                const name = (u.name || '').toLowerCase();
                const role = (u.role || '').toLowerCase();
                return name.includes(query) || role.includes(query);
            })
            .slice(0, 5)
            .map(u => ({
                id: u.id,
                name: u.name,
                role: u.role,
                avatar: u.avatar,
                type: 'user',
            }));
    }

    results.total = results.tasks.length + results.pages.length + results.users.length;
    res.json(results);
}));

export default router;

import { Router } from 'express';
import { getTable, getNextId, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateBody } from '../middleware/validation.js';

const router = Router();

router.get('/columns', asyncHandler(async (_req, res) => {
    const columns = getTable('columns');
    const tasks = getTable('tasks');

    const result = columns.map(c => ({
        ...c,
        count: tasks.filter(t => t.column_id === c.id).length
    })).sort((a, b) => (a.position || 0) - (b.position || 0));

    res.json(result);
}));

router.get('/tasks/stats', asyncHandler(async (_req, res) => {
    const tasks = getTable('tasks');
    const columns = getTable('columns');

    const total = tasks.length;
    const done = tasks.filter(t => t.column_id === 'done').length;

    const byColumn = columns.map(c => ({
        id: c.id,
        title: c.title,
        count: tasks.filter(t => t.column_id === c.id).length
    })).sort((a, b) => (a.position || 0) - (b.position || 0));

    res.json({ total, done, byColumn });
}));

router.get('/tasks', asyncHandler(async (req, res) => {
    const { column_id, priority, search, assignee, sort_by, sort_order, page, limit } = req.query;
    let tasks = getTable('tasks');

    if (column_id) {
        tasks = tasks.filter(t => t.column_id === column_id);
    }
    if (priority) {
        tasks = tasks.filter(t => t.priority === priority);
    }
    if (assignee) {
        const a = assignee.toLowerCase();
        tasks = tasks.filter(t => (t.assignee_avatar || '').toLowerCase().includes(a));
    }
    if (search) {
        const s = search.toLowerCase();
        tasks = tasks.filter(t => {
            const title = (t.title || '').toLowerCase();
            const tags = typeof t.tags === 'string'
                ? JSON.parse(t.tags || '[]').join(' ').toLowerCase()
                : (t.tags || []).join(' ').toLowerCase();
            return title.includes(s) || tags.includes(s);
        });
    }

    let parsed = tasks.map(t => ({
        ...t,
        tags: typeof t.tags === 'string' ? JSON.parse(t.tags || '[]') : (t.tags || []),
    }));

    // Sorting
    const order = sort_order === 'asc' ? 1 : -1;
    if (sort_by === 'priority') {
        const prio = { high: 3, medium: 2, low: 1 };
        parsed.sort((a, b) => ((prio[a.priority] || 0) - (prio[b.priority] || 0)) * order);
    } else if (sort_by === 'created_at') {
        parsed.sort((a, b) => (new Date(a.created_at || 0) - new Date(b.created_at || 0)) * order);
    } else if (sort_by === 'progress') {
        parsed.sort((a, b) => ((a.progress || 0) - (b.progress || 0)) * order);
    } else if (sort_by === 'points') {
        parsed.sort((a, b) => ((a.points || 0) - (b.points || 0)) * order);
    } else {
        parsed.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }

    if (page) {
        const pageNum = Math.max(1, parseInt(page) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 50));
        const offset = (pageNum - 1) * limitNum;

        return res.json({
            data: parsed.slice(offset, offset + limitNum),
            pagination: {
                page: pageNum,
                limit: limitNum,
                total: tasks.length,
                totalPages: Math.ceil(tasks.length / limitNum),
            },
        });
    }

    res.json(parsed);
}));

router.get('/tasks/:id', asyncHandler(async (req, res) => {
    const tasks = getTable('tasks');
    const task = tasks.find(t => t.id === req.params.id);
    if (!task) {
        return res.status(404).json({ error: 'Görev bulunamadı.' });
    }
    res.json({
        ...task,
        tags: typeof task.tags === 'string' ? JSON.parse(task.tags || '[]') : (task.tags || [])
    });
}));

router.post('/tasks', validateBody([
    { field: 'title', required: true, type: 'string', min: 1, max: 500 },
    { field: 'column_id', type: 'string' },
    { field: 'points', type: 'number', min: 0 },
    { field: 'priority', type: 'string', enum: ['low', 'medium', 'high'] },
    { field: 'tags', type: 'array' },
]), asyncHandler(async (req, res) => {
    const { id, title, column_id, points, tags, assignee_avatar, priority } = req.body;
    const taskId = id || `TSK-${Date.now()}`;

    const columns = getTable('columns');
    const column = columns.find(c => c.id === (column_id || 'todo'));
    if (!column) {
        return res.status(400).json({ error: `Geçersiz kolon: '${column_id}'` });
    }

    const newTask = {
        id: taskId,
        title,
        column_id: column_id || 'todo',
        points: points || 0,
        tags: JSON.stringify(tags || []),
        assignee_avatar: assignee_avatar || null,
        priority: priority || 'medium',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    };

    getTable('tasks').push(newTask);
    saveData();

    res.status(201).json({
        ...newTask,
        tags: tags || []
    });
}));

router.put('/tasks/:id', validateBody([
    { field: 'title', type: 'string', min: 1, max: 500 },
    { field: 'priority', type: 'string', enum: ['low', 'medium', 'high'] },
    { field: 'points', type: 'number', min: 0 },
    { field: 'progress', type: 'number', min: 0, max: 100 },
]), asyncHandler(async (req, res) => {
    const tasks = getTable('tasks');
    const idx = tasks.findIndex(t => t.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: 'Görev bulunamadı.' });
    }

    const { title, column_id, points, tags, assignee_avatar, comments_count, attachments_count, ai_suggestion, ai_warning, progress, priority } = req.body;

    if (column_id) {
        const columns = getTable('columns');
        if (!columns.find(c => c.id === column_id)) {
            return res.status(400).json({ error: `Geçersiz kolon: '${column_id}'` });
        }
    }

    tasks[idx] = {
        ...tasks[idx],
        title: title !== undefined ? title : tasks[idx].title,
        column_id: column_id !== undefined ? column_id : tasks[idx].column_id,
        points: points !== undefined ? points : tasks[idx].points,
        tags: tags !== undefined ? JSON.stringify(tags) : tasks[idx].tags,
        assignee_avatar: assignee_avatar !== undefined ? assignee_avatar : tasks[idx].assignee_avatar,
        comments_count: comments_count !== undefined ? comments_count : tasks[idx].comments_count,
        attachments_count: attachments_count !== undefined ? attachments_count : tasks[idx].attachments_count,
        ai_suggestion: ai_suggestion !== undefined ? ai_suggestion : tasks[idx].ai_suggestion,
        ai_warning: ai_warning !== undefined ? ai_warning : tasks[idx].ai_warning,
        progress: progress !== undefined ? progress : tasks[idx].progress,
        priority: priority !== undefined ? priority : tasks[idx].priority,
        updated_at: new Date().toISOString()
    };

    saveData();
    res.json({
        ...tasks[idx],
        tags: typeof tasks[idx].tags === 'string' ? JSON.parse(tasks[idx].tags || '[]') : (tasks[idx].tags || [])
    });
}));

router.patch('/tasks/:id/move', validateBody([
    { field: 'column_id', required: true, type: 'string' },
]), asyncHandler(async (req, res) => {
    const { column_id } = req.body;
    const tasks = getTable('tasks');
    const idx = tasks.findIndex(t => t.id === req.params.id);

    if (idx === -1) {
        return res.status(404).json({ error: 'Görev bulunamadı.' });
    }

    const columns = getTable('columns');
    if (!columns.find(c => c.id === column_id)) {
        return res.status(400).json({ error: `Geçersiz kolon: '${column_id}'` });
    }

    tasks[idx].column_id = column_id;
    tasks[idx].updated_at = new Date().toISOString();
    saveData();

    res.json({
        ...tasks[idx],
        tags: typeof tasks[idx].tags === 'string' ? JSON.parse(tasks[idx].tags || '[]') : (tasks[idx].tags || [])
    });
}));

router.delete('/tasks/:id', asyncHandler(async (req, res) => {
    const tasks = getTable('tasks');
    const idx = tasks.findIndex(t => t.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: 'Görev bulunamadı.' });
    }
    tasks.splice(idx, 1);
    saveData();
    res.json({ success: true, message: 'Görev silindi.' });
}));

// ─── Batch Operations ──────────────────────────────────────────
// POST /api/tasks/batch
router.post('/tasks/batch', validateBody([
    { field: 'action', required: true, type: 'string', enum: ['move', 'delete', 'update_priority'] },
    { field: 'task_ids', required: true, type: 'array', min: 1 },
]), asyncHandler(async (req, res) => {
    const { action, task_ids, column_id, priority } = req.body;
    const tasks = getTable('tasks');
    const results = { success: 0, failed: 0, errors: [] };

    for (const taskId of task_ids) {
        const idx = tasks.findIndex(t => t.id === taskId);
        if (idx === -1) {
            results.failed++;
            results.errors.push(`Görev '${taskId}' bulunamadı.`);
            continue;
        }

        switch (action) {
            case 'move':
                if (!column_id) {
                    results.failed++;
                    results.errors.push(`'column_id' gerekli.`);
                    continue;
                }
                const columns = getTable('columns');
                if (!columns.find(c => c.id === column_id)) {
                    results.failed++;
                    results.errors.push(`Geçersiz kolon: '${column_id}'`);
                    continue;
                }
                tasks[idx].column_id = column_id;
                tasks[idx].updated_at = new Date().toISOString();
                results.success++;
                break;

            case 'delete':
                tasks.splice(idx, 1);
                results.success++;
                break;

            case 'update_priority':
                if (!priority || !['low', 'medium', 'high'].includes(priority)) {
                    results.failed++;
                    results.errors.push(`Geçersiz öncelik: '${priority}'`);
                    continue;
                }
                tasks[idx].priority = priority;
                tasks[idx].updated_at = new Date().toISOString();
                results.success++;
                break;
        }
    }

    saveData();
    res.json({
        success: true,
        message: `${results.success} görev işlendi, ${results.failed} hata.`,
        ...results,
    });
}));

export default router;

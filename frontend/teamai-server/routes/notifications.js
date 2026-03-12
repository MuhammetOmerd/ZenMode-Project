import { Router } from 'express';
import { getTable, getNextId, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateBody } from '../middleware/validation.js';

const router = Router();

// ─── Dynamic notification generator ───────────────────────────
function generateDynamicNotifications() {
    const tasks = getTable('tasks');
    const generated = [];

    // Check for high priority tasks not done
    const highPriTasks = tasks.filter(t => t.priority === 'high' && t.column_id !== 'done');
    if (highPriTasks.length > 2) {
        generated.push({
            id: `dyn-highpri-${Date.now()}`,
            message: `${highPriTasks.length} adet yüksek öncelikli görev bekliyor. Acil müdahale gerekebilir.`,
            type: 'warning',
            is_read: 0,
            is_dynamic: true,
            created_at: new Date().toISOString(),
        });
    }

    // Check for tasks stuck in review
    const reviewTasks = tasks.filter(t => t.column_id === 'review');
    if (reviewTasks.length > 1) {
        generated.push({
            id: `dyn-review-${Date.now()}`,
            message: `${reviewTasks.length} görev inceleme aşamasında bekliyor. İnceleme ekibini bilgilendirin.`,
            type: 'info',
            is_read: 0,
            is_dynamic: true,
            created_at: new Date().toISOString(),
        });
    }

    // Completion milestone
    const total = tasks.length;
    const done = tasks.filter(t => t.column_id === 'done').length;
    const rate = total > 0 ? Math.round((done / total) * 100) : 0;
    if (rate >= 50 && rate < 100) {
        generated.push({
            id: `dyn-milestone-${Date.now()}`,
            message: `Harika! Görevlerin %${rate}'i tamamlandı. Hedefe yaklaşıyorsunuz! 🎉`,
            type: 'success',
            is_read: 0,
            is_dynamic: true,
            created_at: new Date().toISOString(),
        });
    }

    return generated;
}

router.get('/', asyncHandler(async (req, res) => {
    const { include_dynamic } = req.query;
    let notifications = getTable('notifications');

    // Merge dynamic notifications if requested
    if (include_dynamic === 'true' || include_dynamic === '1') {
        const dynamic = generateDynamicNotifications();
        notifications = [...notifications, ...dynamic];
    }

    res.json([...notifications].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)));
}));

router.get('/unread-count', asyncHandler(async (_req, res) => {
    const notifications = getTable('notifications');
    const count = notifications.filter(n => n.is_read === 0).length;
    res.json({ count });
}));

router.post('/', validateBody([
    { field: 'message', required: true, type: 'string', min: 1, max: 1000 },
    { field: 'type', type: 'string', enum: ['info', 'warning', 'error', 'success', 'alert'] },
]), asyncHandler(async (req, res) => {
    const { message, type } = req.body;
    const notifications = getTable('notifications');

    const newNotification = {
        id: getNextId('notifications'),
        message,
        type: type || 'info',
        is_read: 0,
        created_at: new Date().toISOString()
    };

    notifications.push(newNotification);
    saveData();
    res.status(201).json(newNotification);
}));

router.patch('/:id/read', asyncHandler(async (req, res) => {
    const notifications = getTable('notifications');
    const idx = notifications.findIndex(n => n.id === parseInt(req.params.id) || n.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: 'Bildirim bulunamadı.' });
    }
    notifications[idx].is_read = 1;
    saveData();
    res.json({ success: true, message: 'Bildirim okundu olarak işaretlendi.' });
}));

router.patch('/read-all', asyncHandler(async (_req, res) => {
    const notifications = getTable('notifications');
    let changes = 0;
    notifications.forEach(n => {
        if (n.is_read === 0) {
            n.is_read = 1;
            changes++;
        }
    });
    if (changes > 0) saveData();
    res.json({ success: true, message: `${changes} bildirim okundu olarak işaretlendi.` });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
    const notifications = getTable('notifications');
    const idx = notifications.findIndex(n => n.id === parseInt(req.params.id) || n.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: 'Bildirim bulunamadı.' });
    }
    notifications.splice(idx, 1);
    saveData();
    res.json({ success: true, message: 'Bildirim silindi.' });
}));

router.delete('/read', asyncHandler(async (_req, res) => {
    const notifications = getTable('notifications');
    const originalLength = notifications.length;

    // Remove all read items
    const unread = notifications.filter(n => n.is_read !== 1);
    const changes = originalLength - unread.length;

    // Clear array and replace contents to maintain reference
    notifications.length = 0;
    notifications.push(...unread);

    if (changes > 0) saveData();
    res.json({ success: true, message: `${changes} okunmuş bildirim silindi.` });
}));

export default router;

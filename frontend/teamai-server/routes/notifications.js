import { Router } from 'express';
import { getTable, getNextId, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateBody } from '../middleware/validation.js';

const router = Router();

router.get('/', asyncHandler(async (_req, res) => {
    const notifications = getTable('notifications');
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

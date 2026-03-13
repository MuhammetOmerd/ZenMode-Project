import { Router } from 'express';
import { getTable, getNextId, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateBody } from '../middleware/validation.js';

const router = Router();

router.get('/', asyncHandler(async (_req, res) => {
    res.json(getTable('users'));
}));

router.get('/:id', asyncHandler(async (req, res) => {
    const users = getTable('users');
    const user = users.find(u => u.id === parseInt(req.params.id) || u.id === req.params.id);
    if (!user) {
        return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    }
    res.json(user);
}));

router.post('/', validateBody([
    { field: 'name', required: true, type: 'string', min: 1, max: 100 },
    { field: 'role', type: 'string', max: 100 },
    { field: 'workload', type: 'number', min: 0, max: 100 },
]), asyncHandler(async (req, res) => {
    const { name, avatar_url, role, workload, workload_status, workload_color } = req.body;
    const users = getTable('users');

    const newUser = {
        id: getNextId('users'),
        name,
        avatar_url: avatar_url || null,
        role: role || null,
        workload: workload || 0,
        workload_status: workload_status || null,
        workload_color: workload_color || null
    };

    users.push(newUser);
    saveData();
    res.status(201).json(newUser);
}));

router.put('/:id', validateBody([
    { field: 'name', type: 'string', min: 1, max: 100 },
    { field: 'workload', type: 'number', min: 0, max: 100 },
]), asyncHandler(async (req, res) => {
    const users = getTable('users');
    const idx = users.findIndex(u => u.id === parseInt(req.params.id) || u.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    }
    const { name, avatar_url, role, workload, workload_status, workload_color } = req.body;

    users[idx] = {
        ...users[idx],
        name: name !== undefined ? name : users[idx].name,
        avatar_url: avatar_url !== undefined ? avatar_url : users[idx].avatar_url,
        role: role !== undefined ? role : users[idx].role,
        workload: workload !== undefined ? workload : users[idx].workload,
        workload_status: workload_status !== undefined ? workload_status : users[idx].workload_status,
        workload_color: workload_color !== undefined ? workload_color : users[idx].workload_color
    };

    saveData();
    res.json(users[idx]);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
    const users = getTable('users');
    const idx = users.findIndex(u => u.id === parseInt(req.params.id) || u.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    }
    users.splice(idx, 1);
    saveData();
    res.json({ success: true, message: 'Kullanıcı silindi.' });
}));

export default router;

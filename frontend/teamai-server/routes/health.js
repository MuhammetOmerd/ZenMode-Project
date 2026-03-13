import { Router } from 'express';
import { getTable, getNextId, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateBody } from '../middleware/validation.js';

const router = Router();

router.get('/stats', asyncHandler(async (_req, res) => {
    res.json(getTable('health_stats'));
}));

router.get('/departments', asyncHandler(async (_req, res) => {
    res.json(getTable('departments').sort((a, b) => (a.position || 0) - (b.position || 0)));
}));

router.get('/roi', asyncHandler(async (_req, res) => {
    res.json(getTable('roi_items'));
}));

router.get('/bottleneck-map', asyncHandler(async (_req, res) => {
    res.json(getTable('bottleneck_map_nodes'));
}));

router.get('/ai-insight', asyncHandler(async (_req, res) => {
    const insights = getTable('ai_insights').filter(i => i.context === 'health');
    const insight = insights.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
    res.json(insight || { description: '' });
}));

router.post('/departments', validateBody([
    { field: 'name', required: true, type: 'string', min: 1, max: 200 },
    { field: 'score', type: 'number', min: 0, max: 100 },
]), asyncHandler(async (req, res) => {
    const { name, score, bar_color } = req.body;
    const departments = getTable('departments');

    const maxPos = Math.max(...departments.map(d => d.position || 0), -1);
    const newDept = {
        id: getNextId('departments'),
        name,
        score: score || 0,
        bar_color: bar_color || 'bg-zinc-900',
        position: maxPos + 1
    };

    departments.push(newDept);
    saveData();
    res.status(201).json(newDept);
}));

router.put('/departments/:id', validateBody([
    { field: 'score', type: 'number', min: 0, max: 100 },
    { field: 'name', type: 'string', min: 1, max: 200 },
]), asyncHandler(async (req, res) => {
    const { name, score, bar_color } = req.body;
    const departments = getTable('departments');
    const idx = departments.findIndex(d => d.id === parseInt(req.params.id) || d.id === req.params.id);

    if (idx === -1) {
        return res.status(404).json({ error: 'Departman bulunamadı.' });
    }

    departments[idx] = {
        ...departments[idx],
        name: name !== undefined ? name : departments[idx].name,
        score: score !== undefined ? score : departments[idx].score,
        bar_color: bar_color !== undefined ? bar_color : departments[idx].bar_color
    };
    saveData();
    res.json(departments[idx]);
}));

router.delete('/departments/:id', asyncHandler(async (req, res) => {
    const departments = getTable('departments');
    const idx = departments.findIndex(d => d.id === parseInt(req.params.id) || d.id === req.params.id);

    if (idx === -1) {
        return res.status(404).json({ error: 'Departman bulunamadı.' });
    }

    departments.splice(idx, 1);
    saveData();
    res.json({ success: true, message: 'Departman silindi.' });
}));

export default router;

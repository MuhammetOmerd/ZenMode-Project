import { Router } from 'express';
import { getTable, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateBody } from '../middleware/validation.js';

const router = Router();

router.get('/nodes', asyncHandler(async (_req, res) => {
    const nodes = getTable('workflow_nodes');
    res.json([...nodes].sort((a, b) => {
        if (a.phase !== b.phase) return (a.phase || 0) - (b.phase || 0);
        return (a.position_x || 0) - (b.position_x || 0);
    }));
}));

router.get('/dependencies', asyncHandler(async (_req, res) => {
    res.json(getTable('workflow_dependencies'));
}));

router.get('/bottlenecks', asyncHandler(async (_req, res) => {
    res.json(getTable('bottlenecks'));
}));

router.get('/stats', asyncHandler(async (_req, res) => {
    res.json(getTable('workflow_stats'));
}));

router.get('/velocity', asyncHandler(async (_req, res) => {
    const velocity = getTable('project_velocity');
    res.json([...velocity].sort((a, b) => (a.position || 0) - (b.position || 0)));
}));

router.get('/ai-insights', asyncHandler(async (_req, res) => {
    const insights = getTable('ai_insights').filter(i => i.context === 'workflow');
    res.json([...insights].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)));
}));

router.get('/ai-suggestions', asyncHandler(async (_req, res) => {
    const suggestions = getTable('ai_suggestions').filter(s => s.context === 'workflow');
    res.json(suggestions);
}));

router.post('/nodes', validateBody([
    { field: 'id', required: true, type: 'string', min: 1, max: 100 },
    { field: 'name', required: true, type: 'string', min: 1, max: 200 },
    { field: 'phase', type: 'number', min: 1 },
    { field: 'status', type: 'string', enum: ['pending', 'in-progress', 'completed', 'blocked'] },
    { field: 'progress', type: 'number', min: 0, max: 100 },
]), asyncHandler(async (req, res) => {
    const { id, name, phase, phase_label, team, progress, status, position_x, position_y, note } = req.body;
    const nodes = getTable('workflow_nodes');

    if (nodes.find(n => n.id === id)) {
        return res.status(409).json({ error: `'${id}' ID'sine sahip node zaten mevcut.` });
    }

    const newNode = {
        id, name,
        phase: phase || 1,
        phase_label: phase_label || null,
        team: team || null,
        progress: progress || 0,
        status: status || 'pending',
        position_x: position_x || 0,
        position_y: position_y || 0,
        note: note || null
    };

    nodes.push(newNode);
    saveData();
    res.status(201).json(newNode);
}));

router.put('/nodes/:id', validateBody([
    { field: 'name', type: 'string', min: 1, max: 200 },
    { field: 'status', type: 'string', enum: ['pending', 'in-progress', 'completed', 'blocked'] },
    { field: 'progress', type: 'number', min: 0, max: 100 },
]), asyncHandler(async (req, res) => {
    const nodes = getTable('workflow_nodes');
    const idx = nodes.findIndex(n => n.id === req.params.id);

    if (idx === -1) {
        return res.status(404).json({ error: 'Workflow node bulunamadı.' });
    }

    const { name, phase, phase_label, team, progress, status, position_x, position_y, note } = req.body;
    nodes[idx] = {
        ...nodes[idx],
        name: name !== undefined ? name : nodes[idx].name,
        phase: phase !== undefined ? phase : nodes[idx].phase,
        phase_label: phase_label !== undefined ? phase_label : nodes[idx].phase_label,
        team: team !== undefined ? team : nodes[idx].team,
        progress: progress !== undefined ? progress : nodes[idx].progress,
        status: status !== undefined ? status : nodes[idx].status,
        position_x: position_x !== undefined ? position_x : nodes[idx].position_x,
        position_y: position_y !== undefined ? position_y : nodes[idx].position_y,
        note: note !== undefined ? note : nodes[idx].note
    };

    saveData();
    res.json(nodes[idx]);
}));

router.delete('/nodes/:id', asyncHandler(async (req, res) => {
    const nodes = getTable('workflow_nodes');
    const idx = nodes.findIndex(n => n.id === req.params.id);

    if (idx === -1) {
        return res.status(404).json({ error: 'Workflow node bulunamadı.' });
    }

    // Delete edges
    const deps = getTable('workflow_dependencies');
    const originalLength = deps.length;
    const remainingDeps = deps.filter(d => d.from_node_id !== req.params.id && d.to_node_id !== req.params.id);
    deps.length = 0;
    deps.push(...remainingDeps);

    nodes.splice(idx, 1);
    saveData();
    res.json({ success: true, message: 'Node ve ilişkili bağımlılıklar silindi.' });
}));

router.post('/dependencies', validateBody([
    { field: 'from_node_id', required: true, type: 'string' },
    { field: 'to_node_id', required: true, type: 'string' },
]), asyncHandler(async (req, res) => {
    const { from_node_id, to_node_id, stroke_color, is_dashed, path_data } = req.body;
    const nodes = getTable('workflow_nodes');
    const deps = getTable('workflow_dependencies');

    if (!nodes.find(n => n.id === from_node_id)) return res.status(400).json({ error: `Kaynak node bulunamadı: '${from_node_id}'` });
    if (!nodes.find(n => n.id === to_node_id)) return res.status(400).json({ error: `Hedef node bulunamadı: '${to_node_id}'` });

    if (deps.find(d => d.from_node_id === from_node_id && d.to_node_id === to_node_id)) {
        return res.status(409).json({ error: 'Bu bağımlılık zaten mevcut.' });
    }

    let maxId = 0;
    deps.forEach(d => { if (typeof d.id === 'number' && d.id > maxId) maxId = d.id; });

    const newDep = {
        id: maxId + 1,
        from_node_id,
        to_node_id,
        stroke_color: stroke_color || '#3b82f6',
        is_dashed: is_dashed ? 1 : 0,
        path_data: path_data || null
    };

    deps.push(newDep);
    saveData();
    res.status(201).json(newDep);
}));

router.delete('/dependencies/:id', asyncHandler(async (req, res) => {
    const deps = getTable('workflow_dependencies');
    const idx = deps.findIndex(d => d.id === parseInt(req.params.id) || d.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: 'Bağımlılık bulunamadı.' });
    }
    deps.splice(idx, 1);
    saveData();
    res.json({ success: true, message: 'Bağımlılık silindi.' });
}));

export default router;

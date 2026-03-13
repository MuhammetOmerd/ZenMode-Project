import { Router } from 'express';
import { getTable, getNextId, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateBody } from '../middleware/validation.js';

const router = Router();

router.get('/stats', asyncHandler(async (_req, res) => {
    res.json(getTable('risk_stats'));
}));

router.get('/timeline', asyncHandler(async (_req, res) => {
    const timeline = getTable('risk_timeline');
    res.json([...timeline].sort((a, b) => (a.position || 0) - (b.position || 0)));
}));

router.get('/heatmap', asyncHandler(async (_req, res) => {
    const heatmap = getTable('risk_heatmap');
    res.json([...heatmap].sort((a, b) => (a.position || 0) - (b.position || 0)));
}));

router.get('/scenarios', asyncHandler(async (_req, res) => {
    res.json(getTable('risk_scenarios'));
}));

router.get('/suggestions', asyncHandler(async (_req, res) => {
    const suggestions = getTable('ai_suggestions').filter(s => s.context === 'risk');
    res.json(suggestions);
}));

router.post('/scenarios', validateBody([
    { field: 'type', required: true, type: 'string', enum: ['optimistic', 'realistic', 'pessimistic'] },
    { field: 'name', required: true, type: 'string', min: 1, max: 200 },
    { field: 'confidence', type: 'number', min: 0, max: 100 },
]), asyncHandler(async (req, res) => {
    const { type, name, estimated_end, cost_diff, confidence, is_active, dot_color } = req.body;
    const scenarios = getTable('risk_scenarios');

    const newScenario = {
        id: getNextId('risk_scenarios'),
        type, name,
        estimated_end: estimated_end || null,
        cost_diff: cost_diff || null,
        confidence: confidence || 0,
        is_active: is_active ? 1 : 0,
        dot_color: dot_color || 'bg-zinc-400'
    };

    scenarios.push(newScenario);
    saveData();
    res.status(201).json(newScenario);
}));

router.put('/scenarios/:id', validateBody([
    { field: 'confidence', type: 'number', min: 0, max: 100 },
    { field: 'type', type: 'string', enum: ['optimistic', 'realistic', 'pessimistic'] },
]), asyncHandler(async (req, res) => {
    const scenarios = getTable('risk_scenarios');
    const idx = scenarios.findIndex(s => s.id === parseInt(req.params.id) || s.id === req.params.id);

    if (idx === -1) {
        return res.status(404).json({ error: 'Senaryo bulunamadı.' });
    }

    const { type, name, estimated_end, cost_diff, confidence, is_active, dot_color } = req.body;
    scenarios[idx] = {
        ...scenarios[idx],
        type: type !== undefined ? type : scenarios[idx].type,
        name: name !== undefined ? name : scenarios[idx].name,
        estimated_end: estimated_end !== undefined ? estimated_end : scenarios[idx].estimated_end,
        cost_diff: cost_diff !== undefined ? cost_diff : scenarios[idx].cost_diff,
        confidence: confidence !== undefined ? confidence : scenarios[idx].confidence,
        is_active: is_active !== undefined ? is_active : scenarios[idx].is_active,
        dot_color: dot_color !== undefined ? dot_color : scenarios[idx].dot_color
    };

    saveData();
    res.json(scenarios[idx]);
}));

router.delete('/scenarios/:id', asyncHandler(async (req, res) => {
    const scenarios = getTable('risk_scenarios');
    const idx = scenarios.findIndex(s => s.id === parseInt(req.params.id) || s.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: 'Senaryo bulunamadı.' });
    }
    scenarios.splice(idx, 1);
    saveData();
    res.json({ success: true, message: 'Senaryo silindi.' });
}));

router.post('/simulate', asyncHandler(async (_req, res) => {
    const rand = (min, max) => Math.random() * (max - min) + min;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    const stats = getTable('risk_stats');
    const timeline = getTable('risk_timeline');
    const scenarios = getTable('risk_scenarios');
    const heatmap = getTable('risk_heatmap');

    const statChanges = [];
    for (const stat of stats) {
        let newValue = stat.value;
        let numericOld = null;
        let numericNew = null;

        if (stat.key === 'ai_confidence') {
            numericOld = parseFloat(stat.value);
            numericNew = clamp(numericOld + rand(-5, 5), 60, 99.9);
            newValue = numericNew.toFixed(1) + '%';
            const diff = numericNew - numericOld;
            stat.value = newValue;
            stat.trend = (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%';
            stat.trend_up = diff >= 0 ? 1 : 0;
        } else if (stat.key === 'team_velocity') {
            numericOld = parseInt(stat.value);
            numericNew = clamp(Math.round(numericOld + rand(-10, 10)), 20, 80);
            newValue = String(numericNew);
            const diff = numericNew - numericOld;
            stat.value = newValue;
            stat.trend = diff === 0 ? 'İstikrarlı' : (diff > 0 ? '+' + diff + ' pts' : diff + ' pts');
            stat.trend_up = diff >= 0 ? 1 : 0;
        } else if (stat.key === 'risk_index') {
            const levels = ['Çok Düşük', 'Düşük', 'Orta', 'Yüksek', 'Kritik'];
            const colors = ['Güvenli Bölge', 'Güvenli Bölge', 'Dikkat', 'Risk Alanı', 'Tehlike'];
            const idx = Math.floor(rand(0, levels.length));
            newValue = levels[idx];
            stat.value = newValue;
            stat.trend = colors[idx];
            stat.trend_up = idx <= 2 ? 1 : 0;
        } else if (stat.key === 'project_health') {
            const statuses = ['Kritik', 'Düşük', 'Orta', 'İyi', 'Optimum'];
            const trends = ['Acil müdahale', 'İyileştirme gerekli', 'Stabil', 'Darboğaz yok', 'Darboğaz yok'];
            const idx = Math.floor(rand(0, statuses.length));
            newValue = statuses[idx];
            stat.value = newValue;
            stat.trend = trends[idx];
            stat.trend_up = idx >= 2 ? 1 : 0;
        }

        statChanges.push({
            key: stat.key,
            title: stat.title,
            oldValue: stat.value, // stat was updated above
            newValue,
        });
    }

    const timelineChanges = [];
    for (const item of timeline) {
        const oldVal = item.value;
        const newVal = clamp(Math.round(oldVal + rand(-20, 20)), 10, 100);
        item.value = newVal;
        timelineChanges.push({ label: item.label, oldValue: oldVal, newValue: newVal });
    }

    for (const cell of heatmap) {
        const newVal = parseFloat(rand(0, 5).toFixed(1));
        let colorClass;
        if (newVal < 1.0) colorClass = 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400';
        else if (newVal < 2.0) colorClass = 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300';
        else if (newVal < 3.0) colorClass = 'bg-amber-500/10 border border-amber-500/20 text-amber-400';
        else if (newVal < 3.5) colorClass = 'bg-amber-500/20 border border-amber-500/30 text-amber-300';
        else if (newVal < 4.0) colorClass = 'bg-amber-500/30 border border-amber-500/40 text-amber-200';
        else colorClass = 'bg-red-500/10 border border-red-500/20 text-red-500';
        cell.value = newVal;
        cell.color_class = colorClass;
    }

    const scenarioChanges = [];
    for (const sc of scenarios) {
        const oldConf = sc.confidence;
        const newConf = clamp(Math.round(oldConf + rand(-15, 15)), 5, 99);
        sc.confidence = newConf;
        scenarioChanges.push({ name: sc.name, type: sc.type, oldConfidence: oldConf, newConfidence: newConf });
    }

    const riskStat = stats.find(s => s.key === 'risk_index');

    const result = {
        timestamp: new Date().toISOString(),
        riskLevel: riskStat?.value || 'Bilinmiyor',
        statChanges,
        timelineChanges,
        scenarioChanges,
        summary: `Simülasyon başarıyla tamamlandı. ${statChanges.length} metrik güncellendi, ${scenarioChanges.length} senaryo yeniden hesaplandı.`,
    };

    saveData();
    res.json(result);
}));

export default router;

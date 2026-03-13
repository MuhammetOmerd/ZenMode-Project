import { Router } from 'express';
import { dbData, getTable, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

// In-memory activity log (also persisted in data.json)
function ensureActivityLog() {
    if (!dbData.activity_log) dbData.activity_log = [];
    return dbData.activity_log;
}

// ─── Get activity log ──────────────────────────────────────────
// GET /api/activity?limit=20&offset=0&type=task|workflow|system
router.get('/', asyncHandler(async (req, res) => {
    const { limit = 20, offset = 0, type } = req.query;
    let logs = ensureActivityLog();

    if (type) {
        logs = logs.filter(l => l.type === type);
    }

    // Sort by timestamp descending (newest first)
    const sorted = [...logs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));
    const offsetNum = Math.max(0, parseInt(offset) || 0);

    res.json({
        data: sorted.slice(offsetNum, offsetNum + limitNum),
        total: sorted.length,
        limit: limitNum,
        offset: offsetNum,
    });
}));

// ─── Log an activity ───────────────────────────────────────────
// POST /api/activity
router.post('/', asyncHandler(async (req, res) => {
    const { action, type = 'system', entity_id, entity_name, details } = req.body;

    if (!action) {
        return res.status(400).json({ error: "'action' alanı zorunludur." });
    }

    const log = ensureActivityLog();
    const entry = {
        id: `act-${Date.now()}`,
        action,
        type,
        entity_id: entity_id || null,
        entity_name: entity_name || null,
        details: details || null,
        timestamp: new Date().toISOString(),
        user: 'Hamza Yılmaz', // Mock user
    };

    log.push(entry);

    // Keep max 200 entries
    if (log.length > 200) {
        log.splice(0, log.length - 200);
    }

    saveData();
    res.status(201).json(entry);
}));

// ─── Clear activity log ────────────────────────────────────────
router.delete('/', asyncHandler(async (_req, res) => {
    const log = ensureActivityLog();
    log.length = 0;
    saveData();
    res.json({ success: true, message: 'Aktivite geçmişi temizlendi.' });
}));

export default router;

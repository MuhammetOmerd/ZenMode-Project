import { Router } from 'express';
import { getTable, saveData } from '../data.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateBody } from '../middleware/validation.js';

const router = Router();

router.post('/chat', validateBody([
    { field: 'message', required: true, type: 'string', min: 1, max: 5000 },
]), asyncHandler(async (req, res) => {
    // Return a mocked static message instead of using Gemini API
    const responseText = "Yapay zeka asistanı şu anda proje geliştirme aşaması nedeniyle devre dışı bırakılmıştır. Ancak tüm verileriniz ve sistem akışınız stabil şekilde ilerlemektedir.";
    res.json({ response: responseText });
}));

router.post('/analyze', validateBody([
    { field: 'type', type: 'string', enum: ['risk', 'workflow', 'health', 'workload', 'general'] },
]), asyncHandler(async (req, res) => {
    const { type } = req.body;

    // Instead of doing real AI analytics, return cached DB insights or mock insights
    const insightsTable = getTable('ai_insights');
    const insightsList = insightsTable.filter(i => i.context === (type || 'workflow'))
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
        .slice(0, 3);

    const insights = insightsList.length > 0 ? insightsList : [
        { title: "Verimlilik Optimi", description: "Ekip hızı son iki haftada %15 artış gösterdi." },
        { title: "Risk Analizi", description: "Mevcut darboğazlar kontrol altında, ek bir risk öngörülmüyor." },
        { title: "İş Yükü Dağılımı", description: "Kapasite kullanımı optimal seviyede." }
    ];

    res.json({ source: 'mock', insights });
}));

export default router;

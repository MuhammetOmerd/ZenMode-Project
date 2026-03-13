/**
 * Middleware factory that validates req.body fields against given rules.
 *
 * @example
 * router.post('/tasks', validateBody([
 *   { field: 'title', required: true, type: 'string', min: 1, max: 200 },
 *   { field: 'priority', type: 'string', enum: ['low', 'medium', 'high'] },
 *   { field: 'points', type: 'number', min: 0 },
 * ]), handler);
 */
export function validateBody(rules) {
    return (req, res, next) => {
        const errors = [];

        for (const rule of rules) {
            const value = req.body[rule.field];

            // Required check
            if (rule.required && (value === undefined || value === null || value === '')) {
                errors.push(`'${rule.field}' alanı zorunludur.`);
                continue;
            }

            // Skip further checks if value is not provided and not required
            if (value === undefined || value === null) {
                continue;
            }

            // Type check
            if (rule.type) {
                if (rule.type === 'array') {
                    if (!Array.isArray(value)) {
                        errors.push(`'${rule.field}' alanı bir dizi olmalıdır.`);
                        continue;
                    }
                } else if (typeof value !== rule.type) {
                    errors.push(`'${rule.field}' alanı '${rule.type}' tipinde olmalıdır.`);
                    continue;
                }
            }

            // Enum check
            if (rule.enum && !rule.enum.includes(value)) {
                errors.push(`'${rule.field}' değeri şunlardan biri olmalıdır: ${rule.enum.join(', ')}`);
            }

            // Min/Max for numbers
            if (rule.type === 'number' && typeof value === 'number') {
                if (rule.min !== undefined && value < rule.min) {
                    errors.push(`'${rule.field}' değeri en az ${rule.min} olmalıdır.`);
                }
                if (rule.max !== undefined && value > rule.max) {
                    errors.push(`'${rule.field}' değeri en fazla ${rule.max} olmalıdır.`);
                }
            }

            // Min/Max length for strings
            if (rule.type === 'string' && typeof value === 'string') {
                if (rule.min !== undefined && value.length < rule.min) {
                    errors.push(`'${rule.field}' en az ${rule.min} karakter olmalıdır.`);
                }
                if (rule.max !== undefined && value.length > rule.max) {
                    errors.push(`'${rule.field}' en fazla ${rule.max} karakter olmalıdır.`);
                }
            }

            // Min/Max length for arrays
            if (rule.type === 'array' && Array.isArray(value)) {
                if (rule.min !== undefined && value.length < rule.min) {
                    errors.push(`'${rule.field}' en az ${rule.min} eleman içermelidir.`);
                }
                if (rule.max !== undefined && value.length > rule.max) {
                    errors.push(`'${rule.field}' en fazla ${rule.max} eleman içermelidir.`);
                }
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({ error: 'Doğrulama hatası', details: errors });
        }

        next();
    };
}

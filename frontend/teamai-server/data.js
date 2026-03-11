import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataPath = path.join(__dirname, 'data.json');

// In-memory data store initialized from JSON
export const dbData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

// Helper to persist changes if needed, though for a mock backend in-memory is usually fine 
// (Changes reset on server restart, which is fine since the user explicitly said they don't want a database yet)
export function saveData() {
    fs.writeFileSync(dataPath, JSON.stringify(dbData, null, 2));
}

export function getTable(tableName) {
    if (!dbData[tableName]) dbData[tableName] = [];
    return dbData[tableName];
}

// Ensure autoincrement ID for tables that need it
export function getNextId(tableName) {
    const table = getTable(tableName);
    if (table.length === 0) return 1;
    // Assuming 'id' is numeric for tables that use this
    const maxId = Math.max(...table.map(row => typeof row.id === 'number' ? row.id : 0), 0);
    return maxId + 1;
}

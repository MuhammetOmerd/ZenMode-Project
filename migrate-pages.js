const fs = require('fs');
const path = require('path');

const base = 'C:\\Users\\doruk\\OneDrive\\Masaüstü\\Yeni klasör (2)\\ZenMode-Project\\frontend\\src';
const hubPages = path.join(base, 'components\\teamai-hub\\pages');
const zenPages = path.join(base, 'app\\(dashboard)');

// Import replacements
const importReplacements = [
  { from: `'../hooks/useApi'`, to: `'@/components/teamai-hub/hooks/useApi'` },
  { from: `'../hooks/useCanvas'`, to: `'@/components/teamai-hub/hooks/useCanvas'` },
  { from: `'../lib/api'`, to: `'@/components/teamai-hub/lib/api'` },
  { from: `'../components/Toast'`, to: `'@/components/teamai-hub/components/Toast'` },
  { from: `'../components/HealthReportModal'`, to: `'@/components/teamai-hub/components/HealthReportModal'` },
  { from: `'../components/NewMemberModal'`, to: `'@/components/teamai-hub/components/NewMemberModal'` },
  { from: `'../components/NewTaskModal'`, to: `'@/components/teamai-hub/components/NewTaskModal'` },
  { from: `'../components/TaskDetailModal'`, to: `'@/components/teamai-hub/components/TaskDetailModal'` },
  // Also handle double-quote variants
  { from: `"../hooks/useApi"`, to: `"@/components/teamai-hub/hooks/useApi"` },
  { from: `"../hooks/useCanvas"`, to: `"@/components/teamai-hub/hooks/useCanvas"` },
  { from: `"../lib/api"`, to: `"@/components/teamai-hub/lib/api"` },
  { from: `"../components/Toast"`, to: `"@/components/teamai-hub/components/Toast"` },
  { from: `"../components/HealthReportModal"`, to: `"@/components/teamai-hub/components/HealthReportModal"` },
  { from: `"../components/NewMemberModal"`, to: `"@/components/teamai-hub/components/NewMemberModal"` },
];

// Color replacements (order matters - most specific first)
const colorReplacements = [
  // Exact hex backgrounds
  { from: /bg-\[#0d1321\]/g, to: 'bg-white' },
  { from: /bg-\[#111827\]/g, to: 'bg-secondary\/50' },
  { from: /bg-\[#0a0f1e\]/g, to: 'bg-slate-50' },
  { from: /bg-\[#1e293b\]/g, to: 'bg-slate-100' },
  { from: /bg-\[#0d1117\]/g, to: 'bg-white' },
  { from: /bg-\[#161b22\]/g, to: 'bg-secondary\/50' },
  // Borders
  { from: /border-slate-700\/50/g, to: 'border-border' },
  { from: /border-slate-700\/40/g, to: 'border-slate-200' },
  { from: /border-slate-700\/30/g, to: 'border-slate-200' },
  { from: /border-slate-700\/20/g, to: 'border-slate-100' },
  { from: /border-slate-700/g, to: 'border-slate-200' },
  { from: /border-slate-600\/50/g, to: 'border-slate-200' },
  { from: /border-slate-600/g, to: 'border-slate-200' },
  // Backgrounds - opacities first
  { from: /bg-slate-900\/80/g, to: 'bg-white\/80' },
  { from: /bg-slate-900\/50/g, to: 'bg-white\/50' },
  { from: /bg-slate-900/g, to: 'bg-white' },
  { from: /bg-slate-800\/80/g, to: 'bg-slate-100\/80' },
  { from: /bg-slate-800\/50/g, to: 'bg-slate-50' },
  { from: /bg-slate-800\/30/g, to: 'bg-slate-50' },
  { from: /bg-slate-800/g, to: 'bg-slate-100' },
  { from: /bg-slate-700\/50/g, to: 'bg-slate-50' },
  { from: /bg-slate-700\/30/g, to: 'bg-slate-50' },
  { from: /bg-slate-700/g, to: 'bg-slate-100' },
  // Hover backgrounds
  { from: /hover:bg-slate-800\/50/g, to: 'hover:bg-slate-50' },
  { from: /hover:bg-slate-800/g, to: 'hover:bg-slate-100' },
  { from: /hover:bg-slate-700\/50/g, to: 'hover:bg-slate-50' },
  { from: /hover:bg-slate-700/g, to: 'hover:bg-slate-100' },
  // Text colors
  { from: /\btext-slate-50\b/g, to: 'text-slate-900' },
  { from: /\btext-slate-100\b/g, to: 'text-slate-800' },
  { from: /\btext-slate-300\b/g, to: 'text-slate-600' },
  { from: /\btext-slate-400\b/g, to: 'text-slate-500' },
  // Group hover text
  { from: /group-hover:text-slate-50/g, to: 'group-hover:text-slate-900' },
  { from: /group-hover:text-slate-100/g, to: 'group-hover:text-slate-800' },
  // Placeholder colors
  { from: /placeholder-slate-600/g, to: 'placeholder-slate-400' },
  { from: /placeholder:text-slate-600/g, to: 'placeholder:text-slate-400' },
  // Ring colors on dark
  { from: /ring-slate-700/g, to: 'ring-slate-200' },
  // Focus ring on dark
  { from: /focus:ring-slate-700/g, to: 'focus:ring-slate-200' },
  // Divide colors
  { from: /divide-slate-700/g, to: 'divide-slate-200' },
  // Specific hex text
  { from: /text-\[#e2e8f0\]/g, to: 'text-slate-700' },
  { from: /text-\[#94a3b8\]/g, to: 'text-slate-500' },
  // Shadow on dark
  { from: /shadow-black\/50/g, to: 'shadow-slate-200\/50' },
  { from: /shadow-black\/30/g, to: 'shadow-slate-200\/30' },
];

// Function to fix button text: bg-{color}-{n} text-slate-900 → bg-{color}-{n} text-white
function fixButtonText(content) {
  const colorPrefixes = ['blue', 'red', 'emerald', 'violet', 'amber', 'rose', 'indigo', 'cyan', 'orange', 'pink', 'teal', 'purple', 'green'];
  const shades = [400, 500, 600, 700];
  colorPrefixes.forEach(color => {
    shades.forEach(shade => {
      const pattern = new RegExp(`(bg-${color}-${shade}\\s+)text-slate-900`, 'g');
      content = content.replace(pattern, `$1text-white`);
    });
  });
  return content;
}

// Function to fix export name
function fixExportName(content, newName) {
  // Replace "export default function WorkflowIntelligence()" etc with new name
  content = content.replace(
    /export default function \w+\(\)/,
    `export default function ${newName}()`
  );
  return content;
}

// Process a file
function processFile(srcFile, destFile, newExportName) {
  console.log(`\nProcessing: ${path.basename(srcFile)} → ${path.basename(destFile)}`);

  let content = fs.readFileSync(srcFile, 'utf8');

  // Fix imports
  importReplacements.forEach(({ from, to }) => {
    content = content.split(from).join(to);
  });

  // Fix colors
  let colorCount = 0;
  colorReplacements.forEach(({ from, to }) => {
    const before = (content.match(from) || []).length;
    content = content.replace(from, to);
    colorCount += before;
  });

  // Fix button text
  content = fixButtonText(content);

  // Fix export name
  content = fixExportName(content, newExportName);

  // Write to destination
  fs.writeFileSync(destFile, content);
  console.log(`  ✓ Color replacements: ${colorCount}`);
  console.log(`  ✓ Written to: ${destFile}`);
}

// Process all 4 pages
processFile(
  path.join(hubPages, 'WorkflowIntelligence.jsx'),
  path.join(zenPages, 'workflow\\page.tsx'),
  'WorkflowPage'
);

processFile(
  path.join(hubPages, 'RiskDashboard.jsx'),
  path.join(zenPages, 'risks\\page.tsx'),
  'RisksPage'
);

processFile(
  path.join(hubPages, 'HealthMatrix.jsx'),
  path.join(zenPages, 'health-matrix\\page.tsx'),
  'HealthMatrixPage'
);

processFile(
  path.join(hubPages, 'TeamManagement.jsx'),
  path.join(zenPages, 'team\\page.tsx'),
  'TeamPage'
);

console.log('\n✅ All 4 pages migrated successfully!');

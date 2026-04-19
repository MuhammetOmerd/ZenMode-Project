const fs = require('fs');
const path = require('path');

const baseDir = 'C:\\Users\\doruk\\OneDrive\\Masaüstü\\Yeni klasör (2)\\ZenMode-Project\\frontend\\src\\app\\(dashboard)';

const files = [
  'dashboard/page.tsx',
  'health-matrix/page.tsx',
  'risks/page.tsx',
  'settings/page.tsx',
  'tasks/page.tsx',
  'team/page.tsx',
  'workflow/page.tsx',
  'rewards/page.tsx',
];

// Restore text-white on colored button backgrounds
const colorPrefixes = ['blue', 'red', 'emerald', 'violet', 'amber', 'rose', 'indigo', 'cyan', 'orange', 'pink', 'teal', 'purple', 'green', 'yellow'];
const shades = [400, 500, 600, 700, 800];

let total = 0;
files.forEach(f => {
  const fullPath = path.join(baseDir, f);
  if (!fs.existsSync(fullPath)) { console.log('SKIP:', f); return; }
  let content = fs.readFileSync(fullPath, 'utf8');
  let count = 0;

  colorPrefixes.forEach(color => {
    shades.forEach(shade => {
      // Pattern: bg-{color}-{shade} text-slate-900 (with possible text-sm/font-medium etc between)
      // Most common pattern: bg-blue-600 text-slate-900
      const pattern = new RegExp(`(bg-${color}-${shade}\\s+)text-slate-900`, 'g');
      const before = (content.match(pattern) || []).length;
      content = content.replace(pattern, `$1text-white`);
      count += before;

      // Also: text-slate-900 bg-{color}-{shade}
      const pattern2 = new RegExp(`text-slate-900(\\s+bg-${color}-${shade})`, 'g');
      const before2 = (content.match(pattern2) || []).length;
      content = content.replace(pattern2, `text-white$1`);
      count += before2;
    });
  });

  fs.writeFileSync(fullPath, content);
  total += count;
  if (count > 0) console.log(f + ': ' + count + ' fixes');
});

console.log('\nTotal button color fixes:', total);

const fs = require('fs');
const path = require('path');

const offenders = [];

function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '__tests__', 'scripts'].includes(entry.name)) continue;
      scan(full);
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) {
      if (full.endsWith(path.join('src','config','origin.ts'))) continue;
      const t = fs.readFileSync(full, 'utf8');
      if (/(localhost:3000|127\.0\.0\.1:3000)/.test(t)) offenders.push(full);
    }
  }
}

scan(path.join(__dirname, '..', 'frontend'));
scan(path.join(__dirname, '..', 'backend', 'src'));

if (offenders.length) {
  console.error('❌ Localhost references found:', offenders);
  process.exit(1);
}

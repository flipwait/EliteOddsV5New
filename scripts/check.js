'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
let count = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && full.endsWith('.js')) {
      new vm.Script(fs.readFileSync(full, 'utf8'), { filename: full });
      count++;
    }
  }
}
walk(root);
process.stdout.write(`Syntax OK: ${count} JavaScript files\\n`);

// Vercel must have one API function entry point so route handlers remain bundled safely.
const apiDir = path.join(root, 'api');
const staleApi = fs.existsSync(apiDir) ? fs.readdirSync(apiDir).filter(name => name.endsWith('.js') && name !== 'index.js') : [];
if (staleApi.length) {
  console.error('Vercel API layout check failed. Remove obsolete standalone API functions from /api: ' + staleApi.join(', '));
  process.exit(1);
}
console.log('Vercel API layout check passed: api/index.js is the sole API function entry point.');

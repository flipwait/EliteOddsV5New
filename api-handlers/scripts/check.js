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

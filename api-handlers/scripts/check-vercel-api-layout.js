'use strict';
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'api');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => x.endsWith('.js')).sort() : [];
const expected = ['index.js'];
const stale = files.filter(x => !expected.includes(x));
if (!files.includes('index.js')) {
  console.error('Vercel API layout check failed: api/index.js is missing.');
  process.exit(1);
}
if (stale.length) {
  console.error('Vercel API layout check failed. Remove obsolete standalone API functions from /api: ' + stale.join(', '));
  process.exit(1);
}
console.log('Vercel API layout check passed: api/index.js is the sole API function entry point.');

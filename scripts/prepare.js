'use strict';
// Copies owner-approved content into the Functions folder (bundled, never public) and creates local settings.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
fs.mkdirSync(path.join(root, 'api', 'content'), { recursive: true });
for (const f of ['puzzles.json', 'dates.json']) fs.copyFileSync(path.join(root, 'content', f), path.join(root, 'api', 'content', f));
const ls = path.join(root, 'api', 'local.settings.json');
if (!fs.existsSync(ls)) fs.copyFileSync(ls + '.example', ls);

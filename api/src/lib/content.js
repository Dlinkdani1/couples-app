'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Content is bundled with the Functions (api/content, copied by scripts/prepare.js); never public.
function load(name) {
  for (const dir of [path.join(__dirname, '..', '..', 'content'), path.join(__dirname, '..', '..', '..', 'content')]) {
    const f = path.join(dir, name);
    if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  }
  throw new Error('content missing: ' + name);
}
let puzzles;
function getPuzzles() { return (puzzles ||= load('puzzles.json')); }
let dates;
function getDates() { return (dates ||= load('dates.json')); }
module.exports = { getPuzzles, getDates };

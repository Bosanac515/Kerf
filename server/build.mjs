// Joins the game's own scoring file and the server code into one file: worker.js
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url); const read = (p) => readFileSync(new URL(p, here), 'utf8');
writeFileSync(new URL('worker.js', here), '// Made by build.mjs from ../js/daily-core.js and src/handler.js. Edit those, then run: node build.mjs\n' + read('../js/daily-core.js') + '\n' + read('src/handler.js'));
console.log('worker.js is up to date');

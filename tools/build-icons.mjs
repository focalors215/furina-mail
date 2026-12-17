// Writes skins/furina/icons/*.svg from the icon set in preview/js/icons.js (single source).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'preview/js/icons.js'), 'utf8');
const body = src.slice(src.indexOf('const P = {'), src.indexOf('};', src.indexOf('const P = {')) + 2);
const P = new Function(body + '; return P;')();
const out = path.join(root, 'skins/furina/icons');
fs.mkdirSync(out, { recursive: true });
for (const [k, v] of Object.entries(P)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${v.replace(/currentColor/g, '#000')}</svg>\n`;
  fs.writeFileSync(path.join(out, k + '.svg'), svg);
}
console.log(Object.keys(P).length + ' icons written');

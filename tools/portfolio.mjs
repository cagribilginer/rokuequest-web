// Copies the finished game into another site, in English: node tools/portfolio.mjs <folder>
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('..', import.meta.url)), to = process.argv[2] && resolve(process.argv[2]);
if (!to || basename(to) !== 'rokuequest') throw new Error('Name a folder called rokuequest');
if (existsSync(to) && !existsSync(join(to, 'src/world.js'))) throw new Error('That folder holds something else');
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
for (const part of ['style.css', 'CREDITS.md', 'src', 'assets']) cpSync(join(from, part), join(to, part), { recursive: true });
cpSync(join(from, 'tools/icon.png'), join(to, 'icon.png'));
const about = 'RokueQuest: a dark pixel-art dungeon game. Find the rune by lantern light, dash, dodge and face the wizard. Plays in the browser.';
const page = readFileSync(join(from, 'index.html'), 'utf8').replace('<html lang="tr">', '<html lang="en">').replace(/<meta name="claude:search"[^>]*>/, `<meta name="description" content="${about}">\n<link rel="icon" href="icon.png">`);
if (!page.includes('lang="en"') || !page.includes(about)) throw new Error('index.html changed, look at it again');
writeFileSync(join(to, 'index.html'), page); console.log('Copied to', to);

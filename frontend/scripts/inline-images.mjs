// After `vite build --mode single`: embed every photo from public/characters
// into the HTML so the whole game is ONE file you can open or share.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pub = join(root, 'public');
const htmlPath = join(root, 'dist-single', 'index.html');
const mime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (mime[extname(f).toLowerCase()]) out.push(p);
  }
  return out;
}

const images = {};
for (const file of walk(join(pub, 'characters'))) {
  const key = relative(pub, file).split('\\').join('/');
  images[key] = `data:${mime[extname(file).toLowerCase()]};base64,${readFileSync(file).toString('base64')}`;
}
let html = readFileSync(htmlPath, 'utf8');
const tag = `<script>window.GAME_INLINE_IMAGES=${JSON.stringify(images)};</script>`;
html = html.replace('<head>', `<head>\n${tag}`);
const out = join(root, 'dist-single', 'cse-h-infinite-rush.html');
writeFileSync(out, html);
console.log(`Embedded ${Object.keys(images).length} images → ${out} (${(html.length / 1024 / 1024).toFixed(2)} MB)`);

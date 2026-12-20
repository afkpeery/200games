// Optional standalone build. The hosted version continues to load ES modules directly.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const root = fileURLToPath(new URL('.', import.meta.url));
const font = readFileSync(new URL('../../assets/display.woff2', import.meta.url)).toString('base64');
const script = execFileSync(
  'esbuild',
  ['game.js', '--bundle', '--minify', '--legal-comments=inline', '--format=iife'],
  {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
  },
);
const styles =
  read('../return-link.css') +
  '\n' +
  read('arena.css').replace('../../assets/display.woff2', 'data:font/woff2;base64,' + font);
const licenses = [read('../../assets/three-LICENSE.txt'), read('../../assets/barlow-LICENSE.txt')].join('\n');
const html = read('index.html')
  .replace(/<script [^>]*src="..\/..\/sponsor\.mjs"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet" href="..\/return-link\.css"\s*\/?>/, '')
  .replace(/<link rel="stylesheet" href="arena\.css"\s*\/?>/, () => '<style>' + styles + '</style>')
  .replaceAll('href="../', 'href="https://afkpeery.github.io/200games/games/')
  .replace(
    '<script type="module" src="game.js"></script>',
    () => '<script>' + script + '</script>\n<!--\n' + licenses + '\n-->',
  );
if (/<script[^>]+src=|<link rel="stylesheet"|url\(['"]?\.\./.test(html)) throw Error('Unbundled dependency');
writeFileSync(process.argv[2] || 'CHROMA.html', html);

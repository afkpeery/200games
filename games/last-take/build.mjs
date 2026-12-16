import { build, context } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
const standalone = process.argv.includes('--standalone');
const port = Number(process.argv.find((s) => s.startsWith('--serve='))?.split('=')[1]);
const options = {
  entryPoints: ['game.js'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: !port,
  outfile: 'play.js',
  legalComments: 'inline',
  loader: { '.rig': 'dataurl', '.webp': 'dataurl', '.hdr': 'dataurl' },
  write: !standalone,
  plugins: standalone
    ? []
    : [
        {
          name: 'relative-media',
          setup(build) {
            build.onLoad({ filter: /\.(webp|hdr)$/ }, ({ path: file }) => ({
              loader: 'js',
              contents:
                'export default ' + JSON.stringify('./' + path.relative('.', file).split(path.sep).join('/')),
            }));
          },
        },
      ],
};
if (port) {
  const ctx = await context(options);
  await ctx.watch();
  await ctx.serve({ host: '127.0.0.1', port, servedir: '.' });
} else {
  const release = await build(options);
  if (standalone) {
    let html = (await readFile('index.html', 'utf8'))
      .replace(/<script[^>]+src="\.\.\/\.\.\/sponsor.mjs"[^>]*><\/script>/g, '')
      .replace(/<link[^>]+href="\.\.\/return-link.css"[^>]*>/g, '')
      .replace(/<a[^>]+class="catalog-return"[^>]*>[^<]*<\/a>/g, '');
    if (html.includes('href="style.css"')) {
      const font = (await readFile('display.woff2')).toString('base64');
      const styles = (await readFile('style.css', 'utf8')).replace(
        './display.woff2',
        'data:font/woff2;base64,' + font,
      );
      html = html.replace(/<link[^>]+href="style.css"[^>]*>/, () => '<style>' + styles + '</style>');
    }
    const js = release.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    if (!html.includes('src="play.js"')) throw Error('Cannot find release entry');
    html = html.replace(/<nav class="downloads".*?<\/nav>/g, '');
    await writeFile(
      'standalone.html',
      html.replace(
        /<script type="module" src="play.js"><\/script>/,
        () => '<script type="module">' + js + '</script>',
      ),
    );
  }
}

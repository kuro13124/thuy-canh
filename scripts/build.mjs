import {assetPaths,assetMime,studioAssetPaths} from './fresh-assets.mjs';
import { build } from 'esbuild';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const mainTag = /<script\b(?=[^>]*\bsrc\s*=\s*['"]\/src\/(?:main|studio-apartment-app)\.js['"])[^>]*>\s*<\/script\s*>/i;
const studioOnly = process.argv.includes('--studio');

async function encodeAsset(assetPath) {
  const bytes = await readFile(path.join(root, 'public', assetPath));
  const mime = assetMime(assetPath);
  if (!bytes.length) throw new Error(`Tệp rỗng: ${assetPath}`);
  return [assetPath, `data:${mime};base64,${bytes.toString('base64')}`];
}

async function readLicense(name) {
  const license = await readFile(path.join(root, 'node_modules', name, 'LICENSE'), 'utf8');
  return `${name}\n${license}`;
}

const [bundle, assets, licenses] = await Promise.all([
  build({
    absWorkingDir: root,
    entryPoints: {
      ...(!studioOnly&&{aquasave:'src/main.js'}),
      'thuy-canh':'src/studio-apartment-app.js',
    },
    outdir: 'bundles',
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    charset: 'utf8',
    define: { 'import.meta.env.BASE_URL': JSON.stringify('./'), 'process.env.NODE_ENV': JSON.stringify('production') },
    loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' },
    plugins: [{
      name: 'local-public-images',
      setup(build) {
        build.onResolve({ filter: /^\/images\// }, args => ({ path: path.join(root, 'public', args.path) }));
      },
    }],
    minify: true,
    legalComments: 'inline',
    write: false,
  }),
  Promise.all(studioAssetPaths.map(encodeAsset)),
  Promise.all(['three', 'lucide', '@fontsource-variable/dm-sans', '@fontsource-variable/inter'].map(readLicense)),
]);

async function buildEdition(studio) {
  const files=studio?studioAssetPaths:assetPaths;
  const name=studio?'thuy-canh':'aquasave';
  const template=await readFile(path.join(root,studio?'thuy-canh.html':'index.html'),'utf8');
  if (!mainTag.test(template) || !/<\/head\s*>/i.test(template)) {
    throw new Error('Mẫu HTML cần có thẻ head và thẻ script của ứng dụng.');
  }
  const js = bundle.outputFiles.find(file => path.basename(file.path)===`${name}.js`)?.text;
  const css = bundle.outputFiles.find(file => path.basename(file.path)===`${name}.css`)?.text;
  if (!js || !css) throw new Error('Bản dựng cần có cả JavaScript và CSS.');

  function makePage(embedded) {
    const registry=JSON.stringify(embedded);
    const script = `window.AQUASAVE_ASSETS=${registry};\n${js}`.replace(/<\/script/gi, '<\\/script');
    const notices = licenses.join('\n\n').replace(/<\/script/gi, '<\\/script');
    return template
      .replace(/<\/head\s*>/i, () => `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>\n</head>`)
      .replace(mainTag, () => `<script type="text/plain" id="third-party-licenses">${notices}</script>\n<script type="module">${script}</script>`);
  }
  const selectedFiles=new Set(files);
  const html = makePage(Object.fromEntries(assets.filter(([file])=>selectedFiles.has(file))));
  const outputName=studio?'ThuyCanh.html':'AquaSave.html';
  const destination = path.join(root,outputName);
  const temporary = `${destination}.${process.pid}.tmp`;
  try {
    await writeFile(temporary, html);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
  const models=files.filter(file=>file.endsWith('.glb')).length;
  console.log(`${outputName} · ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MiB · ${files.length-models} ảnh · ${models} mô hình 3D`);

  const mobileDir = path.join(root,'mobile',studio?'thuy-canh':'');
  await mkdir(mobileDir, { recursive: true });
  const installHead = `<meta name="aquasave-installable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="${studio?'Thủy Cảnh':'AquaSave'}">
    <link rel="manifest" href="./manifest.webmanifest">
    <link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png">`;
  const mobileHtml = makePage({}).replace(/<\/head\s*>/i, `${installHead}\n</head>`);
  const mobileFiles = ['manifest.webmanifest', 'app-icon-192.png', 'app-icon-512.png', 'apple-touch-icon.png'];
  const hash = createHash('sha256').update(mobileHtml);
  await mkdir(path.join(mobileDir,'fresh/models'),{recursive:true});
  await mkdir(path.join(mobileDir,'fresh/thumbs'),{recursive:true});
  await mkdir(path.join(mobileDir,'fresh/sets'),{recursive:true});
  for (const file of [...mobileFiles,...files]) {
    const brandDir=studio&&mobileFiles.includes(file)?'thuy-canh':'';
    const bytes = await readFile(path.join(root, 'public',brandDir,file));
    hash.update(bytes);
    await writeFile(path.join(mobileDir, file), bytes);
  }
  const worker = await readFile(path.join(root, 'scripts/service-worker.js'), 'utf8');
  const version = hash.update(worker).digest('hex').slice(0, 16);
  await writeFile(path.join(mobileDir, 'game.html'), makePage({}));
  await writeFile(path.join(mobileDir, 'shell.html'), mobileHtml);
  // Existing Wi-Fi launchers serve only index.html and cannot route new asset paths.
  await writeFile(path.join(mobileDir, 'index.html'), html.replace(/<\/head\s*>/i, `${installHead}\n</head>`));
  await writeFile(path.join(mobileDir, 'sw.js'), worker.replace('__AQUASAVE_BUILD__', version).replace('/* asset list */',files.map(p=>JSON.stringify(p)).join(',')));
  console.log(`mobile/ · ứng dụng web cài lên điện thoại · ${version}`);

}
if(!studioOnly)await buildEdition(false);
await buildEdition(true);

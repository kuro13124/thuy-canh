import {assetPaths,assetMime,studioAssetPaths} from './fresh-assets.mjs';
import http from 'node:http';
import https from 'node:https';
import { networkInterfaces } from 'node:os';
import { access, readFile } from 'node:fs/promises';

const folder = new URL('../mobile/', import.meta.url);
const types = {
  'index.html': 'text/html; charset=utf-8',
  'manifest.webmanifest': 'application/manifest+json; charset=utf-8',
  'sw.js': 'text/javascript; charset=utf-8',
  'app-icon-192.png': 'image/png', 'app-icon-512.png': 'image/png', 'apple-touch-icon.png': 'image/png',
};

const aquaFiles=new Set(assetPaths),studioFiles=new Set(studioAssetPaths);

function privateAddress(address = '') {
  const [first, second] = address.replace(/^::ffff:/, '').split('.').map(Number);
  return first === 10 || first === 127 || first === 192 && second === 168 || first === 172 && second >= 16 && second <= 31;
}

async function main() {
  try { await access(new URL('index.html', folder)); }
  catch { throw new Error('Thiếu bản mobile/index.html. Chạy npm run build để tạo bản điện thoại.'); }
  const interfaces = Object.entries(networkInterfaces()).flatMap(([name, entries]) => entries
    .filter(entry => entry.family === 'IPv4' && privateAddress(entry.address))
    .map(entry => ({ ...entry, name })));
  const preferred = interfaces.filter(entry => !entry.internal)
    .sort((a, b) => Number(/wi-?fi|wireless|wlan/i.test(b.name)) - Number(/wi-?fi|wireless|wlan/i.test(a.name)));
  const host = process.env.AQUASAVE_HOST || preferred[0]?.address;
  if (!host || !interfaces.some(entry => entry.address === host)) throw new Error('Hãy kết nối máy tính với Wi-Fi riêng rồi mở lại.');
  const port = Number(process.env.AQUASAVE_PORT || 4280);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Cổng mạng không hợp lệ.');
  const certificate = process.env.AQUASAVE_TLS_CERT, key = process.env.AQUASAVE_TLS_KEY;
  if (Boolean(certificate) !== Boolean(key)) throw new Error('HTTPS cần cả tệp chứng chỉ và khóa riêng.');
  const origin = `${certificate ? 'https' : 'http'}://${host}:${port}/`;

  const respond = async (request, response) => {
    try {
      if (!privateAddress(request.socket.remoteAddress)) { response.writeHead(403).end(); return; }
      if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
      const pathname = new URL(request.url, origin).pathname;
      if(pathname==='/thuy-canh'){response.writeHead(308,{Location:'/thuy-canh/'}).end();return;}
      const studio=pathname.startsWith('/thuy-canh/');
      const file=(studio?pathname.slice('/thuy-canh/'.length):pathname.slice(1))||'index.html';
      const isApk=!studio&&['AquaSave.apk','ThuyCanh.apk'].includes(file);
      const contentType=types[file]??((studio?studioFiles:aquaFiles).has(file)?assetMime(file):null);
      if (!isApk && !contentType) { response.writeHead(404).end(); return; }
      const local=file==='index.html'?'shell.html':file;
      const bytes=await readFile(isApk?new URL('../'+file,folder):new URL((studio?'thuy-canh/':'')+local,folder));
      response.writeHead(200, {
        'Content-Type': isApk ? 'application/vnd.android.package-archive' : contentType,
        ...(isApk ? { 'Content-Disposition': 'attachment; filename="'+file+'"' } : {}),
        'Content-Length': bytes.byteLength, 'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff', 'X-AquaSave': '1',
      });
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch (error) { response.writeHead(error.code === 'ENOENT' ? 404 : 500).end(); }
  };
  const server = certificate ? https.createServer({ cert: await readFile(certificate), key: await readFile(key) }, respond)
    : http.createServer(respond);
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    let active = false;
    try { active = (await fetch(origin, { method: 'HEAD', signal: AbortSignal.timeout(2000) })).headers.get('X-AquaSave') === '1'; } catch {}
    if (!active) throw new Error(`Cổng ${port} đang có ứng dụng khác sử dụng. Chọn cổng qua AQUASAVE_PORT.`);
    console.log(`Máy chủ đang chạy. Mở Thủy Cảnh trên điện thoại cùng Wi-Fi:\n\n  ${origin}thuy-canh/\n  ${origin}ThuyCanh.apk\n\nAquaSave: ${origin}\n`);
    return;
  }
  console.log(`\nAquaSave · Chơi trên điện thoại\n\n  ${origin}\n\nKết nối điện thoại cùng Wi-Fi rồi mở địa chỉ trên.\nGiữ cửa sổ này mở trong lúc chơi. Nhấn Ctrl+C để dừng.\n`);
  console.log(`Thủy Cảnh trên điện thoại: ${origin}thuy-canh/\nThủy Cảnh cho Android: ${origin}ThuyCanh.apk\nAquaSave cho Android: ${origin}AquaSave.apk\n`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });

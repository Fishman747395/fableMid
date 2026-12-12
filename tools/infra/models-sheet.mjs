// A contact sheet of models: each drawn by the game's own three.js in a headless Chrome, with its name, its
// triangles and its size in its own units. For choosing among the free packs (tools/free-assets/) and for looking
// at the game-ready ones (assets/models/infra/).
//   PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/infra/models-sheet.mjs <out.jpg> <folder or .glb>...
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const ROOT = path.resolve(new URL('../..', import.meta.url).pathname), OUT = process.argv[2], PORT = +(process.env.PORT || 8870);
const files = process.argv.slice(3).flatMap(a => (fs.statSync(a).isDirectory() ? fs.readdirSync(a, { recursive: true }).filter(f => String(f).endsWith('.glb')).sort().map(f => path.join(a, String(f))) : [a])).map(f => path.relative(ROOT, path.resolve(f)));
const PAGE = `<!doctype html><body style="margin:0;background:#2a2d33;font:11px sans-serif;color:#ddd"><div id="g" style="display:grid;grid-template-columns:repeat(${process.env.COLS || 8},1fr);gap:2px"></div>
<script type="importmap">{"imports":{"three":"/vendor/three.module.js","three/addons/":"/vendor/addons/"}}</script>
<script type="module">
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const S = ${process.env.TILE || 236}, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(S, S); r.outputColorSpace = THREE.SRGBColorSpace;
const files = ${JSON.stringify(files)}, L = new GLTFLoader(), out = [];
for (const f of files) {
  const d = document.createElement('div'), c = document.createElement('canvas'); c.width = c.height = S; d.append(c); document.getElementById('g').append(d);
  try {
    const g = await L.loadAsync('/' + f.split('/').map(encodeURIComponent).join('/')), sc = new THREE.Scene(); sc.background = new THREE.Color(0x8fa3b5);
    sc.add(g.scene, new THREE.HemisphereLight(0xffffff, 0x556655, 1.6)); const sun = new THREE.DirectionalLight(0xfff0d0, 2.2); sun.position.set(2, 4, 3); sc.add(sun);
    const b = new THREE.Box3().setFromObject(g.scene), s = b.getSize(new THREE.Vector3()), m = b.getCenter(new THREE.Vector3()), R = Math.max(s.x, s.y, s.z) || 1;
    let tris = 0, meshes = 0; const mats = new Set(), tex = new Set();
    g.scene.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; for (const q of [].concat(o.material)) { mats.add(q); if (q.map) tex.add(q.map.image && q.map.image.width + 'x' + q.map.image.height); } } });
    const cam = new THREE.PerspectiveCamera(32, 1, R / 100, R * 20); cam.position.set(m.x + R * 1.25, m.y + R * 0.8, m.z + R * 1.5); cam.lookAt(m);
    const ax = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(m.x, b.min.y, m.z), R * 0.7, 0x2040ff); sc.add(ax); // (blue: +z)
    r.render(sc, cam); c.getContext('2d').drawImage(r.domElement, 0, 0);
    const info = { f, tris: Math.round(tris), meshes, mats: mats.size, tex: [...tex], size: [s.x, s.y, s.z].map(v => +v.toFixed(2)), minY: +b.min.y.toFixed(2) }; out.push(info);
    d.insertAdjacentHTML('beforeend', '<div style="padding:1px 3px;height:38px;overflow:hidden"><b>' + f.split('/').pop().replace('.glb', '') + '</b><br>' + info.tris + ' tris, ' + info.mats + ' mat, ' + info.size.join(' x ') + '</div>');
  } catch (e) { d.insertAdjacentHTML('beforeend', '<div>' + f + ' FAILED ' + e.message + '</div>'); out.push({ f, err: String(e.message) }); }
}
window.done = out;
</script>`;
const TYPES = { '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') return s.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
  const p = path.join(ROOT, u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(fs.readFileSync(p));
}).listen(PORT, '127.0.0.1');
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction(() => window.done, null, { timeout: 600000 });
const info = await page.evaluate(() => window.done);
await page.screenshot({ path: OUT, type: 'jpeg', quality: 88, fullPage: true });
fs.writeFileSync(OUT.replace(/\.jpg$/, '.json'), JSON.stringify(info, null, 1));
for (const i of info) console.log(i.f.split('/').pop(), i.err || `${i.tris} tris, ${i.meshes} meshes, ${i.mats} mats, tex ${i.tex.join(',') || '-'}, size ${i.size.join(' x ')}, minY ${i.minY}`);
await browser.close(); srv.close();

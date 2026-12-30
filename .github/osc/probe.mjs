// what each browser says for the same broken pages, through the built CLI's check()
import { mkdirSync, writeFileSync, cpSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root = process.argv[2], name = process.argv[3];
const { check, formatCheck } = await import(pathToFileURL(resolve(root, "dist/check/index.js")).href);
const map = '<script type="importmap">{"imports":{"three":"./three.module.js"}}</script>';
const scene = (body, extra = "") => `import * as THREE from 'three';
const renderer = new THREE.WebGLRenderer(); renderer.setSize(400, 300); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x101820);
const camera = new THREE.PerspectiveCamera(60, 4/3, 0.1, 100); camera.position.z = 3;
scene.add(new THREE.AmbientLight(0xffffff, 2));
${body}
renderer.setAnimationLoop(() => { renderer.render(scene, camera); ${extra} });`;
const box = "const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial({ color: 0xff8800 })); scene.add(mesh);";
const pages = {
  good: map + `<script type=module>${scene(box)}</script>`,
  bare: `<script type=module>import 'three';</script>`,
  noexport: map + `<script type=module>import { Geometry } from 'three'; new Geometry();</script>`,
  noctor: map + `<script type=module>${scene("new THREE.Geometry();")}</script>`,
  nogeometry: map + `<script type=module>${scene("let g; scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial())); const m = new THREE.Mesh(); m.geometry = undefined; scene.add(m);")}</script>`,
  early: map + `<script type=module>${scene("let model; " + box, "model.rotation.y += 1;")}</script>`,
  earlyset: map + `<script type=module>${scene("let mat; " + box, "mat.needsUpdate = true;")}</script>`,
  html: map + `<script type=module>${scene(box + "new THREE.ObjectLoader().load('./index.html', () => {});")}</script>`,
  file: map + `<script type=module>${scene(box + "new THREE.FileLoader().load('./data.txt', (t) => console.log(t.length)); fetch('./data.txt').then((r) => r.text()); const a = new AbortController(); fetch('./data.txt', { signal: a.signal }).catch(() => {}); a.abort(); const i = new Image(); i.src = './data.txt?x'; i.src = '';")}</script>`,
  missing: map + `<script type=module>${scene(box + "new THREE.TextureLoader().load('./none.png'); fetch('http://127.0.0.1:9/x').catch(() => {});")}</script>`,
  shader: map + `<script type=module>${scene("scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.ShaderMaterial({ fragmentShader: 'void main() { gl_FragColor = vec4( colour, 1.0 ); }' })));")}</script>`,
};
for (const [id, html] of Object.entries(pages)) {
  const dir = resolve("pages", name, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), `<!doctype html><html><body style="margin:0">${html}</body></html>`);
  writeFileSync(join(dir, "data.txt"), "x".repeat(300000));
  for (const f of ["three.module.js", "three.core.js"]) cpSync(join(root, "node_modules/three/build", f), join(dir, f));
  console.log(`\n##### ${name} ${id}`);
  try { console.log(formatCheck(await check({ target: dir, browser: name, wait: 1200 })).split("\n").map((l) => l.slice(0, 420)).join("\n")); }
  catch (e) { console.log("THROWN", e.message); }
}

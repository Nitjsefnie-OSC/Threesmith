// which setup gives headless Firefox a WebGL 2 context on this runner
import { createRequire } from "node:module";
import { resolve } from "node:path";
const pw = createRequire(resolve(process.argv[2], "package.json"))("playwright-core");
const label = process.argv[3];
const page0 = `(() => { const c = document.createElement("canvas"); let why = ""; c.addEventListener("webglcontextcreationerror", (e) => (why = e.statusMessage)); const gl = c.getContext("webgl2"); if (!gl) return "NONE " + why; return "OK " + gl.getParameter(gl.RENDERER); })()`;
const variants = {
  "headless force-enabled": { headless: true, prefs: { "webgl.force-enabled": true } },
  "headless force + in-process": { headless: true, prefs: { "webgl.force-enabled": true, "webgl.out-of-process": false } },
  "headless force + disable-fail-if-major-performance-caveat": { headless: true, prefs: { "webgl.force-enabled": true, "webgl.disable-fail-if-major-performance-caveat": true } },
  "headless force + software env": { headless: true, prefs: { "webgl.force-enabled": true }, env: { LIBGL_ALWAYS_SOFTWARE: "1" } },
  "headless force + egl off": { headless: true, prefs: { "webgl.force-enabled": true }, env: { MOZ_X11_EGL: "0" } },
  "headless no prefs": { headless: true, prefs: {} },
  ...(process.env.DISPLAY ? { "headed force-enabled": { headless: false, prefs: { "webgl.force-enabled": true } }, "headed no prefs": { headless: false, prefs: {} } } : {}),
};
for (const [name, v] of Object.entries(variants)) {
  let r;
  try {
    const b = await pw.firefox.launch({ headless: v.headless, firefoxUserPrefs: v.prefs, env: { ...process.env, ...v.env } });
    const p = await b.newPage();
    r = await p.evaluate(page0);
    await b.close();
  } catch (e) { r = "THROWN " + String(e.message).split("\n")[0]; }
  console.log(`FFGL ${label} | ${name} | ${r}`);
}

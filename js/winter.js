// Winter der Gasse (Runden 109–117). Runde 117 (Florian: „ganz normal, ohne Zusatz in der Adresse“): Der Winter gilt
// vom 1. Dezember bis 31. Januar nach dem Datum des Besuchers, sonst nie; es gibt keine Schalter in der Adresse mehr
// (?winter, ?schnee, ?nebel, ?gruen, ?abend und &nacht sind weg). Im Winter: weiche gebackene Schneedecke samt Deko
// (winter_weich.glb, Runde 110), Schneefall, Schneewetter (Stufe 2 aus Runde 113), Nacht nach der Uhrzeit mit Schalter
// (Runde 115) und gebackenes Nachtlicht (Runde 116).
// Florian (01.12.): Schnee, Sterne und Himmel gehören zur Welt, nicht zur Kamera, wie ein Diorama auf dem Tisch, um das
// man mit dem Handy fährt. Darum: Himmel als Kuppel um die Blockmitte (dreht sich nicht mit), Sterne fest auf ihr,
// Flocken als Teilchen im Raum über dem Diorama, die immer senkrecht fallen.
// Dieselbe Regel steht im kleinen Skript im Kopf von diorama-web-test.html (weißer Ladebildschirm): beide gleich halten.

export function istWinter(d = new Date()) { return d.getMonth() === 11 || d.getMonth() === 0; }   // Dez., Jan.
export function jahreszeit() { return { winter: istWinter() }; }

// Runde 113: Schneewetter (Florian: Stufe 2). himmel/zenit: Anteil, um den Horizont und Zenit zum Grau gehen; hinten:
// Schleier hinter dem Blickpunkt (wächst von 12 m davor bis 45 m dahinter), grund: überall, rand: zum Bildrand.
// Die fröhlichen Farben sollen bleiben, also eher wenig.
export const NEBEL = { himmel: 0.7, zenit: 0.55, hinten: 0.36, grund: 0.06, rand: 0.16 };
export const DUNST = '#DEE7F0';                              // weiß-bläulich
export function winterFarben(THREE) {
  const f = { ...FARBEN.winter }, s = NEBEL;
  const mische = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  return { ...f, horizont: mische(f.horizont, '#D3DDE8', s.himmel), zenit: mische(f.zenit, '#8FA3BA', s.zenit) };
}

// Schleier zum Bildrand: Fläche über dem ganzen Bild im Canvas (so liegt er nur über der Gasse, nie über der Karte
// einer Unterseite, die als HTML darüber liegt), vor den Flocken
export function dunstRand(THREE, staerke) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uFarbe: { value: new THREE.Color(DUNST) }, uStaerke: { value: staerke },
                uAufl: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform vec3 uFarbe; uniform float uStaerke; uniform vec2 uAufl;
      void main() {
        vec2 q = gl_FragCoord.xy / uAufl - 0.5;
        float r = length(q * vec2(1.0, 0.8)) * 2.0;             // 0 Mitte, gut 1 in den Ecken
        float a = uStaerke * (smoothstep(0.45, 1.25, r) + 0.35 * smoothstep(0.15, 0.5, q.y));   // oben (Himmel) etwas mehr
        gl_FragColor = vec4(uFarbe, a);
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false;
  m.renderOrder = 4.5;                                       // nach dem Lichthof (4), vor den Flocken (5)
  return { m, schritt(renderer) { mat.uniforms.uAufl.value.set(renderer.domElement.width, renderer.domElement.height); } };
}

// Farben (sRGB). Horizont = Nebelfarbe: Der Boden geht in der Ferne genau in den unteren Rand der Kuppel über.
export const FARBEN = {
  // Runde 110 (Florian: im Winter hebt sich der Himmel nicht ab, alles weiß): Himmel kräftig blau, Horizont hellblau
  // (vorher #E9EFF5 / #8EC2EA, fast so hell wie der Schnee)
  winter: { boden: '#DCE4EE', horizont: '#A9C8E6', zenit: '#3F86D2' },   // boden: um den Block hinter der Decke
};

// ---------------------------------------------------------------- Himmel als Kuppel
// Große Kugel um die Blockmitte, innen gezeichnet, ganz hinten (xyww). Unterhalb des Horizonts trägt sie die
// Horizontfarbe, so gibt es keine Kante zwischen fernem Boden und Himmel. Sterne (nachts) liegen fest auf der
// Kugel: Zellen in Richtungskoordinaten, je Zelle höchstens ein Stern, ruhig (kein Funkeln).
// Runde 115: n = Nachtfarben (nachtHimmel); uNacht blendet hin, Sterne kommen mit der Nacht (uSterne = Stärke)
export function himmel(THREE, mitte, f, n) {
  const c = h => new THREE.Color(h);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uH: { value: c(f.horizont) }, uZ: { value: c(f.zenit) }, uSterne: { value: 0 },
                uNH: { value: c(n.horizont) }, uNM: { value: c(n.mitte) }, uNZ: { value: c(n.zenit) },
                uNacht: { value: 0 } },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uH, uZ, uNH, uNM, uNZ; uniform float uSterne, uNacht; varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(uH, uZ, pow(smoothstep(0.0, 0.75, h), 0.85));
        if (uNacht > 0.0)
          col = mix(col, mix(mix(uNH, uNM, smoothstep(0.0, 0.22, h)), uNZ, smoothstep(0.12, 0.7, h)), uNacht);
        if (uSterne > 0.0 && h > 0.06) {
          vec3 q = d * 90.0, z = floor(q);
          float s = hash(z + 3.1);
          if (s > 0.93) {
            vec3 m = z + 0.2 + 0.6 * vec3(hash(z + 1.7), hash(z + 5.3), hash(z + 9.1));
            float r = length(q - m), w = fwidth(r);
            float k = (1.0 - smoothstep(0.08 - w, 0.08 + w, r)) * smoothstep(0.06, 0.3, h) * (0.45 + 0.55 * hash(z + 7.7));
            col = mix(col, vec3(1.0, 0.97, 0.9), k * min(uSterne, 1.0));
          }
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
  m.position.copy(mitte);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}
// Nachthimmel im Schneewetter: mit Nebel heller und grauer zum Horizont (Wolken, Licht der Stadt), Zenit bleibt dunkel
export function nachtHimmel(THREE) {
  const s = NEBEL, f = { ...NACHT.himmel };
  const mische = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  return { horizont: mische(f.horizont, '#5B6590', s.himmel * 0.8), mitte: mische(f.mitte, '#46507A', s.himmel * 0.6),
           zenit: mische(f.zenit, '#232B4F', s.zenit * 0.6) };
}

// ---------------------------------------------------------------- Draufsicht-Karte (oberste Fläche je Säule)
// Orthografische Kamera von oben, einmal beim Laden: Tiefe alles Festen (Ebene 3). Die Flocken verschwinden, wo sie
// auf etwas treffen (Runde 117: der Shader-Schnee, der sie auch nutzte, ist raus).
// ohne: Objekte, die in dieser Karte fehlen sollen (die großen Kronen: Dächer darunter bekommen trotzdem Schnee)
export function draufsicht(THREE, renderer, scene, mitte, halb, G, ohne = []) {
  const rt = new THREE.WebGLRenderTarget(G, G, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(G, G) });
  const hoch = 60, nah = 1, fern = 80;
  const cam = new THREE.OrthographicCamera(-halb, halb, halb, -halb, nah, fern);
  cam.position.set(mitte.x, hoch, mitte.z);
  cam.up.set(0, 0, -1);
  cam.lookAt(mitte.x, 0, mitte.z);
  cam.updateMatrixWorld();
  cam.layers.set(3);
  const weiss = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bg = scene.background, klar = new THREE.Color(), alpha = renderer.getClearAlpha();
  renderer.getClearColor(klar);
  scene.background = null;
  scene.overrideMaterial = weiss;
  const sichtbar = ohne.map(o => o.visible);
  ohne.forEach(o => { o.visible = false; });
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  renderer.setClearColor(klar, alpha);
  scene.overrideMaterial = null;
  ohne.forEach((o, i) => { o.visible = sichtbar[i]; });
  scene.background = bg;
  return { tiefe: rt.depthTexture, mat: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
           hoehe: new THREE.Vector2(hoch - nah, fern - nah) };   // Höhe der Fläche = x − Tiefe · y
}

// ---------------------------------------------------------------- Gebackenes Nachtlicht (Runde 116)
// <ziel>_nacht.webp/.json aus 3d/web/diorama.py --nachtlicht: je Ecke (Reihenfolge wie nach dem Entpacken) ein Pixel,
// RGB = Wurzel aus (Nachtlicht / Tageslicht) / max. Je Netz und Primitive prüfen Anzahl und drei Proben der Lage, ob
// die Datei zur GLB passt; sonst bleibt das Netz ohne (nur Tönung). Hängt das Attribut 'nachtlicht' an (8 Bit).
// Runde 117: WebP verlustfrei statt PNG (Bit für Bit gleich, 15 % kleiner); geladen erst, wenn es Nacht wird.
export async function nachtlichtLaden(THREE, gltf, url, wurzel = gltf && gltf.scene) {   // wurzel: wo die Netze jetzt hängen
  const [info, blob] = await Promise.all([
    fetch(url + '_nacht.json').then(r => (r.ok ? r.json() : null)).catch(() => null),
    fetch(url + '_nacht.webp').then(r => (r.ok ? r.blob() : null)).catch(() => null)]);
  if (!info || !blob || !gltf) return null;
  const bild = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const cv = document.createElement('canvas');
  cv.width = bild.width; cv.height = bild.height;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(bild, 0, 0);
  const px = cx.getImageData(0, 0, bild.width, bild.height).data;
  bild.close();
  const je = new Map(info.eintraege.map(e => [e.mesh + '/' + e.prim, e]));
  const stand = { gut: 0, falsch: [] };
  wurzel.traverse(o => {
    if (!o.isMesh) return;
    const a = gltf.parser.associations.get(o);
    const e = a && a.meshes !== undefined && je.get(a.meshes + '/' + (a.primitives || 0));
    if (!e) return;
    const p = o.geometry.attributes.position;
    if (!p || p.count !== e.n || e.probe.some(([i, x, y, z]) =>
      Math.abs(p.getX(i) - x) > 2e-3 || Math.abs(p.getY(i) - y) > 2e-3 || Math.abs(p.getZ(i) - z) > 2e-3)) {
      stand.falsch.push(o.name);
      return;
    }
    const d = new Uint8Array(e.n * 3);
    for (let i = 0, k = e.ab * 4; i < e.n; i++, k += 4) {
      d[i * 3] = px[k]; d[i * 3 + 1] = px[k + 1]; d[i * 3 + 2] = px[k + 2];
    }
    o.geometry.setAttribute('nachtlicht', new THREE.BufferAttribute(d, 3, true));
    stand.gut++;
  });
  if (stand.falsch.length) console.warn('Nachtlicht passt nicht zu', stand.falsch.slice(0, 5), stand.falsch.length);
  return stand;
}

// ---------------------------------------------------------------- Lichthof der Birnen (Runde 110)
// Florian: die Lichterketten in den Bäumen bemerkt man kaum. Jede Birne (Mitte aus dem Export, winter_deko.json
// 'lichter', Blender-Voxel) bekommt einen weichen Hof in ihrer Farbe, additiv, etwas zur Kamera gerückt (sonst
// verdecken ihn Birne und Laub). Glimmt ruhig wie die Birne selbst (75–100 %), nie Flackern; uAn blendet ihn ein.
// Runde 112 (Florian: man soll die Birnen und ihre Farbe sehen): Hof kleiner und schwächer (vorher 0,42 m und 0,55),
// innen steiler abfallend, näher an der Birne
// Runde 115: Weihnachtsfarben (warmweiß, gelb, rot, grün, blau, orange), Reihenfolge wie KETTE in winter.py
// Runde 115: Farben nach Florians Fotos von C9-Ketten (wie XMAS in winter.py)
const BIRNEN = ['#FFD58A', '#FFD23C', '#FF2D3F', '#1ED98B', '#3D9BFF', '#FF7A14'];
// Runde 115: auch für Laternen und Lampen in der Nacht (farben LAMPEN, größer, ruhig ohne Glimmen: ruhig = true)
export const LAMPEN = ['#FFE3B0', '#FFC870', '#FF6A4F'];     // wie lamp, bulb_warm, lantern_red (3d/web/nacht.py)
// Runde 117: folge = [von, bis]: jedes Licht geht bei seinem eigenen Stand von uFolge an (0–1, Zufall je Licht
// zwischen von und bis, weich in 0,08), so gehen die Laternen nacheinander an statt alle zugleich
export function lichthof(THREE, lichter, { groesse = 0.26, staerke = 0.32, farben = BIRNEN, ruhig = false, folge = null } = {}) {
  const n = lichter.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), zuf = new Float32Array(n);
  const c = new THREE.Color();
  lichter.forEach(([x, y, z, f], i) => {
    pos.set([x / 16, z / 16, -y / 16], i * 3);
    c.set(farben[f] || farben[0]);
    col.set([c.r, c.g, c.b], i * 3);
    zuf[i] = ((i * 2654435761) % 1000) / 1000;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aFarbe', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aZufall', new THREE.BufferAttribute(zuf, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uZeit: { value: 0 }, uPixel: { value: 800 }, uAn: { value: 0 }, uGroesse: { value: groesse },
                uStaerke: { value: staerke }, uFolge: { value: 1 } },
    vertexShader: `attribute vec3 aFarbe; attribute float aZufall;
      uniform float uZeit, uPixel, uAn, uGroesse, uFolge; varying vec3 vFarbe; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        mv.xyz += normalize(-mv.xyz) * 0.13;   // Runde 115: ganz vor die Birne (halbe Raumdiagonale 0,11 m), sonst
                                               // schnitt ihre vordere Ecke ein dunkles „V“ aus dem Hof
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uPixel * uGroesse / max(-mv.z, 0.01), 2.0, 64.0);
        vFarbe = aFarbe;
        vA = uAn * (${ruhig ? '1.0' : '0.875 + 0.125 * sin(uZeit * (0.6 + 0.6 * aZufall) + aZufall * 40.0)'});
        ${folge ? `float d = ${folge[0].toFixed(3)} + ${(folge[1] - folge[0]).toFixed(3)} * fract(aZufall * 7.31);
        vA *= smoothstep(d, d + 0.08, uFolge);` : ''}
      }`,
    fragmentShader: `uniform float uStaerke; varying vec3 vFarbe; varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = exp(-r * r * 7.0) * (1.0 - smoothstep(0.6, 1.0, r)) * vA * uStaerke;
        if (a < 0.004) discard;
        // Runde 115 (Florians Fotos): heller Kern wie bei einer milchigen Birne, außen ihre Farbe
        vec3 f = mix(vFarbe, vec3(1.0, 0.94, 0.82), (1.0 - smoothstep(0.0, 0.3, r)) * 0.55);
        gl_FragColor = vec4(f * a, 1.0);
        #include <colorspace_fragment>
      }` });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return { pts, mat,
    schritt(t, an, camera, renderer, f = 1) {
      mat.uniforms.uZeit.value = t;
      mat.uniforms.uAn.value = an;
      mat.uniforms.uFolge.value = f;
      mat.uniforms.uPixel.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    } };
}

// ---------------------------------------------------------------- Nacht (Runde 115, Tönung, vorerst nur im Winter)
// Florians Wahl (02.12.): erst Tönung (diese Runde), gebackenes Nachtlicht später obendrauf; Nacht nach der Uhrzeit des
// Besuchers plus Schalter Sonne/Mond (Wahl gemerkt); Aufbau im Taglicht, danach weich in die Nacht.
// Tönung: alles nicht Leuchtende × ton (Mondlicht, blau), Leuchtendes bleibt voll hell; Himmel, Nebel und Schleier in
// Nachtfarben; Fenster (Vorderseiten aus 3d/web/out/nacht.json) leuchten zum Teil warm; Laternen und Lampen bekommen
// einen Lichthof wie die Birnen, die Birnen einen etwas stärkeren.
export const NACHT = {
  // linear, × Farbe. Plan Runde 112 war 0,30/0,36/0,62: im Test eher blaue Stunde als Nacht; 0,11/0,14/0,31 schon sehr
  // dunkel (Straße 45/51/85 statt 68/74/109 in sRGB), dazwischen
  ton: [0.16, 0.2, 0.4],
  himmel: { horizont: '#46507E', mitte: '#2C3566', zenit: '#0E1533' },   // ohne Nebel
  dunst: '#3A4570',                                         // Schleier des Schneewetters nachts (statt DUNST)
  flocken: '#C9D4EE',                                       // Flocken nachts leicht bläulich, nicht grell
  hof: 1.6,                                                 // Lichthof der Birnen nachts stärker (× staerke)
  fenster: 0.6,                                             // Anteil der Fenster mit Licht
  dauer: 1.5,                                               // Sekunden Überblenden (Tag ↔ Nacht)
  // Runde 117: Lichter gehen nacheinander an (Florian: dass es echt wirkt). Ab halber Dämmerung läuft ein Stand von 0
  // bis 1 in licht s: Laternen (Lichthof) bei 0–0,35, Fenster bei 0,12–0,92 je nach Zufall, das gebackene Licht auf
  // den Fassaden wächst mit. Zum Tag geht es in lichtAus s zurück (zuletzt Angegangenes zuerst aus).
  licht: 4.5, lichtAus: 1.5, laternen: [0.0, 0.35],
};
// Sonnenauf- und -untergang je Monat (Mitte Deutschlands, Ortszeit, Mitte des Monats, gerundet). Nacht ab
// Untergang + 20 min bis Aufgang − 20 min (dann ist es draußen wirklich dunkel).
const SONNE = [[8.2, 16.7], [7.6, 17.6], [6.6, 18.4], [6.5, 20.2], [5.6, 21.0], [5.1, 21.6],
               [5.4, 21.4], [6.2, 20.6], [7.0, 19.5], [7.8, 18.4], [7.7, 16.7], [8.3, 16.3]];
export function nachtNachUhr(d = new Date()) {
  const [auf, unter] = SONNE[d.getMonth()], h = d.getHours() + d.getMinutes() / 60;
  return h >= unter + 1 / 3 || h < auf - 1 / 3;
}
// Wahl des Besuchers (Schalter) bleibt im Browser (localStorage 'gasse-licht': 'tag' | 'nacht'), sonst die Uhrzeit.
// (Runde 117: &nacht=1/0 in der Adresse ist weg; zum Testen __dbg.nacht(1) oder der Schalter.)
const MERK = 'gasse-licht';
export function nachtStart() {
  let w = null;
  try { w = localStorage.getItem(MERK); } catch (e) { /* gesperrt: dann die Uhr */ }
  return w === 'nacht' ? true : w === 'tag' ? false : nachtNachUhr();
}
export function nachtMerken(nacht) {
  try {                                                       // passt die Wahl wieder zur Uhr, nichts merken
    if (nacht === nachtNachUhr()) localStorage.removeItem(MERK); else localStorage.setItem(MERK, nacht ? 'nacht' : 'tag');
  } catch (e) { /* egal */ }
}
export function nachtGemerkt() {
  try { return localStorage.getItem(MERK) !== null; } catch (e) { return false; }
}

// Fensterlicht: je Fensterfläche ein Rechteck knapp davor (1 cm), warm leuchtend; Rückseiten (im Haus) verdeckt die
// Wand. Vorder- und Rückseite eines Fensters entscheiden gemeinsam (gleicher Zufall). Je Teil (Haus, Gondel) ein Netz,
// das am Teil hängt (Gondeln fahren mit). Licht innen warm, zum Rahmen etwas dunkler, Vorhang rosa-warm. uNacht blendet.
const FENSTERFARBE = ['#FFC46E', '#FFAE8E'];                 // Glas, Vorhang
export function fensterLicht(THREE, info, wurzel) {
  const { fenster = [], teile = [] } = info || {};
  // Runde 117 (Florian: Lichter nacheinander, dass es echt wirkt): jedes Fenster (Vorder- und Rückseite gemeinsam) geht
  // bei seinem eigenen Stand von uLicht an (aVerz, weich in 0,06), uNacht blendet alles wie bisher
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNacht: { value: 0 }, uLicht: { value: 1 } },
    vertexShader: `attribute vec3 aFarbe; attribute vec2 aUV; attribute float aVerz;
      uniform float uLicht; varying vec3 vFarbe; varying vec2 vUV; varying float vAn;
      void main() { vFarbe = aFarbe; vUV = aUV; vAn = smoothstep(aVerz, aVerz + 0.06, uLicht);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uNacht; varying vec3 vFarbe; varying vec2 vUV; varying float vAn;
      void main() {
        vec2 r = abs(vUV - 0.5) * 2.0;
        float innen = 1.0 - 0.35 * smoothstep(0.55, 1.0, max(r.x, r.y));   // zum Rahmen dunkler
        float unten = 1.0 + 0.12 * (1.0 - vUV.y);                           // unten etwas wärmer (Licht vom Tisch)
        gl_FragColor = vec4(vFarbe * innen * unten, uNacht * vAn);
        #include <colorspace_fragment>
      }` });
  // Paare finden: gleiche Achse (± gleiche Normale), gleiche Ausdehnung quer, 1 Voxel auseinander
  const schl = f => { const a = f[6] < 2 ? [1, 2] : [0, 2]; return [f[8], f[6] >> 1, f[a[0]], f[a[1]], f[a[0] + 3], f[a[1] + 3]].join(','); };
  const gruppe = new Map();
  fenster.forEach((f, i) => { const k = schl(f); if (!gruppe.has(k)) gruppe.set(k, []); gruppe.get(k).push(i); });
  // Auswahl mit Zufall 115 wie in 3d/web/diorama.py (fenster_an, gebackenes Nachtlicht): hier nichts dazwischen ziehen
  const an = new Array(fenster.length).fill(false), verz = new Float32Array(fenster.length);
  let s = 115;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  [...gruppe.values()].sort((a, b) => a[0] - b[0]).forEach((liste, g) => {
    const ja = r() < NACHT.fenster;
    const v = 0.12 + 0.8 * ((Math.sin(g * 12.9898 + 4.1) * 43758.5453) % 1 + 1) % 1;   // eigener Zufall je Fenster
    liste.forEach(i => { an[i] = ja; verz[i] = v; });
  });
  const netze = [], je = new Map();
  fenster.forEach((f, i) => { if (an[i]) { if (!je.has(f[8])) je.set(f[8], []); je.get(f[8]).push([...f, verz[i]]); } });
  const c = new THREE.Color(), d = 0.01;
  for (const [t, liste] of je) {
    const pos = [], col = [], uv = [], idx = [], vz = [];
    for (const [x0, y0, z0, x1, y1, z1, achse, art, , v] of liste) {
      const n = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]][achse];   // Blender-Achsen
      // Ecken in Blender-Voxeln, dann nach Three (x, z, −y) / 16 und 1 cm vor die Fläche
      const ecken = achse < 2 ? [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]]
                              : [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
      const b = pos.length / 3;
      c.set(FENSTERFARBE[art] || FENSTERFARBE[0]);
      ecken.forEach(([x, y, z], k) => {
        pos.push(x / 16 + n[0] * d, z / 16, -y / 16 - n[1] * d);
        col.push(c.r, c.g, c.b);
        uv.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0);
        vz.push(v);
      });
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aFarbe', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aVerz', new THREE.Float32BufferAttribute(vz, 1));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, mat);
    m.material.side = THREE.DoubleSide;
    m.name = 'Nacht_Fenster_' + teile[t];
    m.renderOrder = 3;
    (wurzel.getObjectByName(teile[t]) || wurzel).attach(m);
    netze.push(m);
  }
  // sichtbar bleibt es immer (am Tag Alpha 0, kostet fast nichts; so übersetzt compileAsync den Shader vorab);
  // Hilfsbilder (Picking, Sonne, Draufsicht) blenden es aus wie die Kuppel (scene.background in der Gasse)
  return { netze, mat, schritt(nacht, licht = 1) { mat.uniforms.uNacht.value = nacht; mat.uniforms.uLicht.value = licht; } };
}

// ---------------------------------------------------------------- Fallender Schnee
// Runde 113 (Florian: Schnee deutlicher und über das ganze Bild, nicht nur im Block; vorn größere, leicht unscharfe
// Flocken, hinten kleine; langsam, schräg): zwei Schichten. Jede Flocke hat ihren festen Ort in der Welt (Florian,
// 01.12.: Schnee gehört zur Welt, nicht zur Kamera) und fällt schräg im Wind; der Würfel, in dem die Flocken liegen,
// steht vor der Kamera und wird jedes Bild nachgeführt, Flocken, die ihn verlassen, kommen auf der anderen Seite wieder
// herein (an seinem Rand weich ausgeblendet, darum springt nichts). Wo die Draufsicht etwas Festes hat, endet die
// Flocke dort (nicht durch Dächer in die Läden). Größe in Metern, im Bild mit dem Abstand kleiner; unter einem Pixel
// wird sie blasser statt kleiner (kein Funkeln).
// „Bewegung reduzieren“: weniger Flocken (40 %), langsamer (40 %).
const SCHICHTEN = {
  hinten: { seite: 110, vor: 58, anzahl: 12000, groesse: [0.075, 0.125], tempo: [0.5, 0.8], alpha: 0.9, weich: 0,
            nah: [2.0, 6.0] },
  vorn: { seite: 14, vor: 8, anzahl: 420, groesse: [0.045, 0.075], tempo: [0.32, 0.5], alpha: 0.7, weich: 1,
          nah: [1.6, 3.6] },
};
const WIND = [0.32, 0.12];                                   // m/s nach Osten (x) und Süden (z): Schnee fällt schräg

export function schneefall(THREE, { karte, handy = false, ruhig = false }) {
  const gruppe = new THREE.Group(), mats = [];
  const langsam = ruhig ? 0.4 : 1;
  let s = 12345;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [name, L] of Object.entries(SCHICHTEN)) {
    const anzahl = Math.round(L.anzahl * (handy ? 0.5 : 1) * (ruhig ? 0.4 : 1));
    const pos = new Float32Array(anzahl * 3), zuf = new Float32Array(anzahl * 2);
    for (let i = 0; i < anzahl; i++) {
      pos.set([r() * L.seite, r() * L.seite, r() * L.seite], i * 3);
      zuf.set([r(), r()], i * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aZufall', new THREE.BufferAttribute(zuf, 2));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uZeit: { value: 0 }, uPixel: { value: 800 }, uSeite: { value: L.seite },
                  uEcke: { value: new THREE.Vector3() }, uGroesse: { value: new THREE.Vector2(...L.groesse) },
                  uTempo: { value: new THREE.Vector2(...L.tempo).multiplyScalar(langsam) },
                  uWind: { value: new THREE.Vector2(...WIND).multiplyScalar(langsam) },
                  uNah: { value: new THREE.Vector2(...L.nah) }, uAlpha: { value: L.alpha }, uWeich: { value: L.weich },
                  uKarte: { value: karte.tiefe }, uKarteMat: { value: karte.mat }, uKarteH: { value: karte.hoehe },
                  uFarbe: { value: new THREE.Color('#ffffff') } },
      vertexShader: `attribute vec2 aZufall;
        uniform float uZeit, uPixel, uSeite, uAlpha; uniform vec3 uEcke; uniform vec2 uGroesse, uTempo, uWind, uNah;
        uniform sampler2D uKarte; uniform mat4 uKarteMat; uniform vec2 uKarteH;
        varying float vA;
        void main() {
          vec3 p = position;
          p.xz += uWind * uZeit * (0.8 + 0.4 * aZufall.y);
          p.y -= uZeit * mix(uTempo.x, uTempo.y, aZufall.x);
          p.x += 0.1 * sin(uZeit * (0.5 + 0.3 * aZufall.y) + aZufall.y * 6.283);
          p.z += 0.1 * cos(uZeit * (0.4 + 0.3 * aZufall.x) + aZufall.x * 6.283);
          p = uEcke + mod(p - uEcke, uSeite);
          vec3 rel = abs((p - uEcke) / uSeite - 0.5);
          float rand = 1.0 - smoothstep(0.36, 0.5, max(max(rel.x, rel.y), rel.z));
          vec4 k = uKarteMat * vec4(p, 1.0); vec2 uv = k.xy / k.w * 0.5 + 0.5;
          float boden = 0.0;
          if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0)
            boden = max(boden, uKarteH.x - texture2D(uKarte, uv).r * uKarteH.y);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float px = uPixel * mix(uGroesse.x, uGroesse.y, aZufall.y) / max(-mv.z, 0.01);
          gl_PointSize = clamp(px, 1.0, 40.0);
          vA = uAlpha * rand * smoothstep(boden, boden + 0.25, p.y) * smoothstep(uNah.x, uNah.y, -mv.z) * min(px, 1.0);
        }`,
      fragmentShader: `uniform vec3 uFarbe; uniform float uWeich; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = mix(1.0 - smoothstep(0.4, 1.0, d), exp(-d * d * 3.0) * (1.0 - smoothstep(0.7, 1.0, d)), uWeich) * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uFarbe, a);
          #include <colorspace_fragment>
        }` });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = name === 'vorn' ? 6 : 5;
    pts.name = 'Flocken_' + name;
    gruppe.add(pts);
    mats.push([mat, L]);
  }
  const vorne = new THREE.Vector3();
  return { pts: gruppe, mats,
    // Runde 118 (Bremse in der Gasse): nur noch den Anteil k zeichnen; die Flocken liegen zufällig verteilt, darum
    // dünnt das gleichmäßig aus
    anteil(k) {
      for (const p of gruppe.children) p.geometry.setDrawRange(0, Math.round(p.geometry.attributes.position.count * k));
    },
    schritt(t, camera, renderer) {
      camera.getWorldDirection(vorne);
      const px = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
      for (const [mat, L] of mats) {
        mat.uniforms.uZeit.value = t;
        mat.uniforms.uPixel.value = px;
        mat.uniforms.uEcke.value.copy(camera.position).addScaledVector(vorne, L.vor).addScalar(-L.seite / 2);
      }
    } };
}

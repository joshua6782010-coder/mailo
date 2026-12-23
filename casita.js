/* =========================================================
   Mailo · casita de jengibre 3D (parte del juego navideño)
   Chica: vive sobre la nieve, gira con el cursor y recibe bolazos.
   Grande: pantalla completa; se gira, se decora con dulces y se entra
   por la puerta. Los dulces se guardan en el navegador de cada quien.
   La carga navidad.js y solo aparece con el juego encendido.
   ========================================================= */
import * as THREE from './js/vendor/three.module.min.js';

const raiz = document.documentElement, CLAVE = 'mailo-casita';
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const azar = (a, b) => a + Math.random() * (b - a);
const suave = t => t * t * (3 - 2 * t);
const AN = 4.6, FO = 4.4, AL = 2.5, PICO = 4.7; // ancho, fondo, muro, cumbrera
const COL = { rojo: '#E5324B', verde: '#2FB573', lima: '#C6FF3D', oro: '#FFC857', rosa: '#FF7EB6', cian: '#22D3EE', violeta: '#8A63FF', blanco: '#FFFFFF' };
const PALETA = [COL.rojo, COL.verde, COL.oro, COL.rosa, COL.cian, COL.violeta];

class Marco extends THREE.Curve { // contorno de tramos rectos
  constructor(pts) { super(); this.pts = pts; this.lar = [0]; for (let i = 1; i < pts.length; i++) this.lar.push(this.lar[i - 1] + pts[i].distanceTo(pts[i - 1])); }
  getPoint(t, o = new THREE.Vector3()) { const d = t * this.lar.at(-1); let i = 1; while (i < this.pts.length - 1 && this.lar[i] < d) i++; const l = this.lar[i] - this.lar[i - 1]; return o.lerpVectors(this.pts[i - 1], this.pts[i], l ? Math.min(1, (d - this.lar[i - 1]) / l) : 1); }
}

function crear() {
  /* ---------- DOM ---------- */
  const mini = document.createElement('button');
  mini.type = 'button'; mini.className = 'cs-mini'; mini.setAttribute('aria-label', 'Abrir la casita de jengibre');
  mini.innerHTML = '<i></i><span>Entra a la casita</span>';
  const lienzo = document.createElement('canvas'); lienzo.setAttribute('aria-hidden', 'true'); mini.prepend(lienzo);
  const dlg = document.createElement('dialog');
  dlg.className = 'cs-dlg'; dlg.setAttribute('aria-label', 'Casita de jengibre');
  const ICONO = {
    gomita: '<path d="M4 18a8 9 0 0 1 16 0z" fill="#E5324B"/><circle cx="9" cy="13" r="1" fill="#fff"/><circle cx="14" cy="11" r="1" fill="#fff"/>',
    menta: '<circle cx="12" cy="12" r="9" fill="#fff"/><path d="M12 12 12 3a9 9 0 0 1 7.8 4.5zM12 12l7.8 4.5A9 9 0 0 1 12 21zM12 12l-7.8 4.5a9 9 0 0 1 0-9z" fill="#E5324B"/>',
    lenteja: '<circle cx="12" cy="12" r="8" fill="#8A63FF"/><ellipse cx="9.5" cy="9" rx="3" ry="2" fill="#fff" opacity=".6"/>',
    baston: '<path d="M9 21V8.5a4 4 0 0 1 8 0V10" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/><path d="M9 21V8.5a4 4 0 0 1 8 0V10" fill="none" stroke="#E5324B" stroke-width="4.4" stroke-dasharray="3 3.4"/>',
    estrella: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" fill="#FFC857"/>',
  };
  const NOMBRE = { gomita: 'Gomita', menta: 'Menta', lenteja: 'Chocolate', baston: 'Bastón', estrella: 'Estrella' };
  dlg.innerHTML = `<div class="cs-escena"></div><p class="cs-globo" aria-hidden="true"></p>
    <div class="cs-arriba"><p class="cs-pista" role="status"></p><button type="button" class="cs-btn" data-a="cerrar">Cerrar</button></div>
    <div class="cs-abajo">
      <div class="cs-dulces" role="group" aria-label="Dulces">${Object.keys(ICONO).map((k, i) => `<button type="button" data-d="${k}" aria-pressed="${!i}" aria-label="${NOMBRE[k]}" title="${NOMBRE[k]}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONO[k]}</svg></button>`).join('')}</div>
      <div class="cs-acc"><button type="button" class="cs-btn" data-a="deshacer">Deshacer</button><button type="button" class="cs-btn" data-a="limpiar">Quitar dulces</button><button type="button" class="cs-btn cs-lima" data-a="puerta">Entrar</button></div>
    </div>`;
  document.body.append(mini, dlg);
  const caja = dlg.querySelector('.cs-escena'), pista = dlg.querySelector('.cs-pista');

  /* ---------- motor ---------- */
  const rd = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  rd.toneMapping = THREE.ACESFilmicToneMapping; rd.toneMappingExposure = 1.05;
  rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
  const esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 90);
  { // reflejos para los dulces: un cuarto con luces, hecho aquí mismo
    const e = new THREE.Scene(); e.background = new THREE.Color('#1c2350');
    const luz = (c, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(5), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    luz('#ffffff', 0, 6, 3, 6, 3); luz('#ffd9a0', -6, 2, 3, 2, 5); luz('#a9c2ff', 6, 3, -1, 3, 5);
    const p = new THREE.PMREMGenerator(rd); esc.environment = p.fromScene(e, .03).texture; esc.environmentIntensity = .5; p.dispose();
  }

  /* ---------- texturas dibujadas ---------- */
  const tex = (w, h, f, rx = 1, ry = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
  };
  const masa = base => (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .55 ? `rgba(70,28,6,${azar(.04, .2)})` : `rgba(255,205,140,${azar(.03, .13)})`; const r = azar(.5, 2.6); g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 7); g.fill(); }
  };
  const tMasa = tex(512, 512, masa('#B4672F'), .4, .4), tMasa1 = tex(256, 256, masa('#BF7236'));
  const tRayas = tex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#D91F3A'; for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(k * w, h); g.lineTo(k * w + w * .5, h); g.lineTo(k * w + w * 1.5, 0); g.lineTo(k * w + w, 0); g.fill(); } });
  const tMenta = tex(256, 256, (g, w) => { const c = w / 2; g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#D91F3A'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(c, c); for (let r = 0; r <= c; r += 4) { const a = i * 1.0472 + r / c * .9; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } for (let r = c; r >= 0; r -= 4) { const a = i * 1.0472 + .52 + r / c * .9; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.fill(); } });
  const tWafle = tex(128, 128, (g, w) => { g.fillStyle = '#D9994F'; g.fillRect(0, 0, w, w); g.fillStyle = '#A9682C'; g.fillRect(12, 12, w - 24, w - 24); g.fillStyle = '#BC7B38'; g.fillRect(24, 24, w - 40, w - 40); }, 9, 9);
  const tHalo = tex(128, 128, (g, w) => { const d = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.4, 'rgba(255,255,255,.45)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, w, w); });

  /* ---------- materiales ---------- */
  const M = {
    masa: new THREE.MeshStandardMaterial({ map: tMasa, bumpMap: tMasa, bumpScale: 1.2, roughness: .92 }),
    masa1: new THREE.MeshStandardMaterial({ map: tMasa1, bumpMap: tMasa1, bumpScale: 1, roughness: .9 }),
    glas: new THREE.MeshStandardMaterial({ color: '#FFFDF8', roughness: .5 }),
    rayas: new THREE.MeshPhysicalMaterial({ map: tRayas, roughness: .25, clearcoat: 1 }),
    choco: new THREE.MeshPhysicalMaterial({ color: '#4A2412', roughness: .45, clearcoat: .5 }),
    vidrio: new THREE.MeshStandardMaterial({ color: '#FFB547', emissive: '#FF9A2E', emissiveIntensity: 1.5, roughness: .3, side: 2 }),
    nieve: new THREE.MeshStandardMaterial({ color: '#E9EFFF', roughness: .95 }),
  };
  const deColor = {}; const lustre = c => deColor[c] ??= new THREE.MeshPhysicalMaterial({ color: c, roughness: .22, clearcoat: 1 });
  const azucar = {}; const goma = c => azucar[c] ??= new THREE.MeshStandardMaterial({ color: c, roughness: .6, emissive: c, emissiveIntensity: .12 });
  const malla = (g, m, x = 0, y = 0, z = 0, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p?.add(o); return o; };
  const cinta = (pts, r, m, p, cerrada = false, seg = 80) => malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, cerrada, 'centripetal'), seg, r, 8, cerrada), m, 0, 0, 0, p);

  /* ---------- dulces (se apoyan en z=0 y miran a +z) ---------- */
  const G = {
    gomita: new THREE.SphereGeometry(.17, 20, 12, 0, 6.2832, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.25),
    menta: new THREE.CylinderGeometry(.2, .2, .09, 28).rotateX(Math.PI / 2).translate(0, 0, .04),
    lenteja: new THREE.SphereGeometry(.15, 20, 14).scale(1, 1, .5).translate(0, 0, .04),
    esfera: new THREE.SphereGeometry(1, 16, 12),
  };
  { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .1 : .22; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } G.estrella = new THREE.ExtrudeGeometry(s, { depth: .05, bevelSize: .025, bevelThickness: .025, bevelSegments: 3 }); }
  const curvaBaston = (h, r) => new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, h * .5, 0), V(0, h, 0), V(r * .3, h + r * .72, 0), V(r, h + r, 0), V(r * 1.7, h + r * .72, 0), V(r * 2, h, 0), V(r * 2, h - r * .4, 0)]);
  G.baston = new THREE.TubeGeometry(curvaBaston(.34, .1), 36, .045, 10).translate(-.1, -.2, .04);
  const mBaston = M.rayas.clone(); mBaston.map = tRayas.clone(); mBaston.map.repeat.set(7, 1);
  const mMenta = new THREE.MeshPhysicalMaterial({ map: tMenta, roughness: .25, clearcoat: 1 });
  const dulce = (tipo, color) => malla(G[tipo], tipo === 'menta' ? mMenta : tipo === 'baston' ? mBaston : tipo === 'gomita' ? goma(color) : tipo === 'estrella' ? lustre(COL.oro) : lustre(color));
  const baston = (h, r, g, p, x, z, giro = 0) => { const m = M.rayas.clone(); m.map = tRayas.clone(); m.map.repeat.set(h * 3.4, 1); const o = malla(new THREE.TubeGeometry(curvaBaston(h, r), 60, g, 12), m, x, 0, z, p); o.rotation.y = giro; return o; };

  /* ================= CASA ================= */
  const casa = new THREE.Group(), pegables = []; esc.add(casa);
  const pent = () => { const s = new THREE.Shape(); return s; };
  const ventana = (cx, cy, w, h) => { const p = new THREE.Path(), a = w / 2, b = h / 2; p.moveTo(cx - a, cy - b); p.lineTo(cx + a, cy - b); p.lineTo(cx + a, cy + b * .4); p.absarc(cx, cy + b * .4, a, 0, Math.PI, false); p.lineTo(cx - a, cy - b); return p; };
  const muro = (s, huecos, mat4) => {
    s.holes = huecos; const m = malla(new THREE.ExtrudeGeometry(s, { depth: .14, bevelSize: .03, bevelThickness: .03, bevelSegments: 3, curveSegments: 20 }), M.masa); m.applyMatrix4(mat4); casa.add(m); pegables.push(m);
    for (const h of huecos) { // vidrio de caramelo y marco de glaseado
      const g = new THREE.Group(); g.applyMatrix4(mat4); casa.add(g);
      const v = malla(new THREE.ShapeGeometry(new THREE.Shape(h.getPoints(16))), M.vidrio, 0, 0, .06, g); v.castShadow = false;
      const p = h.getPoints(14).slice(0, -1).map(q => V(q.x, q.y, .19)); const c = new Marco([...p, p[0]]);
      malla(new THREE.TubeGeometry(c, 90, .055, 8), M.glas, 0, 0, 0, g);
      const b = new THREE.Box3().setFromPoints(p), k = b.getCenter(V(0, 0, 0));
      cinta([V(k.x, b.min.y, .1), V(k.x, k.y, .1), V(k.x, b.max.y, .1)], .028, M.glas, g); cinta([V(b.min.x, k.y, .1), V(k.x, k.y, .1), V(b.max.x, k.y, .1)], .028, M.glas, g);
    }
  };
  { // frente, con el hueco de la puerta en el contorno
    const f = pent(); f.moveTo(-AN / 2, 0); f.lineTo(-.62, 0); f.lineTo(-.62, 1.3); f.absarc(0, 1.3, .62, Math.PI, 0, true); f.lineTo(.62, 0); f.lineTo(AN / 2, 0); f.lineTo(AN / 2, AL); f.lineTo(0, PICO); f.lineTo(-AN / 2, AL); f.lineTo(-AN / 2, 0);
    const atico = new THREE.Path(); atico.absarc(0, 3.3, .36, 0, Math.PI * 2);
    muro(f, [ventana(-1.5, 1.3, .8, .95), ventana(1.5, 1.3, .8, .95), atico], new THREE.Matrix4().makeTranslation(0, 0, FO / 2 - .17));
    const t = pent(); t.moveTo(-AN / 2, 0); t.lineTo(AN / 2, 0); t.lineTo(AN / 2, AL); t.lineTo(0, PICO); t.lineTo(-AN / 2, AL); t.lineTo(-AN / 2, 0);
    muro(t, [], new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -FO / 2 + .17));
    for (const s of [-1, 1]) { const l = pent(), d = FO / 2 - .18; l.moveTo(-d, 0); l.lineTo(d, 0); l.lineTo(d, AL); l.lineTo(-d, AL); l.lineTo(-d, 0); muro(l, [ventana(0, 1.3, 1, 1)], new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * (AN / 2 - .17), 0, 0)); }
  }
  /* techo: tabla de jengibre + glaseado que escurre */
  const ang = Math.atan2(PICO - AL, AN / 2), LT = (AN / 2 + .5) / Math.cos(ang), LZ = FO + 1;
  for (const s of [-1, 1]) {
    const n = V(s * Math.sin(ang), Math.cos(ang), 0), u = V(-s * Math.cos(ang), Math.sin(ang), 0), g = new THREE.Group();
    g.applyMatrix4(new THREE.Matrix4().makeBasis(u.clone().cross(n), u, n).setPosition(V(0, PICO, 0).addScaledVector(u, -LT / 2)));
    pegables.push(malla(new THREE.BoxGeometry(LZ, LT, .16), M.masa1, 0, 0, .09, g));
    const f = new THREE.Shape(), ond = 9, w = LZ / ond; f.moveTo(-LZ / 2 - .04, LT / 2 + .06); f.lineTo(-LZ / 2 - .04, -LT / 2 + .3);
    for (let i = 0; i < ond; i++) { const x = -LZ / 2 - .04 + i * (w + .009), baja = [.42, .2, .55, .3, .48, .22, .38, .56, .28][i]; f.bezierCurveTo(x + w * .1, -LT / 2 + .3 - baja, x + w * .9, -LT / 2 + .3 - baja, x + w, -LT / 2 + .3); }
    f.lineTo(LZ / 2 + .04, LT / 2 + .06);
    pegables.push(malla(new THREE.ExtrudeGeometry(f, { depth: .05, bevelSize: .06, bevelThickness: .06, bevelSegments: 4, curveSegments: 10 }), M.glas, 0, 0, .2, g));
    casa.add(g);
    // gomitas por el borde del frente
    for (let i = 0; i < 7; i++) { const d = dulce('gomita', PALETA[(i + (s > 0 ? 3 : 0)) % 6]); d.position.copy(V(0, PICO, LZ / 2 + .04).addScaledVector(u, -.42 - i * .52).addScaledVector(n, .12)); casa.add(d); }
  }
  for (let i = 0; i < 9; i++) { const d = dulce('gomita', PALETA[i % 6]); d.rotation.x = -Math.PI / 2; d.scale.setScalar(1.15); d.position.set(0, PICO + .3, -LZ / 2 + .35 + i * (LZ - .7) / 8); casa.add(d); }
  /* glaseado en esquinas y zócalo */
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 11; i++) { const b = malla(G.esfera, M.glas, x * (AN / 2 - .02), .1 + i * .235, z * (FO / 2 - .02), casa); b.scale.setScalar(.125 + (i % 2) * .025); }
  /* chimenea */
  const chim = new THREE.Group(); chim.position.set(1.25, 0, -1.1); casa.add(chim);
  pegables.push(malla(new THREE.BoxGeometry(.8, 2.1, .8), M.masa1, 0, 4.4, 0, chim));
  malla(new THREE.BoxGeometry(1, .22, 1), M.glas, 0, 5.5, 0, chim); for (let i = 0; i < 8; i++) { const b = malla(G.esfera, M.glas, Math.cos(i * .785) * .42, 5.42, Math.sin(i * .785) * .42, chim); b.scale.set(.17, .2 + (i % 3) * .06, .17); }
  /* puerta con bisagra */
  const bisagra = new THREE.Group(); bisagra.position.set(-.58, 0, FO / 2 - .1); casa.add(bisagra);
  { const s = new THREE.Shape(); s.moveTo(.02, .03); s.lineTo(1.14, .03); s.lineTo(1.14, 1.3); s.absarc(.58, 1.3, .56, 0, Math.PI, false); s.lineTo(.02, .03);
    const p = malla(new THREE.ExtrudeGeometry(s, { depth: .07, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }), M.choco, 0, 0, 0, bisagra); p.userData.puerta = true;
    for (const [x, y] of [[.32, .45], [.84, .45], [.32, 1.02], [.84, 1.02]]) { const q = malla(new THREE.BoxGeometry(.38, .42, .05), M.choco, x, y, .1, bisagra); q.userData.puerta = true; }
    const pomo = malla(G.esfera, lustre(COL.oro), 1.02, .78, .15, bisagra); pomo.scale.setScalar(.065);
    const cor = malla(new THREE.TorusGeometry(.2, .065, 10, 28), goma('#2FB573'), .58, 1.45, .12, bisagra); cor.userData.puerta = true; for (let i = 0; i < 6; i++) { const b = malla(G.esfera, lustre(COL.rojo), .58 + Math.cos(i * 1.047) * .2, 1.45 + Math.sin(i * 1.047) * .2, .19, bisagra); b.scale.setScalar(.035); } }
  { const p = [V(-.74, 0, 0)]; for (let y = .4; y < 1.3; y += .3) p.push(V(-.74, y, 0)); for (let a = Math.PI; a >= -.01; a -= Math.PI / 10) p.push(V(Math.cos(a) * .74, 1.3 + Math.sin(a) * .74, 0)); for (let y = 1; y > 0; y -= .3) p.push(V(.74, y, 0)); p.push(V(.74, 0, 0));
    const m = M.rayas.clone(); m.map = tRayas.clone(); m.map.repeat.set(16, 1); const o = malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 120, .095, 12), m, 0, 0, FO / 2 + .02, casa); o.castShadow = true; }
  /* humo */
  const humo = Array.from({ length: 9 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tHalo, transparent: true, depthWrite: false, color: '#DCE4FF' })); s.userData.f = i / 9; casa.add(s); return s; });
  /* galleta que saluda */
  const galleta = (e, p) => {
    const g = new THREE.Group(), cuerpo = (r, l, x, y, rot, q = g) => { const m = malla(new THREE.CapsuleGeometry(r, l, 6, 14), M.masa1, x, y, 0, q); m.scale.z = .55; m.rotation.z = rot; return m; };
    const cab = malla(new THREE.SphereGeometry(.34, 24, 16), M.masa1, 0, 1.36, 0, g); cab.scale.z = .5; cuerpo(.26, .3, 0, .82, 0); cuerpo(.14, .32, -.17, .33, -.16); cuerpo(.14, .32, .17, .33, .16); cuerpo(.12, .3, -.4, .9, -1.05);
    const brazo = new THREE.Group(); brazo.position.set(.24, .98, 0); g.add(brazo); cuerpo(.12, .3, .2, .1, -1.05, brazo);
    for (const x of [-.12, .12]) malla(G.esfera, M.choco, x, 1.42, .16, g).scale.setScalar(.042);
    cinta([V(-.15, 1.28, .165), V(-.08, 1.22, .175), V(0, 1.2, .18), V(.08, 1.22, .175), V(.15, 1.28, .165)], .018, M.glas, g, false, 20);
    for (const [y, c] of [[.98, COL.rojo], [.8, COL.verde], [.62, COL.rojo]]) malla(G.esfera, lustre(c), 0, y, .15, g).scale.setScalar(.05);
    cinta([V(-.25, 1.1, .1), V(0, 1.06, .19), V(.25, 1.1, .1)], .05, goma(COL.rojo), g, false, 20);
    g.scale.setScalar(e); g.userData = { brazo, brinca: 0, base: 0 }; g.traverse(o => { o.userData.tocar = g; }); p.add(g); return g;
  };
  const amigo = galleta(.8, casa); amigo.position.set(1.35, 0, FO / 2 + .75); amigo.rotation.y = -.15;
  const personajes = [amigo];

  /* ================= INTERIOR ================= */
  const dentro = new THREE.Group(); casa.add(dentro);
  malla(new THREE.BoxGeometry(AN - .3, .06, FO - .3), new THREE.MeshStandardMaterial({ map: tWafle, roughness: .8 }), 0, .02, 0, dentro);
  { const t = malla(new THREE.CircleGeometry(.95, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tMenta, roughness: 1 }), 0, .065, -.35, dentro); t.castShadow = false; }
  const hogar = new THREE.Group(); hogar.position.set(0, .05, -FO / 2 + .5); dentro.add(hogar);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) malla(new THREE.BoxGeometry(.4, .25, .5), i % 2 ? M.choco : M.masa1, s * .62, .14 + i * .265, 0, hogar);
  malla(new THREE.BoxGeometry(1.66, .26, .5), M.choco, 0, 1.2, 0, hogar); malla(new THREE.BoxGeometry(1.95, .1, .66), M.glas, 0, 1.38, .03, hogar);
  malla(new THREE.BoxGeometry(.85, 1.05, .05), new THREE.MeshStandardMaterial({ color: '#1A0B05', roughness: 1 }), 0, .55, -.22, hogar); malla(new THREE.BoxGeometry(.95, 1.4, .4), M.masa, 0, 2.1, -.05, hogar);
  for (const [x, r] of [[-.12, .3], [.12, -.3]]) { const l = malla(new THREE.CylinderGeometry(.06, .06, .5, 10), M.choco, x, .12, .02, hogar); l.rotation.set(Math.PI / 2 * .1, 0, Math.PI / 2 + r); }
  const llamas = Array.from({ length: 12 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tHalo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.userData.f = i / 12; hogar.add(s); return s; });
  for (const [x, c] of [[-.55, COL.rojo], [0, COL.verde], [.55, COL.rojo]]) { const b = new THREE.Group(); b.position.set(x, 1.12, .34); hogar.add(b); const q = goma(c); malla(new THREE.CapsuleGeometry(.075, .16, 4, 12), q, 0, 0, 0, b); const pie = malla(new THREE.CapsuleGeometry(.07, .1, 4, 12), q, .06, -.12, 0, b); pie.rotation.z = 1.4; malla(new THREE.CylinderGeometry(.095, .095, .08, 14), M.glas, 0, .14, 0, b); }
  { const c = malla(new THREE.TorusGeometry(.3, .09, 12, 36), goma('#2FB573'), 0, 2.05, .2, hogar); for (let i = 0; i < 9; i++) { const b = malla(G.esfera, lustre(i % 2 ? COL.oro : COL.rojo), Math.cos(i * .698) * .3, 2.05 + Math.sin(i * .698) * .3, .29, hogar); b.scale.setScalar(.045); } c.castShadow = false; }
  /* árbol de galleta */
  const arbol = new THREE.Group(); arbol.position.set(-1.45, .05, -1.05); arbol.userData = { brinca: 0, base: .05 }; dentro.add(arbol); personajes.push(arbol);
  const verdes = goma('#1F8F5A'); malla(new THREE.CylinderGeometry(.1, .12, .3, 12), M.choco, 0, .15, 0, arbol);
  const foquitos = [];
  [[.62, .85, .65], [.48, .75, 1.12], [.33, .65, 1.55]].forEach(([r, h, y], k) => {
    malla(new THREE.ConeGeometry(r, h, 22), verdes, 0, y, 0, arbol);
    for (let i = 0; i < 9 - k * 2; i++) { const a = i / (9 - k * 2) * 6.283 + k, R = r * .84, b = malla(G.esfera, new THREE.MeshStandardMaterial({ color: '#15101f', emissive: PALETA[i % 6], emissiveIntensity: 1 }), Math.cos(a) * R, y - h / 2 + .13, Math.sin(a) * R, arbol); b.scale.setScalar(.05); b.castShadow = false; foquitos.push(b); }
  });
  { const e = malla(G.estrella, new THREE.MeshStandardMaterial({ color: COL.oro, emissive: '#FFB020', emissiveIntensity: 1.1 }), 0, 2, -.02, arbol); e.scale.setScalar(.9); }
  arbol.traverse(o => { o.userData.tocar = arbol; });
  for (const [x, z, t, a, b] of [[-.85, -.75, .34, COL.violeta, COL.lima], [-1.25, -.25, .28, COL.rojo, COL.blanco], [-1.75, -.3, .38, COL.cian, COL.oro]]) { // regalos
    const g = new THREE.Group(); g.position.set(x, .05, z); g.rotation.y = azar(-.4, .4); g.userData = { brinca: 0, base: .05, regalo: true };
    malla(new THREE.BoxGeometry(t, t * .8, t), goma(a), 0, t * .4, 0, g); malla(new THREE.BoxGeometry(t * 1.03, t * .82, t * .2), lustre(b), 0, t * .4, 0, g); malla(new THREE.BoxGeometry(t * .2, t * .82, t * 1.03), lustre(b), 0, t * .4, 0, g);
    for (const s of [-1, 1]) { const m = malla(new THREE.TorusGeometry(t * .16, t * .05, 8, 18), lustre(b), s * t * .15, t * .92, 0, g); m.rotation.y = .5 * s; }
    g.traverse(o => { o.userData.tocar = g; }); dentro.add(g); personajes.push(g);
  }
  { // mesa con chocolate caliente
    const m = new THREE.Group(); m.position.set(1.45, .05, -.75); dentro.add(m);
    malla(new THREE.CylinderGeometry(.55, .55, .09, 36), M.masa1, 0, .72, 0, m); malla(new THREE.CylinderGeometry(.09, .12, .7, 14), M.rayas, 0, .35, 0, m);
    malla(new THREE.CylinderGeometry(.13, .11, .24, 24), lustre(COL.rojo), -.15, .89, .12, m); malla(new THREE.CylinderGeometry(.115, .115, .02, 20), M.choco, -.15, 1.005, .12, m); malla(new THREE.TorusGeometry(.07, .02, 8, 18), lustre(COL.rojo), -.29, .89, .12, m);
    for (const [x, z] of [[-.18, .1], [-.11, .15], [-.13, .07]]) malla(new THREE.BoxGeometry(.055, .05, .055), M.glas, x, 1.03, z, m);
    malla(new THREE.CylinderGeometry(.24, .18, .03, 28), M.glas, .2, .79, -.05, m); for (let i = 0; i < 4; i++) { const c = malla(new THREE.CylinderGeometry(.1, .1, .035, 18), M.masa1, .2 + Math.cos(i * 1.57) * .1, .82 + (i === 3) * .035, -.05 + Math.sin(i * 1.57) * .1, m); for (let k = 0; k < 3; k++) malla(G.esfera, M.choco, c.position.x + Math.cos(k * 2) * .05, c.position.y + .02, c.position.z + Math.sin(k * 2) * .05, m).scale.setScalar(.014); }
  }
  const hijo = galleta(.55, dentro); hijo.position.set(.85, .05, -.95); hijo.rotation.y = -.35; hijo.userData.base = .05; personajes.push(hijo);
  { // guirnalda de luces
    const f = t => V(-AN / 2 + .25 + t * (AN - .5), 2.6 - Math.sin((t * 3 % 1) * Math.PI) * .22, -.9); cinta(Array.from({ length: 31 }, (_, i) => f(Math.min(i / 30, .9999))), .012, M.choco, dentro);
    for (let i = 0; i < 16; i++) { const p = f((i + .5) / 16), b = malla(G.esfera, new THREE.MeshStandardMaterial({ color: '#15101f', emissive: PALETA[i % 6], emissiveIntensity: 1 }), p.x, p.y - .07, p.z, dentro); b.scale.set(.045, .065, .045); b.castShadow = false; foquitos.push(b); }
  }

  /* ================= JARDÍN ================= */
  const jardin = new THREE.Group(); esc.add(jardin);
  { const g = new THREE.CircleGeometry(42, 96, 0, 6.2832); const p = new THREE.PlaneGeometry(84, 84, 110, 110).rotateX(-Math.PI / 2), a = p.attributes.position; g.dispose();
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), d = Math.hypot(x, z); a.setY(i, Math.max(0, Math.min(1, (d - 5.5) / 8)) * (1 + Math.sin(x * .33) * .8 + Math.cos(z * .27 + 1) * .9) * .8 + (d > 3.4 ? Math.sin(x * 2.1) * Math.cos(z * 1.9) * .03 : 0)); }
    p.computeVertexNormals(); malla(p, M.nieve, 0, 0, 0, jardin).castShadow = false; }
  for (let i = 0; i < 6; i++) { const c = malla(new THREE.CylinderGeometry(.4, .42, .1, 24), M.masa1, Math.sin(i * .9) * .28, .03, FO / 2 + .55 + i * .92, jardin); for (let k = 0; k < 4; k++) malla(G.esfera, M.choco, c.position.x + Math.cos(k * 1.7 + i) * .22, .085, c.position.z + Math.sin(k * 1.7 + i) * .22, jardin).scale.setScalar(.045); }
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) baston(1, .2, .075, jardin, s * 1.15 + (s > 0 ? 0 : 0), FO / 2 + 1.5 + i * 1.25, s > 0 ? Math.PI : 0);
  for (const [x, z, c] of [[-3.1, 2.4, COL.rosa], [3.3, 1.7, COL.cian], [-3.4, -1.4, COL.violeta], [3.5, -1.8, COL.oro]]) { malla(new THREE.CylinderGeometry(.05, .05, 1.7, 10), M.glas, x, .85, z, jardin); const m = mMenta.clone(); m.color.set(c).lerp(new THREE.Color('#fff'), .35); const q = malla(new THREE.CylinderGeometry(.5, .5, .16, 36).rotateX(Math.PI / 2), m, x, 1.95, z, jardin); q.rotation.y = x > 0 ? -.4 : .4; }
  const pinos = [];
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + .14, d = 11 + (i * 7 % 5) * 2.2, x = Math.sin(a) * d, z = Math.cos(a) * d; const g = new THREE.Group(), e = 1 + (i * 3 % 4) * .28; for (const [r, h, y] of [[1, 1.5, 1.2], [.78, 1.3, 2], [.52, 1.1, 2.75]]) { malla(new THREE.ConeGeometry(r, h, 14), goma('#1B7A55'), 0, y, 0, g); malla(new THREE.ConeGeometry(r * .62, h * .62, 14), M.glas, 0, y + h * .2, 0, g); } malla(new THREE.CylinderGeometry(.15, .18, .8, 8), M.choco, 0, .3, 0, g); g.position.set(x, .35, z); g.scale.setScalar(e); jardin.add(g); pinos.push([g, x / d, z / d]); }
  const NC = innerWidth < 760 ? 500 : 1100, pc = new Float32Array(NC * 3); for (let i = 0; i < NC; i++) pc.set([azar(-14, 14), azar(0, 12), azar(-14, 14)], i * 3);
  const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.BufferAttribute(pc, 3));
  jardin.add(new THREE.Points(gc, new THREE.PointsMaterial({ map: tHalo, size: .13, transparent: true, depthWrite: false, opacity: .85 })));
  { const n = 350, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = azar(0, 6.283), h = azar(.08, 1.2); p.set([Math.cos(a) * Math.cos(h) * 60, Math.sin(h) * 60, Math.sin(a) * Math.cos(h) * 60], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); jardin.add(new THREE.Points(g, new THREE.PointsMaterial({ map: tHalo, size: .55, transparent: true, fog: false, depthWrite: false }))); }

  /* ---------- luces ---------- */
  const cielo = new THREE.HemisphereLight('#AFC3FF', '#5A3A3A', 1.1), luna = new THREE.DirectionalLight('#DCE6FF', 2.1), fuego = new THREE.PointLight('#FF9A45', 0, 9, 1.6), calor = new THREE.PointLight('#FFE6CC', 5.5, 7, 1.8), lamp = new THREE.PointLight('#FFB765', 10, 7, 1.8);
  luna.position.set(-6, 10, 8); luna.castShadow = true; luna.shadow.mapSize.set(1024, 1024); Object.assign(luna.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 30 }); luna.shadow.bias = -.0006; luna.shadow.normalBias = .03;
  fuego.position.set(0, .7, -FO / 2 + 1); calor.position.set(0, 2.3, .4); lamp.position.set(0, 1.9, FO / 2 + 1.3); casa.add(fuego, calor, lamp); esc.add(cielo, luna);
  const niebla = new THREE.Fog('#141B45', 12, 34), fondo = new THREE.Color('#0D1236');

  /* ================= DECORAR ================= */
  const puestos = new THREE.Group(); casa.add(puestos);
  let lista = [], historia = [], elegido = 'gomita';
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(lista)); } catch { } };
  const pintar = () => { puestos.clear(); lista.forEach(d => poner(d)); };
  const poner = (d, nuevo) => {
    const o = dulce(d.t, d.c); o.position.fromArray(d.p); o.quaternion.fromArray(d.q); if (nuevo && !calma) { o.scale.setScalar(.01); o.userData.nace = 0; } puestos.add(o);
  };
  try { const g = JSON.parse(localStorage.getItem(CLAVE) || '[]'); if (Array.isArray(g)) lista = g.filter(d => G[d?.t] && Array.isArray(d.p) && d.p.length === 3 && Array.isArray(d.q) && d.q.length === 4 && /^#[0-9a-f]{6}$/i.test(d.c)).slice(0, 150); pintar(); } catch { }
  const colocar = h => {
    if (lista.length >= 150) return decir('La casita ya está llena. Quita algunos dulces para poner más.');
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld), inv = casa.matrixWorld.clone().invert(), nl = n.transformDirection(inv), p = casa.worldToLocal(h.point.clone());
    const up = Math.abs(nl.y) > .95 ? V(0, 0, 1) : V(0, 1, 0), x = up.clone().cross(nl).normalize(), y = nl.clone().cross(x), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, nl));
    if (elegido !== 'baston') q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), azar(-.3, .3)));
    historia.push(lista.slice()); const r = v => +v.toFixed(3), d = { t: elegido, c: PALETA[lista.length % 6], p: p.toArray().map(r), q: q.toArray().map(r) }; lista.push(d); poner(d, true); guardar(); botones();
  };

  /* ================= CÁMARA ================= */
  let grande = false, modo = 'fuera', viaje = null, abre = 0, puerta = 0, temblor = 0;
  const giro = { y: .5, p: .2, d: 11, ty: .5, tp: .2, td: 11 }, vista = { y: 0, p: -.04, ty: 0, tp: -.04 };
  const factor = () => Math.max(1, 1.05 / cam.aspect);
  const poseFuera = () => { const d = giro.d * factor(), y = 2.15; return [V(Math.sin(giro.y) * Math.cos(giro.p) * d, Math.max(.5, y + Math.sin(giro.p) * d), Math.cos(giro.y) * Math.cos(giro.p) * d), V(0, y, 0)]; };
  const poseDentro = () => { const p = V(0, 1.3, FO / 2 - .5); return [p, V(p.x + Math.sin(vista.y) * Math.cos(vista.p), p.y + Math.sin(vista.p), p.z - Math.cos(vista.y) * Math.cos(vista.p))]; };
  const LENTE = { fuera: 38, dentro: 66 };
  const pasar = destino => {
    if (viaje || cine || modo === destino) return;
    abre = 1;
    if (destino === 'dentro') { vista.y = vista.ty = 0; vista.p = vista.tp = -.04; } else { giro.ty = giro.y = 0; giro.tp = giro.p = .1; giro.d = giro.td = 12.5; }
    const [a, la] = [cam.position.clone(), destino === 'dentro' ? V(0, 2.15, 0) : poseDentro()[1]], [b, lb] = destino === 'dentro' ? poseDentro() : poseFuera();
    const curva = destino === 'dentro' ? [a, V(a.x * .3, 1.7, FO / 2 + 3.4), V(0, 1.15, FO / 2 + .6), b] : [a, V(0, 1.15, FO / 2 + .6), V(0, 1.6, FO / 2 + 3.4), b];
    viaje = { t: 0, dur: calma ? .01 : 3, destino, curva: new THREE.CatmullRomCurve3(curva, false, 'centripetal'), la, lb };
    modo = destino; botones(); decir(destino === 'dentro' ? 'Arrastra para mirar alrededor. Toca el árbol, los regalos y a la galletita.' : 'Toca la casita para pegar dulces. Arrastra para girarla.');
  };

  /* ---------- confeti ---------- */
  const conf = []; const gCon = new THREE.PlaneGeometry(.05, .08);
  const fiesta = (p, cols = PALETA, n = 40, f = 1) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(gCon, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: 2 })); m.position.copy(p); m.userData = { v: V(azar(-1, 1), azar(1.6, 3.4), azar(-1, 1)).multiplyScalar(f), t: 0 }; esc.add(m); conf.push(m); } };

  /* ================= ESCENA: el ganador va por la galletita ================= */
  const globo = dlg.querySelector('.cs-globo');
  let cine = null, villano = null, piezas = [], bala = null;
  const crearVillano = ({ gorro, bufanda, arma }) => {
    const g = new THREE.Group(), nieve = new THREE.MeshStandardMaterial({ color: '#F3F6FF', roughness: .8 }), rama = new THREE.MeshStandardMaterial({ color: '#6B4A35', roughness: 1 });
    malla(G.esfera, nieve, 0, .38, 0, g).scale.setScalar(.42); const torso = new THREE.Group(); torso.position.y = .92; g.add(torso); malla(G.esfera, nieve, 0, 0, 0, torso).scale.setScalar(.31);
    for (const y of [-.1, .03, .16]) malla(G.esfera, M.choco, 0, y, .3 - Math.abs(y) * .25, torso).scale.setScalar(.028);
    const cab = new THREE.Group(); cab.position.y = .4; torso.add(cab); malla(G.esfera, nieve, 0, .03, 0, cab).scale.setScalar(.225);
    const ojo = new THREE.MeshStandardMaterial({ color: '#04161C', emissive: '#0FB4D4', emissiveIntensity: .75 });
    for (const s of [-1, 1]) { malla(G.esfera, ojo, s * .085, .08, .195, cab).scale.setScalar(.034); const c = malla(new THREE.BoxGeometry(.12, .026, .03), M.choco, s * .09, .145, .205, cab); c.rotation.z = s * .45; }
    const nariz = malla(new THREE.ConeGeometry(.04, .24, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#FF8A3D' }), 0, .035, .32, cab); nariz.castShadow = false;
    const bocota = malla(G.esfera, new THREE.MeshStandardMaterial({ color: '#2A0A12', roughness: 1 }), 0, -.075, .195, cab); bocota.scale.set(.085, .02, .03);
    malla(new THREE.TorusGeometry(.2, .055, 10, 30).rotateX(Math.PI / 2), goma(bufanda), 0, -.16, 0, cab); malla(new THREE.BoxGeometry(.09, .3, .05), goma(bufanda), .1, -.32, .24, cab);
    const mg = goma(gorro), cono = malla(new THREE.ConeGeometry(.2, .4, 20), mg, -.03, .36, -.02, cab); cono.rotation.set(-.15, 0, .28); malla(new THREE.TorusGeometry(.19, .055, 10, 30).rotateX(Math.PI / 2), M.glas, 0, .18, 0, cab); malla(G.esfera, M.glas, -.09, .57, -.05, cab).scale.setScalar(.065);
    const palo = (x1, y1, z1, x2, y2, z2) => { const a = V(x1, y1, z1), b = V(x2, y2, z2), m = malla(new THREE.CylinderGeometry(.018, .025, a.distanceTo(b), 8), rama, 0, 0, 0, torso); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); };
    palo(.26, .05, .05, .33, -.02, .42); palo(-.26, .05, .05, .2, -.04, .5); // sostienen el arma
    const pistola = new THREE.Group(); pistola.position.set(.3, .06, .3); torso.add(pistola);
    const tubo = (r1, r2, l, m, y, z) => malla(new THREE.CylinderGeometry(r1, r2, l, 22).rotateX(Math.PI / 2), m, 0, y, z, pistola);
    if (arma === 'bazuca') { tubo(.1, .1, 1, lustre('#6D45E0'), .08, .05); tubo(.15, .1, .16, lustre('#4A2AA8'), .08, .6); tubo(.1, .14, .14, lustre('#4A2AA8'), .08, -.5); for (const z of [-.25, .35]) tubo(.112, .112, .07, lustre(COL.oro), .08, z); }
    else if (arma === 'pistola') { malla(new THREE.BoxGeometry(.12, .13, .5), lustre(COL.lima), 0, 0, .1, pistola); tubo(.075, .075, .3, lustre(COL.cian), .13, .02); tubo(.035, .035, .18, lustre(COL.rojo), .01, .43); malla(new THREE.BoxGeometry(.08, .2, .1), lustre('#1F9D6B'), 0, -.13, 0, pistola); }
    else { tubo(.09, .11, .6, lustre('#FF8A1F'), .02, .1); tubo(.19, .09, .22, lustre('#D96A0B'), .02, .5); for (const z of [-.05, .1, .25]) tubo(.115, .115, .04, lustre(COL.oro), .02, z); }
    g.userData = { torso, cab, bocota, pistola, brinca: 0, base: 0, villano: true }; g.traverse(o => { if (o !== g) o.userData.tocar = g; }); g.scale.setScalar(.74); casa.add(g); return g;
  };
  const casaHijo = () => { hijo.visible = true; hijo.position.set(.85, .05, -.95); hijo.rotation.set(0, -.35, 0); hijo.userData.base = .05; };
  const limpiarCine = () => { cine = null; bala && esc.remove(bala); bala = null; globo.classList.remove('ver'); if (villano) { casa.remove(villano); personajes.splice(personajes.indexOf(villano), 1); villano = null; } piezas.forEach(p => esc.remove(p)); piezas = []; casaHijo(); };
  const hablar = (texto, quien, alto, grito) => { globo.textContent = texto; globo.classList.toggle('grito', !!grito); globo.classList.add('ver'); cine.habla = { quien, alto }; };
  const callar = () => { globo.classList.remove('ver'); cine.habla = null; };
  const desmoronar = () => {
    hijo.updateWorldMatrix(true, true); const c = hijo.getWorldPosition(V(0, 0, 0)).add(V(0, .5, 0));
    hijo.traverse(o => { if (!o.isMesh) return; const m = new THREE.Mesh(o.geometry, o.material); o.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.castShadow = true; m.userData = { v: V(azar(.2, 1.5), azar(1, 3), azar(-1, .9)), w: V(azar(-7, 7), azar(-7, 7), azar(-7, 7)) }; esc.add(m); piezas.push(m); });
    hijo.visible = false; fiesta(c, ['#B4672F', '#8A4A1E', '#D99A5B'], 90, 1.1); fiesta(c, ['#FFFFFF', '#DDE7FF'], 60, 1.2);
  };
  /* guion: [segundo, acción] */
  const GUION = [
    [2.2, () => { abre = 1; temblor = 1; }],
    [4.6, () => hablar('¡Ay, no!', hijo, .98)],
    [6, () => hablar('¡Feliz Navidad, inmundo animal!', villano, 1.52)],
    [9, () => hablar('¡JA, JA, JA, JA!', villano, 1.52, true)],
    [11.3, () => { callar(); tirar(); }], [11.8, () => tirar()], [12.3, () => tirar(true)],
    [13.6, () => { decir('Y así terminó la galletita.'); fiesta(villano.getWorldPosition(V(0, 0, 0)).add(V(0, 1.5, 0))); }],
  ];
  const tirar = ultimo => {
    if (bala) esc.remove(bala); const p = villano.userData.pistola.getWorldPosition(V(0, 0, 0)), d = hijo.getWorldPosition(V(0, 0, 0)).add(V(0, .5, 0));
    p.addScaledVector(d.clone().sub(p).normalize(), .6); bala = malla(G.esfera, M.glas, 0, 0, 0, esc); bala.scale.setScalar(ultimo ? .13 : .08); bala.userData = { a: p, b: d, t: 0, ultimo }; cine.retro = 1; fiesta(p, ['#FFFFFF'], 12, .5);
  };
  const separa = () => cam.aspect < .8 ? .44 : .7;
  const actuar = dt => {
    const c = cine, antesT = c.t, t = c.t += dt, u = villano.userData, s = separa(), F = FO / 2; for (const [k, f] of GUION) if (antesT < k && t >= k) f();
    const tramo = (a, b) => suave(Math.max(0, Math.min(1, (t - a) / (b - a))));
    // el ganador: camina, cruza la puerta y encara a la galletita
    const e1 = Math.min(1, t / 2.4), e2 = tramo(2.5, 3.9), e3 = tramo(3.9, 4.7);
    villano.position.x = -s * e3; villano.position.z = lerp(lerp(F + 5, F + .75, e1), .5, e2) - .75 * e3; villano.rotation.y = lerp(Math.PI, Math.PI / 2 - .35, e3) + (t > 13.4 ? (Math.PI * -.35 + .1) * tramo(13.4, 14.1) : 0);
    const anda = t < 2.4 || (t > 2.5 && t < 4.7); u.base = (t > 2.6 ? .05 : 0) + (anda ? Math.abs(Math.sin(t * 8)) * .13 : t > 13.6 && t < 15 ? Math.abs(Math.sin(t * 7)) * .16 : 0);
    const rie = t > 9 && t < 11.2, dice = t > 6 && t < 8.6; u.cab.rotation.x = rie ? -.38 + Math.sin(t * 22) * .07 : dice ? Math.sin(t * 9) * .06 : 0; u.torso.rotation.z = rie ? Math.sin(t * 24) * .05 : 0; u.torso.position.y = .92 + (rie ? Math.abs(Math.sin(t * 12)) * .035 : 0);
    u.bocota.scale.y = rie ? .055 + Math.abs(Math.sin(t * 12)) * .035 : dice ? .02 + Math.abs(Math.sin(t * 13)) * .035 : .02; c.retro = Math.max(0, (c.retro || 0) - dt * 4); u.pistola.position.z = .3 - c.retro * .12; u.pistola.rotation.x = -1.25 * tramo(13.2, 13.9); // la levanta en señal de victoria
    // la galletita lo ve entrar y tiembla
    const g = tramo(3.4, 4.6); if (hijo.visible) { hijo.position.x = lerp(.85, s, g) + (t > 4.4 ? Math.sin(t * 46) * .012 : 0); hijo.position.z = lerp(-.95, -.2, g); hijo.rotation.y = lerp(-.35, -Math.PI / 2 + .55, g); hijo.userData.brazo.rotation.z = t > 4.4 ? 1.5 + Math.sin(t * 20) * .3 : .6; }
    if (bala) { const b = bala.userData; b.t += dt / .16; bala.position.lerpVectors(b.a, b.b, Math.min(1, b.t)); if (b.t >= 1) { esc.remove(bala); bala = null; if (b.ultimo) { desmoronar(); temblor = .5; } else { fiesta(b.b, ['#FFFFFF', '#DDE7FF'], 26, .7); hijo.userData.brinca = .5; } } }
    // cámara: lo sigue por el camino y entra detrás de él
    const k = tramo(.2, 2.4), q = tramo(2.8, 4.8), fin = tramo(14.2, 15.4), [pd, ld] = poseDentro();
    const pos = V(3.6, 2.6, F + 9.5).lerp(V(1.1, 2.1, F + 4.9), k).lerp(V(0, 1.2, F - .42), q), mira = V(0, 1.2, lerp(F + 3.5, F, k)).lerp(V(0, .88, -.25), q); if (t > 11.2 && t < 12.7 && !calma) pos.x += Math.sin(t * 60) * .008;
    cam.position.copy(pos.lerp(pd, fin)); cam.lookAt(mira.lerp(ld, fin)); cam.fov = lerp(LENTE.fuera + 6, LENTE.dentro * (cam.aspect < .8 ? 1.2 : 1), q);
    if (c.habla) { const p = c.habla.quien.getWorldPosition(V(0, 0, 0)); p.y += c.habla.alto; p.project(cam); const w = globo.offsetWidth / 2 + 12, x = (p.x + 1) / 2 * innerWidth, X = Math.max(w, Math.min(innerWidth - w, x)); globo.style.transform = `translate(${X}px,${Math.max(globo.offsetHeight + 84, (1 - p.y) / 2 * innerHeight)}px) translate(-50%,-100%)`; globo.style.setProperty('--cola', `${Math.max(12, Math.min(88, 50 + (x - X) / globo.offsetWidth * 100))}%`); }
    if (t >= 15.4) { cine = null; abre = 0; modo = 'dentro'; Object.assign(vista, { y: 0, p: -.04, ty: 0, tp: -.04 }); u.base = .05; botones(); decir('Y así terminó la galletita. Si cierras la casita, sale otra del horno.'); }
  };
  const venganza = d => {
    if (grande) cerrar(); abrir(); limpiarCine(); villano = crearVillano(d); personajes.push(villano); cine = { t: calma ? 4.55 : 0 }; if (calma) abre = puerta = 1; modo = 'cine'; botones(); decir('El ganador llegó a la casita…');
  };

  /* ================= CUADRO ================= */
  let id = 0, antes = 0, T = 0, mx = 0, visible = false, ultMini = 0, cambioLuz = 0;
  const lerp = (a, b, k) => a + (b - a) * k;
  const paso = dt => {
    T += dt; const k = 1 - Math.exp(-dt * 7);
    puerta = lerp(puerta, abre, 1 - Math.exp(-dt * 3.2)); bisagra.rotation.y = -puerta * 1.95;
    temblor = Math.max(0, temblor - dt * 1.6); casa.rotation.z = Math.sin(T * 42) * temblor * .035;
    const inten = 1 + Math.sin(T * 11) * .12 + Math.sin(T * 17.3) * .1;
    fuego.intensity = grande ? 9 * inten : 0; M.vidrio.emissiveIntensity = 1.4 + Math.sin(T * 3) * .12;
    for (const s of humo) { const f = (s.userData.f + T * .13) % 1; s.position.set(1.25 + Math.sin(f * 5 + s.userData.f * 9) * .22 + f * .5, 5.6 + f * 2.1, -1.1); s.scale.setScalar(.35 + f * 1.1); s.material.opacity = .34 * Math.sin(f * Math.PI); }
    amigo.userData.brazo.rotation.z = .55 + Math.sin(T * 5) * .35; hijo.userData.brazo.rotation.z = .5 + Math.sin(T * 6 + 1) * .4;
    for (const p of personajes) { const u = p.userData; u.brinca = Math.max(0, u.brinca - dt * 1.5); p.position.y = u.base + Math.abs(Math.sin(u.brinca * Math.PI * 2)) * .32 * u.brinca; }
    if (grande) {
      for (const p of piezas) { const u = p.userData; if (u.quieta) continue; u.v.y -= 6.5 * dt; p.position.addScaledVector(u.v, dt); p.rotation.x += u.w.x * dt; p.rotation.y += u.w.y * dt; p.rotation.z += u.w.z * dt; p.position.x = Math.max(-1.95, Math.min(1.95, p.position.x)); p.position.z = Math.max(-1.6, Math.min(1.8, p.position.z)); if (p.position.y < .11) { p.position.y = .11; u.v.set(u.v.x * .5, -u.v.y * .3, u.v.z * .5); u.w.multiplyScalar(.45); if (u.v.length() < .35) u.quieta = true; } }
      for (const s of llamas) { const f = (s.userData.f + T * .9) % 1, i = s.userData.f * 40; s.position.set(Math.sin(i) * .2 * (1 - f), .16 + f * .55, .06); s.scale.setScalar(.42 * (1 - f * .75)); s.material.color.setHSL(.11 - f * .09, 1, .5); s.material.opacity = (1 - f) * .8; }
      foquitos.forEach((b, i) => { b.material.emissiveIntensity = 1.15 + Math.sin(T * 2.4 + i * 1.7) * .75; });
      for (let i = 0; i < NC; i++) { let y = pc[i * 3 + 1] - dt * (.55 + i % 5 * .12); if (y < 0) y = 12; pc[i * 3 + 1] = y; pc[i * 3] += Math.sin(T + i) * dt * .15; const x = pc[i * 3], z = pc[i * 3 + 2]; if (Math.abs(x) < 2.9 && Math.abs(z) < 2.8 && y < 5) pc[i * 3 + 1] = 12; } gc.attributes.position.needsUpdate = true; // no nieva dentro
      for (const o of puestos.children) if (o.userData.nace !== undefined) { const t = o.userData.nace += dt * 3.2; if (t >= 1) { o.scale.setScalar(1); delete o.userData.nace; } else o.scale.setScalar(1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2)); }
      for (let i = conf.length; i--;) { const m = conf[i], u = m.userData; u.t += dt; u.v.y -= 5 * dt; m.position.addScaledVector(u.v, dt); m.rotation.x += dt * 7; m.rotation.y += dt * 5; if (u.t > 1.8) { esc.remove(m); m.material.dispose(); conf.splice(i, 1); } }
      giro.y = lerp(giro.y, giro.ty, k); giro.p = lerp(giro.p, giro.tp, k); giro.d = lerp(giro.d, giro.td, k); vista.y = lerp(vista.y, vista.ty, k); vista.p = lerp(vista.p, vista.tp, k);
      if (cine) actuar(dt); else {
      let lente = (LENTE[modo] || 38) * (modo === 'dentro' && cam.aspect < .8 ? 1.2 : 1);
      if (viaje) {
        const v = viaje; v.t = Math.min(1, v.t + dt / v.dur); const e = suave(v.t), d = v.destino === 'dentro'; cam.position.copy(v.curva.getPoint(e));
        const medio = V(0, 1.2, 0); cam.lookAt(e < .5 ? v.la.clone().lerp(medio, suave(e * 2)) : medio.lerp(v.lb, suave(e * 2 - 1)));
        lente = lerp(LENTE[d ? 'fuera' : 'dentro'], lente, e); if (v.t >= 1) { viaje = null; if (!d) abre = 0; }
      } else { const [p, l] = modo === 'dentro' ? poseDentro() : poseFuera(); cam.position.copy(p); cam.lookAt(l); }
      cam.fov = lente; }
      cam.updateProjectionMatrix();
      { const l = Math.hypot(cam.position.x, cam.position.z) || 1; niebla.near = Math.max(12, l + 3); niebla.far = niebla.near + 24; for (const [g, x, z] of pinos) g.visible = x * cam.position.x / l + z * cam.position.z / l < .6; } // ningún pino tapa la vista
    } else { // chica
      giro.y = lerp(giro.y, -.42 + mx * .8, 1 - Math.exp(-dt * 4)); cam.fov = 26; cam.updateProjectionMatrix();
      cam.position.set(Math.sin(giro.y) * 18, 4.2, Math.cos(giro.y) * 18); cam.lookAt(0, 3.3, 0);
    }
    rd.render(esc, cam);
  };
  const cuadro = t => {
    id = 0; if (!visible || document.hidden) return;
    if (grande || t - ultMini > 38) { const dt = Math.min((t - antes) / 1000, .06); antes = t; ultMini = t; paso(calma && !grande ? 0 : dt); }
    if (grande || !calma) id = requestAnimationFrame(cuadro);
  };
  const seguir = () => { if (!id && visible && !document.hidden) { antes = performance.now(); id = requestAnimationFrame(cuadro); } };
  document.addEventListener('visibilitychange', seguir);

  /* ---------- tamaños y modo ---------- */
  const ambiente = () => { jardin.visible = grande; dentro.visible = grande; esc.fog = grande ? niebla : null; esc.background = grande ? fondo : null; };
  const medir = () => { const w = grande ? innerWidth : 300, h = grande ? innerHeight : 300; rd.setPixelRatio(grande ? Math.min(devicePixelRatio, 1.75) : 1.5); rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  let espera; addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { if (grande) medir(); acomodar(); }, 100); });
  const acomodar = () => mini.classList.toggle('chica', innerWidth < 900 || document.body.classList.contains('panel-body') || scrollY > innerHeight * .5);
  addEventListener('scroll', acomodar, { passive: true });
  addEventListener('pointermove', e => { if (!grande) mx = (e.clientX / innerWidth - .5) * -1; }, { passive: true });
  const botones = () => {
    dlg.dataset.modo = modo; dlg.querySelector('[data-a=puerta]').textContent = modo === 'dentro' ? 'Salir al jardín' : 'Entrar';
    dlg.querySelector('[data-a=deshacer]').disabled = !historia.length; dlg.querySelector('[data-a=limpiar]').disabled = !lista.length;
  };
  const decir = t => { pista.textContent = t; };
  const abrir = () => {
    if (grande) return; const r = mini.getBoundingClientRect(); grande = true; modo = 'fuera'; viaje = null; abre = 0;
    dlg.style.setProperty('--x', r.x + r.width / 2 + 'px'); dlg.style.setProperty('--y', r.y + r.height / 2 + 'px');
    caja.append(lienzo); raiz.classList.add('cs-abierta'); Object.assign(giro, { y: -.9, p: .3, d: 21, ty: -.45, tp: .13, td: 13.5 });
    ambiente(); medir(); botones(); decir('Toca la casita para pegar dulces. Arrastra para girarla.'); dlg.showModal(); seguir();
  };
  const recoger = () => { if (!grande || dlg.open) return; limpiarCine(); grande = false; abre = 0; puerta = 0; viaje = null; mini.prepend(lienzo); raiz.classList.remove('cs-abierta'); dispatchEvent(new Event('mailo-casita-cierra')); ambiente(); medir(); while (conf.length) esc.remove(conf.pop()); seguir(); };
  const cerrar = () => { dlg.close(); recoger(); };
  dlg.addEventListener('close', recoger); // también con Esc
  mini.onclick = abrir;
  dlg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.d) { elegido = b.dataset.d; dlg.querySelectorAll('[data-d]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    const a = b.dataset.a;
    if (a === 'cerrar') cerrar();
    if (a === 'puerta') pasar(modo === 'dentro' ? 'fuera' : 'dentro');
    if (a === 'deshacer' && historia.length) { lista = historia.pop(); pintar(); guardar(); botones(); }
    if (a === 'limpiar' && lista.length) { historia.push(lista); lista = []; pintar(); guardar(); botones(); decir('Dulces quitados. Con «Deshacer» regresan.'); }
  });

  /* ---------- gestos en grande ---------- */
  const rayo = new THREE.Raycaster(), dedos = new Map(); let movido = 0, pinza = 0;
  const apuntar = e => { const r = caja.getBoundingClientRect(); rayo.setFromCamera(new THREE.Vector2((e.clientX - r.x) / r.width * 2 - 1, -(e.clientY - r.y) / r.height * 2 + 1), cam); return rayo.intersectObjects(casa.children, true).find(h => h.object.userData.tocar || h.object.userData.puerta || pegables.includes(h.object)); };
  const tocar = e => {
    if (viaje || cine) return; const h = apuntar(e); if (!h) return; const u = h.object.userData;
    if (u.tocar) { const p = u.tocar; p.userData.brinca = 1; if (p === arbol) { cambioLuz++; foquitos.forEach((b, i) => b.material.emissive.set(PALETA[(i + cambioLuz) % 6])); } if (p.userData.regalo || p === hijo || p === amigo) fiesta(p.getWorldPosition(V(0, 0, 0)).add(V(0, .5, 0))); return; }
    if (u.puerta) return pasar(modo === 'dentro' ? 'fuera' : 'dentro');
    if (modo === 'fuera' && pegables.includes(h.object)) colocar(h);
  };
  caja.addEventListener('pointerdown', e => { caja.setPointerCapture?.(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size === 1) movido = 0; else { movido = 99; const [a, b] = [...dedos.values()]; pinza = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  caja.addEventListener('pointermove', e => {
    const a = dedos.get(e.pointerId);
    if (!a) { if (e.pointerType === 'mouse' && !viaje && !cine) { const h = apuntar(e), u = h?.object.userData; caja.style.cursor = u && (u.puerta || u.tocar) ? 'pointer' : modo === 'fuera' && pegables.includes(h?.object) ? 'copy' : 'grab'; } return; }
    const dx = e.clientX - a[0], dy = e.clientY - a[1]; dedos.set(e.pointerId, [e.clientX, e.clientY]); movido += Math.abs(dx) + Math.abs(dy);
    if (dedos.size === 2) { const [p, q] = [...dedos.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); giro.td = Math.min(20, Math.max(7.5, giro.td * pinza / (d || 1))); pinza = d; return; }
    if (movido < 6 || cine) return; caja.style.cursor = 'grabbing';
    if (modo === 'dentro') { vista.ty -= dx * .0045; vista.tp = Math.max(-.7, Math.min(.8, vista.tp + dy * .0035)); } else { giro.ty -= dx * .0065; giro.tp = Math.max(-.08, Math.min(1.1, giro.tp + dy * .005)); }
  });
  const soltar = e => { if (!dedos.delete(e.pointerId)) return; if (e.type === 'pointerup' && movido < 6) tocar(e); caja.style.cursor = ''; };
  caja.addEventListener('pointerup', soltar); caja.addEventListener('pointercancel', soltar);
  caja.addEventListener('wheel', e => { e.preventDefault(); if (modo === 'fuera') giro.td = Math.min(20, Math.max(7.5, giro.td * Math.exp(e.deltaY * .001))); }, { passive: false });

  /* ---------- conexión con el juego de nieve ---------- */
  window.MailoCasita = {
    abrir, pasar, paso, venganza, puerta: si => { if (!grande) abre = si ? 1 : 0; seguir(); }, golpe: () => { temblor = 1; amigo.userData.brinca = 1; seguir(); },
    zona: () => { if (!visible || grande) return null; const r = mini.getBoundingClientRect(); return { x: r.x + r.width * .2, y: r.y + r.height * .22, w: r.width * .6, h: r.height * .78 }; },
    estado: () => ({ visible, grande, modo, viajando: !!viaje, cine: cine && +cine.t.toFixed(1), galletita: hijo.visible, dulces: lista.length, puerta: +puerta.toFixed(2), llamadas: rd.info.render.calls, triangulos: rd.info.render.triangles }),
  };
  ambiente(); medir(); acomodar();
  return si => { visible = si; mini.hidden = !si; if (!si && dlg.open) cerrar(); seguir(); if (si && calma) requestAnimationFrame(() => paso(0)); };
}

/* aparece y se va con el juego */
let mostrar = null;
const revisar = () => {
  const si = raiz.classList.contains('nv-jugando');
  if (si && !mostrar) { try { mostrar = crear(); } catch (e) { console.warn('Casita: este equipo no pudo abrir el 3D', e); mostrar = () => { }; } }
  mostrar?.(si);
};
new MutationObserver((() => { let previo; return () => { const s = raiz.classList.contains('nv-jugando'); if (s !== previo) { previo = s; revisar(); } }; })()).observe(raiz, { attributes: true, attributeFilter: ['class'] });
revisar();

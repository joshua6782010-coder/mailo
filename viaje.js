/* =========================================================
   Mailo · viaje inmersivo
   Una sola nube de partículas cambia de forma por capítulo
   (isotipo → sobre → burbuja SMS → teléfono → red → terreno).
   Técnicas al estilo Lusion: resortes para todo el movimiento,
   morph con desfase por partícula, dispersión entre formas,
   repulsión del cursor, nebulosa por shader, preloader de dígitos.
   ========================================================= */
import * as THREE from './js/vendor/three.module.min.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const viaje = $('#viaje');
if (!viaje) throw new Error('sin viaje');
const caps = $$('.cap', viaje);
const N_CAPS = caps.length;
viaje.style.setProperty('--caps', N_CAPS);

/* ---------- utilidades de texto: palabras con máscara ---------- */
$$('.cap h1, .cap h2').forEach(h => {
  let i = 0;
  const partir = nodo => {
    [...nodo.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.append(' '); return; }
          const pal = document.createElement('span'); pal.className = 'pal';
          const s = document.createElement('span'); s.textContent = w; s.style.setProperty('--i', i++);
          pal.append(s); frag.append(pal);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') partir(n);
    });
  };
  partir(h);
});
caps.forEach(c => $$('.aparece', c).forEach((el, k) => el.style.setProperty('--d', k)));

/* ---------- dígitos que ruedan ---------- */
const hacerDigitos = (cont, n) => {
  cont.innerHTML = '';
  return Array.from({ length: n }, () => {
    const d = document.createElement('span'); d.className = 'digito';
    const col = document.createElement('span');
    col.innerHTML = Array.from({ length: 10 }, (_, k) => `<b>${k}</b>`).join('');
    d.append(col); cont.append(d);
    return v => { col.style.transform = `translateY(${-v}em)`; };
  });
};
const pintarNum = (setters, valor) => {
  const s = String(valor).padStart(setters.length, '0');
  setters.forEach((f, k) => f(+s[k]));
};

/* ---------- resorte (segundo orden, criticamente amortiguado) ---------- */
class Resorte {
  constructor(v = 0, f = 2.2, z = 1) { this.x = v; this.y = v; this.v = 0; this.k = (2 * Math.PI * f) ** 2; this.c = 2 * z * 2 * Math.PI * f; }
  paso(obj, dt) { dt = Math.min(dt, 1 / 30); const a = this.k * (obj - this.y) - this.c * this.v; this.v += a * dt; this.y += this.v * dt; return this.y; }
  fijar(v) { this.y = v; this.v = 0; }
}

/* ---------- WebGL ---------- */
let renderer;
const canvas = $('#gl');
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }
if (!renderer) document.documentElement.classList.add('no-gl');

const movil = () => innerWidth < 820 || innerWidth / innerHeight < .8;
const N = (movil() ? 9000 : 18000);

/* ---- muestreo de formas 2D dibujadas en canvas ---- */
const LADO = 400;
const muestrear2D = (dibujar, n, { escala = 2.6, prof = .18, ox = 0, oy = 0 } = {}) => {
  const c = document.createElement('canvas'); c.width = c.height = LADO;
  const g = c.getContext('2d');
  g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  dibujar(g);
  const d = g.getImageData(0, 0, LADO, LADO).data;
  const px = [];
  for (let i = 0; i < LADO * LADO; i++) { const a = d[i * 4 + 3]; if (a > 8) px.push(i, a / 255); }
  const out = new Float32Array(n * 3), m = px.length / 2;
  for (let k = 0; k < n; k++) {
    let i, a, t = 0;
    do { const r = (Math.random() * m) | 0; i = px[r * 2]; a = px[r * 2 + 1]; t++; } while (Math.random() > a && t < 40);
    const x = (i % LADO + Math.random()) / LADO - .5, y = ((i / LADO | 0) + Math.random()) / LADO - .5;
    out[k * 3] = x * escala + ox;
    out[k * 3 + 1] = -y * escala + oy;
    out[k * 3 + 2] = (Math.random() - .5) * prof * (.4 + a);
  }
  return out;
};

const formaIsotipo = g => {
  g.save(); g.translate(20, 20); g.scale(360 / 120, 360 / 120);
  g.lineWidth = 15;
  g.stroke(new Path2D('M26 72 V38 Q26 30 33 34 L60 58 L87 34 Q94 30 94 38 V92'));
  g.fill(new Path2D('M18.5 64 V99 L12.5 109 Q10.5 113.5 15 111.5 L29 103.5 Q33.5 101 33.5 95.5 V64 Z'));
  g.beginPath(); g.arc(104, 19, 8, 0, 7); g.fill();
  g.restore();
};
const formaSobre = g => {
  g.globalAlpha = .16; g.beginPath(); g.roundRect(50, 100, 300, 210, 26); g.fill();
  g.globalAlpha = 1; g.lineWidth = 7; g.beginPath(); g.roundRect(50, 100, 300, 210, 26); g.stroke();
  g.beginPath(); g.moveTo(62, 116); g.lineTo(200, 222); g.lineTo(338, 116); g.stroke();
  g.globalAlpha = .45; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 296); g.lineTo(158, 208); g.moveTo(336, 296); g.lineTo(242, 208); g.stroke();
  g.globalAlpha = 1; g.beginPath(); g.arc(338, 104, 20, 0, 7); g.fill();
};
const formaChat = g => {
  g.globalAlpha = .16; g.beginPath(); g.roundRect(55, 80, 290, 200, 64); g.fill();
  g.globalAlpha = 1; g.lineWidth = 7; g.beginPath(); g.roundRect(55, 80, 290, 200, 64); g.stroke();
  g.beginPath(); g.moveTo(118, 272); g.lineTo(92, 336); g.lineTo(178, 279); g.stroke();
  [140, 200, 260].forEach(x => { g.beginPath(); g.arc(x, 180, 17, 0, 7); g.fill(); });
};
const formaTelefono = g => {
  g.globalAlpha = .1; g.beginPath(); g.roundRect(112, 30, 176, 340, 36); g.fill();
  g.globalAlpha = 1; g.lineWidth = 7; g.beginPath(); g.roundRect(112, 30, 176, 340, 36); g.stroke();
  g.beginPath(); g.roundRect(175, 48, 50, 11, 6); g.fill();
  g.globalAlpha = .6;
  g.beginPath(); g.roundRect(132, 92, 112, 42, 15); g.fill();
  g.beginPath(); g.roundRect(158, 148, 110, 56, 15); g.fill();
  g.beginPath(); g.roundRect(132, 218, 96, 40, 15); g.fill();
  g.globalAlpha = 1; g.lineWidth = 6;
  g.beginPath(); g.moveTo(232, 300); g.lineTo(244, 312); g.lineTo(264, 290); g.moveTo(248, 312); g.lineTo(268, 290); g.stroke();
};

/* ---- red de nodos (plexus) en 3D ---- */
const formaRed = (n, R, ox, oy) => {
  const M = 96, nodos = [];
  for (let i = 0; i < M; i++) {
    const y = 1 - (i / (M - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
    const rr = R * (.82 + Math.random() * .3);
    nodos.push([Math.cos(th) * r * rr, y * rr, Math.sin(th) * r * rr]);
  }
  const aristas = [];
  nodos.forEach((a, i) => {
    nodos.map((b, j) => [j, (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2])
      .filter(([j]) => j !== i).sort((p, q) => p[1] - q[1]).slice(0, 3)
      .forEach(([j]) => { if (i < j) aristas.push([i, j]); });
  });
  const out = new Float32Array(n * 3);
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * .035;
  for (let k = 0; k < n; k++) {
    let p; const u = Math.random();
    if (u < .3) { const a = nodos[(Math.random() * M) | 0]; p = [a[0] + g(), a[1] + g(), a[2] + g()]; }
    else if (u < .95) { const [i, j] = aristas[(Math.random() * aristas.length) | 0], t = Math.random(), a = nodos[i], b = nodos[j];
      p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    else { const v = new THREE.Vector3().randomDirection().multiplyScalar(R * (1.15 + Math.random() * .9)); p = [v.x, v.y, v.z]; }
    out[k * 3] = p[0] + ox; out[k * 3 + 1] = p[1] + oy; out[k * 3 + 2] = p[2];
  }
  return out;
};

/* ---- terreno de malla ---- */
const formaTerreno = (n, ancho) => {
  const out = new Float32Array(n * 3), x0 = -ancho / 2, x1 = ancho / 2, z0 = -3.5, z1 = 2.2, paso = .26;
  const altura = (x, z) => .28 * Math.sin(x * 1.25 + 1) * Math.cos(z * 1.6) + .16 * Math.sin(x * 3.1 - z * 2.2);
  for (let k = 0; k < n; k++) {
    let x, z;
    if (Math.random() < .5) { x = x0 + Math.random() * (x1 - x0); z = z0 + Math.round(Math.random() * (z1 - z0) / paso) * paso; }
    else { z = z0 + Math.random() * (z1 - z0); x = x0 + Math.round(Math.random() * (x1 - x0) / paso) * paso; }
    out[k * 3] = x; out[k * 3 + 1] = -1.25 + altura(x, z); out[k * 3 + 2] = z;
  }
  return out;
};

/* ---- disposición por capítulo (cambia en móvil) ---- */
const construirFormas = () => {
  const m = movil();
  const S = m ? 1.3 : 2.6, lado = m ? 0 : 1.75, alto = m ? 1.12 : 0;
  return [
    muestrear2D(formaIsotipo, N, { escala: m ? 1.4 : 2.05, ox: 0, oy: m ? 1.05 : .95, prof: .25 }),
    muestrear2D(formaSobre, N, { escala: S, ox: lado, oy: alto }),
    muestrear2D(formaChat, N, { escala: S, ox: lado, oy: alto }),
    muestrear2D(formaTelefono, N, { escala: S * 1.05, ox: lado, oy: alto }),
    formaRed(N, m ? .78 : 1.55, 0, m ? .9 : .05),
    formaTerreno(N, m ? 6 : 10)
  ];
};

if (renderer) {
  const DPR = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(DPR);
  renderer.setClearColor(0x05060f, 1);
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, .1, 100);
  camara.position.set(0, 0, 6);

  /* ---- nebulosa: plano a pantalla completa con fbm ---- */
  const nebula = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) }, uDim: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `
      precision highp float; varying vec2 vUv;
      uniform float uT, uTime, uDim; uniform vec2 uMouse, uRes;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for(int i=0;i<5;i++){ v += a*n(p); p = p*2.03 + 17.; a *= .5; } return v; }
      void main(){
        vec2 uv = vUv; vec2 p = (uv - .5) * vec2(uRes.x/uRes.y, 1.);
        p += uMouse * .03;
        float t = uTime * .025;
        float q = fbm(p*1.6 + vec2(t, -t*.7) + uT*.35);
        float r = fbm(p*2.4 + q*1.8 - vec2(t*.6, t) );
        vec3 violeta = vec3(.48,.30,1.), azul = vec3(.31,.48,1.), cian = vec3(.13,.83,.93), magenta = vec3(.85,.25,.75);
        float fase = sin(uT*1.1)*.5+.5;
        vec3 tono = mix(mix(violeta, azul, fase), mix(magenta, cian, fase), smoothstep(.35,.8,r));
        float masa = smoothstep(.42, 1.0, r) * (1. - smoothstep(.35, 1.05, length(p*vec2(.7,1.1) - vec2(.25,.05))));
        vec3 col = vec3(.02,.024,.06) + tono * masa * .55;
        col += tono * pow(r, 4.) * .18;
        float vig = smoothstep(1.25, .25, length(p));
        col *= mix(.35, 1., vig);
        col *= 1. - uDim*.55;
        // tramado para evitar bandas
        col += (h(gl_FragCoord.xy + fract(uTime)) - .5) / 255.;
        gl_FragColor = vec4(col, 1.);
      }`
  }));
  nebula.frustumCulled = false; nebula.renderOrder = -2;
  escena.add(nebula);

  /* ---- estrellas ---- */
  const NE = movil() ? 900 : 1800, est = new Float32Array(NE * 3), estR = new Float32Array(NE);
  for (let i = 0; i < NE; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(14 + Math.random() * 26);
    v.z = -Math.abs(v.z) - 2; est.set([v.x, v.y, v.z], i * 3); estR[i] = Math.random();
  }
  const gEst = new THREE.BufferGeometry();
  gEst.setAttribute('position', new THREE.BufferAttribute(est, 3));
  gEst.setAttribute('aR', new THREE.BufferAttribute(estR, 1));
  const estrellas = new THREE.Points(gEst, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: DPR }, uDim: { value: 0 } },
    vertexShader: `attribute float aR; uniform float uTime, uPR; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
        vA = .35 + .65 * (sin(uTime*(.6+aR*2.) + aR*40.)*.5+.5);
        gl_PointSize = (1. + aR*2.2) * uPR; }`,
    fragmentShader: `varying float vA; uniform float uDim; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.,d);
      gl_FragColor = vec4(vec3(.85,.9,1.), a*vA*(1.-uDim*.4)); }`
  }));
  escena.add(estrellas);

  /* ---- nube de partículas que cambia de forma ---- */
  const geo = new THREE.BufferGeometry();
  const rnd = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) rnd[i] = Math.random();
  let formas = construirFormas();
  geo.setAttribute('position', new THREE.BufferAttribute(formas[0].slice(), 3));
  formas.forEach((f, k) => geo.setAttribute('p' + k, new THREE.BufferAttribute(f, 3)));
  geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 4));
  const uni = {
    uT: { value: 0 }, uTime: { value: 0 }, uPR: { value: DPR }, uSize: { value: movil() ? 17 : 22 },
    uMouse: { value: new THREE.Vector3(99, 99, 0) }, uFuerza: { value: 0 }, uDisp: { value: reduce ? 0 : 1 },
    uDim: { value: 0 }, uIntro: { value: 0 }
  };
  const nube = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: uni,
    vertexShader: `
      attribute vec3 p0, p1, p2, p3, p4, p5; attribute vec4 aR;
      uniform float uT, uTime, uPR, uSize, uFuerza, uDisp, uDim, uIntro; uniform vec3 uMouse;
      varying vec3 vCol; varying float vA;
      vec3 forma(float k){
        if(k < .5) return p0; if(k < 1.5) return p1; if(k < 2.5) return p2;
        if(k < 3.5) return p3; if(k < 4.5) return p4; return p5; }
      mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }
      vec3 girar(vec3 p, float k, float w){
        if(k > 3.5 && k < 4.5){ p.xz = rot(uTime*.12*w + .4) * (p.xz) ; p.yz = rot(.25) * p.yz; }
        return p; }
      void main(){
        float T = clamp(uT, 0., 4.9999);
        float i = floor(T), f = T - i;
        // cada partícula llega con su propio desfase
        float lf = smoothstep(0., 1., clamp((f - aR.x*.38) / .62, 0., 1.));
        vec3 a = girar(forma(i), i, 1.), b = girar(forma(i+1.), i+1., 1.);
        vec3 pos = mix(a, b, lf);
        // dispersión en mitad de la transición
        float ex = sin(lf * 3.14159) * uDisp;
        vec3 dir = normalize(vec3(aR.y-.5, aR.z-.5, aR.w-.5) + 1e-4);
        pos += dir * ex * (.9 + aR.w*1.6);
        pos.xy = mix(pos.xy, pos.xy * rot(ex*1.2*(aR.z-.5)), ex);
        // terreno animado
        float wT = (i > 3.5 ? lf : 0.) ; if (uT >= 4.9999) wT = 1.;
        pos.y += wT * (sin(pos.x*1.7 + uTime*.9)*.09 + sin(pos.z*2.3 - uTime*1.2)*.07);
        // respiración suave
        pos += .012 * vec3(sin(uTime*.8 + aR.x*40.), cos(uTime*.7 + aR.y*40.), sin(uTime*.6 + aR.z*40.));
        // intro: llegan desde lejos
        pos = mix(dir * (6. + aR.w*8.), pos, uIntro);
        // repulsión del cursor
        vec2 d = pos.xy - uMouse.xy; float r2 = dot(d,d);
        float fu = exp(-r2 * 5.5) * (.35 + uFuerza);
        pos.xy += normalize(d + 1e-4) * fu * .55; pos.z += fu * .5;
        vec4 mv = modelViewMatrix * vec4(pos, 1.);
        gl_Position = projectionMatrix * mv;
        float tam = (.45 + aR.y*.9) * (1. + ex*.6 + fu*1.2);
        gl_PointSize = uSize * tam * uPR / -mv.z;
        // color: violeta → azul → cian, con chispas lima
        float g = clamp((pos.x*.22 + pos.y*.16) + .5, 0., 1.);
        vec3 col = mix(vec3(.48,.30,1.), vec3(.31,.48,1.), smoothstep(0.,.55,g));
        col = mix(col, vec3(.13,.83,.93), smoothstep(.45,1.,g));
        if (aR.w > .985) col = vec3(.78,1.,.24);
        col += fu * vec3(.6,.7,1.) + ex * .25;
        vCol = col;
        vA = (.5 + aR.z*.5) * (1. - uDim*.75) * smoothstep(0., .25, uIntro);
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float r2 = dot(c,c);
        float a = exp(-r2 * 22.) + exp(-r2 * 6.) * .18;
        if (a < .01) discard;
        gl_FragColor = vec4(vCol * a, a * vA); }`
  }));
  nube.frustumCulled = false;
  const grupo = new THREE.Group(); grupo.add(nube); escena.add(grupo);

  /* ---- estado, resortes y entradas ---- */
  const sT = new Resorte(0, reduce ? 4 : 1.1, 1);
  const sMx = new Resorte(0, 1.6, .9), sMy = new Resorte(0, 1.6, .9);
  const sMwx = new Resorte(99, 2.4, 1), sMwy = new Resorte(99, 2.4, 1);
  const sDim = new Resorte(0, 1, 1), sIntro = new Resorte(0, .45, 1);
  let objT = 0, mx = 0, my = 0, mwx = 99, mwy = 99, fuerza = 0, ultimo = performance.now(), activo = true;
  let tiempo = 0;

  addEventListener('pointermove', e => {
    const nx = e.clientX / innerWidth * 2 - 1, ny = -(e.clientY / innerHeight * 2 - 1);
    const halfH = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) * camara.position.z, halfW = halfH * camara.aspect;
    const vx = nx * halfW - mwx, vy = ny * halfH - mwy;
    fuerza = Math.min(1.4, fuerza + Math.hypot(vx, vy) * .5);
    mx = nx; my = ny; mwx = nx * halfW; mwy = ny * halfH;
  }, { passive: true });
  addEventListener('pointerleave', () => { mwx = mwy = 99; });

  const redimensionar = () => {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camara.aspect = w / h; camara.updateProjectionMatrix();
    nebula.material.uniforms.uRes.value.set(w, h);
    uni.uSize.value = movil() ? 17 : 22;
  };
  let eraMovil = movil();
  addEventListener('resize', () => {
    redimensionar();
    if (movil() !== eraMovil) {
      eraMovil = movil(); formas = construirFormas();
      formas.forEach((f, k) => { geo.getAttribute('p' + k).array.set(f); geo.getAttribute('p' + k).needsUpdate = true; });
    }
  });
  redimensionar();

  // pausa cuando la pestaña no se ve
  document.addEventListener('visibilitychange', () => { activo = !document.hidden; if (activo) { ultimo = performance.now(); requestAnimationFrame(cuadro); } });

  window.MailoViaje = {
    objetivo: v => { objT = v; },
    dim: v => { sDim._obj = v; },
    intro: () => { sIntro._obj = 1; },
    fijar: v => { objT = v; sT.fijar(v); },
    paso: dt => cuadro(performance.now(), dt) // para pruebas con el panel oculto
  };
  sDim._obj = 0; sIntro._obj = reduce ? 1 : 0;
  if (reduce) { sIntro.fijar(1); }

  function cuadro(ahora, dtForzado) {
    const dt = dtForzado ?? Math.min((ahora - ultimo) / 1000, .05); ultimo = ahora;
    tiempo += dt;
    const T = sT.paso(objT, dt);
    const dim = sDim.paso(sDim._obj, dt), intro = sIntro.paso(sIntro._obj, dt);
    const px = sMx.paso(mx, dt), py = sMy.paso(my, dt);
    fuerza *= Math.pow(.04, dt);

    uni.uT.value = T; uni.uTime.value = tiempo; uni.uDim.value = dim; uni.uIntro.value = Math.min(1, Math.max(0, intro));
    uni.uFuerza.value = fuerza;
    uni.uMouse.value.set(sMwx.paso(mwx, dt), sMwy.paso(mwy, dt), 0);
    const nu = nebula.material.uniforms; nu.uT.value = T; nu.uTime.value = tiempo; nu.uMouse.value.set(px, py); nu.uDim.value = dim;
    estrellas.material.uniforms.uTime.value = tiempo; estrellas.material.uniforms.uDim.value = dim;

    // cámara con paralaje y leve giro del grupo
    camara.position.x = px * .35; camara.position.y = py * .22 + (T > 4 ? (T - 4) * .55 : 0);
    camara.lookAt(0, T > 4 ? (T - 4) * -.35 : 0, 0);
    grupo.rotation.y = px * .18; grupo.rotation.x = -py * .1;
    estrellas.rotation.y = tiempo * .006 + px * .04;

    renderer.render(escena, camara);
    if (activo && dtForzado === undefined) requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
}

/* ---------- scroll → capítulo ---------- */
const nav = $('.v-nav'), botones = nav ? $$('button', nav) : [];
const contSet = hacerDigitos($('.v-cont .num'), 2);
const lblCap = $('.v-cap-lbl b'), barra = $('.v-prog i');
let actual = -1;
const activar = k => {
  if (k === actual) return; actual = k;
  caps.forEach((c, i) => c.classList.toggle('on', i === k));
  botones.forEach((b, i) => i === k ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  pintarNum(contSet, k);
  if (lblCap) lblCap.textContent = caps[k].dataset.nombre || '';
};
const alScroll = () => {
  const r = viaje.getBoundingClientRect();
  const total = viaje.offsetHeight - innerHeight;
  const p = Math.min(Math.max(-r.top / total, 0), 1);
  const pos = p * (N_CAPS - 1);
  const k = Math.min(N_CAPS - 1, Math.round(pos));
  // la forma se queda quieta la mayor parte del tramo y cambia al final
  const base = Math.floor(pos), loc = pos - base;
  const t = base + (reduce ? Math.round(loc) : Math.min(1, Math.max(0, (loc - .35) / .5)));
  window.MailoViaje?.objetivo(Math.min(t, N_CAPS - 1));
  activar(k);
  if (barra) barra.style.transform = `scaleY(${p})`;
  // al salir del viaje se atenúa el fondo
  window.MailoViaje?.dim(r.bottom < innerHeight * 1.2 ? Math.min(1, (innerHeight * 1.2 - r.bottom) / innerHeight) : 0);
};
addEventListener('scroll', alScroll, { passive: true });
addEventListener('resize', alScroll);

const irA = k => {
  const total = viaje.offsetHeight - innerHeight;
  const y = viaje.offsetTop + total * (k / (N_CAPS - 1));
  scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
};
botones.forEach((b, i) => b.addEventListener('click', () => irA(i)));
$$('[data-ir]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); irA(+a.dataset.ir); }));

// enlace directo a un capítulo: index.html#cap-3
const enlaceCap = () => {
  const m = /^#cap-(\d)$/.exec(location.hash);
  if (!m) return false;
  const k = Math.min(N_CAPS - 1, +m[1]);
  const total = viaje.offsetHeight - innerHeight;
  scrollTo({ top: viaje.offsetTop + total * (k / (N_CAPS - 1)), behavior: 'auto' });
  return true;
};
addEventListener('hashchange', () => { if (enlaceCap()) alScroll(); });

/* ---------- botones magnéticos ---------- */
if (!reduce && matchMedia('(pointer:fine)').matches) {
  $$('.viaje .btn').forEach(b => {
    b.classList.add('mag');
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}

/* ---------- preloader ---------- */
const pre = $('.pre');
const terminar = () => {
  if (enlaceCap()) { const k = +location.hash.slice(5); window.MailoViaje?.fijar(Math.min(N_CAPS - 1, k)); }
  pre?.classList.add('fuera');
  window.MailoViaje?.intro();
  alScroll();
};
if (pre && !reduce && !/^#cap-\d$/.test(location.hash)) {
  const setP = hacerDigitos($('.pre-num'), 3), bar = $('.pre-barra i');
  const t0 = performance.now(), DUR = 1500;
  const tick = () => {
    const p = Math.min(1, (performance.now() - t0) / DUR), e = 1 - Math.pow(1 - p, 3);
    pintarNum(setP, Math.round(e * 100)); bar.style.transform = `scaleX(${e})`;
    if (p < 1) requestAnimationFrame(tick); else setTimeout(terminar, 250);
  };
  pintarNum(setP, 0);
  document.fonts?.ready.then(() => requestAnimationFrame(tick)) ?? requestAnimationFrame(tick);
  setTimeout(() => { if (!pre.classList.contains('fuera')) terminar(); }, 4500); // por si rAF está en pausa
} else terminar();

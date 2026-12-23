/* =========================================================
   Mailo · fondo inmersivo del panel
   Las partículas cuentan el estado del correo:
   · vacío     → sobre con un anillo en órbita detrás de la vista previa de cristal
   · cargado   → marco de luz que fluye alrededor de la vista previa
                 (cian = cargado, ámbar = avisos, rojo = errores, lima = listo)
   · copiado   → explosión y una ✓ que aparece a través del cristal
   ========================================================= */
import * as THREE from './js/vendor/three.module.min.js';
import { Resorte, muestrear2D, formaSobre, formaCheck, crearNebula, crearEstrellas } from './js/particulas.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('gl');
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { renderer = null; }
if (!renderer) {
  document.documentElement.classList.add('no-gl');
} else {
  const estrecho = () => innerWidth < 960;
  const N = estrecho() ? 4500 : 8000;
  const DPR = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(DPR);
  renderer.setClearColor(0x05060f, 1);
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, .1, 100);
  camara.position.set(0, 0, 6);

  const nebula = crearNebula(); escena.add(nebula);
  const estrellas = crearEstrellas(estrecho() ? 700 : 1400, DPR); escena.add(estrellas);

  /* ---- formas en tamaño unitario (se escalan en el shader) ---- */
  const anillo = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = 1.05 + (Math.random() - .5) * .08 + (Math.random() < .15 ? Math.random() * .25 : 0);
    anillo.set([Math.cos(a) * r, (Math.random() - .5) * .04, Math.sin(a) * r], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  const rnd = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) rnd[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('pSobre', new THREE.BufferAttribute(muestrear2D(formaSobre, N, { escala: 1, prof: .08 }), 3));
  geo.setAttribute('pCheck', new THREE.BufferAttribute(muestrear2D(formaCheck, N, { escala: 1, prof: .06 }), 3));
  geo.setAttribute('pAnillo', new THREE.BufferAttribute(anillo, 3));
  geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 4));

  const uni = {
    uTime: { value: 0 }, uPR: { value: DPR }, uSize: { value: estrecho() ? 15 : 18 },
    uW: { value: new THREE.Vector3(1, 0, 0) },          // sobre, ✓, marco
    uAnillo: { value: 1 }, uGiro: { value: 1 },
    uCentro: { value: new THREE.Vector2() }, uEsc: { value: 1 },
    uRect: { value: new THREE.Vector4(0, 0, 1, 1) },     // centro x, y, medio ancho, medio alto
    uColA: { value: new THREE.Color('#7B4DFF') }, uColB: { value: new THREE.Color('#22D3EE') },
    uBurst: { value: 0 }, uMouse: { value: new THREE.Vector3(99, 99, 0) }, uFuerza: { value: 0 },
    uIntro: { value: 0 }
  };
  const nube = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: uni,
    vertexShader: `
      attribute vec3 pSobre, pCheck, pAnillo; attribute vec4 aR;
      uniform float uTime, uPR, uSize, uAnillo, uGiro, uEsc, uBurst, uFuerza, uIntro;
      uniform vec3 uW, uColA, uColB, uMouse; uniform vec2 uCentro; uniform vec4 uRect;
      varying vec3 vCol; varying float vA;
      mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }
      void main(){
        vec3 dir = normalize(vec3(aR.y-.5, aR.z-.5, aR.w-.5) + 1e-4);
        // forma central: sobre o ✓, con un leve flotar
        vec3 sobre = pSobre; sobre.y += sin(uTime*.9)*.025; sobre.xz = rot(sin(uTime*.4)*.25) * sobre.xz;
        vec3 forma = (sobre * uW.x + pCheck * uW.y) * uEsc;
        // anillo en órbita (solo una parte de las partículas)
        vec3 an = pAnillo; an.xz = rot(uTime*.35*uGiro + aR.x*.2) * an.xz; an.yz = rot(1.15) * an.yz; an.xy = rot(-.35) * an.xy;
        float esAnillo = step(aR.y, .32) * uAnillo;
        forma = mix(forma, an * uEsc * 1.25, esAnillo);
        // marco que fluye alrededor de la vista previa (rectángulo redondeado tipo superelipse)
        float th = 6.28318 * fract(aR.x + uTime * .015 * (aR.z > .5 ? 1. : -1.));
        vec2 cs = vec2(cos(th), sin(th));
        vec2 q = sign(cs) * pow(abs(cs), vec2(.18));
        float off = (aR.z - .25) * .07 + pow(aR.w, 6.) * .35;
        vec3 marco = vec3(q * (uRect.zw + off), (aR.y - .5) * .12);
        marco.xy += uRect.xy - uCentro;
        vec3 pos = forma * (1. - uW.z) + marco * uW.z;
        pos.xy += uCentro;
        // dispersión mientras cambia de forma
        float m = max(max(uW.x, uW.y), uW.z);
        float ex = clamp((1. - m) * 2.2, 0., 1.);
        pos += dir * (ex * .9 + uBurst * (1.2 + aR.w * 2.5));
        pos += .01 * vec3(sin(uTime*.8 + aR.x*40.), cos(uTime*.7 + aR.y*40.), 0.);
        pos = mix(dir * (5. + aR.w * 6.), pos, uIntro);
        // el cursor las aparta
        vec2 d = pos.xy - uMouse.xy; float fu = exp(-dot(d,d) * 6.) * (.3 + uFuerza);
        pos.xy += normalize(d + 1e-4) * fu * .45; pos.z += fu * .4;
        vec4 mv = modelViewMatrix * vec4(pos, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (.5 + aR.z * .9) * (1. + esAnillo * .35) * (1. + ex * .5 + uBurst * .8 + fu) * uPR / -mv.z;
        float g = clamp(.5 + (pos.x - uCentro.x) * .18 + (pos.y - uCentro.y) * .12, 0., 1.);
        vec3 col = mix(uColA, uColB, g);
        if (aR.w > .985) col = vec3(.78, 1., .24);
        vCol = col * 1.25 + fu * .5 + uBurst * .4;
        vA = (.45 + aR.z * .55) * smoothstep(0., .3, uIntro) * mix(1., .75, uW.z);
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float r2 = dot(c,c);
        float a = exp(-r2 * 22.) + exp(-r2 * 6.) * .18; if (a < .01) discard;
        gl_FragColor = vec4(vCol * a, a * vA); }`
  }));
  nube.frustumCulled = false;
  escena.add(nube);

  /* ---- estados ---- */
  const COL = {
    vacio:   ['#7B4DFF', '#22D3EE'],
    atrae:   ['#4F7BFF', '#22D3EE'],
    cargado: ['#4F7BFF', '#22D3EE'],
    aviso:   ['#FF8A3D', '#FFD166'],
    error:   ['#FF3D6E', '#FF8A5C'],
    listo:   ['#22D3EE', '#C6FF3D'],
    copiado: ['#C6FF3D', '#22D3EE']
  };
  const r = (f = 1.3) => new Resorte(0, reduce ? 3 : f, 1);
  const sW = [new Resorte(1, 1.2, 1), r(1.2), r(1.2)], sAn = new Resorte(1, 1, 1), sGiro = new Resorte(1, .8, 1);
  const sEsc = new Resorte(1, 1.4, .8), sIntro = new Resorte(0, .5, 1), sBurst = new Resorte(0, 1.6, .55);
  const sCx = new Resorte(0, 3, 1), sCy = new Resorte(0, 3, 1);
  const colA = new THREE.Color(COL.vacio[0]), colB = new THREE.Color(COL.vacio[1]);
  let obj = { w: [1, 0, 0], anillo: 1, giro: 1, esc: 1, colA: new THREE.Color(COL.vacio[0]), colB: new THREE.Color(COL.vacio[1]) };
  let base = 'vacio', tCelebra = 0;

  const fijarEstado = nombre => {
    const c = COL[nombre] || COL.cargado;
    obj.colA.set(c[0]); obj.colB.set(c[1]);
    if (nombre === 'vacio' || nombre === 'atrae') { obj.w = [1, 0, 0]; obj.anillo = 1; obj.giro = nombre === 'atrae' ? 4 : 1; obj.esc = nombre === 'atrae' ? 1.2 : 1; }
    else if (nombre === 'copiado') { obj.w = [0, 1, 0]; obj.anillo = 0; obj.giro = 1; obj.esc = 1; }
    else { obj.w = [0, 0, 1]; obj.anillo = 0; obj.giro = 1; obj.esc = 1; }
  };
  window.MailoFondo = {
    estado: nombre => { if (nombre !== 'atrae') base = nombre; if (!tCelebra) fijarEstado(nombre); },
    celebrar: () => {
      if (!reduce) sBurst.v += 9;
      tCelebra = 2.2; fijarEstado('copiado');
    },
    paso: dt => cuadro(performance.now(), dt) // para pruebas con el panel oculto
  };

  /* ---- vista previa → coordenadas del mundo ---- */
  const destino = document.querySelector('.pv-mail');
  const mundo = () => {
    const halfH = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) * camara.position.z;
    const k = 2 * halfH / innerHeight;
    const b = destino.getBoundingClientRect();
    const cx = (b.left + b.width / 2 - innerWidth / 2) * k, cy = -(b.top + b.height / 2 - innerHeight / 2) * k;
    return { cx, cy, hw: b.width / 2 * k, hh: b.height / 2 * k, k };
  };

  /* ---- entradas ---- */
  let mwx = 99, mwy = 99, fuerza = 0, px = 0, py = 0;
  addEventListener('pointermove', e => {
    const halfH = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) * camara.position.z, halfW = halfH * camara.aspect;
    const nx = e.clientX / innerWidth * 2 - 1, ny = -(e.clientY / innerHeight * 2 - 1);
    fuerza = Math.min(1.3, fuerza + Math.hypot(nx * halfW - mwx, ny * halfH - mwy) * .5);
    mwx = nx * halfW; mwy = ny * halfH; px = nx; py = ny;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mwx = mwy = 99; });
  const sMx = new Resorte(99, 2.4, 1), sMy = new Resorte(99, 2.4, 1), sPx = new Resorte(0, 1.4, 1), sPy = new Resorte(0, 1.4, 1);

  const redimensionar = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
    nebula.material.uniforms.uRes.value.set(innerWidth, innerHeight);
  };
  addEventListener('resize', redimensionar); redimensionar();

  let ultimo = performance.now(), tiempo = 0, activo = true, primera = true;
  document.addEventListener('visibilitychange', () => { activo = !document.hidden; if (activo) { ultimo = performance.now(); requestAnimationFrame(cuadro); } });
  sIntro._o = 1; if (reduce) sIntro.fijar(1);

  function cuadro(ahora, dtF) {
    const dt = dtF ?? Math.min((ahora - ultimo) / 1000, .05); ultimo = ahora; tiempo += dt;
    if (tCelebra > 0) { tCelebra -= dt; if (tCelebra <= 0) { tCelebra = 0; fijarEstado(base); } }
    const w = sW.map((s, i) => s.paso(obj.w[i], dt));
    uni.uW.value.set(w[0], w[1], w[2]);
    uni.uAnillo.value = sAn.paso(obj.anillo, dt);
    uni.uGiro.value = sGiro.paso(obj.giro, dt);
    uni.uBurst.value = Math.max(0, sBurst.paso(0, dt));
    uni.uIntro.value = Math.min(1, Math.max(0, sIntro.paso(1, dt)));
    colA.lerp(obj.colA, 1 - Math.pow(.02, dt)); colB.lerp(obj.colB, 1 - Math.pow(.02, dt));
    uni.uColA.value.copy(colA); uni.uColB.value.copy(colB);

    const m = mundo();
    if (primera) { sCx.fijar(m.cx); sCy.fijar(m.cy); primera = false; }
    const cx = sCx.paso(m.cx, dt), cy = sCy.paso(m.cy, dt);
    uni.uCentro.value.set(cx, cy);
    uni.uRect.value.set(m.cx, m.cy, m.hw + 6 * m.k, m.hh + 6 * m.k);
    uni.uEsc.value = Math.min(m.hw * .78, m.hh * .95, 2.1) * sEsc.paso(obj.esc, dt);

    fuerza *= Math.pow(.04, dt);
    uni.uFuerza.value = fuerza; uni.uTime.value = tiempo;
    uni.uMouse.value.set(sMx.paso(mwx, dt), sMy.paso(mwy, dt), 0);
    const ppx = sPx.paso(px, dt), ppy = sPy.paso(py, dt);
    const nu = nebula.material.uniforms; nu.uTime.value = tiempo; nu.uMouse.value.set(ppx, ppy); nu.uT.value = 1.6;
    estrellas.material.uniforms.uTime.value = tiempo;
    estrellas.rotation.y = tiempo * .006 + ppx * .04;
    // la cámara queda fija para que el marco coincida con la vista previa al píxel

    if (!document.documentElement.classList.contains('cs-abierta')) renderer.render(escena, camara); // descansa mientras la casita ocupa la pantalla
    if (activo && dtF === undefined) requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
}

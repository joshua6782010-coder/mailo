/* =========================================================
   Mailo · piezas compartidas de las escenas de partículas
   (landing: viaje.js · panel: fondo-panel.js)
   ========================================================= */
import * as THREE from './vendor/three.module.min.js';

/* ---------- resorte (segundo orden, criticamente amortiguado) ---------- */
export class Resorte {
  constructor(v = 0, f = 2.2, z = 1) { this.x = v; this.y = v; this.v = 0; this.k = (2 * Math.PI * f) ** 2; this.c = 2 * z * 2 * Math.PI * f; }
  paso(obj, dt) { dt = Math.min(dt, 1 / 30); const a = this.k * (obj - this.y) - this.c * this.v; this.v += a * dt; this.y += this.v * dt; return this.y; }
  fijar(v) { this.y = v; this.v = 0; }
}


/* ---- muestreo de formas 2D dibujadas en canvas ---- */
export const LADO = 400;
export const muestrear2D = (dibujar, n, { escala = 2.6, prof = .18, ox = 0, oy = 0 } = {}) => {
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

export const formaIsotipo = g => {
  g.save(); g.translate(20, 20); g.scale(360 / 120, 360 / 120);
  g.lineWidth = 15;
  g.stroke(new Path2D('M26 72 V38 Q26 30 33 34 L60 58 L87 34 Q94 30 94 38 V92'));
  g.fill(new Path2D('M18.5 64 V99 L12.5 109 Q10.5 113.5 15 111.5 L29 103.5 Q33.5 101 33.5 95.5 V64 Z'));
  g.beginPath(); g.arc(104, 19, 8, 0, 7); g.fill();
  g.restore();
};
export const formaSobre = g => {
  g.globalAlpha = .16; g.beginPath(); g.roundRect(50, 100, 300, 210, 26); g.fill();
  g.globalAlpha = 1; g.lineWidth = 7; g.beginPath(); g.roundRect(50, 100, 300, 210, 26); g.stroke();
  g.beginPath(); g.moveTo(62, 116); g.lineTo(200, 222); g.lineTo(338, 116); g.stroke();
  g.globalAlpha = .45; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 296); g.lineTo(158, 208); g.moveTo(336, 296); g.lineTo(242, 208); g.stroke();
  g.globalAlpha = 1; g.beginPath(); g.arc(338, 104, 20, 0, 7); g.fill();
};
export const formaChat = g => {
  g.globalAlpha = .16; g.beginPath(); g.roundRect(55, 80, 290, 200, 64); g.fill();
  g.globalAlpha = 1; g.lineWidth = 7; g.beginPath(); g.roundRect(55, 80, 290, 200, 64); g.stroke();
  g.beginPath(); g.moveTo(118, 272); g.lineTo(92, 336); g.lineTo(178, 279); g.stroke();
  [140, 200, 260].forEach(x => { g.beginPath(); g.arc(x, 180, 17, 0, 7); g.fill(); });
};
export const formaTelefono = g => {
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

export const formaCheck = g => {
  g.lineWidth = 46; g.beginPath(); g.moveTo(80, 210); g.lineTo(165, 292); g.lineTo(322, 112); g.stroke();
};

/* ---- nebulosa: plano a pantalla completa con fbm ---- */
export const crearNebula = () => {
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
  return nebula;
};

/* ---- estrellas que titilan ---- */
export const crearEstrellas = (NE, DPR) => {
  const est = new Float32Array(NE * 3), estR = new Float32Array(NE);
  for (let i = 0; i < NE; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(14 + Math.random() * 26);
    v.z = -Math.abs(v.z) - 2; est.set([v.x, v.y, v.z], i * 3); estR[i] = Math.random();
  }
  const gEst = new THREE.BufferGeometry();
  gEst.setAttribute('position', new THREE.BufferAttribute(est, 3));
  gEst.setAttribute('aR', new THREE.BufferAttribute(estR, 1));
  return new THREE.Points(gEst, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: DPR }, uDim: { value: 0 } },
    vertexShader: `attribute float aR; uniform float uTime, uPR; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
        vA = .35 + .65 * (sin(uTime*(.6+aR*2.) + aR*40.)*.5+.5);
        gl_PointSize = (1. + aR*2.2) * uPR; }`,
    fragmentShader: `varying float vA; uniform float uDim; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.,d);
      gl_FragColor = vec4(vec3(.85,.9,1.), a*vA*(1.-uDim*.4)); }`
  }));
};

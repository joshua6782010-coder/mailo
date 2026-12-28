/* =========================================================
   Mailo · batalla en equipo: el escenario en 3D
   Solo dibuja: las reglas y posiciones salen de batalla-sim.js (plano z = 0),
   así todas las pantallas siguen calculando la misma partida.
   Isla de pan de jengibre con betún de nieve que se esculpe con cada explosión.
   ========================================================= */
import * as T from './js/vendor/three.module.min.js';
import { ANCHO, MURO, GRUESO, terreno, suelo } from './batalla-sim.js?v=8';

const V = T.Vector3, C = (h, k = new T.Color()) => k.set(h);
/* ---------- piezas de colores unidas en una sola malla (un solo dibujo por personaje) ---------- */
const ESF = new T.SphereGeometry(1, 18, 13), CIL = new T.CylinderGeometry(1, 1, 1, 14), CONO = new T.ConeGeometry(1, 1, 16), CUBO = new T.BoxGeometry(1, 1, 1), ARO = new T.TorusGeometry(1, .3, 8, 20), GANCHO = new T.TorusGeometry(1, .3, 8, 14, Math.PI);
const junta = partes => {
  const pos = [], nor = [], col = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), n3 = new T.Matrix3(), v = new V(), c = new T.Color();
  for (const [geo, color, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0] of partes) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal; m.compose(new V(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new V(sx, sy, sz)); n3.getNormalMatrix(m); C(color, c);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  }
  const g = new T.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); return g;
};
const ojos3 = (x, y, r = 3.4, s = 3.5) => [-1, 1].flatMap(l => [[ESF, '#fff', x, y, l * s, r, r * 1.15, r], [ESF, '#12152F', x + r * .72, y + .3, l * s * .93, r * .5, r * .62, r * .5]]);
const gorro3 = (x, y, r, col) => [[ARO, '#fff', x, y, 0, r, r, r * 1.1, Math.PI / 2], [CONO, col, x - r * .12, y + r * .75, 0, r * .95, r * 1.6, r * .95, 0, 0, .15], [CONO, col, x - r * .75, y + r * 1.45, 0, r * .42, r * 1.2, r * .42, 0, 0, 1.25], [ESF, '#fff', x - r * 1.4, y + r * 1.55, 0, r * .36]];
const FIGURA = {
  muneco: c => [[ESF, '#fff', 0, 10, 0, 12, 11, 12], [ESF, '#fff', 0, 26, 0, 9.6], [ARO, c, 0, 18.6, 0, 7.6, 7.6, 9, Math.PI / 2], [CUBO, c, 7, 13.5, 5, 3, 8, 4, 0, 0, .25], [CONO, '#FF8A2B', 12.5, 25, 0, 1.9, 9, 1.9, 0, 0, -Math.PI / 2], [ESF, '#12152F', 11.6, 12, 0, 1.4], [ESF, '#12152F', 11.2, 6.5, 0, 1.4], ...[-1, 1].map(l => [CIL, '#7A4A2A', 0, 18, l * 14, .9, 10, .9, l * 1.1]), ...ojos3(7.4, 28.6), ...gorro3(0, 33.4, 8, c)],
  pinguino: c => [[ESF, '#2A3166', 0, 14, 0, 10.5, 14, 11], [ESF, '#fff', 3.4, 12, 0, 8.6, 11.5, 9], [ESF, '#2A3166', 0, 27, 0, 8.4], [ESF, '#fff', 3, 26, 0, 6.4, 6.4, 6.8], [CONO, '#FFA41F', 11, 25, 0, 2.6, 7, 3.4, 0, 0, -Math.PI / 2], ...[-1, 1].flatMap(l => [[ESF, '#2A3166', -1, 14, l * 11, 3.6, 9, 2.2, l * -.45], [ESF, '#FFA41F', 4, 1.4, l * 5, 5.4, 1.7, 3.2]]), [ARO, c, 0, 20.4, 0, 7.4, 7.4, 8, Math.PI / 2], ...ojos3(6.4, 29, 3, 3.2), ...gorro3(-.5, 33.6, 6.8, c)],
  oso: c => [[ESF, '#EAF0FF', 0, 13, 0, 14.5, 13.5, 14], [ESF, '#EAF0FF', 3, 29, 0, 10.4, 9.4, 10.4], [ESF, '#fff', 11, 26.4, 0, 5, 4, 5], [ESF, '#12152F', 15.4, 27.6, 0, 2, 1.6, 2.4], ...[-1, 1].flatMap(l => [[ESF, '#EAF0FF', 0, 37, l * 7.6, 3.4], [ESF, '#FFB3C1', 1.4, 37, l * 7.6, 2.2], [ESF, '#D8E2FB', 3, 3.4, l * 8, 7, 4, 5], [ESF, '#EAF0FF', 7, 16, l * 12, 7, 4.2, 4.2]]), [ARO, c, 1, 21, 0, 10, 10, 10, Math.PI / 2], [CUBO, c, 11, 15, 6, 3, 9, 4.4, 0, 0, .2], ...ojos3(9, 32.4, 3, 4), ...gorro3(1, 37.6, 5.6, c)],
  duende: c => [[CONO, '#1F9D6B', 0, 12, 0, 11, 22, 11], [ARO, '#12152F', 0, 9.6, 0, 7.2, 7.2, 5, Math.PI / 2], [CUBO, '#FFC857', 7.8, 9.6, 0, 2, 4, 4.4], [ESF, '#F6C79E', 0, 26, 0, 9], ...[-1, 1].flatMap(l => [[CONO, '#F6C79E', -1, 27, l * 12, 2.6, 9, 2, l * 1.4], [CIL, '#1F9D6B', 1, 15.5, l * 9, 2.3, 9, 2.3, l * .8], [ESF, '#C81F38', 4, 1.8, l * 4.6, 6, 2.4, 3], [ESF, '#FFC857', 10.4, 3.6, l * 4.6, 1.4]]), [ESF, '#F09A7A', 9.6, 24.6, 0, 2.3], [ARO, c, 0, 18, 0, 6, 6, 8, Math.PI / 2], ...ojos3(6.8, 27.8, 3.1, 3.4), ...gorro3(-.3, 32, 8, c)]
};
const FIESTA = ['#FF5C74', '#22D3EE', '#C6FF3D', '#7B4DFF', '#FF9F43'], X90 = -Math.PI / 2;
const regalo3 = (x, y, z, r, a, b) => [[CUBO, a, x, y, z, r * 2], [CUBO, b, x, y, z, r * 2.08, r * 2.08, r * .5], [CUBO, b, x, y, z, r * .5, r * 2.08, r * 2.08], [ESF, b, x - r * .45, y + r * 1.25, z, r * .5, r * .34, r * .3, 0, 0, .5], [ESF, b, x + r * .45, y + r * 1.25, z, r * .5, r * .34, r * .3, 0, 0, -.5]];
const ARMA = { // apuntan a +x, centradas en la mano
  bazuca: () => [[CIL, '#7B4DFF', 0, 0, 0, 4.6, 30, 4.6, 0, 0, X90], [CIL, '#4A2AA8', 15, 0, 0, 6.4, 6, 6.4, 0, 0, X90], [CIL, '#12152F', 18.2, 0, 0, 4.8, .6, 4.8, 0, 0, X90], [CIL, '#4A2AA8', -14, 0, 0, 5.6, 4, 5.6, 0, 0, X90], [CIL, '#FFC857', 3, 0, 0, 5, 3, 5, 0, 0, X90], [CUBO, '#12152F', -2, -6, 0, 3, 7, 3]],
  esfera: () => [[ESF, '#E5324B', 0, 0, 0, 7.4], [ARO, '#FFC857', 0, 0, 0, 7.1, 7.1, 3, Math.PI / 2], [CIL, '#FFC857', 0, 8, 0, 2.4, 3, 2.4], [ARO, '#FFC857', 0, 11, 0, 1.9]],
  baston: () => [...Array.from({ length: 6 }, (_, i) => [CIL, i % 2 ? '#fff' : '#E5324B', -11 + i * 4, 0, 0, 2.4, 4, 2.4, 0, 0, X90]), [GANCHO, '#fff', 11, 5, 0, 5, 5, 7, 0, 0, X90], [ESF, '#E5324B', 11, 10, 0, 2.6]],
  rafaga: () => [[CUBO, '#1F9D6B', -4, 0, 0, 18, 7, 7], ...[[1.8, 1.8], [-1.8, 1.8], [1.8, -1.8], [-1.8, -1.8]].map(([a, b]) => [CIL, '#0F5C3E', 11, a, b, 1.5, 14, 1.5, 0, 0, X90]), [ESF, '#fff', -5, 6, 0, 5], [CUBO, '#12152F', -7, -6, 0, 3, 7, 3]],
  carambano: () => [[CONO, '#A9E6FF', 6, 0, 0, 4.4, 32, 4.4, 0, 0, X90], [CONO, '#E9FAFF', 3, 1.5, 1.5, 2.6, 24, 2.6, 0, 0, X90]],
  chimenea: () => [[CUBO, '#B8453A', 0, 0, 0, 13, 15, 13], ...[-4, 0, 4].map(y => [CUBO, '#7E2B25', 0, y, 0, 13.3, .8, 13.3]), [CUBO, '#fff', 0, 9, 0, 16, 4, 16], [ESF, '#C6FF3D', 0, 13, 0, 3.4]],
  pinata: () => [[ESF, '#FFC857', 0, 0, 0, 6], ...[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z], i) => [CONO, FIESTA[i % 5], x * 9, y * 9, z * 9, 3.2, 10, 3.2, z * Math.PI / 2, 0, x ? -x * Math.PI / 2 : y < 0 ? Math.PI : 0])],
  vela: () => [...[[0, 3.2], [-2.8, -1.8], [2.8, -1.8]].map(([x, z]) => [CIL, '#E5324B', x, 0, z, 2.8, 16, 2.8]), [CIL, '#FFC857', 0, 0, 0, 6.5, 2.4, 6.5], [CIL, '#fff', 0, 10, 0, .6, 5, .6], [ESF, '#FF9F43', 0, 13.5, 0, 2.2, 3.4, 2.2], [ESF, '#FFF3B0', 0, 13, 0, 1.2, 2, 1.2]],
  bola: () => [[ESF, '#fff', 0, 0, 0, 15], [ESF, '#DDE7FF', 6, 7, 8, 7], [ESF, '#DDE7FF', -7, -5, 7, 7], [ESF, '#C9D8FF', -4, 9, -7, 7], [CIL, '#7A4A2A', 9, -8, 6, .9, 14, .9, .6, 0, .8], [CONO, '#FF8A2B', -9, 9, 5, 2, 9, 2, .5, 0, .8]],
  reno: () => [...[[-8, -3.4], [-8, 3.4], [6, -3.4], [6, 3.4]].map(([x, z]) => [CIL, '#6B3F22', x, -11, z, 1.6, 11, 1.6]), [ESF, '#A5673F', -1, -2, 0, 12, 7, 6.6], [CIL, '#A5673F', 10, 5, 0, 3.2, 12, 3.2, 0, 0, -.6], [ESF, '#A5673F', 15, 11, 0, 6.4, 5, 5], [ESF, '#FF2F47', 21.5, 11.5, 0, 2.8], [ESF, '#fff', -12, 1, 0, 3], [ARO, '#1F9D6B', 9, 4, 0, 4, 4, 6, 1.1, .5], ...[-1, 1].flatMap(l => [[CIL, '#6B3F22', 12, 20, l * 4, .9, 11, .9, l * .3], [CIL, '#6B3F22', 14.4, 21, l * 5, .8, 6, .8, 0, 0, -.9]]), ...ojos3(17.4, 14, 2.2, 2.6)],
  trineo: () => [[CUBO, '#C81F38', 0, 0, 0, 30, 8, 14], [CUBO, '#C81F38', -14, 7, 0, 4, 14, 14], [CUBO, '#FFC857', 0, 4.4, 0, 31, 1.4, 15], ...[-6, 6].map(z => [CIL, '#FFC857', 1, -7, z, 1, 36, 1, 0, 0, X90]), ...regalo3(-5, 9, -2, 5, '#1F9D6B', '#fff'), ...regalo3(6, 8, 2, 4, '#7B4DFF', '#FFC857')],
  estrella: () => [[ESF, '#FFC857', 0, 0, 0, 7], ...Array.from({ length: 5 }, (_, i) => { const a = i * Math.PI * .4 + Math.PI / 2; return [CONO, i % 2 ? '#FFE29A' : '#FFD466', Math.cos(a) * 10, Math.sin(a) * 10, 0, 5, 12, 4, 0, 0, a - Math.PI / 2]; }), ...ojos3(0, 1, 1.9, 1.6).map(p => { const [g, c, x, y, z, ...r] = p; return [g, c, z * 1.6, y, 6.4 + x * .4, ...r]; })],
  mega: () => regalo3(0, 0, 0, 9, '#1F9D6B', '#FFC857'),
  santa: () => [[ESF, '#FFC21F', 0, 0, 0, 9.4], [ARO, '#fff', 0, 0, 0, 9.1, 9.1, 4, Math.PI / 2], [CIL, '#fff', 0, 10, 0, 3, 3, 3], ...Array.from({ length: 5 }, (_, i) => { const a = i * Math.PI * .4 + Math.PI / 2; return [CONO, '#FFF3B0', Math.cos(a) * 3.4, 17 + Math.sin(a) * 3.4, 0, 1.9, 5, 1.6, 0, 0, a - Math.PI / 2]; }), ...[0, 1, 2, 3].map(i => [ESF, i % 2 ? '#E5324B' : '#1F9D6B', Math.cos(i * 1.57) * 9.6, 0, Math.sin(i * 1.57) * 9.6, 1.6])],
  napalm: () => [[CIL, '#E5324B', 0, 0, 0, 5, 18, 5, 0, 0, X90], [CONO, '#FF9F43', 13, 0, 0, 5, 9, 5, 0, 0, X90], [CIL, '#FFC857', -3, 0, 0, 5.3, 3, 5.3, 0, 0, X90], [CUBO, '#FFC857', -9, 0, 0, 5, 14, 1.4], [CUBO, '#FFC857', -9, 0, 0, 5, 1.4, 14]]
};
const NIEVE = () => [[ESF, '#fff', 0, 0, 0, 7], [ESF, '#DDE7FF', 2, 2, 3, 4.6]], CHISPA = () => [[ESF, '#FFC857', 0, 0, 0, 4.4], [ESF, '#FF5C74', 2, 1, 2, 2.6]], COPO = () => [[ESF, '#fff', 0, 0, 0, 3.6]];
const TORRETA = c => [[CIL, '#4A2AA8', 0, 4, 0, 13, 8, 13], [CIL, '#7B4DFF', 0, 9, 0, 10, 4, 10], ...Array.from({ length: 8 }, (_, i) => [ESF, i % 2 ? '#FFC857' : '#fff', Math.cos(i * .785) * 12.6, 5, Math.sin(i * .785) * 12.6, 1.7])], CABEZA = c => [[ESF, c, 0, 0, 0, 10, 9, 10], [CIL, '#12152F', 13, 3, 0, 3.6, 18, 3.6, 0, 0, X90 + .35], [CIL, '#FFC857', 20.5, 5.8, 0, 4.8, 3.5, 4.8, 0, 0, X90 + .35], [ARO, '#fff', 0, 0, 0, 9.4, 9.4, 4, Math.PI / 2], ...ojos3(6.6, 4.4, 2.6, 4), ...gorro3(-2, 8.4, 6, c)];
const PARACAIDAS = c => [...Array.from({ length: 8 }, (_, i) => { const a = i * .785; return [ESF, i % 2 ? '#fff' : c, Math.cos(a) * 15, 60, Math.sin(a) * 15, 13, 11, 13]; }), [ESF, c, 0, 67, 0, 18, 9, 18], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [CIL, '#fff', x * 11, 38, z * 7, .5, 42, .5, z * .22, 0, x * -.3])];
const ANGEL = () => [...FIGURA.pinguino('#FFC857').filter((_, i) => i < 12).map(p => p[1] === '#2A3166' ? [p[0], '#FDFBFF', ...p.slice(2)] : p), ...ojos3(6.4, 29, 3, 3.2), [ARO, '#FFD54A', 0, 42, 0, 7, 7, 5, Math.PI / 2], ...[-1, 1].flatMap(l => [[ESF, '#fff', -7, 22, l * 15, 3, 12, 8, l * -.7], [ESF, '#EAF0FF', -8, 16, l * 21, 2.6, 9, 6, l * -1]]), [CIL, '#FFC21F', 18, 24, 0, 1.1, 18, 1.1, 0, 0, X90 + .25], [CONO, '#FFC21F', 28, 26.6, 0, 5, 7, 5, 0, 0, Math.PI / 2 + .25]];
const CORAZON = () => [[ESF, '#FF3B5C', -5, 6, 0, 7, 7, 5], [ESF, '#FF3B5C', 5, 6, 0, 7, 7, 5], [CONO, '#FF3B5C', 0, -4.6, 0, 11.2, 16, 5, Math.PI], [ESF, '#FF3B5C', 0, 2, 0, 8, 6, 5], [ESF, '#FFC1CC', -7, 9, 3.4, 2.4, 2, 1.4], [CUBO, '#fff', 0, 3, 5, 10, 3, 2], [CUBO, '#fff', 0, 3, 5, 3, 10, 2]];
const PINO = () => [[CIL, '#7A4A2A', 0, 4, 0, 3, 12, 3], ...[[14, 17, 20], [30, 13, 18], [43, 9, 15]].flatMap(([y, r, h], i) => [[CONO, ['#1F8F5F', '#27A56E', '#31B97D'][i], 0, y, 0, r, h, r], [CONO, '#fff', 0, y + h * .3, 0, r * .52, h * .5, r * .52]]), ...FIESTA.map((c, i) => [ESF, c, Math.cos(i * 2.4) * (14 - i * 2), 10 + i * 7, Math.sin(i * 2.4) * (14 - i * 2), 2]), [ESF, '#FFC857', 0, 53, 0, 3.2]];
const DULCE = () => [...Array.from({ length: 7 }, (_, i) => [CIL, i % 2 ? '#fff' : '#E5324B', 0, 3 + i * 6, 0, 3.4, 6, 3.4]), [GANCHO, '#fff', 8, 42, 0, 8, 8, 11], [ESF, '#E5324B', 16, 42, 0, 3.4]];

/* ---------- isla: campo de densidad + "surface nets" por tramos ---------- */
const PASO = 10, Z0 = -160, NZ = 32, Y0 = -50, NX = ANCHO / PASO, TRAMO = 30;
const alturaDe = Ti => (x, z) => {
  const f = z > 0 ? z : -z, borde = (z > 0 ? 128 : 118) + 16 * Math.sin(x * .013 + (z > 0 ? 0 : 2)), k = Math.max(0, Math.min(1, (f - borde * .56) / (borde * .44))), lomo = Math.min(1, f / 45);
  const h = suelo(Ti, Math.max(0, Math.min(ANCHO, x))) - (z > 0 ? z * .2 : 0) + lomo * (6 * Math.sin(x * .031 + z * .05) + 4 * Math.sin(x * .07 - z * .03)); return [h + (-75 - h) * k * k * (3 - 2 * k), h]; // con acantilado, y sin él (para saber qué tan hondo se ve)
};
const matTerreno = () => {
  const m = new T.MeshStandardMaterial({ roughness: .82 }), n = h => { const c = C(h); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4))})`; };
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 capa; varying vec2 vCapa; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCapa = capa; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vCapa; varying vec3 vP; float az(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }`).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 pared; float pr = vCapa.x;
      if (vCapa.y > .5) { float fila = floor(vP.y / 22.), lx = (abs(vP.x - ${MURO}.) > ${GRUESO - 5}. ? vP.z : vP.x) + mod(fila, 2.) * 17., junta = min(abs(fract(vP.y / 22.) - .5) * -1. + .5, 1.); float jx = abs(fract(lx / 34.) - .5); float l = max(smoothstep(.10, .04, fract(vP.y / 22.)), smoothstep(.45, .48, jx)); pared = mix(mix(${n('#7FD3F5')}, ${n('#A9E6FF')}, az(vec2(fila, floor(lx / 34.)))), ${n('#EFFBFF')}, l); }
      else {
        float on = 7. * sin(vP.x * .035 + vP.z * .03) + 3. * sin(vP.x * .09), f = pr + on, banda = fract(f / 62.);
        pared = mix(${n('#B96F35')}, ${n('#8E4E24')}, smoothstep(.46, .5, banda) - smoothstep(.96, 1., banda));
        pared = mix(pared, ${n('#F3D9A8')}, smoothstep(.44, .46, banda) * (1. - smoothstep(.52, .54, banda)));
        vec2 q = vec2(vP.x + vP.z * .6, vP.y) / 30.; vec2 id = floor(q), d = fract(q) - .5 - (vec2(az(id), az(id + 7.)) - .5) * .5; float a = az(id + 3.);
        if (a > .72 && pr > 26.) { vec3 dulce = a > .93 ? ${n('#FF5C74')} : a > .86 ? ${n('#C6FF3D')} : a > .79 ? ${n('#22D3EE')} : ${n('#5C2E14')}; float r = length(d); pared = mix(pared, dulce, smoothstep(.17, .14, r)); }
        float goteo = 13. + 6. * sin(vP.x * .11 + vP.z * .07) + 4. * sin(vP.x * .23 - vP.z * .13); pared = mix(${n('#FBFDFF')}, pared, smoothstep(goteo - 1.5, goteo + 1.5, pr));
      }
      diffuseColor.rgb = pared;`);
  }; return m;
};

export const crear = padre => {
  const lz = document.createElement('canvas'); lz.className = 'be-3d'; lz.setAttribute('aria-hidden', 'true');
  const R = new T.WebGLRenderer({ canvas: lz, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NoToneMapping; padre.prepend(lz);
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches, esc = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 60, 7000); let W = 1, H = 1, dpr = Math.min(devicePixelRatio || 1, 1.5), giro = 0, alza = 0, t = 0;
  { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); for (const [a, b] of [[0, '#2F7FE0'], [.45, '#7CC4F7'], [.7, '#CDEBFF'], [1, '#FFF1DC']]) g.addColorStop(a, b); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; esc.background = tx; }
  esc.fog = new T.Fog('#BFE4FB', 1900, 5200); const cielo = new T.HemisphereLight('#DCEFFF', '#D9B48C', 1.6); esc.add(cielo); const sol = new T.DirectionalLight('#FFF4E0', 2.3); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = 1.5; esc.add(sol, sol.target);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), matRojo = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: '#FF2F47', emissiveIntensity: .75 }), malla = (g, m = mat, sombra = true) => { const o = new T.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = sombra; return o; };
  const memo = new Map(), geo = (k, f) => memo.get(k) || (memo.set(k, junta(f())), memo.get(k)), gFig = (tipo, col) => geo('f' + tipo + col, () => FIGURA[tipo](col)), gArma = k => geo('a' + k, ARMA[k]);

  /* mar, nubes y montañas lejanas */
  const gMar = new T.PlaneGeometry(5200, 3600, 104, 72); gMar.rotateX(-Math.PI / 2); const uT = { value: 0 }, mMar = new T.MeshStandardMaterial({ color: '#1CA6DE', roughness: .22, transparent: true, opacity: .86, flatShading: true });
  mMar.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += sin(position.x * .021 + uT * 1.5) * 3.4 + sin(position.z * .034 - uT * 1.1 + position.x * .012) * 3.;'); };
  const mar = new T.Mesh(gMar, mMar); mar.position.set(MURO, 45, -700); mar.receiveShadow = true; esc.add(mar);
  const fondoMar = new T.Mesh(new T.PlaneGeometry(9000, 6000).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0E6FB3' })); fondoMar.position.set(MURO, -45, -1200); esc.add(fondoMar);
  let z = 7; const az = () => (z = (z * 16807) % 2147483647) / 2147483647, lejos = [], nube = [];
  for (let i = 0; i < 11; i++) { const x = -1500 + i * 480 + az() * 160, h = 260 + az() * 330, w = 230 + az() * 160, p = -1500 - az() * 700; lejos.push([CONO, '#7FA6DA', x, h / 2 - 30, p, w, h, w], [CONO, '#fff', x, h * .8 - 30, p, w * .43, h * .43, w * .43]); }
  for (let i = 0; i < 9; i++) { const x = -1300 + i * 540 + az() * 200, y = 640 + az() * 330, p = -1300 - az() * 600; for (let k = 0; k < 5; k++) nube.push([ESF, '#fff', x + (k - 2) * 62, y + (k % 2) * 26, p + az() * 40, 62 + az() * 34, 42 + az() * 18, 50]); }
  const mNube = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#9CC4EA', emissiveIntensity: .35 }), nubes = malla(junta(nube), mNube, false); esc.add(malla(junta(lejos), mat, false), nubes);
  const nCopos = innerWidth < 800 ? 160 : 340, gN = new T.BufferGeometry(), pN = new Float32Array(nCopos * 3); for (let i = 0; i < nCopos; i++) { pN[i * 3] = az() * 1600 - 800; pN[i * 3 + 1] = az() * 900; pN[i * 3 + 2] = az() * 520 - 200; } gN.setAttribute('position', new T.BufferAttribute(pN, 3)); const nevada = new T.Points(gN, new T.PointsMaterial({ color: '#fff', size: 5, transparent: true, opacity: .9, sizeAttenuation: true })); nevada.frustumCulled = false; esc.add(nevada);

  /* isla */
  const mT = matTerreno(), tramos = []; for (let i = 0; i < NX / TRAMO; i++) { const o = malla(new T.BufferGeometry(), mT); o.frustumCulled = false; tramos.push(o); esc.add(o); }
  let isla = null; const decor = new T.Group(); esc.add(decor);
  const dens = (I, x, y, hz, zz, hoyos) => { let d = hz - y; const m = Math.min(GRUESO - Math.abs(x - MURO), I.T.muro - y, 48 - Math.abs(zz), y - hz + 22); I.m = m > d; if (I.m) d = m; const zq = zz < 0 ? zz * zz * .75 : zz * zz * .04; for (const c of hoyos) { const a = x - c[0], b = y - c[1], q = Math.sqrt(a * a + b * b + zq) - c[2]; if (q < d) d = q; } return d; };
  const esculpir = (I, n) => {
    const i0 = n * TRAMO - 1, cx = TRAMO + 1, px = cx + 1, py = I.ny + 1, pz = NZ + 1, D = I.D, x0 = i0 * PASO, x1 = x0 + cx * PASO, hoyos = I.hoyos.filter(c => c[0] + c[2] + 12 > x0 && c[0] - c[2] - 12 < x1), id = (i, j, k) => (i * py + j) * pz + k;
    for (let i = 0; i < px; i++) for (let k = 0; k < pz; k++) { const x = x0 + i * PASO, zz = Z0 + k * PASO, hz = I.h(x, zz)[0]; for (let j = 0; j < py; j++) D[id(i, j, k)] = dens(I, x, Y0 + j * PASO, hz, zz, hoyos); }
    const pos = [], nor = [], capa = [], idx = [], vert = I.V.fill(-1), e = [0, 0, 0], g = [0, 0, 0];
    for (let i = 0; i < cx; i++) for (let j = 0; j < I.ny; j++) for (let k = 0; k < NZ; k++) {
      const c = []; let mas = 0; for (let q = 0; q < 8; q++) { const v = D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; c.push(v); if (v > 0) mas++; } if (!mas || mas === 8) continue;
      let nE = 0; e[0] = e[1] = e[2] = 0; g[0] = g[1] = g[2] = 0;
      for (let q = 0; q < 8; q++) for (let a = 0; a < 3; a++) { if (q >> a & 1) continue; const u = c[q], v = c[q | 1 << a]; g[a] += u - v; if (u > 0 === v > 0) continue; const s = u / (u - v); for (let b = 0; b < 3; b++) e[b] += b === a ? s : q >> b & 1; nE++; }
      const x = x0 + (i + e[0] / nE) * PASO, y = Y0 + (j + e[1] / nE) * PASO, zz = Z0 + (k + e[2] / nE) * PASO, l = Math.hypot(...g) || 1, [hz, tapa] = I.h(x, zz); dens(I, x, y - 3, hz, zz, []); vert[id(i, j, k)] = pos.length / 3; pos.push(x, y, zz); nor.push(g[0] / l, g[1] / l, g[2] / l); capa.push(tapa - y, I.m ? 1 : 0);
    }
    const O = [py * pz, pz, 1];
    for (let i = 1; i < cx; i++) for (let j = 1; j < I.ny; j++) for (let k = 1; k < NZ; k++) { const q = id(i, j, k), d = D[q] > 0; for (let a = 0; a < 3; a++) { if (d === D[q + O[a]] > 0) continue; const b = O[(a + 1) % 3], c = O[(a + 2) % 3], v = [vert[q - b - c], vert[q - c], vert[q], vert[q - b]]; if (v.includes(-1)) continue; d ? idx.push(v[0], v[1], v[2], v[0], v[2], v[3]) : idx.push(v[0], v[2], v[1], v[0], v[3], v[2]); } }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('capa', new T.Float32BufferAttribute(capa, 2)); G.setIndex(idx); tramos[n].geometry.dispose(); tramos[n].geometry = G;
  };
  const ponerIsla = s => {
    if (!isla || isla.semilla !== s.semilla) {
      const Ti = terreno(s.semilla), ny = Math.ceil((Ti.muro + 30 - Y0) / PASO); isla = { semilla: s.semilla, T: Ti, h: alturaDe(Ti), ny, hoyos: [], D: new Float32Array((TRAMO + 2) * (ny + 1) * (NZ + 1)), V: new Int32Array((TRAMO + 2) * (ny + 1) * (NZ + 1)), sucio: new Set(tramos.keys()) };
      decor.clear(); z = (s.semilla >>> 0) % 2147483646 + 1; for (let i = 0; i < 13; i++) { const x = 90 + i * 130 + az() * 60, zz = -38 - az() * 34; if (Math.abs(x - MURO) < 70) continue; const o = malla(az() < .68 ? geo('pino', PINO) : geo('dulce', DULCE)), k = .8 + az() * .7; o.position.set(x, isla.h(x, zz)[0] - 2, zz); o.scale.setScalar(k); o.rotation.y = az() * 6; decor.add(o); }
    }
    const a = isla.hoyos, b = s.hoyos; let i = 0; while (i < a.length && i < b.length && String(a[i]) === String(b[i])) i++;
    if (i < a.length || i < b.length) { for (const c of [...a.slice(i), ...b.slice(i)]) for (let n = Math.max(0, Math.floor((c[0] - c[2] - 20) / PASO / TRAMO)); n <= Math.min(tramos.length - 1, Math.floor((c[0] + c[2] + 20) / PASO / TRAMO)); n++) isla.sucio.add(n); isla.hoyos = b.map(c => [...c]); for (const o of decor.children) o.visible = !b.some(c => { const x = o.position.x - c[0], y = o.position.y - c[1], w = o.position.z * .87; return x * x + y * y + w * w < (c[2] + 4) ** 2; }); }
    for (const n of isla.sucio) esculpir(isla, n); isla.sucio.clear();
  };

  /* personajes, proyectiles y efectos */
  const bolsa = () => { const l = []; let n = 0; return { ini: () => { n = 0; }, saca: (g, m = mat) => { let o = l[n++]; if (!o) { o = malla(g, m); l.push(o); esc.add(o); } o.geometry = g; o.material = m; o.visible = true; o.rotation.set(0, 0, 0); o.scale.setScalar(1); return o; }, fin: () => { for (let i = n; i < l.length; i++) l[i].visible = false; } }; };
  const cosas = bolsa(), M4 = new T.Matrix4(), col = new T.Color(), nP = 520, part = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: .8 }), nP), nF = 60, fuego = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ transparent: true, opacity: .88 }), nF); part.setColorAt(0, col); fuego.setColorAt(0, col); part.frustumCulled = fuego.frustumCulled = false; part.castShadow = true; esc.add(part, fuego);
  const FLAMA = ['#FFF3B0', '#FFC857', '#FF8A2B', '#FF4A2B'], v = new V(), rayo = new T.Raycaster(), plano = new T.Plane(new V(0, 0, 1), 0);
  const tumba = c => geo('t' + c, () => [[ESF, '#fff', 0, 0, 0, 13, 6, 11], ...gorro3(0, 6, 6.5, c)]);
  /* granada santa: el cielo se abre, bajan rayos dorados y un coro de pingüinos ángeles */
  const degradado = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); for (const [a, b] of [[0, 0], [.12, .75], [.55, .5], [1, .06]]) g.addColorStop(a, `rgba(255,255,255,${b})`); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new T.CanvasTexture(c); })();
  const gRayo = new T.CylinderGeometry(.35, 1, 1, 28, 1, true), rayos = Array.from({ length: 26 }, (_, i) => { const o = new T.Mesh(gRayo, new T.MeshBasicMaterial({ map: degradado, color: i % 2 ? '#FFC98A' : '#FFAE4D', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); o.visible = false; o.renderOrder = 5; esc.add(o); return o; });
  const aureola = new T.Mesh(new T.TorusGeometry(1, .07, 10, 60), new T.MeshBasicMaterial({ color: '#FFE27A', transparent: true, opacity: 0, fog: false })); aureola.visible = false; esc.add(aureola);
  const azul = C('#BFE4FB'), oro = C('#F7DC98'), solB = C('#FFF4E0'), solO = C('#FFD56B');
  const gloria = (s, o, ahora) => {
    const { k, x, y } = o.gloria; sol.intensity = 2.3 + 1.5 * k; sol.color.lerpColors(solB, solO, k); cielo.intensity = 1.6 + .5 * k; esc.fog.color.lerpColors(azul, oro, k); esc.backgroundIntensity = 1 - .5 * k; let n = 0;
    const pon = (rx, ry, ancho, op, giroZ) => { const r = rayos[n++]; if (!r) return; r.visible = true; r.material.opacity = op * k; r.scale.set(ancho, 900, ancho * .5); r.rotation.z = giroZ; r.position.set(rx - Math.sin(giroZ) * 450, ry + 440, -6); };
    if (k > .02) { const m = calma ? 0 : 1; pon(x, y, 95, .85, 0); pon(x, y, 48, .9, 0); for (let i = 0; i < 9; i++) pon(100 + i * 200, 90, 62 + 18 * Math.sin(i * 2.3), .34 + .16 * m * Math.sin(ahora * 1.6 + i * 1.7), .2 * Math.sin(i * 1.3 + m * ahora * .35)); for (const f of s.figs) if (s.t - f.golpe < 26) pon(f.x, f.y - 4, 30, .95, 0); // un rayo sobre cada quien
      const baja = 1 - Math.pow(1 - Math.min(1, k * 1.15), 3); for (let i = 0; i < 6; i++) { const l = i % 2 ? 1 : -1, a = cosas.saca(geo('angel', ANGEL)); a.position.set(x + l * (105 + Math.floor(i / 2) * 92), y + 150 + Math.floor(i / 2) * 38 + (1 - baja) * 520 + m * Math.sin(ahora * 2.2 + i) * 9, -34); a.rotation.set(0, l < 0 ? -.45 : Math.PI + .45, m * Math.sin(ahora * 4 + i) * .06); a.scale.setScalar(1.25); } }
    for (; n < rayos.length; n++) rayos[n].visible = false; aureola.visible = k > .02; aureola.material.opacity = k; aureola.position.set(x, y + 62 + (calma ? 0 : Math.sin(ahora * 3) * 4), 0); aureola.scale.setScalar(20 + 18 * k); aureola.rotation.set(Math.PI / 2 - .25, 0, 0);
  };
  let lento = 0, cuadros = 0, previo = 0;
  const api = {
    lienzo: lz, get giro() { return giro; }, girar(dx, dy) { giro = Math.max(-.85, Math.min(.85, giro + dx)); alza = Math.max(-.16, Math.min(.55, alza + dy)); }, centrar() { giro = alza = 0; },
    medir(w, h) { W = w; H = h; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    mirar(c) { const D = H / (2 * c.z * Math.tan(cam.fov * Math.PI / 360)), yaw = giro + (c.x - MURO) / ANCHO * -.42, sube = .2 + alza; cam.position.set(c.x + D * Math.sin(yaw) * Math.cos(sube), c.y + D * Math.sin(sube), D * Math.cos(yaw) * Math.cos(sube)); cam.lookAt(c.x, c.y, 0); cam.updateMatrixWorld(); const s = Math.max(330, W / c.z * .62); sol.target.position.set(c.x, c.y, 0); sol.position.set(c.x - 330, c.y + 720, 480); if (sol.shadow.camera.right !== s) { Object.assign(sol.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 50, far: 2200 }); sol.shadow.camera.updateProjectionMatrix(); } },
    proyectar(x, y, zz = 0) { v.set(x, y, zz).project(cam); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; },
    plano(px, py) { rayo.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / H * 2 }, cam); return rayo.ray.intersectPlane(plano, v) ? [v.x, v.y] : [0, 0]; },
    pintar(s, o) { // o: { resto, dt, efectos, colorDe, arma, mira, activa, trineo, colores, viento }
      const ahora = o.ahora / 1000; t += calma ? 0 : o.dt; uT.value = t; mar.position.y = s.agua - 2; mar.position.x = Math.round(cam.position.x / 50) * 50; nubes.position.x = Math.sin(t * .02) * 90 + s.viento * 30; ponerIsla(s); cosas.ini();
      for (let i = 0; i < nCopos; i++) { pN[i * 3] += (s.viento * 190 + 8) * o.dt; pN[i * 3 + 1] -= (55 + i % 5 * 11) * o.dt; if (pN[i * 3 + 1] < 0) pN[i * 3 + 1] += 900; if (pN[i * 3] > 800) pN[i * 3] -= 1600; if (pN[i * 3] < -800) pN[i * 3] += 1600; } gN.attributes.position.needsUpdate = true; nevada.position.x = o.cx;
      for (const f of s.figs) {
        const act = o.activa === f, anda = act && s.act.anda && f.quieta, ap = act && o.arma && o.mia, izq = ap ? o.mira[0] < 0 : f.dir < 0, x = f.px + (f.x - f.px) * o.resto, y = f.py + (f.y - f.py) * o.resto, b = calma ? 0 : anda ? Math.abs(Math.sin(ahora * 12)) * 5 : 0, r = calma ? 0 : Math.sin(ahora * (anda ? 24 : 3) + f.id) * (anda ? .09 : .025), golpe = s.t - f.golpe < 6;
        const m = cosas.saca(gFig(f.tipo, o.colorDe(f)), golpe ? matRojo : mat); m.position.set(x, y + b - 1, 0); m.scale.set(.86 * (1 - r), .86 * (1 + r), .86 * (1 - r)); m.rotation.y = izq ? Math.PI + .72 : -.72; if (!f.quieta && !f.salto) m.rotation.z = calma ? 0 : -f.vx * .09; else if (anda) m.rotation.z = Math.sin(ahora * 12) * .08;
        if (act && o.arma) { const w = cosas.saca(gArma(o.arma)); w.position.set(x + (izq ? -7 : 7), y + b + 17, 13); w.rotation.set(0, izq ? Math.PI : 0, ap && !o.cielo ? Math.atan2(o.mira[1], Math.abs(o.mira[0])) : 0); w.scale.setScalar(['bola', 'trineo'].includes(o.arma) ? .6 : .85); }
      }
      for (const q of s.tumbas) { const m = cosas.saca(tumba(o.colores[q.eq])); m.position.set(q.x, q.y, 0); m.scale.setScalar(.9); }
      for (const q of s.torres) { const c = o.colorDe(q), x = q.px + (q.x - q.px) * o.resto, anda = q.anda && s.t - q.anda < 3 && !calma, y = q.py + (q.y - q.py) * o.resto + (anda ? Math.abs(Math.sin(ahora * 11)) * 2.4 : 0), vaiven = q.aire && !calma ? Math.sin(ahora * 2.4) * .12 : anda ? Math.sin(ahora * 11) * .06 : 0, b = cosas.saca(geo('b' + c, () => TORRETA(c))); b.position.set(x, y, 0); b.rotation.z = vaiven; const h = cosas.saca(geo('h' + c, () => CABEZA(c))); h.position.set(x - vaiven * 18, y + 18, 0); h.rotation.set(0, (q.dir < 0 ? Math.PI + .5 : -.5) + (calma ? 0 : Math.sin(ahora * 1.3 + q.id) * .25), 0); if (q.aire) { const d = cosas.saca(geo('d' + c, () => PARACAIDAS(c))); d.position.set(x, y, 0); d.rotation.z = vaiven; } }
      for (const q of s.vidas) { const y = q.py + (q.y - q.py) * o.resto, m = cosas.saca(geo('corazon', CORAZON)), r = calma ? 1 : 1 + .09 * Math.sin(ahora * 6 + q.id); m.position.set(q.x, y + 17 + (q.aire || calma ? 0 : Math.sin(ahora * 2.6 + q.id) * 3), 4); m.scale.setScalar(1.05 * r); m.rotation.y = calma ? 0 : Math.sin(ahora * 1.4 + q.id) * .7; if (q.aire) { const d = cosas.saca(geo('dvida', () => PARACAIDAS('#FF8FA3'))); d.position.set(q.x, y - 2, 0); } }
      let nf = 0; const flama = (x, y, zz, r, c) => { if (nf >= nF) return; M4.makeScale(r, r * 1.15, r).setPosition(x, y, zz); fuego.setMatrixAt(nf, M4); fuego.setColorAt(nf++, C(c, col)); };
      for (const q of s.tiros) {
        const x = q.px + (q.x - q.px) * o.resto, y = q.py + (q.y - q.py) * o.resto; if (q.fuego) { for (let k = 0; k < 3; k++) { const a = calma ? .5 : (ahora * 1.7 + k / 3 + q.x * .13) % 1; flama(x + Math.sin(k * 2.1 + q.x + ahora * 5) * 5, y + 4 + a * 25, (k - 1) * 8, 8.5 * (1 - a * .8), FLAMA[Math.min(3, k + (a > .5 ? 1 : 0))]); } continue; }
        const W_ = q.arma, m = cosas.saca(q.hijo ? geo('chispa', CHISPA) : W_ === 'bazuca' || W_ === 'torreta' ? geo('nieve', NIEVE) : W_ === 'rafaga' ? geo('copo', COPO) : W_ === 'trineo' ? geo('regalo', () => regalo3(0, 0, 0, 7, '#E5324B', '#fff')) : gArma(W_)); m.position.set(x, y + ({ reno: 15, bola: 12, vela: 8, esfera: 6, santa: 8, mega: 7, pinata: 6 }[W_] || 0), 0);
        if (W_ === 'estrella') { m.scale.setScalar(2.1); m.rotation.z = ahora * 2; } else if (W_ === 'reno') { m.rotation.y = q.dir < 0 ? Math.PI + .35 : -.35; m.rotation.z = calma ? 0 : Math.sin(ahora * 20) * .1; } else if (W_ === 'carambano' || W_ === 'napalm') m.rotation.z = Math.atan2(q.vy, q.vx); else if (W_ !== 'vela') { m.rotation.z = -x / 11; m.rotation.y = .4; }
        if (q.mecha && q.mecha - (s.t - q.nace) < 30 && s.t % 6 < 3) m.material = matRojo; if (W_ === 'vela' || W_ === 'santa') flama(x + 2, y + (W_ === 'vela' ? 22 : 26), 2, 3 + Math.sin(ahora * 30), FLAMA[s.t % 3]);
      }
      gloria(s, o, ahora);
      if (o.trineo) { const m = cosas.saca(gArma('trineo')); m.position.set(o.trineo.x - 800 + 1600 * o.trineo.t, 640, -20); m.scale.setScalar(2.4); m.rotation.y = -.25; for (let k = 1; k < 4; k++) { const r = cosas.saca(gArma('reno')); r.position.set(m.position.x + 55 + k * 62, 650 + Math.sin(ahora * 9 + k) * 6, -20); r.scale.setScalar(1.5); r.rotation.y = -.25; } }
      let n = 0; for (const e of o.efectos) { const k = e.t / e.d; if (e.onda) { const r = e.onda * (.35 + .65 * Math.sqrt(k)); for (let q = 0; q < 5; q++) { const a = q * 2.4 + e.x; flama(e.x + Math.cos(a) * r * .4, e.y + Math.sin(a) * r * .4, Math.sin(q * 1.9) * r * .4 + 12, r * (.62 - q * .05) * (1 - k * k), FLAMA[Math.min(3, Math.floor(k * 3 + q * .4))]); } continue; } if (n >= nP) continue; e.z ??= (Math.random() - .5) * 20; e.vz ??= (Math.random() - .35) * Math.hypot(e.vx, e.vy) * .7; e.z += e.vz * o.dt; const r = e.r * 1.5 * (1 - k * k); M4.makeScale(r, r, r).setPosition(e.x, e.y, e.z); part.setMatrixAt(n, M4); part.setColorAt(n++, C(e.c, col)); }
      part.count = n; fuego.count = nf; part.instanceMatrix.needsUpdate = fuego.instanceMatrix.needsUpdate = part.instanceColor.needsUpdate = fuego.instanceColor.needsUpdate = true; cosas.fin(); R.render(esc, cam);
      // equipos lentos: primero baja la resolución y después las sombras
      const ms = o.ahora - previo; previo = o.ahora; if (ms > 200) return; lento += ms > 34 ? 1 : 0; if (++cuadros === 90) { if (lento > 55) { if (dpr > 1) { dpr = 1; api.medir(W, H); } else if (R.shadowMap.enabled && sol.castShadow) sol.castShadow = false; else if (dpr > .7) { dpr = .7; api.medir(W, H); } } cuadros = lento = 0; }
    },
    icono(destino, tipo, k, color) { // retrato 3D para los botones
      const e2 = new T.Scene(), c2 = new T.PerspectiveCamera(26, 128 / 104, 1, 500), m = new T.Mesh(tipo === 'arma' ? gArma(k) : gFig(k, color), mat), caja = new T.Box3().setFromObject(m), c = caja.getCenter(new V()), r = caja.getSize(new V()).length() / 2; m.position.copy(c).negate(); const g = new T.Group(); g.add(m); g.rotation.y = tipo === 'arma' ? -.45 : -.85; e2.add(g, new T.HemisphereLight('#fff', '#8FA0E0', 2)); const l = new T.DirectionalLight('#fff', 2.4); l.position.set(-2, 4, 5); e2.add(l); c2.position.set(0, r * .5, r * (tipo === 'arma' ? 4 : 4.2)); c2.lookAt(0, 0, 0);
      const x = destino.getContext('2d'), pr = R.getPixelRatio(); R.setPixelRatio(1); R.setSize(128, 104, false); R.setClearColor(0, 0); R.render(e2, c2); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 128, 104); x.drawImage(lz, 0, 0, 128, 104); R.setPixelRatio(pr); R.setSize(W, H, false);
    },
    datos: () => ({ dibujos: R.info.render.calls, triangulos: R.info.render.triangles, dpr, sombras: sol.castShadow })
  };
  return api;
};

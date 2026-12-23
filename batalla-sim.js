/* =========================================================
   Mailo · batalla en equipo: el motor
   Simulación determinista: con la misma semilla, los mismos equipos y las
   mismas jugadas, todas las computadoras calculan exactamente la misma
   batalla. Así solo viajan las jugadas (crear, armar, lanzar), no la pantalla.
   Por eso aquí NO se usa Math.random, Math.sin ni la hora: solo + - * / y
   raíz cuadrada, que dan igual en cualquier navegador.
   ========================================================= */
export const TPS = 20, ANCHO = 1200, MURO = 600, PREPARA = 20 * TPS, LIMITE = 240 * TPS, FIGURAS = 7, LADRILLO = 38, FILAS = 5;

export const TIPOS = {
  muneco:   { nombre: 'Muñeco',   nota: 'Equilibrado',        hp: 150, ritmo: 1,    fuerza: 1,    alto: 92, radio: 27 },
  pinguino: { nombre: 'Pingüino', nota: 'Dispara más rápido', hp: 115, ritmo: 1.4,  fuerza: 1,    alto: 72, radio: 22 },
  oso:      { nombre: 'Oso polar', nota: 'Aguanta más',       hp: 250, ritmo: .8,   fuerza: 1,    alto: 90, radio: 33 },
  duende:   { nombre: 'Duende',   nota: 'Pega más fuerte',    hp: 105, ritmo: 1,    fuerza: 1.45, alto: 78, radio: 20 }
};
/* costo en copos; los copos se ganan derribando rivales */
export const ARMAS = {
  pistola:   { nombre: 'Pistola',       costo: 0, golpe: 9,  cada: 17, vel: 24, area: 0 },
  maquina:   { nombre: 'Metralleta',    costo: 2, golpe: 6,  cada: 6,  vel: 27, area: 0 },
  bazuca:    { nombre: 'Bazuca',        costo: 3, golpe: 40, cada: 46, vel: 17, area: 75 },
  catapulta: { nombre: 'Catapulta',     costo: 3, golpe: 30, cada: 48, vel: 0,  area: 60, curva: true } // pasa sobre el muro
};
export const MEJORA = [0, 2, 3], NIVEL = [1, 1.45, 2]; // costo y potencia por nivel
const VIDA = 2.2, REFUERZO = { hp: 2.05, golpe: 1.5 }; // refuerzo de quien juega 1 contra 2
export const LANZAR_CADA = 4 * TPS;

/* reparto al azar: 2 → 1:1, 3 → 2:1, 4 → 2:2 */
export const sortear = (uids, azar = Math.random) => {
  const m = [...uids]; for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  const primero = azar() < .5 ? 0 : 1, corte = Math.ceil(m.length / 2);
  return Object.fromEntries(m.map((u, i) => [u, i < corte ? primero : 1 - primero]));
};

const azar = s => { let t = s.r = (s.r + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const tope = (v, a, b) => v < a ? a : v > b ? b : v;

export const nuevo = (semilla, equipos) => {
  const uids = Object.keys(equipos).sort(), cuantos = [0, 0]; uids.forEach(u => cuantos[equipos[u]]++);
  // en 2:1, quien va solo recibe refuerzo: figuras más resistentes y más copos
  const solo = e => cuantos[e] < cuantos[1 - e];
  return {
    t: 0, r: semilla | 0, n: 0, fin: null, vacio: [0, 0],
    jug: uids.map(u => ({ u, eq: equipos[u], quedan: FIGURAS, copos: solo(equipos[u]) ? 5 : 2, bajas: 0, lanza: 0, crea: 0, ref: solo(equipos[u]) })),
    figs: [], tiros: [],
    muro: [0, 1].map(() => Array.from({ length: FILAS }, () => 340 * uids.length)), muroMax: 340 * uids.length
  };
};

const aplicar = (s, e, fx) => {
  const i = s.jug.findIndex(j => j.u === e.de); if (i < 0 || s.fin) return; const j = s.jug[i];
  if (e.k === 'crear') {
    if (!Object.hasOwn(TIPOS, e.tipo) || j.quedan < 1 || s.t < j.crea) return; const T = TIPOS[e.tipo];
    const x = j.eq ? tope(e.x, MURO + 90, ANCHO - 40) : tope(e.x, 40, MURO - 90), hp = T.hp * VIDA * (j.ref ? REFUERZO.hp : 1);
    j.quedan--; j.crea = s.t + 12; s.figs.push({ id: ++s.n, j: i, eq: j.eq, tipo: e.tipo, x, hp, max: hp, arma: 'pistola', nivel: 0, cd: 10, bajas: 0, golpe: -99, tiro: -99, nace: s.t });
    fx.push({ k: 'nace', x, eq: j.eq });
  } else if (e.k === 'arma' || e.k === 'mejora') {
    const f = s.figs.find(f => f.id === e.id && f.j === i); if (!f) return;
    if (e.k === 'arma') { if (!Object.hasOwn(ARMAS, e.arma) || e.arma === f.arma || e.arma === 'pistola' || j.copos < ARMAS[e.arma].costo) return; j.copos -= ARMAS[e.arma].costo; f.arma = e.arma; f.nivel = 0; f.cd = 8; }
    else { if (f.nivel > 1 || j.copos < MEJORA[f.nivel + 1]) return; f.nivel++; j.copos -= MEJORA[f.nivel]; }
    fx.push({ k: 'arma', x: f.x, id: f.id });
  } else if (e.k === 'lanzar') {
    if (s.t < PREPARA || s.t < j.lanza) return; j.lanza = s.t + LANZAR_CADA;
    const x0 = j.eq ? ANCHO - 12 : 12, x = tope(e.x, 0, ANCHO), y = tope(e.y, 0, 320), T = 26, g = .95;
    s.tiros.push({ x: x0, y: 60, vx: (x - x0) / T, vy: (y - 60) / T + g * T / 2, g, golpe: 34 * (j.ref ? REFUERZO.golpe : 1), area: 55, eq: j.eq, j: i, f: 0, arma: 'bola', nace: s.t });
  }
};

const herir = (s, f, golpe, de, fx) => {
  if (f.hp <= 0) return; f.hp -= golpe; f.golpe = s.t; if (f.hp > 0) return;
  fx.push({ k: 'cae', x: f.x, eq: f.eq, tipo: f.tipo });
  const j = s.jug[de.j]; j.bajas++; j.copos += j.ref ? 3 : 2; s.jug.forEach((o, i) => { if (i !== de.j && o.eq === j.eq) o.copos++; }); // el compañero también gana
  const autor = s.figs.find(o => o.id === de.f); if (autor) autor.bajas++;
  fx.push({ k: 'baja', x: f.x, j: de.j });
};
const altoMuro = (s, c) => s.muro[c].length * LADRILLO;
const estalla = (s, p, fx, dado) => {
  if (p.area) { for (const f of s.figs) if (f.eq !== p.eq && f !== dado) { const d = f.x - p.x, h = TIPOS[f.tipo].alto / 2 - p.y, q = Math.sqrt(d * d + h * h); if (q < p.area + 20) herir(s, f, p.golpe * (1 - q / (p.area + 20) * .6), p, fx); } }
  fx.push({ k: 'pum', x: p.x, y: p.y, area: p.area });
};

export const paso = (s, jugadas, fx = []) => {
  s.t++; for (const e of jugadas) aplicar(s, e, fx);
  if (s.fin) return fx;
  if (s.t % (20 * TPS) === 0) for (const j of s.jug) j.copos++; // goteo para que nadie se quede sin nada
  if (s.t < PREPARA) return fx;
  if (s.t === PREPARA) fx.push({ k: 'inicia' });

  for (const f of s.figs) {
    if (f.cd-- > 0) continue; const A = ARMAS[f.arma], T = TIPOS[f.tipo];
    let meta = null, d = 1e9; for (const o of s.figs) if (o.eq !== f.eq && o.hp > 0) { const q = Math.abs(o.x - f.x) * (A.curva ? .6 + azar(s) : 1); if (q < d) { d = q; meta = o; } }
    f.cd = Math.round(A.cada / T.ritmo * (.9 + azar(s) * .2)); f.tiro = s.t;
    const dir = f.eq ? -1 : 1, x0 = f.x + dir * 26, y0 = T.alto * .55, x1 = meta ? meta.x + (azar(s) - .5) * 26 : MURO, y1 = meta ? TIPOS[meta.tipo].alto * (.35 + azar(s) * .35) : y0;
    const p = { x: x0, y: y0, golpe: A.golpe * T.fuerza * NIVEL[f.nivel] * (s.jug[f.j].ref ? REFUERZO.golpe : 1), area: A.area, eq: f.eq, j: f.j, f: f.id, arma: f.arma, nace: s.t };
    if (A.curva) { if (!meta) { f.cd = 10; continue; } const N = 34, g = .8; p.g = g; p.vx = (x1 - x0) / N; p.vy = (y1 - y0) / N + g * N / 2; }
    else { const N = Math.max(1, Math.abs(x1 - x0) / A.vel); p.g = 0; p.vx = dir * A.vel; p.vy = (y1 - y0) / N; }
    s.tiros.push(p);
  }

  const vivos = [];
  for (const p of s.tiros) {
    let fuera = false;
    for (let k = 0; k < 3 && !fuera; k++) { // tres subpasos: nada atraviesa nada
      p.x += p.vx / 3; p.y += p.vy / 3; p.vy -= p.g / 3;
      const c = p.x > MURO - LADRILLO && p.x < MURO ? 0 : p.x >= MURO && p.x < MURO + LADRILLO ? 1 : -1;
      if (c >= 0 && p.y < altoMuro(s, c)) { // pega en el muro; al romperse un bloque, los de arriba caen
        const fila = tope(Math.floor(p.y / LADRILLO), 0, s.muro[c].length - 1); s.muro[c][fila] -= p.golpe * (p.arma === 'bazuca' ? 1.6 : 1);
        if (s.muro[c][fila] <= 0) { s.muro[c].splice(fila, 1); fx.push({ k: 'bloque', x: MURO + (c - .5) * LADRILLO, y: fila * LADRILLO + 19 }); }
        estalla(s, p, fx); fuera = true; break;
      }
      for (const f of s.figs) if (f.eq !== p.eq && f.hp > 0 && Math.abs(f.x - p.x) < TIPOS[f.tipo].radio && p.y < TIPOS[f.tipo].alto && p.y > 0) { herir(s, f, p.golpe, p, fx); estalla(s, p, fx, f); fuera = true; break; }
      if (!fuera && p.y <= 0) { p.y = 0; estalla(s, p, fx); fuera = true; }
      if (p.x < -60 || p.x > ANCHO + 60) fuera = true;
    }
    if (!fuera) vivos.push(p);
  }
  s.tiros = vivos; s.figs = s.figs.filter(f => f.hp > 0);

  // ¿quién queda en pie?
  const cae = [0, 1].map(e => { if (s.figs.some(f => f.eq === e)) { s.vacio[e] = 0; return false; } s.vacio[e]++; return s.vacio[e] > 10 * TPS || !s.jug.some(j => j.eq === e && j.quedan > 0); });
  if (cae[0] || cae[1]) s.fin = { gana: cae[0] && cae[1] ? -1 : cae[0] ? 1 : 0 };
  else if (s.t >= LIMITE) { const v = [0, 1].map(e => s.figs.reduce((a, f) => a + (f.eq === e ? f.hp / f.max : 0), 0)); s.fin = { gana: Math.abs(v[0] - v[1]) < .01 ? -1 : v[0] > v[1] ? 0 : 1, tiempo: true }; }
  if (s.fin) fx.push({ k: 'fin' });
  return fx;
};

/* Lleva la batalla al momento actual. Si una jugada llega tarde por la red,
   regresa a una copia guardada y vuelve a calcular con ella incluida. */
export class Motor {
  constructor(semilla, equipos) { this.s = nuevo(semilla, equipos); this.ev = []; this.vistas = new Set(); this.fotos = [[0, structuredClone(this.s)]]; this.mostrado = 0; }
  agregar(e) {
    if (!e || typeof e.de !== 'string' || !Number.isInteger(e.t) || e.t < 1 || e.t > LIMITE + 400 || !Number.isInteger(e.n)) return;
    if (['x', 'y'].some(k => e[k] !== undefined && !Number.isFinite(e[k]))) return; if (e.k === 'crear' && e.x === undefined || e.k === 'lanzar' && (e.x === undefined || e.y === undefined)) return;
    const id = e.de + ':' + e.n; if (this.vistas.has(id)) return; this.vistas.add(id);
    this.ev.push(e); this.ev.sort((a, b) => a.t - b.t || (a.de < b.de ? -1 : a.de > b.de ? 1 : a.n - b.n));
    if (e.t <= this.s.t) { while (this.fotos.length > 1 && this.fotos.at(-1)[0] >= e.t) this.fotos.pop(); this.s = structuredClone(this.fotos.at(-1)[1]); }
  }
  hasta(t) {
    const nuevos = [];
    while (this.s.t < t) {
      const q = this.s.t + 1, fx = paso(this.s, this.ev.filter(e => e.t === q));
      if (q > this.mostrado) { this.mostrado = q; nuevos.push(...fx); } // los efectos ya vistos no se repiten
      if (q % 20 === 0) this.fotos.push([q, structuredClone(this.s)]);
    }
    return nuevos;
  }
}

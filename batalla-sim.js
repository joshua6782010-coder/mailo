/* =========================================================
   Mailo · batalla en equipo: el motor (combate por turnos de artillería)
   Simulación determinista: con la misma semilla, los mismos equipos y las
   mismas jugadas, todas las computadoras calculan exactamente la misma
   batalla. Así solo viajan las jugadas (caminar, saltar, disparar), no la pantalla.
   Por eso aquí NO se usan senos, potencias, azar del navegador ni la hora:
   solo + - * / y raíz cuadrada, que dan igual en cualquier navegador.
   Coordenadas: x a la derecha, y hacia arriba; el agua sube desde abajo.
   ========================================================= */
export const TPS = 20, ANCHO = 1800, ALTO = 760, MURO = ANCHO / 2, GRUESO = 26, FIGURAS = 7, PREPARA = 30 * TPS, TURNO = 25 * TPS, RETIRADA = 5 * TPS, LIMITE = 15 * 60 * TPS, FUERZA = 21, RADIO = 14;
const G = .36, SUBITA = 7; // turnos por persona antes de que empiece a subir el agua

export const TIPOS = {
  muneco:   { nombre: 'Muñeco',    nota: 'Equilibrado',       hp: 60, paso: 2.3, salto: 1,    tiro: 1 },
  pinguino: { nombre: 'Pingüino',  nota: 'Corre y salta más', hp: 52, paso: 3.4, salto: 1.25, tiro: 1 },
  oso:      { nombre: 'Oso polar', nota: 'Aguanta más',       hp: 82, paso: 1.7, salto: .85,  tiro: 1 },
  duende:   { nombre: 'Duende',    nota: 'Pega más fuerte',   hp: 48, paso: 2.5, salto: 1.05, tiro: 1.25 }
};
/* costo en copos (0 = la tienes desde el inicio); espera = turnos propios entre usos */
export const ARMAS = { // mecha: tiempo antes de explotar, en pasos (20 = 1 segundo); las que no tienen, truenan al chocar
  bazuca:    { nombre: 'Bazuca de nieve', nota: 'El viento la desvía',         costo: 0, golpe: 46, area: 52, empuje: 9 },
  esfera:    { nombre: 'Esfera granada',  nota: 'Rebota y truena a los 5 s',   costo: 0, golpe: 48, area: 58, empuje: 10, mecha: 100 },
  baston:    { nombre: 'Bastonazo',       nota: 'De cerca, al agua',           costo: 0, golpe: 24, area: 0,  empuje: 13, cerca: true },
  rafaga:    { nombre: 'Ráfaga',          nota: 'Cinco bolas de un tiro',      costo: 2, golpe: 15, area: 18, empuje: 5,  recto: true, balas: 5 },
  carambano: { nombre: 'Carámbano',       nota: 'Vuela recto',                 costo: 2, golpe: 50, area: 26, empuje: 7,  recto: true },
  chimenea:  { nombre: 'Chimenea mágica', nota: 'Te lleva a otro lugar y todavía puedes disparar', costo: 2, golpe: 0, area: 0, empuje: 0, cielo: 1, mueve: true, espera: 3 },
  pinata:    { nombre: 'Piñata',          nota: 'Rebota 4 s y se parte en 5',  costo: 3, golpe: 26, area: 38, empuje: 7,  hijos: 5, mecha: 80 },
  vela:      { nombre: 'Vela dinamita',   nota: 'Déjala a tus pies y corre: truena a los 6 s', costo: 3, golpe: 72, area: 84, empuje: 13, mecha: 120, deja: true },
  bola:      { nombre: 'Bola gigante',    nota: 'Rueda cuesta abajo y truena a los 6 s', costo: 3, golpe: 56, area: 72, empuje: 12, mecha: 120, roce: .985, bote: .3 },
  reno:      { nombre: 'Reno loco',       nota: 'Embiste 6 s bajando vida a los rivales y al final truena', costo: 4, golpe: 45, area: 66, empuje: 12, mecha: 120, corre: true, embiste: 8, espera: 1 },
  trineo:    { nombre: 'Trineo aéreo',    nota: 'Lluvia de regalos',           costo: 4, golpe: 30, area: 42, empuje: 8,  cielo: 5, espera: 2 },
  estrella:  { nombre: 'Estrella fugaz',  nota: 'Cae del cielo donde toques',  costo: 5, golpe: 66, area: 78, empuje: 13, cielo: 1, espera: 2 },
  mega:      { nombre: 'Mega regalo',     nota: 'Explosión gigante a los 7 s', costo: 5, golpe: 78, area: 105, empuje: 14, mecha: 140, espera: 3 },
  napalm:    { nombre: 'Ataque napalm',   nota: 'Cae del cielo, quema y quita más de la mitad de la vida', mitad: .6, costo: 5, golpe: 16, area: 30, empuje: 6, cielo: 5, hijos: 3, quema: 110, espera: 3 },
  santa:     { nombre: 'Granada santa',   nota: 'A los 8 s ilumina todo y quita el 70 % de la vida', fija: .7, costo: 6, golpe: 92, area: 128, empuje: 16, mecha: 160, espera: 4 }
};
// torreta: premio que cae en paracaídas camina hasta el muro y se queda fija ahí; dispara sola al terminar cada turno de su dueño (no se elige como arma)
Object.defineProperty(ARMAS, 'torreta', { value: { nombre: 'Torreta', golpe: 22, area: 22, empuje: 4, auto: true } });
export const TORRE = { hp: 80, cada: 4, max: 2, muro: 64, paso: .9 }, VIDA = { cura: 40, cada: 3, max: 4 };
export const directa = W => !!(W.cerca || W.recto || W.cielo || W.deja || W.corre); // no se carga fuerza
export const MEJORA = [0, 2, 3]; // costo de subir a nivel 2 y 3
const N_GOLPE = [1, 1.25, 1.55], N_AREA = [1, 1.12, 1.25];

/* reparto al azar: 2 → 1:1, 3 → 2:1, 4 → 2:2 */
export const sortear = (uids, azar = Math.random) => {
  const m = [...uids]; for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  const primero = azar() < .5 ? 0 : 1, corte = Math.ceil(m.length / 2);
  return Object.fromEntries(m.map((u, i) => [u, i < corte ? primero : 1 - primero]));
};
const azar = s => { let t = s.r = (s.r + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const tope = (v, a, b) => v < a ? a : v > b ? b : v, tiene = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ---------- terreno: colinas según la semilla + muro; los cráteres se restan ---------- */
const mapas = new Map();
export const terreno = semilla => {
  if (mapas.has(semilla)) return mapas.get(semilla); const s = { r: semilla ^ 0x51ED }, n = ANCHO / 4 + 1, h = new Array(n).fill(205);
  for (const [cada, alto] of [[75, 190], [31, 85], [12, 22]]) { const p = Array.from({ length: Math.ceil(n / cada) + 2 }, () => azar(s) - .5); for (let i = 0; i < n; i++) { const k = Math.floor(i / cada), t = i / cada - k; h[i] += (p[k] + (p[k + 1] - p[k]) * t * t * (3 - 2 * t)) * alto; } }
  for (let i = 0; i < n; i++) { const b = Math.min(i, n - 1 - i) / 22; h[i] = Math.max(100, h[i]); if (b < 1) h[i] = -30 + (h[i] + 30) * b * (2 - b); } // orillas que caen al agua
  const m = n >> 1; let max = 0; for (let i = m - 12; i <= m + 12; i++) max = Math.max(max, h[i]); const T = { h, muro: max + 175 }; mapas.set(semilla, T); if (mapas.size > 6) mapas.delete(mapas.keys().next().value); return T;
};
export const suelo = (T, x) => { const k = tope(x, 0, ANCHO - .01) / 4, i = Math.floor(k); return T.h[i] + (T.h[i + 1] - T.h[i]) * (k - i); };
const solido = (s, x, y) => {
  if (x < 0 || x >= ANCHO) return false; const T = terreno(s.semilla);
  if (!(y <= suelo(T, x) || (x > MURO - GRUESO && x < MURO + GRUESO && y <= T.muro))) return false;
  for (const c of s.hoyos) { const a = x - c[0], b = y - c[1]; if (a * a + b * b < c[2] * c[2]) return false; } return true;
};

export const nuevo = (semilla, equipos, santos = []) => { // santos: todas las armas desde el inicio, suben de nivel solas en cada turno y granada santa infinita
  const uids = Object.keys(equipos).sort(), cuantos = [0, 0]; uids.forEach(u => cuantos[equipos[u]]++); const solo = e => cuantos[e] < cuantos[1 - e];
  return {
    semilla: semilla | 0, t: 0, r: semilla | 0, n: 0, fase: 'prepara', hasta: PREPARA, turno: 0, eq: 0, rot: [-1, -1], act: null, viento: 0, agua: 45, fin: null, hoyos: [], figs: [], tiros: [], tumbas: [], torres: [], vidas: [],
    jug: uids.map(u => ({ u, eq: equipos[u], quedan: FIGURAS, copos: solo(equipos[u]) ? 3 : 2, bajas: 0, ult: 0, turnos: 0, flojo: 0, armas: Object.fromEntries(Object.keys(ARMAS).map(k => [k, ARMAS[k].costo && !santos.includes(u) ? 0 : 1])), usos: {}, santo: santos.includes(u) }))
  };
};
const colocar = (s, i, tipo, x, fx) => { const j = s.jug[i], T = terreno(s.semilla); x = j.eq ? tope(x, MURO + 60, ANCHO - 100) : tope(x, 100, MURO - 60); const y = suelo(T, x), hp = TIPOS[tipo].hp; j.quedan--; s.figs.push({ id: ++s.n, j: i, eq: j.eq, tipo, x, y, px: x, py: y, vx: 0, vy: 0, dir: j.eq ? -1 : 1, hp, max: hp, quieta: true, golpe: -99 }); fx.push({ k: 'nace', x, y }); };
export const activa = s => s.act && s.figs.find(f => f.id === s.act.f);
export const lista = (j, k) => j.armas[k] > 0 && !(j.usos[k] > j.turnos); // creada y sin espera

const aplicar = (s, e, fx) => {
  const i = s.jug.findIndex(j => j.u === e.de); if (i < 0 || s.fin) return; const j = s.jug[i];
  if (e.k === 'crear') { if (s.fase === 'prepara' && tiene(TIPOS, e.tipo) && j.quedan > 0) colocar(s, i, e.tipo, e.x, fx); return; }
  if (e.k === 'arma') { if (tiene(ARMAS, e.arma) && !j.armas[e.arma] && j.copos >= ARMAS[e.arma].costo) { j.copos -= ARMAS[e.arma].costo; j.armas[e.arma] = 1; fx.push({ k: 'arma', j: i, arma: e.arma }); } return; }
  if (e.k === 'mejora') { const n = tiene(ARMAS, e.arma) ? j.armas[e.arma] : 0; if (n > 0 && n < 3 && j.copos >= MEJORA[n]) { j.copos -= MEJORA[n]; j.armas[e.arma]++; fx.push({ k: 'arma', j: i, arma: e.arma }); } return; }
  // lo demás, solo en tu turno
  const A = s.act; if (!A || A.j !== i || !(s.fase === 'turno' || (s.fase === 'vuela' && s.t < A.retira))) return; const f = activa(s); if (!f) return; A.hizo = true;
  if (e.k === 'anda') { A.anda = e.x > 0 ? 1 : e.x < 0 ? -1 : 0; if (A.anda) { f.dir = A.anda; A.movio = true; } }
  else if (e.k === 'salta') { if (f.quieta) { const q = TIPOS[f.tipo].salto; f.vx = f.dir * 3.1 * q; f.vy = 6.6 * q; f.quieta = false; f.salto = true; A.movio = true; } }
  else if (s.fase !== 'turno') return;
  else if (e.k === 'elige') { const o = s.figs.find(o => o.id === e.id && o.j === i); if (o && !A.movio) A.f = o.id; }
  else if (e.k === 'pasa') terminarTurno(s);
  else if (e.k === 'fuego' && tiene(ARMAS, e.arma) && lista(j, e.arma)) {
    const W = ARMAS[e.arma], n = j.armas[e.arma] - 1, golpe = W.golpe * N_GOLPE[n] * TIPOS[f.tipo].tiro, area = W.area * N_AREA[n], base = { j: i, f: f.id, arma: e.arma, golpe, area, empuje: W.empuje, nace: s.t, ataque: s.t, mitad: W.mitad ? W.mitad + n * .1 : 0, fija: W.fija || 0, total: e.arma === 'santa' && j.santo };
    let vx = e.x / 100, vy = e.y / 100; const v = Math.sqrt(vx * vx + vy * vy); if (v > FUERZA) { vx *= FUERZA / v; vy *= FUERZA / v; } if (!W.cielo && vx) f.dir = vx < 0 ? -1 : 1;
    if (W.mueve) { // cambia de lugar sin gastar el tiro
      const x = tope(e.x, 20, ANCHO - 20); let y = ALTO; while (y > s.agua && !solido(s, x, y - 1)) y--; if (y <= s.agua + 4) return;
      fx.push({ k: 'humo', x: f.x, y: f.y }, { k: 'humo', x, y }); f.x = f.px = x; f.y = f.py = y; f.vx = f.vy = 0; f.quieta = true; A.anda = 0; A.movio = true; j.usos[e.arma] = j.turnos + W.espera; return;
    }
    if (W.espera && !base.total) j.usos[e.arma] = j.turnos + W.espera; A.anda = 0; A.retira = s.t + RETIRADA; s.fase = 'vuela'; j.flojo = 0;
    if (W.cielo) { const x = tope(e.x, 30, ANCHO - 30); const m = (W.cielo - 1) / 2; for (let k = -m; k <= m; k++) s.tiros.push({ ...base, x: x + k * 34, y: ALTO + 60 + (k + m) * 26, vx: 0, vy: -7 }); if (e.arma === 'trineo') fx.push({ k: 'trineo', x }); }
    else if (W.deja) s.tiros.push({ ...base, x: f.x + f.dir * 8, y: f.y + 6, vx: 0, vy: 0, mecha: W.mecha });
    else if (W.corre) s.tiros.push({ ...base, x: f.x, y: f.y + 1, vx: 0, vy: 3, dir: f.dir, mecha: W.mecha });
    else if (W.cerca) { fx.push({ k: 'baston', x: f.x + f.dir * 24, y: f.y + 16 }); for (const o of [...s.figs]) { const a = (o.x - f.x) * f.dir, b = o.y - f.y; if (o !== f && a > -8 && a < 48 && b > -34 && b < 40) { o.vx = f.dir * W.empuje; o.vy = 7.5; o.quieta = false; herir(s, o, golpe, fx); } } }
    else { if (v < 1) { vx = f.dir * 4; vy = 4; } if (W.recto) { const q = 24 / Math.max(.01, Math.sqrt(vx * vx + vy * vy)); vx *= q; vy *= q; } const m = ((W.balas || 1) - 1) / 2; for (let k = -m; k <= m; k++) s.tiros.push({ ...base, x: f.x, y: f.y + 18, vx: vx - k * .05 * vy, vy: vy + k * .05 * vx, mecha: W.mecha || 0 }); fx.push({ k: 'tiro', x: f.x, y: f.y + 18 }); }
    for (const p of s.tiros) { p.px = p.x; p.py = p.y; }
  }
};

const herir = (s, f, golpe, fx) => {
  if (f.hp <= 0) return; golpe = Math.max(1, Math.round(golpe)); f.hp -= golpe; f.golpe = s.t; fx.push({ k: 'dano', x: f.x, y: f.y, n: golpe, id: f.id }); if (f.hp > 0) return; muere(s, f, false, fx);
};
const muere = (s, f, agua, fx) => {
  f.hp = 0; s.figs = s.figs.filter(o => o !== f); if (!agua) s.tumbas.push({ x: f.x, y: f.y, eq: f.eq }); fx.push({ k: agua ? 'agua' : 'cae', x: f.x, y: f.y, eq: f.eq, id: f.id });
  const a = s.act && s.jug[s.act.j]; if (!a || a.eq === f.eq) return; // solo cuentan los rivales
  a.bajas++; a.copos += 2; s.jug.forEach((o, i) => { if (i !== s.act.j && o.eq === a.eq) o.copos++; }); fx.push({ k: 'baja', j: s.act.j });
};
/* napalm: el primer contacto de cada ataque quita siempre más de la mitad de la vida; granada santa: exactamente el 70 %, una sola vez */
const alcanzado = (s, f, p, golpe, fx) => { if (p.fija) { if (f.ataque === p.ataque) return; f.ataque = p.ataque; return herir(s, f, Math.ceil(f.max * p.fija), fx); } if (p.mitad && f.ataque !== p.ataque) { f.ataque = p.ataque; golpe = Math.max(golpe, Math.ceil(f.max * p.mitad)); } herir(s, f, golpe, fx); };
const estalla = (s, p, fx) => {
  s.hoyos.push([Math.round(p.x), Math.round(p.y), Math.round(p.area * .82)]); fx.push({ k: 'pum', x: p.x, y: p.y, area: p.area, arma: p.arma });
  for (const f of [...s.figs]) { f.quieta = false; if ((p.total || p.arma === 'torreta') && f.eq === s.jug[p.j].eq) continue; const a = f.x - p.x, b = f.y + 16 - p.y, d = Math.sqrt(a * a + b * b), R = p.area + RADIO; if (d >= R) continue; const k = 1 - d / R, q = p.empuje * (.35 + .65 * k), m = Math.max(d, 4); f.vx += a / m * q; f.vy += b / m * q * .8 + q * .45; f.salto = false; alcanzado(s, f, p, p.golpe * Math.min(1, k * 1.35 + .12), fx); }
  if (p.total) { for (const f of [...s.figs]) if (f.eq !== s.jug[p.j].eq) alcanzado(s, f, p, 0, fx); } // la infinita alcanza a todos los rivales
  for (const t of s.torres) { const a = t.x - p.x, b = t.y + 16 - p.y, d = Math.sqrt(a * a + b * b), R = p.area + 16; if (d < R && !(p.total && t.eq === s.jug[p.j].eq)) t.hp -= Math.round(p.golpe * Math.min(1, (1 - d / R) * 1.35 + .12)); }
  s.vidas = s.vidas.filter(v => { const a = v.x - p.x, b = v.y + 12 - p.y; return a * a + b * b > p.area * p.area; });
  for (const t of s.torres) if (t.hp <= 0) fx.push({ k: 'rota', x: t.x, y: t.y }); s.torres = s.torres.filter(t => t.hp > 0);
  if (ARMAS[p.arma].hijos && !p.hijo) for (let k = 0; k < ARMAS[p.arma].hijos; k++) { const h = { ...p, hijo: true, nace: s.t, y: p.y + 6, vx: (k - 2) * 2.1 + (azar(s) - .5) * 1.4, vy: 7 + azar(s) * 3.5, mecha: 0, fuego: !!ARMAS[p.arma].quema }; if (h.fuego) { h.vx = (k - 1) * 2.4 + (azar(s) - .5); h.vy = 3 + azar(s) * 2; } h.px = h.x; h.py = h.y; s.tiros.push(h); }
};
const terminarTurno = s => { if (s.act) s.act.anda = 0; s.fase = 'pausa'; s.hasta = s.t + TPS; };
/* ---------- torretas ---------- */
const soltarTorre = (s, fx) => { // cae junto a una figura de alguien al azar
  let js = s.jug.map((j, i) => i).filter(i => s.figs.some(f => f.j === i) && s.torres.filter(t => t.j === i).length < TORRE.max); if (!js.length) return;
  const e = azar(s) < .5 ? 0 : 1, suyos = js.filter(i => s.jug[i].eq === e); if (suyos.length) js = suyos; // misma suerte para los dos equipos, aunque sean 2 contra 1
  const i = js[Math.floor(azar(s) * js.length)], fs = s.figs.filter(f => f.j === i), f = fs[Math.floor(azar(s) * fs.length)], l = azar(s) < .5 ? 1 : -1;
  for (const d of [42 * l, -42 * l, 70 * l, -70 * l, 0]) {
    const x = Math.round(f.x + d); if (x < 50 || x > ANCHO - 50 || Math.abs(x - MURO) < 45 || s.torres.some(t => Math.abs(t.x - x) < 34)) continue; let y = ALTO; while (y > s.agua && !solido(s, x, y)) y -= 2; if (y < s.agua + 20) continue;
    s.torres.push({ id: ++s.n, j: i, eq: f.eq, x, px: x, y: ALTO + 60, py: ALTO + 60, vy: -6, hp: TORRE.hp, aire: true, firme: false, dir: f.eq ? -1 : 1 }); fx.push({ k: 'premio', j: i, x }); return;
  }
};
const caer = (s, t) => { // baja en paracaídas o cae si le quitan el piso; devuelve true al aterrizar por primera vez
  t.px = t.x; t.py = t.y; t.firme = false; if (!t.aire) t.vy -= G;
  for (let k = 0; k < Math.max(1, Math.ceil(-t.vy)); k++) { if (solido(s, t.x, t.y - 1)) { t.firme = true; break; } t.y--; if (t.y < s.agua - 10) break; }
  if (t.firme) { t.vy = 0; if (t.aire) { t.aire = false; return true; } } return false;
};
const camina = (s, t) => { // va hacia el muro: sube cráteres y se detiene antes de caer al agua o de chocar con otra torreta suya
  const d = t.x < MURO ? 1 : -1; if (Math.abs(t.x - MURO) < TORRE.muro || s.torres.some(o => o !== t && o.eq === t.eq && (o.x - t.x) * d > 0 && (o.x - t.x) * d < 34)) return false;
  const x = t.x + d * TORRE.paso; let y = t.y + 8; if (solido(s, x + d * 6, y) || solido(s, x, y)) { if (solido(s, t.x, t.y + 32)) return false; t.y += 1.6; return true; }
  while (y > t.y - 8 && !solido(s, x, y - 1)) y--; if (!solido(s, x, y - 1)) { let q = y; while (q > s.agua + 12 && !solido(s, x, q)) q -= 4; if (q <= s.agua + 12) return false; }
  t.x = x; t.y = y; t.dir = d; return true;
};
const moverTorres = (s, fx) => {
  for (const t of s.torres) {
    const cerca = !t.aire && t.firme && camina(s, t); if (cerca) { t.px = t.x - (t.x < MURO ? 1 : -1) * TORRE.paso; t.py = t.y; if (!solido(s, t.x, t.y - 1) && !solido(s, t.x + (t.x < MURO ? 8 : -8), t.y + 6)) t.firme = false; t.anda = s.t; continue; }
    if (caer(s, t)) fx.push({ k: 'torre', x: t.x, y: t.y }); if (!t.firme && t.y < s.agua - 10) { t.hp = 0; fx.push({ k: 'chapuzon', x: t.x, y: s.agua }); }
  }
  s.torres = s.torres.filter(t => t.hp > 0);
};
/* ---------- corazones: curan a quien los toque ---------- */
const soltarVida = (s, fx) => { // cerca de una figura; los dos equipos tienen la misma suerte
  if (s.vidas.length >= VIDA.max) return; const e = azar(s) < .5 ? 0 : 1, fs = s.figs.filter(f => f.eq === e); if (!fs.length) return; const f = fs[Math.floor(azar(s) * fs.length)], l = azar(s) < .5 ? 1 : -1, d = 50 + azar(s) * 90;
  for (const q of [d * l, -d * l, 40 * l, -40 * l]) { const x = Math.round(f.x + q); if (x < 50 || x > ANCHO - 50 || Math.abs(x - MURO) < 45) continue; let y = ALTO; while (y > s.agua && !solido(s, x, y)) y -= 2; if (y < s.agua + 20) continue; s.vidas.push({ id: ++s.n, x, px: x, y: ALTO + 40, py: ALTO + 40, vy: -6, aire: true, firme: false }); fx.push({ k: 'vida', x }); return; }
};
const moverVidas = (s, fx) => {
  for (const v of [...s.vidas]) {
    caer(s, v); if (v.y < s.agua - 10) { s.vidas = s.vidas.filter(o => o !== v); continue; }
    const f = s.figs.find(f => f.hp < f.max && Math.abs(f.x - v.x) < 24 && Math.abs(f.y - v.y) < 36); if (!f) continue; const n = Math.min(VIDA.cura, f.max - f.hp); f.hp += n; s.vidas = s.vidas.filter(o => o !== v); fx.push({ k: 'cura', x: f.x, y: f.y, n, id: f.id, j: f.j });
  }
};
const llega = (s, t, y, vx, vy) => { // recorre el tiro antes de hacerlo: ¿toca a un rival sin chocar con el muro o el terreno?
  let x = t.x; for (let q = 0; q < 170; q++) {
    vy -= G; const n = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy) / 4));
    for (let k = 0; k < n; k++) { x += vx / n; y += vy / n; for (const f of s.figs) if (f.eq !== t.eq) { const a = f.x - x, b = f.y + 16 - y; if (a * a + b * b < 300) return true; } if (solido(s, x, y)) return false; }
    if (y < s.agua) return false;
  } return false;
};
const disparanTorres = (s, fx) => { // un tiro por torreta, siempre contra el equipo contrario: el rival más cercano al que sí le llegue
  let n = 0; for (const t of s.torres) {
    if (t.j !== s.act.j) continue; const rivales = s.figs.filter(f => f.eq !== t.eq).sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x) || a.id - b.id); if (!rivales.length) continue;
    const y = t.y + 32, tiro = (m, N) => [(m.x - t.x) / N, (m.y + 16 - y) / N + G * (N + 1) / 2]; let v = null, blanco = rivales[0];
    buscar: for (const m of rivales.slice(0, 8)) for (const N of [50, 65, 85, 110]) { const c = tiro(m, N); if (llega(s, t, y, c[0], c[1])) { v = c; blanco = m; break buscar; } } v ||= tiro(blanco, 85);
    const golpe = ARMAS.torreta.golpe * (.8 + azar(s) * .4), p = { j: t.j, f: 0, arma: 'torreta', golpe, area: ARMAS.torreta.area, empuje: ARMAS.torreta.empuje, nace: s.t, ataque: s.t, mitad: 0, total: false, x: t.x, y, px: t.x, py: y, vx: v[0], vy: v[1], mecha: 0 };
    t.dir = blanco.x < t.x ? -1 : 1; s.tiros.push(p); fx.push({ k: 'tiro', x: t.x, y }); n++;
  } return n;
};
const siguiente = (s, fx) => {
  const hay = [0, 1].map(e => s.figs.some(f => f.eq === e)); if (!hay[0] || !hay[1]) { s.fin = { gana: hay[0] ? 0 : hay[1] ? 1 : -1 }; s.act = null; fx.push({ k: 'fin' }); return; }
  s.eq = s.turno ? 1 - s.eq : azar(s) < .5 ? 0 : 1; s.turno++; const js = s.jug.map((j, i) => i).filter(i => s.jug[i].eq === s.eq && s.figs.some(f => f.j === i));
  let i = js.find(i => i > s.rot[s.eq]); if (i === undefined) i = js[0]; s.rot[s.eq] = i; const j = s.jug[i], fs = s.figs.filter(f => f.j === i), f = fs.find(f => f.id > j.ult) || fs[0]; j.ult = f.id; if (j.turnos++) { j.copos++; if (j.santo) for (const k in j.armas) j.armas[k] = Math.min(3, j.armas[k] + 1); }
  s.act = { j: i, f: f.id, anda: 0, movio: false, hizo: false, retira: 0 }; s.fase = 'turno'; s.hasta = s.t + (j.flojo > 1 ? 6 * TPS : TURNO); s.viento = Math.round((azar(s) * 2 - 1) * 100) / 100;
  if (s.turno > SUBITA * s.jug.length) { s.agua += 9; for (const f of s.figs) f.quieta = false; fx.push({ k: 'sube' }); } fx.push({ k: 'turno', j: i }); if (s.turno % TORRE.cada === 3) soltarTorre(s, fx); if (s.turno % VIDA.cada === 2) soltarVida(s, fx);
};

/* ---------- movimiento ---------- */
const libre = (s, x, y) => !solido(s, x, y + 12) && !solido(s, x, y + 26);
const mover = (s, f, fx) => {
  const A = s.act;
  if (f.quieta) {
    if (A && A.f === f.id && A.anda) { // caminar: sube escalones bajos, no paredes
      const x = f.x + A.anda * TIPOS[f.tipo].paso; let y = f.y + 7; if (libre(s, x, y)) { while (y > f.y - 9 && !solido(s, x, y - 1)) y--; f.x = x; f.y = y; if (!solido(s, x, y - 1)) { f.quieta = false; f.vx = A.anda * 1.5; f.vy = 0; } }
    }
  } else {
    f.vy -= G * 1.15; const n = Math.max(1, Math.ceil(Math.max(Math.abs(f.vx), Math.abs(f.vy)) / 3));
    for (let k = 0; k < n; k++) {
      const x = f.x + f.vx / n; if (solido(s, x, f.y + 8) || solido(s, x, f.y + 22)) f.vx *= -.35; else f.x = x;
      const y = f.y + f.vy / n; if (f.vy > 0 && solido(s, f.x, y + 30)) { f.vy = 0; break; }
      if (f.vy <= 0 && solido(s, f.x, y)) { // aterriza
        let q = y; while (q < f.y + 12 && solido(s, f.x, q)) q++; f.y = q; const v = -f.vy; if (v > 12.5) herir(s, f, (v - 12.5) * 4, fx); if (f.hp <= 0) return;
        if (!f.salto && Math.abs(f.vx) > 1.6) { f.vx *= .55; f.vy = v > 4 ? v * .28 : 0; } else { f.vx = f.vy = 0; f.quieta = true; f.salto = false; } break;
      }
      f.y = y;
    }
  }
  if (f.y < s.agua - 6 || f.x < -20 || f.x > ANCHO + 20) muere(s, f, true, fx);
};
const D8 = [[1, 0], [.7071, .7071], [0, 1], [-.7071, .7071], [-1, 0], [-.7071, -.7071], [0, -1], [.7071, -.7071]];
const volar = (s, p, fx) => { // devuelve true mientras siga en el aire
  const W = ARMAS[p.arma];
  if (W.corre) { // el reno: camina, brinca las paredes y si no puede, da la vuelta
    const toca = s.figs.filter(f => { const a = f.x - p.x, b = f.y - p.y; return f.eq !== s.jug[p.j].eq && a * a + b * b < 900; }), edad = s.t - p.nace;
    if (edad % 8 === 0) { const g = W.embiste * p.golpe / W.golpe; for (const f of toca) herir(s, f, g, fx); for (const t of s.torres) if (t.eq !== s.jug[p.j].eq && Math.abs(t.x - p.x) < 28 && Math.abs(t.y - p.y) < 34) { t.hp -= Math.round(g); if (t.hp <= 0) fx.push({ k: 'rota', x: t.x, y: t.y }); } s.torres = s.torres.filter(t => t.hp > 0); }
    p.vy -= G; if (p.vy <= 0 && solido(s, p.x, p.y - 1.5)) {
      p.vy = 0; const x = p.x + p.dir * (toca.length ? 1.5 : 3.4); // va más lento mientras embiste
      let q = p.y + 8; while (q > s.agua + 8 && !solido(s, x, q)) q -= 3; if (q <= s.agua + 8) { p.dir = -p.dir; p.salto = false; return edad < p.mecha || (p.y += 9, estalla(s, p, fx), false); } // no se tira al agua: da la vuelta
      let y = p.y + 10; if (!solido(s, x, y) && !solido(s, x, y + 12)) { while (y > p.y - 10 && !solido(s, x, y - 1)) y--; p.x = x; p.y = y; p.salto = false; } else if (p.salto) { p.dir = -p.dir; p.salto = false; } else { p.vy = 8.5; p.salto = true; }
    } else { const x = p.x + p.dir * 2.6; if (!solido(s, x, p.y + 4) && !solido(s, x, p.y + 18)) p.x = x; const n = Math.max(1, Math.ceil(Math.abs(p.vy) / 2)); for (let k = 0; k < n; k++) { const y = p.y + p.vy / n; if (solido(s, p.x, p.vy > 0 ? y + 22 : y)) { p.vy = 0; break; } p.y = y; } }
    if (p.y < s.agua) { fx.push({ k: 'chapuzon', x: p.x, y: s.agua }); return false; }
    if (edad >= p.mecha) { p.y += 9; estalla(s, p, fx); return false; } return true;
  }
  if (p.fuego) { // llama: cae, se queda y quema a quien esté cerca
    p.vy -= G; const n = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy)) / 3)); for (let k = 0; k < n; k++) { const x = p.x + p.vx / n, y = p.y + p.vy / n; if (solido(s, x, y)) { p.vx = 0; p.vy = 0; break; } p.x = x; p.y = y; } if (p.y < s.agua || s.t - p.nace > W.quema) return false;
    if ((s.t - p.nace) % 14 === 7) for (const f of [...s.figs]) { const a = f.x - p.x, b = f.y + 8 - p.y; if (a * a + b * b < 560) { f.vx = a < 0 ? -1.8 : 1.8; f.vy = 3.4; f.quieta = false; f.salto = false; alcanzado(s, f, p, 3 * p.golpe / 16, fx); } } return true;
  }
  if (!W.recto) { p.vy -= G; if (!W.mecha && !W.cielo && !W.auto && !p.hijo) p.vx += s.viento * .085; } const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy), n = Math.max(1, Math.ceil(v / 4));
  for (let k = 0; k < n; k++) {
    const x = p.x + p.vx / n, y = p.y + p.vy / n;
    if (!p.mecha) { for (const f of s.figs) { if ((f.id === p.f && s.t - p.nace < 8) || (W.auto && f.eq === s.jug[p.j].eq)) continue; const a = f.x - x, b = f.y + 16 - y; if (a * a + b * b < 300) { p.x = x; p.y = y; estalla(s, p, fx); return false; } } }
    if (solido(s, x, y)) {
      if (!p.mecha) { p.x = x; p.y = y; estalla(s, p, fx); return false; }
      let nx = 0, ny = 0; for (const [a, b] of D8) if (!solido(s, x + a * 6, y + b * 6)) { nx += a; ny += b; } const m = Math.sqrt(nx * nx + ny * ny); if (m < .1) { nx = 0; ny = 1; } else { nx /= m; ny /= m; }
      const d = p.vx * nx + p.vy * ny; if (d < 0) { p.vx = (p.vx - 2 * d * nx) * .62; p.vy = (p.vy - 2 * d * ny) * .5; if (W.roce) { const a = p.vx / .62, b = p.vy / .5, q = a * nx + b * ny; p.vx = (a - q * nx) * W.roce + q * nx * W.bote; p.vy = (b - q * ny) * W.roce + q * ny * W.bote; } } else { p.x += nx * 2; p.y += ny * 2; } if (p.vx * p.vx + p.vy * p.vy < 1) p.vx = p.vy = 0; break;
    }
    p.x = x; p.y = y;
  }
  if (p.total && (p.y < s.agua || p.x < -400 || p.x > ANCHO + 400)) { estalla(s, p, fx); return false; } // la infinita nunca falla
  if (p.y < s.agua) { fx.push({ k: 'chapuzon', x: p.x, y: s.agua }); return false; } if (p.x < -400 || p.x > ANCHO + 400 || (W.recto && s.t - p.nace > 120)) return false;
  if (p.mecha && s.t - p.nace >= p.mecha) { estalla(s, p, fx); return false; } return true;
};

export const paso = (s, jugadas, fx = []) => {
  s.t++; for (const e of jugadas) aplicar(s, e, fx); if (s.fin) return fx;
  if (s.fase === 'prepara') {
    if (s.t < PREPARA && s.jug.every(j => !j.quedan)) s.hasta = Math.min(s.hasta, s.t + TPS); if (s.t < s.hasta) return fx;
    const ks = Object.keys(TIPOS); s.jug.forEach((j, i) => { while (j.quedan > 0) { const x = 130 + azar(s) * (MURO - 220); colocar(s, i, ks[Math.floor(azar(s) * 4)], j.eq ? ANCHO - x : x, fx); } }); siguiente(s, fx); return fx; // quien no alcanzó a colocar, las recibe al azar
  }
  for (const f of s.figs) { f.px = f.x; f.py = f.y; } for (const p of s.tiros) { p.px = p.x; p.py = p.y; }
  for (const f of [...s.figs]) if (f.hp > 0) mover(s, f, fx);
  moverTorres(s, fx); moverVidas(s, fx);
  if (s.tumbas.length) { for (const t of s.tumbas) for (let k = 0; k < 6 && t.y > s.agua - 20 && !solido(s, t.x, t.y - 1); k++) t.y--; s.tumbas = s.tumbas.filter(t => t.y > s.agua - 20); }
  const vuelan = s.tiros; s.tiros = []; for (const p of vuelan) if (volar(s, p, fx)) s.tiros.push(p);
  const calma = !s.tiros.length && s.torres.every(t => t.firme) && s.vidas.every(v => v.firme) && s.figs.every(f => f.quieta);
  if (s.fase === 'turno') { if (!activa(s)) s.fase = 'vuela'; else if (s.t >= s.hasta) { const j = s.jug[s.act.j]; j.flojo = s.act.hizo ? 0 : j.flojo + 1; terminarTurno(s); } }
  else if (s.fase === 'vuela') { if (calma && (s.t >= s.act.retira || !activa(s))) terminarTurno(s); }
  else if (s.fase === 'pausa' && s.t >= s.hasta && calma) { if (s.act && !s.act.torres) { s.act.torres = true; if (disparanTorres(s, fx)) { s.hasta = s.t + TPS / 2; return fx; } } siguiente(s, fx); }
  if (!s.fin && s.t >= LIMITE) { const v = [0, 1].map(e => s.figs.reduce((a, f) => a + (f.eq === e ? f.hp : 0), 0)); s.fin = { gana: v[0] === v[1] ? -1 : v[0] > v[1] ? 0 : 1, tiempo: true }; fx.push({ k: 'fin' }); }
  return fx;
};

/* Lleva la batalla al momento actual. Si una jugada llega tarde por la red,
   regresa a una copia guardada y vuelve a calcular con ella incluida. */
export class Motor {
  constructor(semilla, equipos, santos) { this.s = nuevo(semilla, equipos, santos); this.ev = new Map(); this.vistas = new Set(); this.fotos = [[0, structuredClone(this.s)]]; this.mostrado = 0; }
  agregar(e) {
    if (!e || typeof e.de !== 'string' || !Number.isInteger(e.t) || e.t < 1 || e.t > LIMITE + 400 || !Number.isInteger(e.n)) return;
    if (['x', 'y'].some(k => e[k] !== undefined && !Number.isFinite(e[k])) || (['crear', 'anda', 'fuego'].includes(e.k) && e.x === undefined) || (e.k === 'fuego' && e.y === undefined)) return;
    const id = e.de + ':' + e.n; if (this.vistas.has(id)) return; this.vistas.add(id);
    const l = this.ev.get(e.t) || []; l.push(e); l.sort((a, b) => a.de < b.de ? -1 : a.de > b.de ? 1 : a.n - b.n); this.ev.set(e.t, l);
    if (e.t <= this.s.t) { while (this.fotos.length > 1 && this.fotos.at(-1)[0] >= e.t) this.fotos.pop(); this.s = structuredClone(this.fotos.at(-1)[1]); }
  }
  hasta(t) {
    const nuevos = [];
    while (this.s.t < t) {
      const q = this.s.t + 1, fx = paso(this.s, this.ev.get(q) || []);
      if (q > this.mostrado) { this.mostrado = q; nuevos.push(...fx); } // los efectos ya vistos no se repiten
      if (q % 20 === 0) this.fotos.push([q, structuredClone(this.s)]);
    }
    return nuevos;
  }
}

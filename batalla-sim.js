/* =========================================================
   Mailo · batalla en equipo: el motor (combate por turnos de artillería)
   Simulación determinista: con la misma semilla, los mismos equipos y las
   mismas jugadas, todas las computadoras calculan exactamente la misma
   batalla. Así solo viajan las jugadas (caminar, saltar, disparar), no la pantalla.
   Por eso aquí NO se usan senos, potencias, azar del navegador ni la hora:
   solo + - * / y raíz cuadrada, que dan igual en cualquier navegador.
   Coordenadas: x a lo largo de la isla, y hacia arriba, z a lo ancho (negativa = al fondo);
   el agua sube desde abajo. Rumbo de cada figura: (rx, rz), de largo 1.
   ========================================================= */
export const TPS = 20, ANCHO = 1800, ALTO = 760, MURO = ANCHO / 2, GRUESO = 26, FIGURAS = 7, PREPARA = 30 * TPS, TURNO = 25 * TPS, RETIRADA = 5 * TPS, LIMITE = 15 * 60 * TPS, FUERZA = 21, RADIO = 14, FONDO = 260, ORILLA = 176; // FONDO: mitad del ancho de la isla; ORILLA: hasta dónde se puede estar de pie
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

/* reparto al azar: 2 → 1:1, 3 → 2:1, 4 → 2:2; con «solos», cada quien es su propio equipo */
export const sortear = (uids, solos = false, azar = Math.random) => {
  const m = [...uids]; for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  if (solos) return Object.fromEntries(m.map((u, i) => [u, i]));
  const primero = azar() < .5 ? 0 : 1, corte = Math.ceil(m.length / 2);
  return Object.fromEntries(m.map((u, i) => [u, i < corte ? primero : 1 - primero]));
};
const azar = s => { let t = s.r = (s.r + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const tope = (v, a, b) => v < a ? a : v > b ? b : v, tiene = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ---------- escenarios: aquí solo lo que cambia el juego (forma, gravedad, viento); los colores están en batalla-3d.js ----------
   liso: qué tanto se suavizan las colinas; forma: silueta dentro de la zona de cada equipo (igual para todos) */
export const MAPAS = [
  { nombre: 'Isla de jengibre',    nota: 'La clásica',                       caida: '¡Al agua!' },
  { nombre: 'Polo Norte',          nota: 'Terreno plano y viento fuerte',    caida: '¡Al hielo!',        liso: .4, viento: 1.6 },
  { nombre: 'Volcán navideño',     nota: 'Un cerro por equipo y mar de lava', caida: '¡A la lava!',      liso: .7, forma: 'cerro' },
  { nombre: 'Luna de queso',       nota: 'Poca gravedad: todo vuela más',    caida: '¡A la leche!',      liso: .5, forma: 'crateres', g: .62 },
  { nombre: 'Desierto de canela',  nota: 'Dunas grandes',                    caida: '¡Al oasis!',        liso: 1, forma: 'dunas' },
  { nombre: 'Bosque encantado',    nota: 'Lomas y valles de noche',          caida: '¡Al pantano!',      liso: 1.15 },
  { nombre: 'Azoteas de la ciudad', nota: 'Edificios con escalones',         caida: '¡Al canal!',        liso: .9, forma: 'escalones' },
  { nombre: 'Fábrica de juguetes', nota: 'Bloques grandes para trepar',      caida: '¡A la pintura!',    liso: 1.3, forma: 'escalones' },
  { nombre: 'Playa tropical',      nota: 'Arena baja: cuidado con el mar',   caida: '¡Al mar!',          liso: .45, base: 165 },
  { nombre: 'Valle de chocolate',  nota: 'Hondo en medio, alto en el muro',  caida: '¡Al chocolate!',    liso: .6, forma: 'valle' },
  { nombre: 'Fondo del mar',       nota: 'Bajo el agua se cae despacio',     caida: '¡Al abismo!',       liso: .9, g: .78, viento: .5 }
];
export const zona = (lados, e) => [e ? ANCHO * e / lados + 60 : 100, e < lados - 1 ? ANCHO * (e + 1) / lados - 60 : ANCHO - 100]; // de dónde a dónde coloca sus figuras cada equipo

/* ---------- terreno: colinas según la semilla + un muro entre cada equipo; los cráteres se restan ---------- */
const mapas = [], NK = FONDO / 10 + 1; let T0 = null;
export const terreno = s => { // s: { semilla, mapa, lados }
  const igual = q => q && q.semilla === s.semilla && q.mapa === s.mapa && q.lados === s.lados; if (igual(T0)) return T0; const ya = mapas.find(igual); if (ya) return T0 = ya;
  const M = MAPAS[s.mapa] || MAPAS[0], L = M.liso || 1, r = { r: s.semilla ^ 0x51ED }, n = ANCHO / 4 + 1, h = new Array(n).fill(M.base || 205);
  for (const [cada, alto] of [[75, 190], [31, 85], [12, 22]]) { const p = Array.from({ length: Math.ceil(n / cada) + 2 }, () => azar(r) - .5); for (let i = 0; i < n; i++) { const k = Math.floor(i / cada), t = i / cada - k; h[i] += (p[k] + (p[k + 1] - p[k]) * t * t * (3 - 2 * t)) * alto * L; } }
  if (M.forma === 'crateres') for (let c = 0; c < 9; c++) { const x = (c + .2 + azar(r) * .6) * n / 9, R = 12 + azar(r) * 13, hondo = 34 + azar(r) * 34; for (let i = 0; i < n; i++) { const d = (i - x) / R, q = d * d; if (q < 1) h[i] -= hondo * (1 - q); else if (q < 2) h[i] += 9 * (2 - q); } }
  else if (M.forma && M.forma !== 'escalones') for (let i = 0; i < n; i++) { // d va de 0 a 1 dentro de cada zona, en espejo: todos tienen el mismo relieve
    const v = i / (n - 1) * s.lados, z = Math.min(s.lados - 1, Math.floor(v)), d = z % 2 ? 1 - v + z : v - z, a = d - .5;
    if (M.forma === 'cerro') { const q = 1 - a * a * 9; if (q > 0) h[i] += 115 * q * q; } else if (M.forma === 'valle') h[i] += a * a * 4 * 125 - 45; else { const q = d * 3 - Math.floor(d * 3); h[i] += 62 * (q < .68 ? q / .68 * (q / .68) : (1 - q) / .32) - 24; }
  }
  if (M.forma === 'escalones') { const w = 22; let antes = null; for (let c = 0; c * w < n; c++) { let q = Math.round(h[Math.min(n - 1, c * w + 11)] / 30); if (antes !== null) q = tope(q, antes - 1, antes + 1); antes = q; for (let i = c * w; i < Math.min(n, c * w + w); i++) h[i] = q * 30; } }
  for (let i = 0; i < n; i++) { const b = Math.min(i, n - 1 - i) / 22; h[i] = tope(h[i], 100, 350); if (b < 1) h[i] = -30 + (h[i] + 30) * b * (2 - b); } // orillas que caen al agua
  /* a lo ancho: lomas propias (o azoteas de distinta altura) y costa que baja al agua */
  const H = new Float64Array(n * NK), C = new Float64Array(n * NK), gx = Math.ceil(n / 26) + 2, gz = 8, P = Array.from({ length: gx * gz }, () => azar(r) - .5), costa = Array.from({ length: gx * 2 }, () => azar(r) * 30), esc = M.forma === 'escalones';
  for (let i = 0; i < n; i++) for (let k = 0; k < NK; k++) {
    let u = i / 26, v = k / 4.4; if (esc) { u = Math.floor(i / 22); v = Math.floor(k / 5); } const a = Math.floor(u), b = Math.floor(v); let e = u - a, f = v - b; e = e * e * (3 - 2 * e); f = f * f * (3 - 2 * f); const q = (P[a * gz + b] * (1 - e) + P[(a + 1) * gz + b] * e) * (1 - f) + (P[a * gz + b + 1] * (1 - e) + P[(a + 1) * gz + b + 1] * e) * f;
    let y = h[i] < 60 ? h[i] : Math.max(60, h[i] + (esc ? q > 0 ? 30 : 0 : q * 96 * L)); H[i * NK + k] = y; const z = k * 20 - FONDO, w = i / 26, c = Math.floor(w), t = w - c, l = z < 0 ? 0 : gx, d = (FONDO - 4 - (costa[l + c] * (1 - t) + costa[l + c + 1] * t) - Math.abs(z)) / 62; if (d < 1) y = d <= 0 ? -60 : -60 + (y + 60) * d * (2 - d); C[i * NK + k] = y;
  }
  const muros = []; for (let k = 1; k < s.lados; k++) { const x = ANCHO * k / s.lados, m = Math.round(x / 4); let max = 0; for (let i = m - 12; i <= m + 12; i++) for (let q = 4; q < NK - 4; q++) max = Math.max(max, H[i * NK + q]); muros.push([x, max + (s.lados > 2 ? 70 : 85)]); }
  T0 = { semilla: s.semilla, mapa: s.mapa, lados: s.lados, h, H, C, muros, muro: Math.max(...muros.map(m => m[1])) }; mapas.push(T0); if (mapas.length > 6) mapas.shift(); return T0;
};
export const suelo = (T, x) => { const k = tope(x, 0, ANCHO - .01) / 4, i = Math.floor(k); return T.h[i] + (T.h[i + 1] - T.h[i]) * (k - i); };
const malla = (T, A, x, z) => { if (z <= -FONDO || z >= FONDO) return -60; const a = tope(x, 0, ANCHO - .01) / 4, b = (z + FONDO) / 20, i = Math.floor(a), k = Math.floor(b), e = a - i, f = b - k, o = i * NK + k; return (A[o] * (1 - f) + A[o + 1] * f) * (1 - e) + (A[o + NK] * (1 - f) + A[o + NK + 1] * f) * e; };
export const piso = (T, x, z) => malla(T, T.C, x, z), cima = (T, x, z) => malla(T, T.H, x, z); // altura del terreno con costa, y sin ella
const muroDe = (s, x) => { let b = MURO, d = 1e9; for (const m of terreno(s).muros) { const q = Math.abs(m[0] - x); if (q < d) { d = q; b = m[0]; } } return b; }; // el muro más cercano
const enMuro = (s, x) => Math.abs(muroDe(s, x) - x) < 45;
export const solido = (s, x, y, z) => {
  if (x < 0 || x >= ANCHO || z <= -FONDO || z >= FONDO) return false; const T = terreno(s);
  if (y > piso(T, x, z)) { let m = false; if (z > -238 && z < 238) for (const q of T.muros) if (x > q[0] - GRUESO && x < q[0] + GRUESO && y <= q[1]) { m = true; break; } if (!m) return false; }
  for (const c of s.hoyos) { const a = x - c[0], b = y - c[1], d = z - c[3]; if (a * a + b * b + d * d < c[2] * c[2]) return false; } return true;
};
const rumbo = (f, x, z) => { const m = Math.sqrt(x * x + z * z); if (m < .01) return; f.rx = x / m; f.rz = z / m; f.dir = f.rx < 0 ? -1 : 1; };

/* ---------- ruleta: en cada turno la suerte elige el arma ---------- */
export const GIRO = 2; // copos por girar otra vez
export const RULETA = Object.keys(ARMAS).filter(k => k !== 'chimenea'), PESO = { baston: 1, santa: 1, estrella: 2, mega: 2, napalm: 2 };
const girar = (s, fx) => {
  const A = s.act, ks = RULETA.filter(k => k !== A.arma); let q = azar(s) * ks.reduce((a, k) => a + (PESO[k] || 3), 0); A.arma = ks[ks.length - 1]; for (const k of ks) { q -= PESO[k] || 3; if (q < 0) { A.arma = k; break; } }
  const n = azar(s); A.nivel = n < .55 ? 1 : n < .85 ? 2 : 3; A.giros = (A.giros || 0) + 1; fx.push({ k: 'ruleta', j: A.j, arma: A.arma });
};
export const nivelDe = (s, j, k) => s.ruleta ? s.act && s.jug[s.act.j] === j && s.act.arma === k ? s.act.nivel : j.santo && k === 'santa' ? 3 : 0 : j.armas[k]; // con qué nivel dispara ahora mismo

export const nuevo = (semilla, equipos, santos = [], juego = {}) => { // santos: todas las armas desde el inicio, suben de nivel solas en cada turno y granada santa infinita
  const uids = Object.keys(equipos).sort(), lados = Math.max(2, ...uids.map(u => equipos[u] + 1)), cuantos = new Array(lados).fill(0); uids.forEach(u => cuantos[equipos[u]]++); const solo = e => cuantos[e] < Math.max(...cuantos), M = MAPAS[juego.mapa] || MAPAS[0];
  return {
    semilla: semilla | 0, mapa: MAPAS.indexOf(M), lados, ruleta: !!juego.ruleta, g: G * (M.g || 1), t: 0, r: semilla | 0, n: 0, fase: 'prepara', hasta: PREPARA, turno: 0, eq: 0, rot: new Array(lados).fill(-1), act: null, viento: 0, agua: 45, fin: null, hoyos: [], figs: [], tiros: [], tumbas: [], torres: [], vidas: [],
    jug: uids.map(u => ({ u, eq: equipos[u], quedan: FIGURAS, copos: solo(equipos[u]) ? 3 : 2, bajas: 0, ult: 0, turnos: 0, flojo: 0, armas: Object.fromEntries(Object.keys(ARMAS).map(k => [k, ARMAS[k].costo && !santos.includes(u) ? 0 : 1])), usos: {}, santo: santos.includes(u) }))
  };
};
export const MEDIO = { 3: 2.9, 4: 2.7 }; // quien queda en medio recibe tiros de los dos lados: sus figuras aguantan más
const colocar = (s, i, tipo, x, z, fx) => { const j = s.jug[i], T = terreno(s), [a, b] = zona(s.lados, j.eq); x = tope(x, a, b); z = tope(z || 0, -ORILLA, ORILLA); const y = piso(T, x, z), hp = Math.round(TIPOS[tipo].hp * (j.eq && j.eq < s.lados - 1 ? MEDIO[s.lados] : 1)); j.quedan--; s.figs.push({ id: ++s.n, j: i, eq: j.eq, tipo, x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, dir: x > MURO ? -1 : 1, rx: x > MURO ? -1 : 1, rz: 0, hp, max: hp, quieta: true, golpe: -99 }); fx.push({ k: 'nace', x, y, z }); };
export const activa = s => s.act && s.figs.find(f => f.id === s.act.f);
export const lista = (s, j, k) => s.ruleta ? nivelDe(s, j, k) > 0 : j.armas[k] > 0 && !(j.usos[k] > j.turnos); // creada y sin espera; en ruleta, la que tocó

const aplicar = (s, e, fx) => {
  const i = s.jug.findIndex(j => j.u === e.de); if (i < 0 || s.fin) return; const j = s.jug[i];
  if (e.k === 'crear') { if (s.fase === 'prepara' && tiene(TIPOS, e.tipo) && j.quedan > 0) colocar(s, i, e.tipo, e.x, e.y, fx); return; }
  if (s.ruleta && (e.k === 'arma' || e.k === 'mejora')) return;
  if (e.k === 'arma') { if (tiene(ARMAS, e.arma) && !j.armas[e.arma] && j.copos >= ARMAS[e.arma].costo) { j.copos -= ARMAS[e.arma].costo; j.armas[e.arma] = 1; fx.push({ k: 'arma', j: i, arma: e.arma }); } return; }
  if (e.k === 'mejora') { const n = tiene(ARMAS, e.arma) ? j.armas[e.arma] : 0; if (n > 0 && n < 3 && j.copos >= MEJORA[n]) { j.copos -= MEJORA[n]; j.armas[e.arma]++; fx.push({ k: 'arma', j: i, arma: e.arma }); } return; }
  // lo demás, solo en tu turno
  const A = s.act; if (!A || A.j !== i || !(s.fase === 'turno' || (s.fase === 'vuela' && s.t < A.retira))) return; const f = activa(s); if (!f) return; A.hizo = true;
  if (e.k === 'anda') { A.anda = e.x || e.y ? 1 : 0; if (A.anda) { rumbo(f, e.x, e.y || 0); A.movio = true; } }
  else if (e.k === 'salta') { if (f.quieta) { const q = TIPOS[f.tipo].salto; if (e.x || e.y) rumbo(f, e.x || 0, e.y || 0); f.vx = f.rx * 3.1 * q; f.vz = f.rz * 3.1 * q; f.vy = 6.6 * q; f.quieta = false; f.salto = true; A.movio = true; } }
  else if (s.fase !== 'turno') return;
  else if (e.k === 'elige') { const o = s.figs.find(o => o.id === e.id && o.j === i); if (o && !A.movio) A.f = o.id; }
  else if (e.k === 'pasa') terminarTurno(s);
  else if (e.k === 'gira') { if (s.ruleta && j.copos >= GIRO) { j.copos -= GIRO; s.hasta += 3 * TPS; girar(s, fx); } }
  else if (e.k === 'fuego' && tiene(ARMAS, e.arma) && lista(s, j, e.arma)) {
    const W = ARMAS[e.arma], n = nivelDe(s, j, e.arma) - 1, golpe = W.golpe * N_GOLPE[n] * TIPOS[f.tipo].tiro, area = W.area * N_AREA[n], base = { j: i, f: f.id, arma: e.arma, golpe, area, empuje: W.empuje, nace: s.t, ataque: s.t, mitad: W.mitad ? W.mitad + n * .1 : 0, fija: W.fija || 0, total: e.arma === 'santa' && j.santo };
    let vx = e.x / 100, vy = e.y / 100, vz = (e.id || 0) / 100; const v = Math.sqrt(vx * vx + vy * vy + vz * vz); if (v > FUERZA) { vx *= FUERZA / v; vy *= FUERZA / v; vz *= FUERZA / v; } if (!W.cielo) rumbo(f, vx, vz); // en las que caen del cielo, (x, y) es el punto del mapa (x, z)
    if (W.mueve) { // cambia de lugar sin gastar el tiro
      const x = tope(e.x, 20, ANCHO - 20), z = tope(e.y, -ORILLA, ORILLA); let y = ALTO; while (y > s.agua && !solido(s, x, y - 1, z)) y--; if (y <= s.agua + 4) return;
      fx.push({ k: 'humo', x: f.x, y: f.y, z: f.z }, { k: 'humo', x, y, z }); f.x = f.px = x; f.y = f.py = y; f.z = f.pz = z; f.vx = f.vy = f.vz = 0; f.quieta = true; A.anda = 0; A.movio = true; j.usos[e.arma] = j.turnos + W.espera; return;
    }
    if (W.espera && !base.total && !s.ruleta) j.usos[e.arma] = j.turnos + W.espera; A.anda = 0; A.retira = s.t + RETIRADA; s.fase = 'vuela'; j.flojo = 0;
    if (W.cielo) { const x = tope(e.x, 30, ANCHO - 30), z = tope(e.y, -FONDO, FONDO); const m = (W.cielo - 1) / 2; for (let k = -m; k <= m; k++) s.tiros.push({ ...base, x: x + k * 34, y: ALTO + 60 + (k + m) * 26, z: z + (k % 2 ? 26 : -26) * (m ? 1 : 0), vx: 0, vy: -7, vz: 0 }); if (e.arma === 'trineo') fx.push({ k: 'trineo', x, z }); }
    else if (W.deja) s.tiros.push({ ...base, x: f.x + f.rx * 8, y: f.y + 6, z: f.z + f.rz * 8, vx: 0, vy: 0, vz: 0, mecha: W.mecha });
    else if (W.corre) s.tiros.push({ ...base, x: f.x, y: f.y + 1, z: f.z, vx: 0, vy: 3, vz: 0, rx: f.rx, rz: f.rz, mecha: W.mecha });
    else if (W.cerca) { fx.push({ k: 'baston', x: f.x + f.rx * 24, y: f.y + 16, z: f.z + f.rz * 24 }); for (const o of [...s.figs]) { const a = (o.x - f.x) * f.rx + (o.z - f.z) * f.rz, l = Math.abs((o.z - f.z) * f.rx - (o.x - f.x) * f.rz), b = o.y - f.y; if (o !== f && a > -8 && a < 50 && l < 28 && b > -34 && b < 40) { o.vx = f.rx * W.empuje; o.vz = f.rz * W.empuje; o.vy = 7.5; o.quieta = false; herir(s, o, golpe, fx); } } }
    else { if (v < 1) { vx = f.rx * 4; vz = f.rz * 4; vy = 4; } if (W.recto) { const q = 24 / Math.max(.01, Math.sqrt(vx * vx + vy * vy + vz * vz)); vx *= q; vy *= q; vz *= q; } const l = Math.sqrt(vx * vx + vz * vz), ux = l > .01 ? vx / l : 0, uz = l > .01 ? vz / l : 0; const m = ((W.balas || 1) - 1) / 2; for (let k = -m; k <= m; k++) s.tiros.push({ ...base, x: f.x + f.rx * 6, y: f.y + 18, z: f.z + f.rz * 6, vx: vx - k * .05 * vy * ux, vy: vy + k * .05 * l, vz: vz - k * .05 * vy * uz, mecha: W.mecha || 0 }); fx.push({ k: 'tiro', x: f.x, y: f.y + 18, z: f.z }); }
    for (const p of s.tiros) { p.px = p.x; p.py = p.y; p.pz = p.z; }
  }
};

const herir = (s, f, golpe, fx) => {
  if (f.hp <= 0) return; golpe = Math.max(1, Math.round(golpe)); f.hp -= golpe; f.golpe = s.t; fx.push({ k: 'dano', x: f.x, y: f.y, z: f.z, n: golpe, id: f.id }); if (f.hp > 0) return; muere(s, f, false, fx);
};
const muere = (s, f, agua, fx) => {
  f.hp = 0; s.figs = s.figs.filter(o => o !== f); if (!agua) s.tumbas.push({ x: f.x, y: f.y, z: f.z, eq: f.eq }); fx.push({ k: agua ? 'agua' : 'cae', x: f.x, y: f.y, z: f.z, eq: f.eq, id: f.id });
  const a = s.act && s.jug[s.act.j]; if (!a || a.eq === f.eq) return; // solo cuentan los rivales
  a.bajas++; a.copos += 2; s.jug.forEach((o, i) => { if (i !== s.act.j && o.eq === a.eq) o.copos++; }); fx.push({ k: 'baja', j: s.act.j });
};
/* napalm: el primer contacto de cada ataque quita siempre más de la mitad de la vida; granada santa: exactamente el 70 %, una sola vez */
const alcanzado = (s, f, p, golpe, fx) => { if (p.fija) { if (f.ataque === p.ataque) return; f.ataque = p.ataque; return herir(s, f, Math.ceil(f.max * p.fija), fx); } if (p.mitad && f.ataque !== p.ataque) { f.ataque = p.ataque; golpe = Math.max(golpe, Math.ceil(f.max * p.mitad)); } herir(s, f, golpe, fx); };
const estalla = (s, p, fx) => {
  s.hoyos.push([Math.round(p.x), Math.round(p.y), Math.round(p.area * .82), Math.round(p.z)]); fx.push({ k: 'pum', x: p.x, y: p.y, z: p.z, area: p.area, arma: p.arma });
  for (const f of [...s.figs]) { f.quieta = false; if ((p.total || p.arma === 'torreta') && f.eq === s.jug[p.j].eq) continue; const a = f.x - p.x, b = f.y + 16 - p.y, c = f.z - p.z, d = Math.sqrt(a * a + b * b + c * c), R = p.area + RADIO; if (d >= R) continue; const k = 1 - d / R, q = p.empuje * (.35 + .65 * k), m = Math.max(d, 4); f.vx += a / m * q; f.vz += c / m * q; f.vy += b / m * q * .8 + q * .45; f.salto = false; alcanzado(s, f, p, p.golpe * Math.min(1, k * 1.35 + .12), fx); }
  if (p.total) { for (const f of [...s.figs]) if (f.eq !== s.jug[p.j].eq) alcanzado(s, f, p, 0, fx); } // la infinita alcanza a todos los rivales
  for (const t of s.torres) { const a = t.x - p.x, b = t.y + 16 - p.y, c = t.z - p.z, d = Math.sqrt(a * a + b * b + c * c), R = p.area + 16; if (d < R && !(p.total && t.eq === s.jug[p.j].eq)) t.hp -= Math.round(p.golpe * Math.min(1, (1 - d / R) * 1.35 + .12)); }
  s.vidas = s.vidas.filter(v => { const a = v.x - p.x, b = v.y + 12 - p.y, c = v.z - p.z; return a * a + b * b + c * c > p.area * p.area; });
  for (const t of s.torres) if (t.hp <= 0) fx.push({ k: 'rota', x: t.x, y: t.y, z: t.z }); s.torres = s.torres.filter(t => t.hp > 0);
  if (ARMAS[p.arma].hijos && !p.hijo) for (let k = 0; k < ARMAS[p.arma].hijos; k++) { const h = { ...p, hijo: true, nace: s.t, y: p.y + 6, vx: (k - 2) * 2.1 + (azar(s) - .5) * 1.4, vy: 7 + azar(s) * 3.5, mecha: 0, fuego: !!ARMAS[p.arma].quema }; if (h.fuego) { h.vx = (k - 1) * 2.4 + (azar(s) - .5); h.vy = 3 + azar(s) * 2; } h.vz = (azar(s) - .5) * (h.fuego ? 4 : 5); h.px = h.x; h.py = h.y; h.pz = h.z; s.tiros.push(h); }
};
const terminarTurno = s => { if (s.act) s.act.anda = 0; s.fase = 'pausa'; s.hasta = s.t + TPS; };
/* ---------- torretas ---------- */
const soltarTorre = (s, fx) => { // cae junto a una figura de alguien al azar
  let js = s.jug.map((j, i) => i).filter(i => s.figs.some(f => f.j === i) && s.torres.filter(t => t.j === i).length < TORRE.max); if (!js.length) return;
  const e = Math.floor(azar(s) * s.lados), suyos = js.filter(i => s.jug[i].eq === e); if (suyos.length) js = suyos; // misma suerte para todos los equipos, aunque sean 2 contra 1
  const i = js[Math.floor(azar(s) * js.length)], fs = s.figs.filter(f => f.j === i), f = fs[Math.floor(azar(s) * fs.length)], l = azar(s) < .5 ? 1 : -1;
  for (const d of [42 * l, -42 * l, 70 * l, -70 * l, 0]) {
    const x = Math.round(f.x + d), z = f.z; if (x < 50 || x > ANCHO - 50 || enMuro(s, x) || s.torres.some(t => Math.abs(t.x - x) < 34 && Math.abs(t.z - z) < 34)) continue; let y = ALTO; while (y > s.agua && !solido(s, x, y, z)) y -= 2; if (y < s.agua + 20) continue;
    s.torres.push({ id: ++s.n, j: i, eq: f.eq, x, z, px: x, y: ALTO + 60, py: ALTO + 60, vy: -6, hp: TORRE.hp, aire: true, firme: false, dir: x > MURO ? -1 : 1 }); fx.push({ k: 'premio', j: i, x, z }); return;
  }
};
const caer = (s, t) => { // baja en paracaídas o cae si le quitan el piso; devuelve true al aterrizar por primera vez
  t.px = t.x; t.py = t.y; t.firme = false; if (!t.aire) t.vy -= s.g;
  for (let k = 0; k < Math.max(1, Math.ceil(-t.vy)); k++) { if (solido(s, t.x, t.y - 1, t.z)) { t.firme = true; break; } t.y--; if (t.y < s.agua - 10) break; }
  if (t.firme) { t.vy = 0; if (t.aire) { t.aire = false; return true; } } return false;
};
const camina = (s, t) => { if (t.terca > 90) return false; // si no logra subir, se queda donde está
  // va hacia el muro: sube cráteres y se detiene antes de caer al agua o de chocar con otra torreta suya
  const meta = muroDe(s, t.x), d = t.x < meta ? 1 : -1; if (Math.abs(t.x - meta) < TORRE.muro || s.torres.some(o => o !== t && o.eq === t.eq && (o.x - t.x) * d > 0 && (o.x - t.x) * d < 34 && Math.abs(o.z - t.z) < 34)) return false;
  const x = t.x + d * TORRE.paso; let y = t.y + 8; if (solido(s, x + d * 6, y, t.z) || solido(s, x, y, t.z)) { if (solido(s, t.x, t.y + 32, t.z)) return false; t.terca = (t.terca || 0) + 1; t.y += 1.6; return true; }
  while (y > t.y - 8 && !solido(s, x, y - 1, t.z)) y--; if (!solido(s, x, y - 1, t.z)) { let q = y; while (q > s.agua + 12 && !solido(s, x, q, t.z)) q -= 4; if (q <= s.agua + 12) return false; }
  t.x = x; t.y = y; t.dir = d; if ((x - (t.lejos ?? x - d)) * d > .5) { t.lejos = x; t.terca = 0; } return true;
};
const moverTorres = (s, fx) => {
  for (const t of s.torres) {
    const cerca = !t.aire && t.firme && camina(s, t); if (cerca) { const d = t.x < muroDe(s, t.x) ? 1 : -1; t.px = t.x - d * TORRE.paso; t.py = t.y; if (!solido(s, t.x, t.y - 1, t.z) && !solido(s, t.x + d * 8, t.y + 6, t.z)) t.firme = false; t.anda = s.t; continue; }
    if (caer(s, t)) fx.push({ k: 'torre', x: t.x, y: t.y, z: t.z }); if (!t.firme && t.y < s.agua - 10) { t.hp = 0; fx.push({ k: 'chapuzon', x: t.x, y: s.agua, z: t.z }); }
  }
  s.torres = s.torres.filter(t => t.hp > 0);
};
/* ---------- corazones: curan a quien los toque ---------- */
const soltarVida = (s, fx) => { // cerca de una figura; todos los equipos tienen la misma suerte
  if (s.vidas.length >= VIDA.max) return; const e = Math.floor(azar(s) * s.lados), fs = s.figs.filter(f => f.eq === e); if (!fs.length) return; const f = fs[Math.floor(azar(s) * fs.length)], l = azar(s) < .5 ? 1 : -1, d = 50 + azar(s) * 90;
  for (const q of [d * l, -d * l, 40 * l, -40 * l]) { const x = Math.round(f.x + q), z = Math.round(tope(f.z + (azar(s) - .5) * 120, -ORILLA, ORILLA)); if (x < 50 || x > ANCHO - 50 || enMuro(s, x)) continue; let y = ALTO; while (y > s.agua && !solido(s, x, y, z)) y -= 2; if (y < s.agua + 20) continue; s.vidas.push({ id: ++s.n, x, z, px: x, y: ALTO + 40, py: ALTO + 40, vy: -6, aire: true, firme: false }); fx.push({ k: 'vida', x, z }); return; }
};
const moverVidas = (s, fx) => {
  for (const v of [...s.vidas]) {
    caer(s, v); if (v.y < s.agua - 10) { s.vidas = s.vidas.filter(o => o !== v); continue; }
    const f = s.figs.find(f => f.hp < f.max && Math.abs(f.x - v.x) < 26 && Math.abs(f.z - v.z) < 26 && Math.abs(f.y - v.y) < 36); if (!f) continue; const n = Math.min(VIDA.cura, f.max - f.hp); f.hp += n; s.vidas = s.vidas.filter(o => o !== v); fx.push({ k: 'cura', x: f.x, y: f.y, z: f.z, n, id: f.id, j: f.j });
  }
};
const TOCA = 380; // distancia al cuadrado a la que un tiro directo golpea
const llega = (s, t, y, vx, vy, vz) => { // recorre el tiro antes de hacerlo: ¿toca a un rival sin chocar con el muro o el terreno?
  let x = t.x, z = t.z; for (let q = 0; q < 170; q++) {
    vy -= s.g; const n = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz) / 4));
    for (let k = 0; k < n; k++) { x += vx / n; y += vy / n; z += vz / n; for (const f of s.figs) if (f.eq !== t.eq) { const a = f.x - x, b = f.y + 16 - y, c = f.z - z; if (a * a + b * b + c * c < TOCA) return true; } if (solido(s, x, y, z)) return false; }
    if (y < s.agua) return false;
  } return false;
};
const lejos = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z);
const disparanTorres = (s, fx) => { // un tiro por torreta, siempre contra el equipo contrario: el rival más cercano al que sí le llegue
  let n = 0; for (const t of s.torres) {
    if (t.j !== s.act.j) continue; const rivales = s.figs.filter(f => f.eq !== t.eq).sort((a, b) => lejos(a, t) - lejos(b, t) || a.id - b.id); if (!rivales.length) continue;
    const y = t.y + 32, tiro = (m, N) => [(m.x - t.x) / N, (m.y + 16 - y) / N + s.g * (N + 1) / 2, (m.z - t.z) / N]; let v = null, blanco = rivales[0];
    buscar: for (const m of rivales.slice(0, 8)) for (const N of [50, 65, 85, 110]) { const c = tiro(m, N); if (llega(s, t, y, c[0], c[1], c[2])) { v = c; blanco = m; break buscar; } } v ||= tiro(blanco, 85);
    const golpe = ARMAS.torreta.golpe * (.8 + azar(s) * .4), p = { j: t.j, f: 0, arma: 'torreta', golpe, area: ARMAS.torreta.area, empuje: ARMAS.torreta.empuje, nace: s.t, ataque: s.t, mitad: 0, total: false, x: t.x, y, z: t.z, px: t.x, py: y, pz: t.z, vx: v[0], vy: v[1], vz: v[2], mecha: 0 };
    t.dir = blanco.x < t.x ? -1 : 1; t.ax = blanco.x; t.az = blanco.z; s.tiros.push(p); fx.push({ k: 'tiro', x: t.x, y, z: t.z }); n++;
  } return n;
};
const siguiente = (s, fx) => {
  const hay = Array.from({ length: s.lados }, (_, e) => s.figs.some(f => f.eq === e)), vivos = hay.filter(Boolean).length; if (vivos < 2) { s.fin = { gana: hay.indexOf(true) }; s.act = null; fx.push({ k: 'fin' }); return; }
  if (!s.turno) s.eq = Math.floor(azar(s) * s.lados); else do s.eq = (s.eq + 1) % s.lados; while (!hay[s.eq]); s.turno++; const js = s.jug.map((j, i) => i).filter(i => s.jug[i].eq === s.eq && s.figs.some(f => f.j === i));
  let i = js.find(i => i > s.rot[s.eq]); if (i === undefined) i = js[0]; s.rot[s.eq] = i; const j = s.jug[i], fs = s.figs.filter(f => f.j === i), f = fs.find(f => f.id > j.ult) || fs[0]; j.ult = f.id; if (j.turnos++) { j.copos++; if (j.santo) for (const k in j.armas) j.armas[k] = Math.min(3, j.armas[k] + 1); }
  s.act = { j: i, f: f.id, anda: 0, movio: false, hizo: false, retira: 0 }; s.fase = 'turno'; s.hasta = s.t + (j.flojo > 1 ? 6 * TPS : TURNO); s.viento = Math.round((azar(s) * 2 - 1) * 100 * (MAPAS[s.mapa].viento || 1)) / 100;
  if (s.turno > SUBITA * s.jug.length) { s.agua += 9; for (const f of s.figs) f.quieta = false; fx.push({ k: 'sube' }); } fx.push({ k: 'turno', j: i }); if (s.ruleta) { if (j.flojo < 2) s.hasta += 3 * TPS; girar(s, fx); } if (s.turno % TORRE.cada === 3) soltarTorre(s, fx); if (s.turno % VIDA.cada === 2) soltarVida(s, fx);
};

/* ---------- movimiento ---------- */
const libre = (s, x, y, z) => !solido(s, x, y + 12, z) && !solido(s, x, y + 26, z);
const mover = (s, f, fx) => {
  const A = s.act;
  if (f.quieta) {
    if (A && A.f === f.id && A.anda) { // caminar: sube escalones bajos, no paredes; si choca de lado, se desliza
      const v = TIPOS[f.tipo].paso; for (const [dx, dz] of [[f.rx * v, f.rz * v], [f.rx * v, 0], [0, f.rz * v]]) { if (!dx && !dz) continue; const x = f.x + dx, z = f.z + dz; let y = f.y + 7; if (!libre(s, x, y, z)) continue; while (y > f.y - 9 && !solido(s, x, y - 1, z)) y--; f.x = x; f.y = y; f.z = z; if (!solido(s, x, y - 1, z)) { f.quieta = false; f.vx = f.rx * 1.5; f.vz = f.rz * 1.5; f.vy = 0; } break; }
    }
  } else {
    f.vy -= s.g * 1.15; const n = Math.max(1, Math.ceil(Math.max(Math.abs(f.vx), Math.abs(f.vy), Math.abs(f.vz)) / 3));
    for (let k = 0; k < n; k++) {
      const x = f.x + f.vx / n; if (solido(s, x, f.y + 8, f.z) || solido(s, x, f.y + 22, f.z)) f.vx *= -.35; else f.x = x;
      const z = f.z + f.vz / n; if (solido(s, f.x, f.y + 8, z) || solido(s, f.x, f.y + 22, z)) f.vz *= -.35; else f.z = z;
      const y = f.y + f.vy / n; if (f.vy > 0 && solido(s, f.x, y + 30, f.z)) { f.vy = 0; break; }
      if (f.vy <= 0 && solido(s, f.x, y, f.z)) { // aterriza
        let q = y; while (q < f.y + 12 && solido(s, f.x, q, f.z)) q++; f.y = q; const v = -f.vy; if (v > 12.5) herir(s, f, (v - 12.5) * 4, fx); if (f.hp <= 0) return;
        if (!f.salto && f.vx * f.vx + f.vz * f.vz > 2.56) { f.vx *= .55; f.vz *= .55; f.vy = v > 4 ? v * .28 : 0; } else { f.vx = f.vy = f.vz = 0; f.quieta = true; f.salto = false; } break;
      }
      f.y = y;
    }
  }
  if (f.y < s.agua - 6 || f.x < -20 || f.x > ANCHO + 20) muere(s, f, true, fx);
};
const DN = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], ...[1, -1].flatMap(a => [1, -1].flatMap(b => [1, -1].map(c => [a * .57735, b * .57735, c * .57735])))]; // hacia dónde hay hueco: sirve para rebotar
const volar = (s, p, fx) => { // devuelve true mientras siga en el aire
  const W = ARMAS[p.arma];
  if (W.corre) { // el reno: camina, brinca las paredes y si no puede, da la vuelta
    const toca = s.figs.filter(f => { const a = f.x - p.x, b = f.y - p.y, c = f.z - p.z; return f.eq !== s.jug[p.j].eq && a * a + b * b + c * c < 900; }), edad = s.t - p.nace;
    if (edad % 5 === 0) { let m = null, d = 90000; for (const f of s.figs) if (f.eq !== s.jug[p.j].eq) { const q = lejos(f, p); if (q < d) { d = q; m = f; } } if (m && d > 16) { const l = Math.sqrt(d), a = p.rx + (m.x - p.x) / l * .7, b = p.rz + (m.z - p.z) / l * .7, q = Math.sqrt(a * a + b * b); if (q > .05) { p.rx = a / q; p.rz = b / q; } } } // olfatea al rival más cercano y va girando hacia él
    if (edad % 8 === 0) { const g = W.embiste * p.golpe / W.golpe; for (const f of toca) herir(s, f, g, fx); for (const t of s.torres) if (t.eq !== s.jug[p.j].eq && Math.abs(t.x - p.x) < 28 && Math.abs(t.z - p.z) < 28 && Math.abs(t.y - p.y) < 34) { t.hp -= Math.round(g); if (t.hp <= 0) fx.push({ k: 'rota', x: t.x, y: t.y, z: t.z }); } s.torres = s.torres.filter(t => t.hp > 0); }
    p.vy -= s.g; if (p.vy <= 0 && solido(s, p.x, p.y - 1.5, p.z)) {
      p.vy = 0; const v = toca.length ? 1.5 : 3.4, x = p.x + p.rx * v, z = p.z + p.rz * v; // va más lento mientras embiste
      let q = p.y + 8; while (q > s.agua + 8 && !solido(s, x, q, z)) q -= 3; if (q <= s.agua + 8) { p.rx = -p.rx; p.rz = -p.rz; p.salto = false; return edad < p.mecha || (p.y += 9, estalla(s, p, fx), false); } // no se tira al agua: da la vuelta
      let y = p.y + 10; if (!solido(s, x, y, z) && !solido(s, x, y + 12, z)) { while (y > p.y - 10 && !solido(s, x, y - 1, z)) y--; p.x = x; p.y = y; p.z = z; p.salto = false; } else if (p.salto) { p.rx = -p.rx; p.rz = -p.rz; p.salto = false; } else { p.vy = 8.5; p.salto = true; }
    } else { const x = p.x + p.rx * 2.6, z = p.z + p.rz * 2.6; if (!solido(s, x, p.y + 4, z) && !solido(s, x, p.y + 18, z)) { p.x = x; p.z = z; } const n = Math.max(1, Math.ceil(Math.abs(p.vy) / 2)); for (let k = 0; k < n; k++) { const y = p.y + p.vy / n; if (solido(s, p.x, p.vy > 0 ? y + 22 : y, p.z)) { p.vy = 0; break; } p.y = y; } }
    if (p.y < s.agua) { fx.push({ k: 'chapuzon', x: p.x, y: s.agua, z: p.z }); return false; }
    if (edad >= p.mecha) { p.y += 9; estalla(s, p, fx); return false; } return true;
  }
  if (p.fuego) { // llama: cae, se queda y quema a quien esté cerca
    p.vy -= s.g; const n = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy), Math.abs(p.vz)) / 3)); for (let k = 0; k < n; k++) { const x = p.x + p.vx / n, y = p.y + p.vy / n, z = p.z + p.vz / n; if (solido(s, x, y, z)) { p.vx = p.vy = p.vz = 0; break; } p.x = x; p.y = y; p.z = z; } if (p.y < s.agua || s.t - p.nace > W.quema) return false;
    if ((s.t - p.nace) % 14 === 7) for (const f of [...s.figs]) { const a = f.x - p.x, b = f.y + 8 - p.y, c = f.z - p.z; if (a * a + b * b + c * c < 560) { f.vx = a < 0 ? -1.8 : 1.8; f.vy = 3.4; f.quieta = false; f.salto = false; alcanzado(s, f, p, 3 * p.golpe / 16, fx); } } return true;
  }
  if (!W.recto) { p.vy -= s.g; if (!W.mecha && !W.cielo && !W.auto && !p.hijo) p.vx += s.viento * .085; } const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz), n = Math.max(1, Math.ceil(v / 4));
  for (let k = 0; k < n; k++) {
    const x = p.x + p.vx / n, y = p.y + p.vy / n, z = p.z + p.vz / n;
    if (!p.mecha) { for (const f of s.figs) { if ((f.id === p.f && s.t - p.nace < 8) || (W.auto && f.eq === s.jug[p.j].eq)) continue; const a = f.x - x, b = f.y + 16 - y, c = f.z - z; if (a * a + b * b + c * c < TOCA) { p.x = x; p.y = y; p.z = z; estalla(s, p, fx); return false; } } }
    if (solido(s, x, y, z)) {
      if (!p.mecha) { p.x = x; p.y = y; p.z = z; estalla(s, p, fx); return false; }
      let nx = 0, ny = 0, nz = 0; for (const [a, b, c] of DN) if (!solido(s, x + a * 6, y + b * 6, z + c * 6)) { nx += a; ny += b; nz += c; } const m = Math.sqrt(nx * nx + ny * ny + nz * nz); if (m < .1) { nx = nz = 0; ny = 1; } else { nx /= m; ny /= m; nz /= m; }
      const d = p.vx * nx + p.vy * ny + p.vz * nz;
      if (d < 0) { if (W.roce) { const q = -d * W.bote; p.vx = (p.vx - d * nx) * W.roce + q * nx; p.vy = (p.vy - d * ny) * W.roce + q * ny; p.vz = (p.vz - d * nz) * W.roce + q * nz; } else { p.vx = (p.vx - 2 * d * nx) * .62; p.vy = (p.vy - 2 * d * ny) * .5; p.vz = (p.vz - 2 * d * nz) * .62; } } else { p.x += nx * 2; p.y += ny * 2; p.z += nz * 2; } if (p.vx * p.vx + p.vy * p.vy + p.vz * p.vz < 1) p.vx = p.vy = p.vz = 0; break;
    }
    p.x = x; p.y = y; p.z = z;
  }
  if (p.total && (p.y < s.agua || p.x < -400 || p.x > ANCHO + 400 || p.z < -700 || p.z > 700)) { estalla(s, p, fx); return false; } // la infinita nunca falla
  if (p.y < s.agua) { fx.push({ k: 'chapuzon', x: p.x, y: s.agua, z: p.z }); return false; } if (p.x < -400 || p.x > ANCHO + 400 || p.z < -700 || p.z > 700 || (W.recto && s.t - p.nace > 120)) return false;
  if (p.mecha && s.t - p.nace >= p.mecha) { estalla(s, p, fx); return false; } return true;
};

/* camino que seguiría un tiro, para dibujar la guía de puntería (mismas cuentas que el vuelo) */
export const trayecto = (s, x, y, z, vx, vy, vz, arma, pasos) => { const W = ARMAS[arma], l = [[x, y, z]]; for (let q = 0; q < pasos; q++) { if (!W.recto) { vy -= s.g; if (!W.mecha) vx += s.viento * .085; } const n = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz) / 6)); for (let k = 0; k < n; k++) { x += vx / n; y += vy / n; z += vz / n; if (y < s.agua || solido(s, x, y, z)) { l.push([x, y, z]); return l; } } l.push([x, y, z]); } return l; };

export const paso = (s, jugadas, fx = []) => {
  s.t++; for (const e of jugadas) aplicar(s, e, fx); if (s.fin) return fx;
  if (s.fase === 'prepara') {
    if (s.t < PREPARA && s.jug.every(j => !j.quedan)) s.hasta = Math.min(s.hasta, s.t + TPS); if (s.t < s.hasta) return fx;
    const ks = Object.keys(TIPOS); s.jug.forEach((j, i) => { while (j.quedan > 0) { const [a, b] = zona(s.lados, j.eq), x = a + azar(s) * (b - a), z = (azar(s) - .5) * 2 * ORILLA; colocar(s, i, ks[Math.floor(azar(s) * 4)], x, z, fx); } }); siguiente(s, fx); return fx; // quien no alcanzó a colocar, las recibe al azar
  }
  for (const f of s.figs) { f.px = f.x; f.py = f.y; f.pz = f.z; } for (const p of s.tiros) { p.px = p.x; p.py = p.y; p.pz = p.z; }
  for (const f of [...s.figs]) if (f.hp > 0) mover(s, f, fx);
  moverTorres(s, fx); moverVidas(s, fx);
  if (s.tumbas.length) { for (const t of s.tumbas) for (let k = 0; k < 6 && t.y > s.agua - 20 && !solido(s, t.x, t.y - 1, t.z); k++) t.y--; s.tumbas = s.tumbas.filter(t => t.y > s.agua - 20); }
  const vuelan = s.tiros; s.tiros = []; for (const p of vuelan) if (volar(s, p, fx)) s.tiros.push(p);
  const calma = !s.tiros.length && s.torres.every(t => t.firme) && s.vidas.every(v => v.firme) && s.figs.every(f => f.quieta);
  if (s.fase === 'turno') { if (!activa(s)) s.fase = 'vuela'; else if (s.t >= s.hasta) { const j = s.jug[s.act.j]; j.flojo = s.act.hizo ? 0 : j.flojo + 1; terminarTurno(s); } }
  else if (s.fase === 'vuela') { if (calma && (s.t >= s.act.retira || !activa(s))) terminarTurno(s); }
  else if (s.fase === 'pausa' && s.t >= s.hasta && calma) { if (s.act && !s.act.torres) { s.act.torres = true; if (disparanTorres(s, fx)) { s.hasta = s.t + TPS / 2; return fx; } } siguiente(s, fx); }
  if (!s.fin && s.t >= LIMITE) { const v = Array.from({ length: s.lados }, (_, e) => s.figs.reduce((a, f) => a + (f.eq === e ? f.hp : 0), 0)), m = Math.max(...v); s.fin = { gana: v.filter(q => q === m).length > 1 ? -1 : v.indexOf(m), tiempo: true }; fx.push({ k: 'fin' }); }
  return fx;
};

/* Lleva la batalla al momento actual. Si una jugada llega tarde por la red,
   regresa a una copia guardada y vuelve a calcular con ella incluida. */
export class Motor {
  constructor(semilla, equipos, santos, juego) { this.s = nuevo(semilla, equipos, santos, juego); this.ev = new Map(); this.vistas = new Set(); this.fotos = [[0, structuredClone(this.s)]]; this.mostrado = 0; }
  agregar(e) {
    if (!e || typeof e.de !== 'string' || !Number.isInteger(e.t) || e.t < 1 || e.t > LIMITE + 400 || !Number.isInteger(e.n)) return;
    if (['x', 'y'].some(k => e[k] !== undefined && !Number.isFinite(e[k])) || (['crear', 'anda', 'fuego'].includes(e.k) && e.x === undefined) || (e.k === 'fuego' && e.y === undefined) || (e.id !== undefined && !Number.isFinite(e.id))) return;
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

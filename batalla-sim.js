/* =========================================================
   Mailo · batalla en equipo: el motor (combate por turnos de artillería)
   Simulación determinista: con la misma semilla, los mismos equipos y las
   mismas jugadas, todas las computadoras calculan exactamente la misma
   batalla. Así solo viajan las jugadas (caminar, saltar, disparar), no la pantalla.
   Por eso aquí NO se usan senos, potencias, azar del navegador ni la hora:
   solo + - * / y raíz cuadrada, que dan igual en cualquier navegador.
   Coordenadas: la isla es redonda, con centro en (MURO, 0): x a los lados, y hacia arriba, z de fondo a frente;
   el agua sube desde abajo. Rumbo de cada figura: (rx, rz), de largo 1.
   ========================================================= */
export const TPS = 20, ANCHO = 2000, ALTO = 760, MURO = ANCHO / 2, GRUESO = 26, FIGURAS = 7, PREPARA = 30 * TPS, TURNO = 18 * TPS, RETIRADA = 3 * TPS, LIMITE = 15 * 60 * TPS, FUERZA = 21, RADIO = 14, FONDO = ANCHO / 2, ORILLA = 800; // la isla es un círculo de radio FONDO con centro en (MURO, 0); ORILLA: radio hasta donde se puede estar de pie
const G = .36, SUBITA = 7; // turnos por persona antes de que empiece a subir el agua

export const TIPOS = {
  muneco:   { nombre: 'Muñeco',    nota: 'Equilibrado',       hp: 60, paso: 3.1, salto: 1,    tiro: 1 },
  pinguino: { nombre: 'Pingüino',  nota: 'Corre y salta más', hp: 52, paso: 4.59, salto: 1.25, tiro: 1 },
  oso:      { nombre: 'Oso polar', nota: 'Aguanta más',       hp: 82, paso: 2.29, salto: .85,  tiro: 1 },
  duende:   { nombre: 'Duende',    nota: 'Pega más fuerte',   hp: 48, paso: 3.38, salto: 1.05, tiro: 1.25 }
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
// torreta: premio que cae en paracaídas, camina hacia el rival más cercano y se queda fija a buena distancia; dispara sola al terminar cada turno de su dueño (no se elige como arma)
Object.defineProperty(ARMAS, 'torreta', { value: { nombre: 'Torreta', golpe: 22, area: 22, empuje: 4, auto: true } });
/* poder máximo: con 3 rivales derribados, una sola vez por batalla. La figura junta energía de toda la isla en una esfera gigante. Se elige dónde cae: a cada rival dentro del radio le quita el 90 % de la vida que tenga, sin derribarlo */
Object.defineProperty(ARMAS, 'genki', { value: { nombre: 'Esfera de energía', golpe: 0, area: 460, empuje: 0, auto: true, cielo: 1 } });
export const GENKI = { meta: 3, area: 460, quita: .9, carga: 100, vuelo: 34, radio: 105 };
export const TORRE = { hp: 80, cada: 4, max: 2, cerca: 190, paso: 1.22 }, VIDA = { cura: 40, cada: 3, max: 4 };
/* escudo: no se compra. Se gana en combate: cada rival dañado en un turno suma 1 y cada derribado completa el poder. La cúpula cubre a 3 figuras como máximo */
export const ESCUDO = { mide: 140, max: 3, aguante: 90, meta: 3, guarda: 2, rondas: 2 };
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
   liso: qué tanto se suavizan las colinas; forma: silueta de la isla */
export const MAPAS = [
  { nombre: 'Isla de jengibre',    nota: 'La clásica',                       caida: '¡Al agua!' },
  { nombre: 'Polo Norte',          nota: 'Terreno plano y viento fuerte',    caida: '¡Al hielo!',        liso: .4, viento: 1.6 },
  { nombre: 'Volcán navideño',     nota: 'Un cráter al centro y mar de lava', caida: '¡A la lava!',      liso: .7, forma: 'cerro' },
  { nombre: 'Luna de queso',       nota: 'Poca gravedad: todo vuela más',    caida: '¡A la leche!',      liso: .5, forma: 'crateres', g: .62 },
  { nombre: 'Desierto de canela',  nota: 'Dunas suaves y mucho espacio',                    caida: '¡Al oasis!',        liso: 1, forma: 'dunas' },
  { nombre: 'Bosque encantado',    nota: 'Lomas y valles de noche',          caida: '¡Al pantano!',      liso: 1.15 },
  { nombre: 'Azoteas de la ciudad', nota: 'Azoteas que se suben caminando',         caida: '¡Al canal!',        liso: .9, forma: 'escalones' },
  { nombre: 'Fábrica de juguetes', nota: 'Bloques que se suben caminando',      caida: '¡A la pintura!',    liso: 1.3, forma: 'escalones' },
  { nombre: 'Playa tropical',      nota: 'Arena baja: cuidado con el mar',   caida: '¡Al mar!',          liso: .45, base: 165 },
  { nombre: 'Valle de chocolate',  nota: 'Un tazón suave: todos se ven',  caida: '¡Al chocolate!',    liso: .6, forma: 'valle' },
  { nombre: 'Fondo del mar',       nota: 'Bajo el agua se cae despacio',     caida: '¡Al abismo!',       liso: .9, g: .78, viento: .5 }
];
export const dentro = (x, z, R = ORILLA) => { const a = x - MURO, d = Math.sqrt(a * a + z * z); return d <= R ? [x, z] : [MURO + a / d * R, z / d * R]; }; // regresa el punto al círculo
const radio = (x, z) => { const a = x - MURO; return Math.sqrt(a * a + z * z); };

/* ---------- terreno: isla redonda con lomas según la semilla y unos muros sueltos para cubrirse; los cráteres se restan ---------- */
const mapas = [], CEL = 10, NK = ANCHO / CEL + 1; let T0 = null;
const suave = t => t * t * (3 - 2 * t);
const ruido = (r, cada) => { const n = Math.ceil(ANCHO / cada) + 2, P = Array.from({ length: n * n }, () => azar(r) - .5); return (x, z) => { const u = x / cada, v = (z + FONDO) / cada, a = Math.floor(u), b = Math.floor(v), e = suave(u - a), f = suave(v - b), o = a * n + b; return (P[o] * (1 - f) + P[o + 1] * f) * (1 - e) + (P[o + n] * (1 - f) + P[o + n + 1] * f) * e; }; };
export const terreno = s => { // s: { semilla, mapa }
  const igual = q => q && q.semilla === s.semilla && q.mapa === s.mapa; if (igual(T0)) return T0; const ya = mapas.find(igual); if (ya) return T0 = ya;
  const M = MAPAS[s.mapa] || MAPAS[0], L = M.liso || 1, r = { r: s.semilla ^ 0x51ED }, R1 = ruido(r, 310), R2 = ruido(r, 128), R3 = ruido(r, 52), RC = ruido(r, 170), base = M.base || 200, hoyas = [];
  if (M.forma === 'crateres') for (let c = 0; c < 26; c++) { const x = azar(r) * ANCHO, z = (azar(r) * 2 - 1) * FONDO, R = 55 + azar(r) * 75; hoyas.push([x, z, R, 16 + azar(r) * 18]); }
  const alto = (x, z) => {
    let h = base + (R1(x, z) * 125 + R2(x, z) * 34 + R3(x, z) * 6) * L; const u = radio(x, z) / FONDO;
    if (M.forma === 'cerro') { const a = (u - .36) / .24, q = 1 - a * a; if (q > 0) h += 90 * q * q; if (u < .3) h -= 30 * (1 - u / .3); }
    else if (M.forma === 'valle') h += u * u * 95 - 38;
    else if (M.forma === 'dunas') { const v = (x + z * .35 + 900 + R1(z + FONDO > ANCHO ? 0 : z + FONDO, x - FONDO) * 160) / 270, q = v - Math.floor(v); h += 34 * (.5 - .5 * (1 - 2 * suave(q < .68 ? q / .68 : (1 - q) / .32))) - 14; }
    else for (const c of hoyas) { const a = x - c[0], b = z - c[1], q = (a * a + b * b) / (c[2] * c[2]); if (q < 1) h -= c[3] * (1 - q); else if (q < 2) h += 5 * (2 - q); }
    return h;
  };
  let bloque = null; if (M.forma === 'escalones') { // azoteas o bloques cuadrados; de uno a otro nunca hay más de un escalón
    const B = 100, m = ANCHO / B, q = new Int32Array(m * m); for (let i = 0; i < m; i++) for (let k = 0; k < m; k++) q[i * m + k] = Math.round(tope(alto((i + .5) * B, (k + .5) * B - FONDO), 105, 350) / 30);
    for (let v = 0; v < 12; v++) for (let i = 0; i < m; i++) for (let k = 0; k < m; k++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = i + a, f = k + b; if (e >= 0 && e < m && f >= 0 && f < m && q[i * m + k] > q[e * m + f] + 1) q[i * m + k] = q[e * m + f] + 1; }
    bloque = (x, z) => q[tope(Math.floor(x / B), 0, m - 1) * m + tope(Math.floor((z + FONDO) / B), 0, m - 1)] * 30; }
  const H = new Float64Array(NK * NK), C = new Float64Array(NK * NK); // con y sin costa: la orilla baja en playa hasta el agua
  for (let i = 0; i < NK; i++) for (let k = 0; k < NK; k++) {
    const x = Math.min(i * CEL, ANCHO - .01), z = Math.min(k * CEL - FONDO, FONDO - .01); let y = tope(bloque ? bloque(x, z) : alto(x, z), 90, 350); H[i * NK + k] = y;
    const d = (FONDO - 22 - (RC(x, z) + .5) * 70 - radio(x, z)) / 90; if (d < 1) y = d <= 0 ? -60 : -60 + (y + 60) * d * (2 - d); C[i * NK + k] = y;
  }
  T0 = { semilla: s.semilla, mapa: s.mapa, H, C, muros: [] }; // muros: [x, z, medio largo en x, medio largo en z, altura]
  for (let v = 0; v < 90 && T0.muros.length < 5; v++) {
    const x = Math.round(azar(r) * ANCHO), z = Math.round((azar(r) * 2 - 1) * FONDO), l = 48 + Math.floor(azar(r) * 36), a = azar(r) < .5, hx = a ? l : 22, hz = a ? 22 : l; if (radio(x, z) > 700 || T0.muros.some(m => (m[0] - x) * (m[0] - x) + (m[1] - z) * (m[1] - z) < 90000)) continue;
    let max = 0; for (let i = -hx; i <= hx; i += 10) for (let k = -hz; k <= hz; k += 10) max = Math.max(max, malla(T0, H, x + i, z + k)); T0.muros.push([x, z, hx, hz, max + 46]);
  }
  mapas.push(T0); if (mapas.length > 6) mapas.shift(); return T0;
};
const malla = (T, A, x, z) => { if (z <= -FONDO || z >= FONDO || x <= 0 || x >= ANCHO) return -60; const a = x / CEL, b = (z + FONDO) / CEL, i = Math.floor(a), k = Math.floor(b), e = a - i, f = b - k, o = i * NK + k; return (A[o] * (1 - f) + A[o + 1] * f) * (1 - e) + (A[o + NK] * (1 - f) + A[o + NK + 1] * f) * e; };
export const piso = (T, x, z) => malla(T, T.C, x, z), cima = (T, x, z) => malla(T, T.H, x, z); // altura del terreno con costa, y sin ella
const enMuro = (s, x, z, m = 34) => terreno(s).muros.some(q => Math.abs(x - q[0]) < q[2] + m && Math.abs(z - q[1]) < q[3] + m);
export const solido = (s, x, y, z) => {
  if (x < 0 || x >= ANCHO || z <= -FONDO || z >= FONDO) return false; const T = terreno(s);
  if (y > piso(T, x, z)) { let m = false; for (const q of T.muros) if (y <= q[4] && x > q[0] - q[2] && x < q[0] + q[2] && z > q[1] - q[3] && z < q[1] + q[3]) { m = true; break; } if (!m) return false; }
  for (const c of s.hoyos) { const a = x - c[0], b = y - c[1], d = z - c[3]; if (a * a + b * b + d * d < c[2] * c[2]) return false; } return true;
};
/* dónde aparece cada figura: repartidas por toda la isla, con los equipos revueltos y nadie encima de nadie */
const repartir = s => {
  const r = { r: s.semilla ^ 0x2F1B }, T = terreno(s), l = [], sitios = s.jug.map(() => []);
  for (let q = 0; q < FIGURAS; q++) s.jug.forEach((j, i) => { let mejor = null, nota = -1; for (let v = 0, ok = 0; v < 300 && ok < 26; v++) {
    const x = Math.round(azar(r) * ANCHO), z = Math.round((azar(r) * 2 - 1) * FONDO); if (radio(x, z) > ORILLA - 20 || enMuro(s, x, z)) continue; const y = piso(T, x, z); if (y < 85 || Math.abs(piso(T, x + 14, z) - y) > 18 || Math.abs(piso(T, x, z + 14) - y) > 18) continue;
    ok++; let d = 1e9; for (const o of l) { const a = o[0] - x, b = o[1] - z, m = Math.sqrt(a * a + b * b) * (o[2] === j.eq ? .7 : 1); if (m < d) d = m; } if (d > nota) { nota = d; mejor = [x, z, j.eq]; }
  } mejor ||= [MURO + q * 40 - 120, i * 60 - 90, j.eq]; l.push(mejor); sitios[i].push([mejor[0], mejor[1]]); });
  return sitios;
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
  const s = {
    semilla: semilla | 0, mapa: MAPAS.indexOf(M), lados, ruleta: !!juego.ruleta, g: G * (M.g || 1), t: 0, r: semilla | 0, n: 0, fase: 'prepara', hasta: PREPARA, turno: 0, eq: 0, rot: new Array(lados).fill(-1), act: null, viento: 0, agua: 45, fin: null, hoyos: [], figs: [], tiros: [], tumbas: [], torres: [], vidas: [], escudos: [],
    jug: uids.map(u => ({ u, eq: equipos[u], quedan: FIGURAS, copos: solo(equipos[u]) ? 3 : 2, bajas: 0, ult: 0, turnos: 0, flojo: 0, merito: 0, escudos: 0, genki: false, armas: Object.fromEntries(Object.keys(ARMAS).map(k => [k, ARMAS[k].costo && !santos.includes(u) ? 0 : 1])), usos: {}, santo: santos.includes(u) }))
  }; s.sitios = repartir(s); return s;
};
/* ¿cabe una figura ahí? en tierra firme, fuera de los muros, sin encimarse y sin nacer pegada a un rival */
const AIRE = 110, PEGADO = 44, RUMBOS = [[1, 0], [.7, .7], [0, 1], [-.7, .7], [-1, 0], [-.7, -.7], [0, -1], [.7, -.7]];
export const cabe = (s, i, x, z) => { if (radio(x, z) > ORILLA - 10 || enMuro(s, x, z, 20)) return false; const T = terreno(s); if (piso(T, x, z) < 76) return false; for (const f of s.figs) { const a = f.x - x, b = f.z - z, d = f.eq === s.jug[i].eq ? PEGADO : AIRE; if (a * a + b * b < d * d) return false; } return true; };
const hueco = (s, i, x, z) => { [x, z] = dentro(x, z, ORILLA - 12); x = Math.round(x); z = Math.round(z); if (cabe(s, i, x, z)) return [x, z]; for (let r = 16; r < 900; r += 16) for (const [a, b] of RUMBOS) { const u = Math.round(x + a * r), w = Math.round(z + b * r); if (cabe(s, i, u, w)) return [u, w]; } return [x, z]; }; // el lugar libre más cercano al que se pidió
const colocar = (s, i, tipo, fx, pide) => { const j = s.jug[i], [x, z] = hueco(s, i, ...(pide || s.sitios[i][FIGURAS - j.quedan])), y = piso(terreno(s), x, z), hp = TIPOS[tipo].hp; j.quedan--; const f = { id: ++s.n, j: i, eq: j.eq, tipo, x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, dir: 1, rx: 1, rz: 0, hp, max: hp, quieta: true, golpe: -99 }; rumbo(f, MURO - x, -z); s.figs.push(f); fx.push({ k: 'nace', x, y, z }); };
export const activa = s => s.act && s.figs.find(f => f.id === s.act.f);
export const lista = (s, j, k) => s.ruleta ? nivelDe(s, j, k) > 0 : j.armas[k] > 0 && !(j.usos[k] > j.turnos); // creada y sin espera; en ruleta, la que tocó

const aplicar = (s, e, fx) => {
  const i = s.jug.findIndex(j => j.u === e.de); if (i < 0 || s.fin) return; const j = s.jug[i];
  if (e.k === 'crear') { if (s.fase === 'prepara' && tiene(TIPOS, e.tipo) && j.quedan > 0) colocar(s, i, e.tipo, fx, e.x > 0 && Number.isFinite(e.y) ? [e.x, e.y] : null); return; }
  if (s.ruleta && (e.k === 'arma' || e.k === 'mejora')) return;
  if (e.k === 'arma') { if (tiene(ARMAS, e.arma) && !j.armas[e.arma] && j.copos >= ARMAS[e.arma].costo) { j.copos -= ARMAS[e.arma].costo; j.armas[e.arma] = 1; fx.push({ k: 'arma', j: i, arma: e.arma }); } return; }
  if (e.k === 'mejora') { const n = tiene(ARMAS, e.arma) ? j.armas[e.arma] : 0; if (n > 0 && n < 3 && j.copos >= MEJORA[n]) { j.copos -= MEJORA[n]; j.armas[e.arma]++; fx.push({ k: 'arma', j: i, arma: e.arma }); } return; }
  // lo demás, solo en tu turno
  const A = s.act; if (!A || A.j !== i || !(s.fase === 'turno' || (s.fase === 'vuela' && s.t < A.retira))) return; const f = activa(s); if (!f || s.tiros.some(p => p.arma === 'genki')) return; A.hizo = true;
  if (e.k === 'anda') { A.anda = e.x || e.y ? 1 : 0; if (A.anda) { rumbo(f, e.x, e.y || 0); A.movio = true; } }
  else if (e.k === 'salta') { if (f.quieta) { const q = TIPOS[f.tipo].salto; if (e.x || e.y) rumbo(f, e.x || 0, e.y || 0); f.vx = f.rx * 3.1 * q; f.vz = f.rz * 3.1 * q; f.vy = 6.6 * q; f.quieta = false; f.salto = true; A.movio = true; } }
  else if (e.k === 'escudo') { // no gasta el disparo; también se puede usar en los segundos de retirada
    if (j.escudos < 1 || s.escudos.some(q => q.j === i && q.ids.includes(f.id))) return; j.escudos--; const cerca = s.figs.filter(o => o !== f && o.eq === f.eq && lejos(o, f) < ESCUDO.mide * ESCUDO.mide && Math.abs(o.y - f.y) < ESCUDO.mide && !cubre(s, o)).sort((a, b) => lejos(a, f) - lejos(b, f) || a.id - b.id).slice(0, ESCUDO.max - 1);
    s.escudos.push({ id: ++s.n, j: i, eq: f.eq, x: f.x, y: f.y, z: f.z, vida: ESCUDO.aguante, hasta: s.turno + ESCUDO.rondas * s.jug.length, ids: [f.id, ...cerca.map(o => o.id)], golpe: -99 }); fx.push({ k: 'escudo', x: f.x, y: f.y, z: f.z, j: i, n: cerca.length + 1 });
  }
  else if (s.fase !== 'turno') return;
  else if (e.k === 'genki') {
    if (j.genki || j.bajas < GENKI.meta || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return; const [x, z] = dentro(e.x, e.y, FONDO - 60), b = { x, z, y: Math.max(s.agua, piso(terreno(s), x, z)) };
    j.genki = true; A.anda = 0; A.retira = s.t + GENKI.carga + GENKI.vuelo + 3 * TPS; s.fase = 'vuela'; j.flojo = 0; rumbo(f, b.x - f.x, b.z - f.z); const y = f.y + 70;
    s.tiros.push({ j: i, f: f.id, arma: 'genki', golpe: 0, area: 110, empuje: 0, nace: s.t, ataque: s.t, mitad: 0, x: f.x, y, z: f.z, px: f.x, py: y, pz: f.z, vx: 0, vy: 0, vz: 0, x0: f.x, y0: f.y, z0: f.z, bx: b.x, by: b.y, bz: b.z, r: 8 }); fx.push({ k: 'genki', j: i, x: f.x, y: f.y, z: f.z, id: f.id });
  }
  else if (e.k === 'elige') { const o = s.figs.find(o => o.id === e.id && o.j === i); if (o && !A.movio) A.f = o.id; }
  else if (e.k === 'pasa') terminarTurno(s);
  else if (e.k === 'gira') { if (s.ruleta && j.copos >= GIRO) { j.copos -= GIRO; s.hasta += 2 * TPS; girar(s, fx); } }
  else if (e.k === 'fuego' && tiene(ARMAS, e.arma) && lista(s, j, e.arma)) {
    const W = ARMAS[e.arma], n = nivelDe(s, j, e.arma) - 1, golpe = W.golpe * N_GOLPE[n] * TIPOS[f.tipo].tiro, area = W.area * N_AREA[n], base = { j: i, f: f.id, arma: e.arma, golpe, area, empuje: W.empuje, nace: s.t, ataque: s.t, mitad: W.mitad ? W.mitad + n * .1 : 0, fija: W.fija || 0, total: e.arma === 'santa' && j.santo };
    let vx = e.x / 100, vy = e.y / 100, vz = (e.id || 0) / 100; const v = Math.sqrt(vx * vx + vy * vy + vz * vz); if (v > FUERZA) { vx *= FUERZA / v; vy *= FUERZA / v; vz *= FUERZA / v; } if (!W.cielo) rumbo(f, vx, vz); // en las que caen del cielo, (x, y) es el punto del mapa (x, z)
    if (W.mueve) { // cambia de lugar sin gastar el tiro
      const [x, z] = dentro(e.x, e.y); let y = ALTO; while (y > s.agua && !solido(s, x, y - 1, z)) y--; if (y <= s.agua + 4) return;
      fx.push({ k: 'humo', x: f.x, y: f.y, z: f.z }, { k: 'humo', x, y, z }); f.x = f.px = x; f.y = f.py = y; f.z = f.pz = z; f.vx = f.vy = f.vz = 0; f.quieta = true; A.anda = 0; A.movio = true; j.usos[e.arma] = j.turnos + W.espera; return;
    }
    if (W.espera && !base.total && !s.ruleta) j.usos[e.arma] = j.turnos + W.espera; A.anda = 0; A.retira = s.t + RETIRADA; s.fase = 'vuela'; j.flojo = 0;
    if (W.cielo) { const [x, z] = dentro(e.x, e.y, FONDO), m = (W.cielo - 1) / 2; for (let k = -m; k <= m; k++) s.tiros.push({ ...base, x: x + k * 34, y: ALTO + 60 + (k + m) * 26, z: z + (k % 2 ? 26 : -26) * (m ? 1 : 0), vx: 0, vy: -7, vz: 0 }); if (e.arma === 'trineo') fx.push({ k: 'trineo', x, z }); }
    else if (W.deja) s.tiros.push({ ...base, x: f.x + f.rx * 8, y: f.y + 6, z: f.z + f.rz * 8, vx: 0, vy: 0, vz: 0, mecha: W.mecha });
    else if (W.corre) s.tiros.push({ ...base, x: f.x, y: f.y + 1, z: f.z, vx: 0, vy: 3, vz: 0, rx: f.rx, rz: f.rz, mecha: W.mecha });
    else if (W.cerca) { fx.push({ k: 'baston', x: f.x + f.rx * 24, y: f.y + 16, z: f.z + f.rz * 24 }); for (const o of [...s.figs]) { const a = (o.x - f.x) * f.rx + (o.z - f.z) * f.rz, l = Math.abs((o.z - f.z) * f.rx - (o.x - f.x) * f.rz), b = o.y - f.y; if (o !== f && a > -8 && a < 50 && l < 28 && b > -34 && b < 40) { if (!cubre(s, o)) { o.vx = f.rx * W.empuje; o.vz = f.rz * W.empuje; o.vy = 7.5; o.quieta = false; } herir(s, o, golpe, fx); } } }
    else { if (v < 1) { vx = f.rx * 4; vz = f.rz * 4; vy = 4; } if (W.recto) { const q = 24 / Math.max(.01, Math.sqrt(vx * vx + vy * vy + vz * vz)); vx *= q; vy *= q; vz *= q; } const l = Math.sqrt(vx * vx + vz * vz), ux = l > .01 ? vx / l : 0, uz = l > .01 ? vz / l : 0; const m = ((W.balas || 1) - 1) / 2; for (let k = -m; k <= m; k++) s.tiros.push({ ...base, x: f.x + f.rx * 6, y: f.y + 18, z: f.z + f.rz * 6, vx: vx - k * .05 * vy * ux, vy: vy + k * .05 * l, vz: vz - k * .05 * vy * uz, mecha: W.mecha || 0 }); fx.push({ k: 'tiro', x: f.x, y: f.y + 18, z: f.z }); }
    for (const p of s.tiros) { p.px = p.x; p.py = p.y; p.pz = p.z; }
  }
};

const cubre = (s, f) => s.escudos.find(e => { if (!e.ids.includes(f.id)) return false; const a = f.x - e.x, b = f.y - e.y, c = f.z - e.z; return a * a + b * b + c * c < ESCUDO.mide * ESCUDO.mide; }); // solo protege dentro de la cúpula
const merito = (s, n, fx) => { const j = s.jug[s.act.j]; j.merito += n; while (j.merito >= ESCUDO.meta) { if (j.escudos >= ESCUDO.guarda) { j.merito = ESCUDO.meta - 1; break; } j.merito -= ESCUDO.meta; j.escudos++; fx.push({ k: 'poder', j: s.act.j }); } };
const herir = (s, f, golpe, fx) => {
  if (f.hp <= 0) return; golpe = Math.max(1, Math.round(golpe)); const e = cubre(s, f);
  if (e) { e.golpe = s.t; e.vida -= golpe; fx.push({ k: 'para', x: f.x, y: f.y, z: f.z }); if (e.vida > 0) return; s.escudos = s.escudos.filter(o => o !== e); fx.push({ k: 'quiebra', x: e.x, y: e.y, z: e.z }); golpe = -e.vida; if (golpe < 1) return; } // lo que sobra sí llega a la figura
  if (s.act && s.jug[s.act.j].eq !== f.eq && f.cuenta !== s.turno) { f.cuenta = s.turno; merito(s, 1, fx); } f.hp -= golpe; f.golpe = s.t; fx.push({ k: 'dano', x: f.x, y: f.y, z: f.z, n: golpe, id: f.id }); if (f.hp > 0) return; muere(s, f, false, fx);
};
const muere = (s, f, agua, fx) => {
  f.hp = 0; s.figs = s.figs.filter(o => o !== f); if (!agua) s.tumbas.push({ x: f.x, y: f.y, z: f.z, eq: f.eq }); fx.push({ k: agua ? 'agua' : 'cae', x: f.x, y: f.y, z: f.z, eq: f.eq, id: f.id });
  const a = s.act && s.jug[s.act.j]; if (!a || a.eq === f.eq) return; // solo cuentan los rivales
  a.bajas++; a.copos += 2; merito(s, f.cuenta === s.turno ? ESCUDO.meta - 1 : ESCUDO.meta, fx); s.jug.forEach((o, i) => { if (i !== s.act.j && o.eq === a.eq) o.copos++; }); fx.push({ k: 'baja', j: s.act.j });
};
/* napalm: el primer contacto de cada ataque quita siempre más de la mitad de la vida; granada santa: exactamente el 70 %, una sola vez */
const alcanzado = (s, f, p, golpe, fx) => { if (p.fija) { if (f.ataque === p.ataque) return; f.ataque = p.ataque; return herir(s, f, Math.ceil(f.max * p.fija), fx); } if (p.mitad && f.ataque !== p.ataque) { f.ataque = p.ataque; golpe = Math.max(golpe, Math.ceil(f.max * p.mitad)); } herir(s, f, golpe, fx); };
const estalla = (s, p, fx) => {
  s.hoyos.push([Math.round(p.x), Math.round(p.y), Math.round(p.area * .82), Math.round(p.z)]); fx.push({ k: 'pum', x: p.x, y: p.y, z: p.z, area: p.area, arma: p.arma });
  for (const f of [...s.figs]) { f.quieta = false; if ((p.total || p.arma === 'torreta') && f.eq === s.jug[p.j].eq) continue; const a = f.x - p.x, b = f.y + 16 - p.y, c = f.z - p.z, d = Math.sqrt(a * a + b * b + c * c), R = p.area + RADIO; if (d >= R) continue; const k = 1 - d / R, q = p.empuje * (.35 + .65 * k) * (cubre(s, f) ? .15 : 1), m = Math.max(d, 4); f.vx += a / m * q; f.vz += c / m * q; f.vy += b / m * q * .8 + q * .45; f.salto = false; alcanzado(s, f, p, p.golpe * Math.min(1, k * 1.35 + .12), fx); }
  if (p.total) { for (const f of [...s.figs]) if (f.eq !== s.jug[p.j].eq) alcanzado(s, f, p, 0, fx); } // la infinita alcanza a todos los rivales
  for (const t of s.torres) { const a = t.x - p.x, b = t.y + 16 - p.y, c = t.z - p.z, d = Math.sqrt(a * a + b * b + c * c), R = p.area + 16; if (d < R && !(p.total && t.eq === s.jug[p.j].eq)) t.hp -= Math.round(p.golpe * Math.min(1, (1 - d / R) * 1.35 + .12)); }
  s.vidas = s.vidas.filter(v => { const a = v.x - p.x, b = v.y + 12 - p.y, c = v.z - p.z; return a * a + b * b + c * c > p.area * p.area; });
  for (const t of s.torres) if (t.hp <= 0) fx.push({ k: 'rota', x: t.x, y: t.y, z: t.z }); s.torres = s.torres.filter(t => t.hp > 0);
  if (ARMAS[p.arma].hijos && !p.hijo) for (let k = 0; k < ARMAS[p.arma].hijos; k++) { const h = { ...p, hijo: true, nace: s.t, y: p.y + 6, vx: (k - 2) * 2.1 + (azar(s) - .5) * 1.4, vy: 7 + azar(s) * 3.5, mecha: 0, fuego: !!ARMAS[p.arma].quema }; if (h.fuego) { h.vx = (k - 1) * 2.4 + (azar(s) - .5); h.vy = 3 + azar(s) * 2; } h.vz = (azar(s) - .5) * (h.fuego ? 4 : 5); h.px = h.x; h.py = h.y; h.pz = h.z; s.tiros.push(h); }
};
const terminarTurno = s => { if (s.act) s.act.anda = 0; s.fase = 'pausa'; s.hasta = s.t + TPS * .4; };
/* ---------- torretas ---------- */
const soltarTorre = (s, fx) => { // cae junto a una figura de alguien al azar
  let js = s.jug.map((j, i) => i).filter(i => s.figs.some(f => f.j === i) && s.torres.filter(t => t.j === i).length < TORRE.max); if (!js.length) return;
  const e = Math.floor(azar(s) * s.lados), suyos = js.filter(i => s.jug[i].eq === e); if (suyos.length) js = suyos; // misma suerte para todos los equipos, aunque sean 2 contra 1
  const i = js[Math.floor(azar(s) * js.length)], fs = s.figs.filter(f => f.j === i), f = fs[Math.floor(azar(s) * fs.length)], l = azar(s) < .5 ? 1 : -1;
  for (const d of [42 * l, -42 * l, 70 * l, -70 * l, 0]) {
    const x = Math.round(f.x + d), z = f.z; if (radio(x, z) > ORILLA || enMuro(s, x, z) || s.torres.some(t => Math.abs(t.x - x) < 34 && Math.abs(t.z - z) < 34)) continue; let y = ALTO; while (y > s.agua && !solido(s, x, y, z)) y -= 2; if (y < s.agua + 20) continue;
    s.torres.push({ id: ++s.n, j: i, eq: f.eq, x, z, px: x, y: ALTO + 60, py: ALTO + 60, vy: -6, hp: TORRE.hp, aire: true, firme: false, dir: 1, pz: z, rx: 1, rz: 0 }); fx.push({ k: 'premio', j: i, x, z }); return;
  }
};
const caer = (s, t) => { // baja en paracaídas o cae si le quitan el piso; devuelve true al aterrizar por primera vez
  t.px = t.x; t.py = t.y; t.pz = t.z; t.firme = false; if (!t.aire) t.vy -= s.g;
  for (let k = 0; k < Math.max(1, Math.ceil(-t.vy)); k++) { if (solido(s, t.x, t.y - 1, t.z)) { t.firme = true; break; } t.y--; if (t.y < s.agua - 10) break; }
  if (t.firme) { t.vy = 0; if (t.aire) { t.aire = false; return true; } } return false;
};
const camina = (s, t) => { // va hacia el rival más cercano: sube cráteres y se queda fija al tenerlo a tiro, si ya no logra avanzar o si adelante hay agua
  if (t.puesta) return false; const fija = () => { t.puesta = true; return false; }; let m = null, l = 1e18; for (const f of s.figs) if (f.eq !== t.eq) { const q = lejos(f, t); if (q < l) { l = q; m = f; } } if (!m) return false; l = Math.sqrt(l); if (l < TORRE.cerca || t.terca > 90 || (t.pasos = (t.pasos || 0) + 1) > 700) return fija();
  const a = (m.x - t.x) / l, b = (m.z - t.z) / l, x = t.x + a * TORRE.paso, z = t.z + b * TORRE.paso; t.rx = a; t.rz = b; if (s.torres.some(o => o !== t && lejos(o, t) < 1156 && (o.x - t.x) * a + (o.z - t.z) * b > 0)) return fija();
  let y = t.y + 8; if (solido(s, x + a * 6, y, z + b * 6) || solido(s, x, y, z)) { if (solido(s, t.x, t.y + 32, t.z)) return fija(); t.terca = (t.terca || 0) + 1; t.y += 1.6; return true; }
  while (y > t.y - 8 && !solido(s, x, y - 1, z)) y--; if (!solido(s, x, y - 1, z)) { let q = y; while (q > s.agua + 12 && !solido(s, x, q, z)) q -= 4; if (q <= s.agua + 12) return fija(); }
  t.x = x; t.y = y; t.z = z; if (l < (t.lejos ?? 1e9) - .5) { t.lejos = l; t.terca = 0; } return true;
};
const moverTorres = (s, fx) => {
  for (const t of s.torres) {
    const [x, y, z] = [t.x, t.y, t.z]; if (!t.aire && t.firme && camina(s, t)) { t.px = x; t.py = y; t.pz = z; if (!solido(s, t.x, t.y - 1, t.z) && !solido(s, t.x + t.rx * 8, t.y + 6, t.z + t.rz * 8)) t.firme = false; t.anda = s.t; continue; }
    if (caer(s, t)) fx.push({ k: 'torre', x: t.x, y: t.y, z: t.z }); if (!t.firme && t.y < s.agua - 10) { t.hp = 0; fx.push({ k: 'chapuzon', x: t.x, y: s.agua, z: t.z }); }
  }
  s.torres = s.torres.filter(t => t.hp > 0);
};
/* ---------- corazones: curan a quien los toque ---------- */
const soltarVida = (s, fx) => { // cerca de una figura; todos los equipos tienen la misma suerte
  if (s.vidas.length >= VIDA.max) return; const e = Math.floor(azar(s) * s.lados), fs = s.figs.filter(f => f.eq === e); if (!fs.length) return; const f = fs[Math.floor(azar(s) * fs.length)], l = azar(s) < .5 ? 1 : -1, d = 50 + azar(s) * 90;
  for (const q of [d * l, -d * l, 40 * l, -40 * l]) { const x = Math.round(f.x + q), z = Math.round(f.z + (azar(s) - .5) * 160); if (radio(x, z) > ORILLA || enMuro(s, x, z)) continue; let y = ALTO; while (y > s.agua && !solido(s, x, y, z)) y -= 2; if (y < s.agua + 20) continue; s.vidas.push({ id: ++s.n, x, z, px: x, y: ALTO + 40, py: ALTO + 40, vy: -6, aire: true, firme: false }); fx.push({ k: 'vida', x, z }); return; }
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
  s.act = { j: i, f: f.id, anda: 0, movio: false, hizo: false, retira: 0 }; s.escudos = s.escudos.filter(e => e.hasta >= s.turno); s.fase = 'turno'; s.hasta = s.t + (j.flojo > 1 ? 6 * TPS : TURNO); s.viento = Math.round((azar(s) * 2 - 1) * 100 * (MAPAS[s.mapa].viento || 1)) / 100;
  if (s.turno > SUBITA * s.jug.length) { s.agua += 9; for (const f of s.figs) f.quieta = false; fx.push({ k: 'sube' }); } fx.push({ k: 'turno', j: i }); if (s.ruleta) { if (j.flojo < 2) s.hasta += 2 * TPS; girar(s, fx); } if (s.turno % TORRE.cada === 3) soltarTorre(s, fx); if (s.turno % VIDA.cada === 2) soltarVida(s, fx);
};

/* ---------- movimiento ---------- */
const libre = (s, x, y, z) => !solido(s, x, y + 12, z) && !solido(s, x, y + 26, z);
const mover = (s, f, fx) => {
  const A = s.act;
  if (f.quieta) {
    if (A && A.f === f.id && A.anda) { // caminar: sube escalones solo, no paredes; si choca de lado, se desliza; nunca entra al agua por su propio pie
      const v = TIPOS[f.tipo].paso, T = terreno(s); for (const [dx, dz] of [[f.rx * v, f.rz * v], [f.rx * v, 0], [0, f.rz * v]]) { if (!dx && !dz) continue; const x = f.x + dx, z = f.z + dz; let y = f.y + 9; if (!libre(s, x, y, z)) { y = f.y + 34; if (!dx || !dz && f.rz || !libre(s, x, y, z)) continue; } { const h = Math.min(piso(T, x + (dx ? f.rx : 0) * 38, z + (dz ? f.rz : 0) * 38), piso(T, x, z)); if (h < s.agua + 14 && h < f.y - 1) continue; } while (y > f.y - 11 && !solido(s, x, y - 1, z)) y--; f.x = x; f.y = y; f.z = z; if (!solido(s, x, y - 1, z)) { f.quieta = false; f.vx = f.rx * 1.5; f.vz = f.rz * 1.5; f.vy = 0; } break; }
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
  if (f.y < s.agua - 6) muere(s, f, true, fx);
};
const DN = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], ...[1, -1].flatMap(a => [1, -1].flatMap(b => [1, -1].map(c => [a * .57735, b * .57735, c * .57735])))]; // hacia dónde hay hueco: sirve para rebotar
const volar = (s, p, fx) => { // devuelve true mientras siga en el aire
  const W = ARMAS[p.arma];
  if (p.arma === 'genki') { // crece sobre la figura y luego cae
    const edad = s.t - p.nace, k = Math.min(1, edad / GENKI.carga); p.r = 8 + (GENKI.radio - 8) * k; const y = p.y0 + 62 + p.r; if (edad <= GENKI.carga) { p.y = y; return true; }
    const u = (edad - GENKI.carga) / GENKI.vuelo, v = u * u; p.x = p.x0 + (p.bx - p.x0) * v; p.z = p.z0 + (p.bz - p.z0) * v; p.y = y + (p.by - y) * v + 4 * 90 * v * (1 - v); if (u < 1) return true;
    const eq = s.jug[p.j].eq, toca = o => { const a = o.x - p.bx, c = o.z - p.bz; return o.eq !== eq && a * a + c * c < GENKI.area * GENKI.area; }; if (p.by > 115) s.hoyos.push([Math.round(p.bx), Math.round(p.by) + 24, 62, Math.round(p.bz)]); /* hoyo poco hondo: nadie cae al agua por él */ fx.push({ k: 'nova', x: p.bx, y: p.by, z: p.bz, j: p.j }); s.escudos = s.escudos.filter(e => { if (!toca(e)) return true; fx.push({ k: 'quiebra', x: e.x, y: e.y, z: e.z }); return false; });
    for (const t of s.torres) if (toca(t)) { t.hp = 0; fx.push({ k: 'rota', x: t.x, y: t.y, z: t.z }); } s.torres = s.torres.filter(t => t.hp > 0);
    for (const f of s.figs) { f.quieta = false; if (!toca(f)) continue; const n = Math.min(f.hp - 1, Math.round(f.hp * GENKI.quita)); f.golpe = s.t; if (n < 1) continue; f.hp -= n; fx.push({ k: 'dano', x: f.x, y: f.y, z: f.z, n, id: f.id }); if (s.act && f.cuenta !== s.turno) { f.cuenta = s.turno; merito(s, 1, fx); } } return false;
  }
  if (W.corre) { // el reno: camina, brinca las paredes y si no puede, da la vuelta
    const toca = s.figs.filter(f => { const a = f.x - p.x, b = f.y - p.y, c = f.z - p.z; return f.eq !== s.jug[p.j].eq && a * a + b * b + c * c < 900; }), edad = s.t - p.nace;
    if (edad % 5 === 0) { let m = null, d = 250000; for (const f of s.figs) if (f.eq !== s.jug[p.j].eq) { const q = lejos(f, p); if (q < d) { d = q; m = f; } } if (m && d > 16) { const l = Math.sqrt(d), a = p.rx + (m.x - p.x) / l * .7, b = p.rz + (m.z - p.z) / l * .7, q = Math.sqrt(a * a + b * b); if (q > .05) { p.rx = a / q; p.rz = b / q; } } } // olfatea al rival más cercano y va girando hacia él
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
  if (p.total && (p.y < s.agua || radio(p.x, p.z) > FONDO + 500)) { estalla(s, p, fx); return false; } // la infinita nunca falla
  if (p.y < s.agua) { fx.push({ k: 'chapuzon', x: p.x, y: s.agua, z: p.z }); return false; } if (radio(p.x, p.z) > FONDO + 500 || (W.recto && s.t - p.nace > 120)) return false;
  if (p.mecha && s.t - p.nace >= p.mecha) { estalla(s, p, fx); return false; } return true;
};

/* camino que seguiría un tiro, para dibujar la guía de puntería (mismas cuentas que el vuelo) */
export const trayecto = (s, x, y, z, vx, vy, vz, arma, pasos) => { const W = ARMAS[arma], l = [[x, y, z]]; for (let q = 0; q < pasos; q++) { if (!W.recto) { vy -= s.g; if (!W.mecha) vx += s.viento * .085; } const n = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz) / 6)); for (let k = 0; k < n; k++) { x += vx / n; y += vy / n; z += vz / n; if (y < s.agua || solido(s, x, y, z)) { l.push([x, y, z]); return l; } } l.push([x, y, z]); } return l; };

/* puntería automática: busca el tiro que llega al rival. Regresa los números de la jugada y si el camino está libre */
export const apuntarA = (s, f, arma, o) => {
  const W = ARMAS[arma], dx = o.x - f.x, dz = o.z - f.z, l = Math.sqrt(dx * dx + dz * dz) || 1, ux = dx / l, uz = dz / l, da = (x, y, z, ok) => ({ x: Math.round(x * 100), y: Math.round(y * 100), id: Math.round(z * 100), ok });
  if (W.cielo) return { x: Math.round(o.x), y: Math.round(o.z), ok: true }; if (W.cerca || W.deja || W.corre) return da(ux * 10, 0, uz * 10, W.corre ? l < 450 : l < (W.deja ? W.area : 44));
  const px = f.x + ux * 6, pz = f.z + uz * 6, ax = o.x - px, az = o.z - pz, ay = o.y - f.y - 2; let mejor = null, menos = 1e9;
  for (const N of W.recto ? [1] : [26, 32, 38, 44, 50, 57, 64, 72, 80, 90, 100]) {
    let vx = ax / N, vy = ay / N, vz = az / N; if (W.recto) { const h = Math.sqrt(ax * ax + ay * ay + az * az) || 1; vx = ax / h * 20; vy = ay / h * 20; vz = az / h * 20; } else { vy += s.g * (N + 1) / 2; if (!W.mecha) vx -= s.viento * .085 * (N + 1) / 2; if (vx * vx + vy * vy + vz * vz > FUERZA * FUERZA * .99) continue; }
    let c = 1e9; for (const q of trayecto(s, px, f.y + 18, pz, vx, vy, vz, arma, W.recto ? 60 : N + 6)) { const a = q[0] - o.x, b = q[1] - o.y - 16, e = q[2] - o.z, d = Math.sqrt(a * a + b * b + e * e); if (d < c) c = d; }
    if (c < menos) { menos = c; mejor = da(vx, vy, vz, c < (W.recto ? 26 : 30)); if (mejor.ok) break; }
  }
  return mejor || da(ux * 13, 15, uz * 13, false);
};

export const paso = (s, jugadas, fx = []) => {
  s.t++; for (const e of jugadas) aplicar(s, e, fx); if (s.fin) return fx;
  if (s.fase === 'prepara') {
    if (s.t < PREPARA && s.jug.every(j => !j.quedan)) s.hasta = Math.min(s.hasta, s.t + TPS); if (s.t < s.hasta) return fx;
    const ks = Object.keys(TIPOS); s.jug.forEach((j, i) => { while (j.quedan > 0) { colocar(s, i, ks[Math.floor(azar(s) * 4)], fx); } }); siguiente(s, fx); return fx; // quien no alcanzó a colocar, las recibe al azar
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

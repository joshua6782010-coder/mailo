/* =========================================================
   Mailo · juego de nieve (parte del tema navideño; lo carga navidad.js)
   - Presiona la nieve del piso: se hace una bola. Arrástrala por la nieve: crece.
   - Suéltala con impulso: sale lanzada. Suéltala despacio: cae o se apila.
   - Tres bolas apiladas = muñeco de nieve.
   - Dos o más muñecos: cae un rayo, cobran vida y pelean con nieve.
   El lienzo no recibe clics: los enlaces, botones y campos siempre ganan.
   ========================================================= */
(() => {
  const PASO = 6, G = 1900, R0 = 12, RMAX = 52, FUERTE = 520;
  const NO_TOCAR = 'a,button,input,select,textarea,label,summary,iframe,dialog,[role=button],[contenteditable=true]';
  const azar = (a, b) => a + Math.random() * (b - a);
  const tope = (v, a, b) => Math.max(a, Math.min(b, v));

  const lz = document.createElement('canvas');
  lz.className = 'nv-juego'; lz.setAttribute('aria-hidden', 'true');
  const pista = document.createElement('div');
  pista.className = 'nv-pista'; pista.setAttribute('role', 'status');
  document.body.append(lz, pista);
  const c = lz.getContext('2d');

  const raiz = document.documentElement.classList;
  let W = 0, H = 0, alto = [], base = [], bolas = [], motas = [], mano = null, activo = false;
  let cuadro = 0, antes = 0, bloquearClic = false, muestras = [], hechos = 0, relojPista;

  /* ---------- piso ---------- */
  const medir = () => {
    const r = Math.min(devicePixelRatio || 1, 2), w0 = W;
    W = document.documentElement.clientWidth; H = innerHeight;
    lz.width = W * r; lz.height = H * r; lz.style.width = W + 'px'; lz.style.height = H + 'px';
    c.setTransform(r, 0, 0, r, 0, 0);
    const h = W < 760 ? 30 : 44, n = Math.ceil(W / PASO) + 2;
    base = Array.from({ length: n }, (_, i) => h + Math.sin(i * .045) * 7 + Math.sin(i * .017 + 2) * 6);
    alto = base.slice();
    for (const b of bolas) { if (w0) b.x = tope(b.x * W / w0, b.r, W - b.r); if (b.quieta) b.y = suelo(b); }
  };
  const en = (a, x) => a[tope(Math.round(x / PASO), 0, a.length - 1)];
  const suelo = b => H - en(base, b.x) * .55 - b.r;
  const quitar = (x, r, k) => {
    for (let i = Math.max(0, Math.floor((x - r) / PASO)); i <= Math.min(alto.length - 1, (x + r) / PASO); i++) {
      const d = (i * PASO - x) / r; if (Math.abs(d) < 1) alto[i] = Math.max(base[i] * .38, alto[i] - k * (1 - d * d));
    }
  };
  const poner = (x, r, k) => {
    for (let i = Math.max(0, Math.floor((x - r) / PASO)); i <= Math.min(alto.length - 1, (x + r) / PASO); i++) {
      const d = (i * PASO - x) / r; if (Math.abs(d) < 1) alto[i] = Math.min(base[i] + 16, alto[i] + k * (1 - d * d));
    }
  };

  /* ---------- pilas ---------- */
  const raizDe = b => { while (b.sobre) b = b.sobre; return b; };
  const pila = b => { const p = []; for (let x = raizDe(b); x; x = x.arriba) p.push(x); return p; };
  const separar = b => { if (b.sobre) { b.sobre.arriba = null; b.sobre = null; } };
  const lugar = p => p.r * .8; // cuánto del radio de abajo se usa al apilar
  const colocar = b => { // acomoda a las de arriba según la de abajo
    for (let p = b, a = b.arriba; a; p = a, a = a.arriba) {
      a.x = p.x + Math.sin(b.t * 16) * b.meneo * (p === b ? 3 : 6); a.y = p.y - lugar(p) - lugar(a);
    }
  };
  const candidata = b => {
    if (b.arriba) return null;
    let mejor = null, dist = 1e9;
    for (const p of bolas) {
      if (p === b || p.arriba || !raizDe(p).quieta || p.r < 14 || pila(p).length >= 3) continue;
      const dx = Math.abs(b.x - p.x), dy = p.y - b.y;
      if (dx < p.r * .95 && dy > 0 && dy < p.r + b.r + 60 && dx < dist) { mejor = p; dist = dx; }
    }
    return mejor;
  };
  const apilar = (b, p) => {
    b.sobre = p; p.arriba = b; b.r = Math.min(b.r, Math.max(11, p.r * .8)); b.vx = b.vy = 0; b.quieta = true;
    const base = raizDe(p); base.meneo = 1; colocar(base); rociar(b.x, b.y + b.r * .8, 10, 90);
    if (pila(b).length === 3) {
      base.traje = { gorro: ['#E5324B', '#7B4DFF', '#1F9D6B'][hechos % 3], bufanda: ['#C6FF3D', '#22D3EE', '#FF4D63'][hechos % 3] };
      hechos++; fiesta(b.x, b.y);
      avisar(hechos === 1 ? '¡Hiciste un muñeco de nieve!' : `¡Ya van ${hechos} muñecos de nieve!`, 3200);
    }
  };

  /* ---------- partículas ---------- */
  const rociar = (x, y, n, v, color = '#fff') => {
    for (let i = 0; i < n && motas.length < 500; i++) {
      const a = azar(0, 6.283), s = azar(.2, 1) * v;
      motas.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .5, r: azar(1, 3.4), v: 1, color });
    }
  };
  const fiesta = (x, y) => ['#C6FF3D', '#22D3EE', '#FF4D63', '#FFC857'].forEach(k => rociar(x, y, 16, 420, k));
  const romper = b => {
    for (const p of pila(b).slice(pila(b).indexOf(b))) {
      rociar(p.x, p.y, Math.round(10 + p.r), 130 + p.r * 5);
      if (p.y > H - 160) poner(p.x, p.r * 2.4, p.r * .4);
      bolas.splice(bolas.indexOf(p), 1);
    }
    separar(b);
  };

  /* ---------- batalla: un rayo les da vida y pelean ----------
     Con dos o más muñecos armados llega la tormenta. Cada uno recibe un arma
     y gana el último en pie. Es caricatura: solo se deshacen en nieve. */
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  const ARMAS = ['pistola', 'bazuca', 'maquina'];
  const NOMBRE = { '#E5324B': 'rojo', '#7B4DFF': 'morado', '#1F9D6B': 'verde' };
  let fase = null, reloj = 0, tiros = [], rayos = [], porCaer = [], oscuro = 0, ronda = 0, sacudida = 0;
  const munecos = () => bolas.filter(b => b.traje && !b.sobre && pila(b).length === 3);
  const vivos = () => bolas.filter(b => b.vida);
  const caerRayo = b => {
    const k = pila(b)[2], x = k.x, y = k.y - k.r * 1.8, pts = [[x + azar(-90, 90), 0]];
    for (let i = 1; i < 12; i++) { const t = i / 12; pts.push([pts[0][0] + (x - pts[0][0]) * t + azar(-34, 34) * (1 - t * .6), y * t]); } pts.push([x, y]);
    const ramas = [4, 7].map(i => { const r = [pts[i]]; for (let j = 0; j < 4; j++) r.push([r[j][0] + azar(8, 34) * (i === 4 ? 1 : -1), r[j][1] + azar(14, 34)]); return r; });
    rayos.push({ pts, ramas, v: 1 }); rociar(x, y, 26, 330, '#BFE9FF'); rociar(x, y, 10, 260, '#C6FF3D'); sacudida = calma.matches ? 0 : 1; b.meneo = 1.6;
    b.vida = { hp: 100, arma: ARMAS[(ronda++) % 3], cd: azar(.8, 1.5), dir: x < W / 2 ? 1 : -1, ang: 0, salto: 0, fas: azar(0, 6), golpe: 0, rafaga: 0, retro: 0 };
  };
  const herir = (b, d, x, y, dir) => {
    const v = b.vida; if (!v || fase !== 'pelea') return;
    v.hp -= d * (reloj > 28 ? 2.5 : 1); v.golpe = 1; b.meneo = Math.max(b.meneo, d > 10 ? 1.3 : .5); b.x = tope(b.x + dir * d * .5, b.r, W - b.r);
    rociar(x, y, d > 10 ? 26 : 5, d > 10 ? 300 : 130);
    if (v.hp <= 0) { const k = pila(b)[2]; rociar(k.x, k.y - k.r, 26, 420, b.traje.gorro); rociar(b.x, b.y - b.r, 60, 460); sacudida = calma.matches ? 0 : .7; b.vida = b.traje = null; romper(b); }
  };
  const boca = b => { const m = pila(b)[1] || b, v = b.vida, L = m.r * (v.arma === 'pistola' ? 1.75 : v.arma === 'bazuca' ? 2 : 1.9), y = m.y - m.r * (v.arma === 'bazuca' ? .45 : .05); return [m.x + Math.cos(v.ang) * L, y + Math.sin(v.ang) * L]; };
  const disparar = (b, o) => {
    const v = b.vida, blanco = pila(o)[azar(0, 2.99) | 0] || o, a = v.arma, g = a === 'bazuca' ? 520 : 260, vel = a === 'bazuca' ? 560 : a === 'pistola' ? 820 : 620;
    let [x, y] = boca(b); const T = Math.max(.14, Math.abs(blanco.x - x) / vel); let vx = (blanco.x - x) / T, vy = (blanco.y - y) / T - g * T / 2;
    v.ang = Math.atan2(vy, vx); [x, y] = boca(b); const e = a === 'bazuca' ? .05 : .1; vx *= 1 + azar(-e, e); vy += azar(-1, 1) * (a === 'maquina' ? 110 : 50);
    tiros.push({ x, y, vx, vy, g, r: a === 'bazuca' ? 11 : a === 'pistola' ? 4 : azar(3, 6), d: a === 'bazuca' ? 24 : a === 'pistola' ? 3.4 : 2, de: b, a, t: 0 });
    v.retro = a === 'bazuca' ? 1 : .35; if (a === 'bazuca') { rociar(x, y, 16, 200); b.x = tope(b.x - v.dir * 7, b.r, W - b.r); }
  };
  const pelear = dt => {
    oscuro += ((fase === 'tormenta' ? .5 : fase === 'pelea' ? .16 : fase === 'espera' ? .2 : 0) - oscuro) * Math.min(1, dt * 2.5); sacudida = Math.max(0, sacudida - dt * 2.4);
    for (const r of rayos) r.v -= dt * 2.6; rayos = rayos.filter(r => r.v > 0);
    for (const b of bolas) if (b.vida && (!b.traje || b.sobre || pila(b).length < 3)) b.vida = null; // si lo desarman, pierde la vida
    const ms = munecos();
    if (!fase) { if (ms.length >= 2 && !mano) { fase = 'espera'; reloj = 0; avisar('Se acerca una tormenta… Todavía puedes armar otro muñeco.', 5000); } else return; }
    if (mano && fase === 'espera') reloj = Math.min(reloj, 3); // da tiempo a terminar el que se está armando
    reloj += dt;
    if (fase === 'espera') {
      if (ms.length < 2) { fase = null; quitarPista(); return; }
      if (reloj > 6) { fase = 'tormenta'; reloj = 0; porCaer = ms.sort((a, b) => a.x - b.x); quitarPista(); }
      return;
    }
    if (fase === 'tormenta') {
      if (reloj > .9 && porCaer.length) { const b = porCaer.shift(); reloj = 0; if (bolas.includes(b) && b.traje) caerRayo(b); } // un rayo por vez, sin parpadeo rápido
      else if (!porCaer.length && reloj > 1.2) { fase = 'pelea'; reloj = 0; avisar('¡Cobraron vida! Guerra de nieve', 2600); }
      return;
    }
    const vs = vivos();
    if (fase === 'pelea' && vs.length < 2) {
      fase = 'fin'; reloj = 0; const g = vs[0];
      if (g) { const k = pila(g)[2]; fiesta(k.x, k.y - 20); avisar(`¡Ganó el muñeco ${NOMBRE[g.traje.gorro] || ''}!`, 4000); } else avisar('¡Empate! Todos quedaron hechos nieve.', 4000);
    }
    if (fase === 'fin') { for (const g of vs) { g.vida.salto = Math.abs(Math.sin(reloj * 7)) * 26; g.vida.ang = -1.2 * g.vida.dir + (g.vida.dir < 0 ? Math.PI : 0); } if (reloj > 4) {
        if (vs[0] && window.MailoCasita?.zona()) { fase = 'camino'; reloj = 0; window.MailoCasita.puerta(true); avisar('Y ahora va por la galletita…', 3500); }
        else { for (const g of vs) g.vida = null; fase = null; }
      }
      return;
    }
    if (fase === 'camino') { // el ganador se mete a la casita y la escena sigue en 3D
      const g = vs[0], z = window.MailoCasita?.zona();
      if (!g || !z) { if (g) g.vida = null; window.MailoCasita?.puerta(false); fase = null; return; }
      if (g === mano || !g.quieta) { reloj = Math.min(reloj, 6); return; }
      const meta = z.x + z.w / 2, falta = meta - g.x, v = g.vida; v.dir = falta < 0 ? -1 : 1; v.ang = v.dir < 0 ? Math.PI : 0;
      v.salto = Math.abs(Math.sin(reloj * 8)) * 18; g.x = tope(g.x + Math.sign(falta) * Math.min(Math.abs(falta), 190 * dt), g.r, W - g.r); v.rueda = (v.rueda || 0) + v.dir * 190 * dt;
      if (Math.abs(falta) < 8 || Math.abs(g.x - tope(meta, g.r, W - g.r)) < 8 || reloj > 12) {
        const d = { ...g.traje, arma: v.arma }; for (const p of pila(g)) { rociar(p.x, p.y, 8, 120); bolas.splice(bolas.indexOf(p), 1); }
        fase = null; window.MailoCasita.venganza(d);
      }
      return;
    }
    const esc = tope(W / 1100, .42, 1.2);
    for (const b of vs) {
      const v = b.vida; v.golpe = Math.max(0, v.golpe - dt * 4); v.retro = Math.max(0, v.retro - dt * 4);
      if (b === mano || !b.quieta) continue;
      let o = null, d = 1e9; for (const p of vs) if (p !== b && Math.abs(p.x - b.x) < d) { o = p; d = Math.abs(p.x - b.x); }
      if (!o) continue;
      v.dir = o.x > b.x ? 1 : -1;
      const meta = { pistola: 250, bazuca: 420, maquina: 190 }[v.arma] * esc, dif = d - meta, corre = Math.abs(dif) > 26 ? Math.sign(dif) * v.dir * (v.arma === 'maquina' ? 95 : 75) * esc : Math.sin(reloj * 1.3 + v.fas) * 26;
      b.x = tope(b.x + corre * dt, b.r + 4, W - b.r - 4); v.salto = v.arma === 'maquina' ? Math.abs(Math.sin(reloj * 24)) * 1.5 : Math.abs(Math.sin(reloj * 7 + v.fas)) * 13; v.rueda = (v.rueda || 0) + corre * dt;
      if (v.arma === 'maquina') { quitar(b.x + v.dir * b.r, 20, 26 * dt); if (Math.random() < .3) rociar(b.x - v.dir * b.r, H - en(alto, b.x), 1, 90); }
      const ap = Math.atan2(o.y - o.r - (b.y - b.r), o.x - b.x) - v.dir * .12, dif2 = Math.atan2(Math.sin(ap - v.ang), Math.cos(ap - v.ang)); v.ang += dif2 * Math.min(1, dt * 5);
      v.cd -= dt;
      if (v.cd <= 0 && d < W) {
        disparar(b, o); v.rafaga++;
        if (v.arma === 'bazuca') v.cd = azar(1.5, 2.1); else if (v.arma === 'pistola') v.cd = v.rafaga % 6 ? .09 : azar(.7, 1.1); else v.cd = v.rafaga % 16 ? .05 : azar(.6, 1);
      }
    }
  };
  const volar = dt => {
    for (const t of tiros) {
      t.t += dt; const n = Math.ceil(Math.hypot(t.vx, t.vy) * dt / 8) || 1, h = dt / n;
      for (let i = 0; i < n && !t.fin; i++) {
        t.vy += t.g * h; t.x += t.vx * h; t.y += t.vy * h;
        for (const b of vivos()) { if (b === t.de) continue; const p = pila(b).find(p => Math.hypot(p.x - t.x, p.y - t.y) < p.r + t.r); if (p) { t.fin = true; herir(b, t.d, t.x, t.y, Math.sign(t.vx)); break; } }
        if (!t.fin && (t.y > H - en(alto, t.x) || t.x < -30 || t.x > W + 30)) { t.fin = true; rociar(t.x, t.y, t.a === 'bazuca' ? 18 : 2, t.a === 'bazuca' ? 260 : 90); if (t.a === 'bazuca') quitar(t.x, 34, 12); }
      }
      if (t.a === 'bazuca' && !t.fin) rociar(t.x, t.y, 1, 40, '#C9D6FF');
    }
    tiros = tiros.filter(t => !t.fin && t.t < 5);
  };

  /* ---------- física ---------- */
  const mover = (b, dt) => {
    b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.giro += b.vx / b.r * dt;
    const v = Math.hypot(b.vx, b.vy);
    if ((b.x < b.r && b.vx < 0) || (b.x > W - b.r && b.vx > 0)) {
      b.x = tope(b.x, b.r, W - b.r);
      if (Math.abs(b.vx) > FUERTE) return romper(b);
      b.vx *= -.3;
    }
    const z = b.lanzada && window.MailoCasita?.zona(); // bolazo a la casita de jengibre
    if (z && b.x > z.x && b.x < z.x + z.w && b.y > z.y && b.y < z.y + z.h) { window.MailoCasita.golpe(); return romper(b); }
    for (const p of bolas) {
      if (p === b || p === mano || !raizDe(p).quieta || raizDe(p) === b) continue;
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d > (b.r + p.r) * .92) continue;
      if (b.lanzada && v > FUERTE) { // bolazo
        const raiz = raizDe(p), fuerza = v * b.r;
        raiz.meneo = 1.6;
        if (p.sobre && fuerza > 9000) { separar(p); raiz.traje = null; p.quieta = false; p.tumbada = true; p.vx = (b.vx < 0 ? -1 : 1) * Math.max(260, Math.abs(b.vx) * .5); p.vy = -220; }
        return romper(b);
      }
      if (dy < 0 && !b.tumbada && Math.abs(dx) < p.r * .8 && !b.arriba && !p.arriba && p.r >= 14 && pila(p).length < 3) return apilar(b, p);
      const e = (b.r + p.r) * .92 - d; b.x += dx / d * e; b.y += dy / d * e;
      b.vx = (dx >= 0 ? 1 : -1) * Math.max(70, Math.abs(b.vx) * .5); if (b.vy > 0) b.vy *= .3;
    }
    const s = suelo(b);
    if (b.y >= s) {
      b.y = s;
      if (b.lanzada && v > 900 + b.r * 9) return romper(b);
      b.lanzada = b.tumbada = false;
      if (b.vy > 140) { rociar(b.x, b.y + b.r, 6, 90); b.vy *= -.18; } else b.vy = 0;
      b.vx *= Math.pow(.06, dt);
      if (Math.abs(b.vx) > 40) { quitar(b.x, b.r, 14 * dt); b.r = Math.min(RMAX, b.r + Math.abs(b.vx) * dt * .008); }
      if (Math.abs(b.vx) < 14 && !b.vy) { b.vx = 0; b.quieta = true; b.edad = 0; }
    }
  };
  const paso = dt => {
    pelear(dt); volar(dt);
    for (const b of [...bolas]) {
      if (!bolas.includes(b)) continue;
      b.t += dt; b.meneo = Math.max(0, b.meneo - dt * 1.7);
      if (b.sobre) continue;
      if (b !== mano && !b.quieta) { // en pasos cortos, para que un tiro rápido no atraviese a los muñecos
        const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 9));
        for (let i = 0; i < n && !b.quieta && !b.sobre && bolas.includes(b); i++) mover(b, dt / n);
        if (b.sobre) continue;
      }
      if (!bolas.includes(b)) continue;
      if (b.quieta && b !== mano) {
        for (const p of bolas) if (p !== b && p !== mano && p.quieta && !p.sobre) { // que no se encimen
          const e = (b.r + p.r) * .95 - Math.abs(b.x - p.x);
          if (e > 0) { const k = Math.min(e, 90 * dt) * (b.x < p.x || (b.x === p.x && bolas.indexOf(b) < bolas.indexOf(p)) ? -1 : 1); if (!b.arriba || p.arriba) b.x = tope(b.x + k, b.r, W - b.r); }
        }
        b.y = suelo(b) - (b.vida?.salto || 0) - (b.vida?.arma === 'maquina' ? b.r * .6 + en(base, b.x) * .37 : 0);
        b.edad += dt;
        if (!b.arriba && b.edad > 25) { b.r -= dt * 6; if (b.r < 6) { poner(b.x, 30, 6); bolas.splice(bolas.indexOf(b), 1); continue; } }
      }
      colocar(b);
    }
    for (const m of motas) { m.vy += 900 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.v -= dt * 1.1; if (m.y > H - en(alto, m.x)) m.v = 0; }
    motas = motas.filter(m => m.v > 0);
    for (let i = 0; i < alto.length; i++) { // se alisa y vuelve a nevar
      const vec = ((alto[i - 1] ?? alto[i]) + (alto[i + 1] ?? alto[i])) / 2;
      alto[i] += (vec - alto[i]) * Math.min(1, dt * 1.5) + tope(base[i] - alto[i], -3, 3) * dt;
    }
  };

  /* ---------- dibujo ---------- */
  const pintarBola = b => {
    const g = c.createRadialGradient(b.x - b.r * .35, b.y - b.r * .4, b.r * .1, b.x, b.y, b.r);
    g.addColorStop(0, '#fff'); g.addColorStop(.6, '#E8EEFF'); g.addColorStop(1, '#A9B8EA');
    c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.283); c.fill();
    c.fillStyle = 'rgba(120,140,205,.28)';
    for (let i = 0; i < 4; i++) { const a = b.giro + i * 1.7, d = b.r * (.35 + (i % 2) * .3); c.beginPath(); c.arc(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, b.r * .07, 0, 6.283); c.fill(); }
  };
  const punto = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); };
  const vestir = b => {
    const [, m, k] = pila(b), r = k.r, T = b.traje;
    const v = b.vida; c.lineCap = 'round'; c.strokeStyle = '#6B4A35'; c.lineWidth = Math.max(2, m.r * .1);
    if (!v) for (const s of [-1, 1]) {
      const x = m.x + s * m.r * .85, y = m.y - m.r * .15, u = m.r, al = b.meneo * Math.sin(b.t * 14) * .4;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * u * .95, y - u * (.6 + al)); c.moveTo(x + s * u * .62, y - u * (.39 + al * .6)); c.lineTo(x + s * u * .68, y - u * (.78 + al)); c.stroke();
    }
    c.fillStyle = '#1A1E3C'; for (const d of [-.3, .05, .4]) punto(m.x, m.y + m.r * d + m.r * .15, Math.max(1.3, m.r * .08));
    c.save(); if (v?.dir < 0) { c.translate(k.x * 2, 0); c.scale(-1, 1); } // mira hacia el rival
    c.fillStyle = T.bufanda; const by = k.y + r * .78;
    c.beginPath(); c.ellipse(k.x, by, r * .82, r * .24, 0, 0, 6.283); c.fill();
    c.beginPath(); c.roundRect(k.x + r * .25, by, r * .34, r * .95, r * .1); c.fill();
    c.fillStyle = '#1A1E3C'; punto(k.x - r * .32, k.y - r * .15, r * .1); punto(k.x + r * .32, k.y - r * .15, r * .1);
    c.strokeStyle = '#1A1E3C'; c.lineWidth = Math.max(1.2, r * .07); c.beginPath(); c.arc(k.x, k.y + r * .1, r * .42, .45, 2.69); c.stroke();
    c.fillStyle = '#FF8A3D'; c.beginPath(); c.moveTo(k.x, k.y - r * .04); c.lineTo(k.x + r * .75, k.y + r * .12); c.lineTo(k.x, k.y + r * .2); c.fill();
    const gy = k.y - r * .62; c.fillStyle = T.gorro;
    c.beginPath(); c.moveTo(k.x - r * .75, gy); c.quadraticCurveTo(k.x - r * .3, gy - r * 1.5, k.x + r * .85, gy - r * .75); c.quadraticCurveTo(k.x + r * .5, gy - r * .7, k.x + r * .75, gy); c.fill();
    c.fillStyle = '#fff'; punto(k.x + r * .88, gy - r * .7, r * .2); c.beginPath(); c.roundRect(k.x - r * .88, gy - r * .17, r * 1.76, r * .36, r * .18); c.fill();
    if (v) { // ojos encendidos y cejas de pelea
      c.fillStyle = '#22D3EE'; c.shadowColor = '#22D3EE'; c.shadowBlur = 10; punto(k.x - r * .3, k.y - r * .12, r * .13); punto(k.x + r * .34, k.y - r * .12, r * .13); c.shadowBlur = 0;
      c.strokeStyle = '#1A1E3C'; c.lineWidth = Math.max(1.6, r * .11); c.beginPath(); c.moveTo(k.x - r * .52, k.y - r * .42); c.lineTo(k.x - r * .14, k.y - r * .26); c.moveTo(k.x + r * .56, k.y - r * .42); c.lineTo(k.x + r * .18, k.y - r * .26); c.stroke();
    }
    c.restore(); if (v) armar(b, m, k);
  };
  const caja = (x, y, w, h, r, color) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const armar = (b, m, k) => {
    const v = b.vida, u = m.r;
    if (v.arma === 'maquina') { // barredora de nieve con orugas
      c.save(); c.translate(b.x, H - en(base, b.x) * .92 - b.r * .24 - v.salto); c.scale(v.dir, 1); const q = b.r;
      caja(-q * 1.15, -q * .62, q * 2.1, q * .5, q * .12, '#FF8A1F'); caja(-q * 1.15, -q * .62, q * 2.1, q * .13, q * .06, '#FFB25C'); caja(-q * 1.05, -q * .98, q * .5, q * .42, q * .08, '#D96A0B'); caja(-q * .98, -q * 1.3, q * .13, q * .36, q * .04, '#3A4070');
      caja(-q * 1.25, -q * .2, q * 2.3, q * .46, q * .23, '#232846'); c.fillStyle = '#8F9AC9'; for (let i = 0; i < 4; i++) { const x = -q * .95 + i * q * .57; punto(x, q * .03, q * .15); c.fillStyle = '#232846'; const a = (v.rueda || 0) / q * 5 * v.dir; punto(x + Math.cos(a) * q * .08, q * .03 + Math.sin(a) * q * .08, q * .035); c.fillStyle = '#8F9AC9'; }
      c.fillStyle = '#C6CEF0'; c.beginPath(); c.moveTo(q * .95, -q * .55); c.quadraticCurveTo(q * 1.2, -q * .1, q * 1.62, q * .25); c.lineTo(q * .95, q * .25); c.fill(); c.restore();
    }
    const alto = m.y - u * (v.arma === 'bazuca' ? .45 : .05); c.save(); c.translate(m.x, alto); c.rotate(v.ang); if (Math.cos(v.ang) < 0) c.scale(1, -1); c.translate(-v.retro * u * .3, 0);
    if (v.arma === 'pistola') {
      caja(u * .5, u * .02, u * .24, u * .5, u * .08, '#1F9D6B'); caja(u * .3, -u * .2, u * 1.1, u * .32, u * .12, '#C6FF3D'); caja(u * .42, -u * .5, u * .62, u * .32, u * .16, '#22D3EE'); caja(u * .5, -u * .44, u * .3, u * .09, u * .04, '#D5F8FF'); caja(u * 1.38, -u * .13, u * .36, u * .17, u * .05, '#FF4D63');
    } else if (v.arma === 'bazuca') {
      caja(-u * .95, -u * .24, u * 2.7, u * .48, u * .14, '#6D45E0'); caja(-u * .95, -u * .2, u * 2.7, u * .12, u * .06, '#A98BFF'); for (const x of [-.5, .9]) caja(u * x, -u * .27, u * .16, u * .54, u * .04, '#FFC857'); caja(u * 1.6, -u * .36, u * .36, u * .72, u * .1, '#4A2AA8'); caja(-u * 1.15, -u * .32, u * .28, u * .64, u * .1, '#4A2AA8'); caja(u * .3, u * .2, u * .18, u * .42, u * .06, '#4A2AA8'); caja(u * .1, -u * .46, u * .34, u * .2, u * .06, '#22D3EE');
    } else {
      caja(u * .1, -u * .2, u * 1.3, u * .4, u * .1, '#FF8A1F'); c.fillStyle = '#D96A0B'; c.beginPath(); c.moveTo(u * 1.3, -u * .2); c.lineTo(u * 1.9, -u * .4); c.lineTo(u * 1.9, u * .4); c.lineTo(u * 1.3, u * .2); c.fill(); for (let i = 0; i < 3; i++) caja(u * (.3 + i * .3), -u * .2, u * .09, u * .4, 0, '#FFD6A3');
    }
    c.restore();
    c.strokeStyle = '#6B4A35'; c.lineWidth = Math.max(2, u * .1); const ca = Math.cos(v.ang), sa = Math.sin(v.ang); // brazos que sostienen el arma
    c.beginPath(); c.moveTo(m.x - v.dir * u * .5, m.y + u * .1); c.quadraticCurveTo(m.x, m.y + u * .75, m.x + ca * u * .62, alto + sa * u * .62 + u * .3); c.stroke();
    if (fase === 'pelea') { const w = k.r * 2.1, x = k.x - w / 2, y = k.y - k.r * 2.7; caja(x - 2, y - 2, w + 4, 9, 4.5, 'rgba(9,12,40,.85)'); caja(x, y, Math.max(3, w * v.hp / 100), 5, 2.5, v.hp > 50 ? '#C6FF3D' : v.hp > 25 ? '#FFC857' : '#FF4D63'); }
  };
  const contorno = (d = 0) => {
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, H - alto[0] + d);
    for (let i = 1; i < alto.length; i++) { const x = i * PASO; c.quadraticCurveTo(x - PASO, H - alto[i - 1] + d, x - PASO / 2, H - (alto[i - 1] + alto[i]) / 2 + d); }
    c.lineTo(W, H); c.closePath();
  };
  const pintar = () => {
    c.clearRect(0, 0, W, H);
    if (oscuro > .01) { const s = c.createLinearGradient(0, 0, 0, H); s.addColorStop(0, `rgba(4,6,24,${oscuro})`); s.addColorStop(1, `rgba(20,24,70,${oscuro * .6})`); c.fillStyle = s; c.fillRect(0, 0, W, H); }
    c.save(); if (sacudida > 0) c.translate(Math.sin(sacudida * 40) * sacudida * 5, Math.cos(sacudida * 31) * sacudida * 4);
    const grupo = b => { for (const p of pila(b)) pintarBola(p); if (b.traje && pila(b).length === 3) vestir(b); };
    for (const b of bolas) if (!b.sobre && b !== mano) grupo(b);
    const g = c.createLinearGradient(0, H - 60, 0, H); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#B7C5F2');
    c.fillStyle = g; contorno(); c.fill();
    c.fillStyle = 'rgba(150,170,230,.28)'; contorno(12); c.fill();
    if (mano) {
      const p = candidata(mano);
      if (p) { const r = Math.min(mano.r, Math.max(11, p.r * .8)); c.setLineDash([5, 5]); c.strokeStyle = '#C6FF3D'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y - lugar(p) - r * .8, r, 0, 6.283); c.stroke(); c.setLineDash([]); }
      grupo(mano);
    }
    for (const t of tiros) {
      if (t.a === 'bazuca') pintarBola({ x: t.x, y: t.y, r: t.r, giro: t.t * 12 });
      else { c.strokeStyle = t.a === 'pistola' ? '#BFF3FF' : '#fff'; c.lineWidth = t.r * 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(t.x - t.vx * .018, t.y - t.vy * .018); c.lineTo(t.x, t.y); c.stroke(); }
    }
    for (const r of rayos) {
      const linea = (p, w) => { c.lineWidth = w; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
      c.lineJoin = c.lineCap = 'round'; c.globalAlpha = Math.min(1, r.v * 1.5); c.shadowColor = '#7FD8FF'; c.shadowBlur = 26; c.strokeStyle = '#9FE3FF'; linea(r.pts, 7); r.ramas.forEach(p => linea(p, 3)); c.shadowBlur = 0; c.strokeStyle = '#fff'; linea(r.pts, 3); r.ramas.forEach(p => linea(p, 1.4)); c.globalAlpha = 1;
    }
    for (const m of motas) { c.globalAlpha = Math.min(1, m.v * 1.6); c.fillStyle = m.color; punto(m.x, m.y, m.r); }
    c.globalAlpha = 1; c.restore();
  };
  const enCalma = () => !fase && oscuro < .01 && munecos().length < 2 && !tiros.length && !mano && !motas.length && bolas.every(b => (b.sobre || (b.quieta && b.arriba)) && !b.meneo) && alto.every((h, i) => Math.abs(h - base[i]) < .6);
  const bucle = t => {
    paso(Math.min((t - antes) / 1000, .032)); antes = t; pintar();
    cuadro = activo && !document.hidden && !raiz.contains('cs-abierta') && !enCalma() ? requestAnimationFrame(bucle) : 0; // en reposo no gasta
  };
  const despertar = () => { if (activo && !cuadro && !document.hidden) { antes = performance.now(); cuadro = requestAnimationFrame(bucle); } };

  /* ---------- gestos ---------- */
  const tocada = (x, y) => { for (let i = bolas.length - 1; i >= 0; i--) if (Math.hypot(bolas[i].x - x, bolas[i].y - y) < bolas[i].r + 4) return bolas[i]; return null; };
  const enNieve = (x, y) => y > H - en(alto, x) - 4 && x < W;
  const libre = e => e.target instanceof Element && !e.target.closest(NO_TOCAR);
  // lo que la nieve tapa no se ve: ahí gana la nieve; arriba de ella ganan enlaces y botones
  const agarrable = e => activo && !(e.target instanceof Element && e.target.closest('dialog,iframe')) &&
    (enNieve(e.clientX, e.clientY) || (libre(e) && tocada(e.clientX, e.clientY)));
  let puntero = null;

  addEventListener('pointerdown', e => {
    bloquearClic = false;
    if (mano || e.button || !agarrable(e)) return;
    const x = e.clientX, y = e.clientY;
    let b = tocada(x, y);
    if (b) { const r = raizDe(b); separar(b); if (r !== b) { r.traje = null; r.edad = 0; } }
    else {
      if (bolas.length >= 45) { const v = bolas.find(p => !p.sobre && !p.arriba); if (v) bolas.splice(bolas.indexOf(v), 1); }
      b = { x, y, r: R0, vx: 0, vy: 0, giro: 0, t: 0, meneo: 0, edad: 0, quieta: false, sobre: null, arriba: null, traje: null };
      bolas.push(b); quitar(x, 26, 14); rociar(x, y, 8, 110);
    }
    b.quieta = b.tumbada = false; b.edad = 0; mano = b; puntero = e.pointerId; bloquearClic = true;
    muestras = [{ x, y, t: e.timeStamp }];
    document.documentElement.classList.add('nv-agarrando'); quitarPista(); despertar();
  }, true);

  addEventListener('pointermove', e => {
    if (!mano) { if (e.pointerType === 'mouse') document.documentElement.classList.toggle('nv-tomar', !!agarrable(e)); return; }
    if (e.pointerId !== puntero) return;
    const x = tope(e.clientX, 0, W), y = Math.min(e.clientY, H - 6), d = Math.hypot(x - mano.x, y - mano.y);
    if (y + mano.r > H - en(alto, x) && !mano.arriba) { // rodar por la nieve la hace crecer
      mano.r = Math.min(W < 760 ? 40 : RMAX, mano.r + d * .028); quitar(x, mano.r * 1.1, Math.min(8, d * .12)); if (Math.random() < .4) rociar(x, H - en(alto, x), 2, 90);
    }
    mano.giro += (x - mano.x) / mano.r; mano.x = x; mano.y = y; colocar(mano);
    muestras.push({ x, y, t: e.timeStamp }); while (muestras.length > 2 && e.timeStamp - muestras[0].t > 90) muestras.shift();
  }, true);

  const soltar = e => {
    if (!mano || e.pointerId !== puntero) return;
    const b = mano, a = muestras[0], z = muestras[muestras.length - 1], dt = Math.max(.016, (z.t - a.t) / 1000);
    mano = null; puntero = null; document.documentElement.classList.remove('nv-agarrando', 'nv-tomar');
    const parada = e.timeStamp - z.t > 90 || e.type === 'pointercancel'; // se detuvo antes de soltar
    const peso = 1.15 - b.r / 130; // las grandes vuelan menos
    b.vx = parada ? 0 : tope((z.x - a.x) / dt * peso, -2400, 2400); b.vy = parada ? 0 : tope((z.y - a.y) / dt * peso, -2100, 1600);
    b.y = Math.min(b.y, suelo(b));
    const fuerza = Math.hypot(b.vx, b.vy); b.lanzada = fuerza > 420;
    const p = fuerza < 320 && candidata(b);
    if (p) apilar(b, p);
    setTimeout(() => { bloquearClic = false; }, 60);
    despertar();
  };
  addEventListener('pointerup', soltar, true); addEventListener('pointercancel', soltar, true);
  addEventListener('click', e => { if (bloquearClic && e.detail) { e.preventDefault(); e.stopPropagation(); } bloquearClic = false; }, true);
  for (const ev of ['selectstart', 'dragstart']) addEventListener(ev, e => mano && e.preventDefault(), true);
  // en pantallas táctiles, tomar nieve no debe desplazar la página
  addEventListener('touchstart', e => { const t = e.touches[0]; if (e.touches.length === 1 && agarrable({ target: e.target, clientX: t.clientX, clientY: t.clientY })) e.preventDefault(); }, { passive: false, capture: true });

  /* ---------- aviso y encendido ---------- */
  const quitarPista = () => { clearTimeout(relojPista); pista.classList.remove('ver'); };
  const avisar = (txt, ms) => { quitarPista(); pista.textContent = txt; pista.classList.add('ver'); relojPista = setTimeout(quitarPista, ms); };
  const encender = si => {
    if (si === activo) return; activo = si;
    document.documentElement.classList.toggle('nv-jugando', si);
    if (!si) { cancelAnimationFrame(cuadro); cuadro = 0; mano = null; bolas = []; motas = []; tiros = []; rayos = []; porCaer = []; fase = null; oscuro = 0; quitarPista(); document.documentElement.classList.remove('nv-agarrando', 'nv-tomar'); return; }
    medir(); pintar(); despertar();
    const invitar = () => { // espera a que se vaya la pantalla de carga
      if (!activo || mano || bolas.length) return;
      const pre = document.querySelector('.pre');
      if (pre && pre.getClientRects().length && getComputedStyle(pre).visibility !== 'hidden') return void setTimeout(invitar, 500);
      avisar(W < 760 ? 'Toma nieve, lánzala o apila tres bolas' : 'Arrastra la nieve para hacer una bola. Lánzala, o apila tres y arma un muñeco.', 9000);
    };
    invitar();
  };
  let espera; addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { if (activo) { medir(); pintar(); despertar(); } }, 120); });
  addEventListener('mailo-casita-cierra', despertar);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(cuadro); cuadro = 0; } else despertar(); });
  window.MailoNieve = { encender, paso: dt => { paso(dt); pintar(); }, estado: () => ({ activo, fase, vivos: vivos().map(b => ({ x: b.x | 0, hp: b.vida.hp | 0, arma: b.vida.arma })), tiros: tiros.length, corriendo: !!cuadro, bolas: bolas.map(b => ({ x: b.x | 0, y: b.y | 0, r: +b.r.toFixed(1), quieta: b.quieta, piso: !b.sobre, muneco: !!b.traje })), motas: motas.length, W, H }) };
  dispatchEvent(new Event('mailo-nieve'));
})();

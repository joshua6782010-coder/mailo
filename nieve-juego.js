/* =========================================================
   Mailo · juego de nieve (parte del tema navideño; lo carga navidad.js)
   - Presiona la nieve del piso: se hace una bola. Arrástrala por la nieve: crece.
   - Suéltala con impulso: sale lanzada. Suéltala despacio: cae o se apila.
   - Tres bolas apiladas = muñeco de nieve.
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

  /* ---------- física ---------- */
  const mover = (b, dt) => {
    b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.giro += b.vx / b.r * dt;
    const v = Math.hypot(b.vx, b.vy);
    if ((b.x < b.r && b.vx < 0) || (b.x > W - b.r && b.vx > 0)) {
      b.x = tope(b.x, b.r, W - b.r);
      if (Math.abs(b.vx) > FUERTE) return romper(b);
      b.vx *= -.3;
    }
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
        b.y = suelo(b);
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
    c.lineCap = 'round'; c.strokeStyle = '#6B4A35'; c.lineWidth = Math.max(2, m.r * .1);
    for (const s of [-1, 1]) {
      const x = m.x + s * m.r * .85, y = m.y - m.r * .15, u = m.r, al = b.meneo * Math.sin(b.t * 14) * .4;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * u * .95, y - u * (.6 + al)); c.moveTo(x + s * u * .62, y - u * (.39 + al * .6)); c.lineTo(x + s * u * .68, y - u * (.78 + al)); c.stroke();
    }
    c.fillStyle = '#1A1E3C'; for (const d of [-.3, .05, .4]) punto(m.x, m.y + m.r * d + m.r * .15, Math.max(1.3, m.r * .08));
    c.fillStyle = T.bufanda; const by = k.y + r * .78;
    c.beginPath(); c.ellipse(k.x, by, r * .82, r * .24, 0, 0, 6.283); c.fill();
    c.beginPath(); c.roundRect(k.x + r * .25, by, r * .34, r * .95, r * .1); c.fill();
    c.fillStyle = '#1A1E3C'; punto(k.x - r * .32, k.y - r * .15, r * .1); punto(k.x + r * .32, k.y - r * .15, r * .1);
    c.strokeStyle = '#1A1E3C'; c.lineWidth = Math.max(1.2, r * .07); c.beginPath(); c.arc(k.x, k.y + r * .1, r * .42, .45, 2.69); c.stroke();
    c.fillStyle = '#FF8A3D'; c.beginPath(); c.moveTo(k.x, k.y - r * .04); c.lineTo(k.x + r * .75, k.y + r * .12); c.lineTo(k.x, k.y + r * .2); c.fill();
    const gy = k.y - r * .62; c.fillStyle = T.gorro;
    c.beginPath(); c.moveTo(k.x - r * .75, gy); c.quadraticCurveTo(k.x - r * .3, gy - r * 1.5, k.x + r * .85, gy - r * .75); c.quadraticCurveTo(k.x + r * .5, gy - r * .7, k.x + r * .75, gy); c.fill();
    c.fillStyle = '#fff'; punto(k.x + r * .88, gy - r * .7, r * .2); c.beginPath(); c.roundRect(k.x - r * .88, gy - r * .17, r * 1.76, r * .36, r * .18); c.fill();
  };
  const contorno = (d = 0) => {
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, H - alto[0] + d);
    for (let i = 1; i < alto.length; i++) { const x = i * PASO; c.quadraticCurveTo(x - PASO, H - alto[i - 1] + d, x - PASO / 2, H - (alto[i - 1] + alto[i]) / 2 + d); }
    c.lineTo(W, H); c.closePath();
  };
  const pintar = () => {
    c.clearRect(0, 0, W, H);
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
    for (const m of motas) { c.globalAlpha = Math.min(1, m.v * 1.6); c.fillStyle = m.color; punto(m.x, m.y, m.r); }
    c.globalAlpha = 1;
  };
  const enCalma = () => !mano && !motas.length && bolas.every(b => (b.sobre || (b.quieta && b.arriba)) && !b.meneo) && alto.every((h, i) => Math.abs(h - base[i]) < .6);
  const bucle = t => {
    paso(Math.min((t - antes) / 1000, .032)); antes = t; pintar();
    cuadro = activo && !document.hidden && !enCalma() ? requestAnimationFrame(bucle) : 0; // en reposo no gasta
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
    if (!si) { cancelAnimationFrame(cuadro); cuadro = 0; mano = null; bolas = []; motas = []; quitarPista(); document.documentElement.classList.remove('nv-agarrando', 'nv-tomar'); return; }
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(cuadro); cuadro = 0; } else despertar(); });
  window.MailoNieve = { encender, paso: dt => { paso(dt); pintar(); }, estado: () => ({ activo, corriendo: !!cuadro, bolas: bolas.map(b => ({ x: b.x | 0, y: b.y | 0, r: +b.r.toFixed(1), quieta: b.quieta, piso: !b.sobre, muneco: !!b.traje })), motas: motas.length, W, H }) };
  dispatchEvent(new Event('mailo-nieve'));
})();

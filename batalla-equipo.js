/* =========================================================
   Mailo · batalla de nieve en equipo (en línea)
   Solo para las cuentas de marketing registradas en Mailo: a nadie más le
   aparece el botón (y las reglas de Firestore tampoco lo dejan entrar). El juego de la portada
   para todo público sigue igual (nieve-juego.js).
   - presencia: cada 2 min se avisa "estoy en línea"
   - invitaciones y sala de 2 a 4 personas; el reparto es al azar (1:1, 2:1 o 2:2)
     o cada quien con su equipo; la sala también elige escenario y modo ruleta
   - batalla: batalla-sim.js calcula lo mismo en cada computadora; por la red
     solo viajan las jugadas (nube.js → juego)
   El escenario 3D está en batalla-3d.js.
   Combate por turnos de artillería: terreno que se rompe, viento, agua y armas
   ========================================================= */
import { Motor, TIPOS, ARMAS, MEJORA, TPS, ANCHO, ALTO, MURO, GRUESO, FUERZA, LIMITE, sortear, terreno, suelo, activa, lista, directa, VIDA, MAPAS, zona, RULETA, GIRO } from './batalla-sim.js?v=9';
import { TEMAS } from './batalla-temas.js?v=1';

const VERSION_NUBE = './nube.js?v=5', LATIDO = 120000, VIGENTE = 270000, SORTEO = 5500, CLAVE = 'mailo-equipo', CLAVE_SALA = 'mailo-sala';
const COLOR = ['#22D3EE', '#FF5C74', '#FFC83D', '#B98CFF'], CLAVE_JUEGO = 'mailo-juego', EQUIPO = ['Equipo Hielo', 'Equipo Fuego'];
const GORROS = ['#22D3EE', '#4F7BFF', '#FF5C74', '#FF9F43']; // cada persona, su color
import { ADMIN_UIDS } from './nube-config.js?v=2';
const esSanto = (u, n) => ADMIN_UIDS.includes(u) || /^(josu[eé]|joshua)/i.test(n || ''); // todas las armas y granada santa infinita
const calma = matchMedia('(prefers-reduced-motion: reduce)');
const guarda = (st, k, v) => { try { v === null ? st.removeItem(k) : st.setItem(k, v); } catch { } }, lee = (st, k) => { try { return st.getItem(k); } catch { return null; } };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const corto = n => String(n || 'Equipo').split(' ')[0];
const TAU = Math.PI * 2;

/* ================= DIBUJO (unidades del campo; y crece hacia arriba → negativo) ================= */
const bola = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const caja = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const regalo = (c, r, col, cinta) => { caja(c, -r, -r, r * 2, r * 2, r * .2, col); c.fillStyle = cinta; c.fillRect(-r * .2, -r, r * .4, r * 2); c.fillRect(-r, -r * .2, r * 2, r * .4); bola(c, -r * .35, -r * 1.15, r * .32, cinta); bola(c, r * .35, -r * 1.15, r * .32, cinta); };
const caramelo = (c, g = 6) => { for (const [col, d] of [['#fff', []], ['#E5324B', [7, 7]]]) { c.strokeStyle = col; c.lineWidth = g; c.lineCap = 'butt'; c.setLineDash(d); c.beginPath(); c.moveTo(-14, 16); c.lineTo(8, -8); c.arc(14, -14, 8.5, 2.36, 5.6); c.stroke(); } c.setLineDash([]); };
const estrella = (c, r, cols) => { for (let i = 0; i < 7; i++) { const a = i * TAU / 7; c.fillStyle = cols[i % cols.length]; c.beginPath(); c.moveTo(Math.cos(a - .42) * r * .5, Math.sin(a - .42) * r * .5); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + .42) * r * .5, Math.sin(a + .42) * r * .5); c.fill(); } bola(c, 0, 0, r * .56, '#FFC857'); };
const FIESTA = ['#FF5C74', '#22D3EE', '#C6FF3D', '#7B4DFF'];
const arma = (c, tipo) => { // apunta a +x, centrada en la mano
  if (tipo === 'bazuca') { caja(c, -26, -10, 56, 15, 6, '#7B4DFF'); caja(c, 26, -14, 11, 23, 4, '#4A2AA8'); caja(c, -30, -12, 8, 19, 3, '#4A2AA8'); caja(c, 2, -11, 5, 17, 1, '#FFC857'); }
  else if (tipo === 'esfera') { bola(c, 0, 2, 15, '#E5324B'); bola(c, -5, -3, 4.5, 'rgba(255,255,255,.7)'); caja(c, -5, -19, 10, 7, 2, '#FFC857'); }
  else if (tipo === 'baston') caramelo(c); else if (tipo === 'carambano') { c.fillStyle = '#A9E6FF'; c.beginPath(); c.moveTo(-22, -9); c.lineTo(30, 0); c.lineTo(-22, 9); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-22, -9); c.lineTo(30, 0); c.lineTo(-22, -2); c.fill(); }
  else if (tipo === 'pinata') estrella(c, 21, FIESTA);
  else if (tipo === 'trineo') { caja(c, -24, -6, 44, 13, 6, '#C81F38'); caja(c, -26, -17, 9, 20, 4, '#C81F38'); c.strokeStyle = '#FFC857'; c.lineWidth = 3; c.beginPath(); c.moveTo(-28, 14); c.lineTo(22, 14); c.quadraticCurveTo(32, 12, 29, 2); c.stroke(); c.save(); c.translate(-4, -13); regalo(c, 8, '#1F9D6B', '#fff'); c.translate(15, 1); regalo(c, 6, '#7B4DFF', '#FFC857'); c.restore(); }
  else if (tipo === 'rafaga') { caja(c, -26, -8, 38, 14, 5, '#1F9D6B'); for (const y of [-6, -1, 4]) caja(c, 10, y - 2, 24, 4, 2, '#0F5C3E'); caja(c, -8, -14, 14, 8, 3, '#fff'); }
  else if (tipo === 'chimenea') { caja(c, -15, -12, 30, 30, 2, '#B8453A'); c.fillStyle = '#7E2B25'; for (const [x, y] of [[-15, -4], [-2, -4], [-9, 4], [4, 4], [-15, 12], [-2, 12]]) c.fillRect(x, y, 11, 1.8); caja(c, -19, -20, 38, 9, 3, '#fff'); bola(c, 0, -24, 4, '#C6FF3D'); }
  else if (tipo === 'vela') { for (const x of [-9, 0, 9]) caja(c, x - 4, -9, 8, 25, 2, '#E5324B'); caja(c, -14, 0, 28, 5, 1, '#FFC857'); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(2, -16, 8, -17); c.stroke(); bola(c, 9, -18, 4.5, '#FF9F43'); bola(c, 9, -18, 2, '#fff'); }
  else if (tipo === 'bola') { bola(c, 0, 0, 20, '#fff'); bola(c, 4, 5, 13, '#DDE7FF'); bola(c, -7, -7, 4, '#C9D8FF'); bola(c, 8, 6, 3, '#A9BDF0'); caja(c, -14, 4, 12, 3, 1, '#8A5A3A'); }
  else if (tipo === 'reno') { c.strokeStyle = '#6B3F22'; c.lineWidth = 3.5; c.beginPath(); for (const x of [-13, -7, 5, 11]) { c.moveTo(x, 6); c.lineTo(x + 1, 19); } c.stroke(); caja(c, -17, -6, 32, 15, 7, '#A5673F'); caja(c, 8, -18, 15, 14, 6, '#A5673F'); c.lineWidth = 2.5; c.beginPath(); c.moveTo(12, -17); c.lineTo(8, -28); c.moveTo(10, -23); c.lineTo(4, -25); c.moveTo(17, -17); c.lineTo(20, -28); c.moveTo(19, -23); c.lineTo(25, -25); c.stroke(); bola(c, 23, -11, 4, '#FF3B52'); bola(c, 16, -13, 1.8, '#12152F'); caja(c, 5, -5, 6, 11, 2, '#1F9D6B'); }
  else if (tipo === 'santa') { bola(c, 0, 3, 16, '#FFC21F'); caja(c, -16, 0, 32, 5, 2, '#fff'); caja(c, -4, -17, 8, 6, 2, '#fff'); c.save(); c.translate(0, -23); estrella(c, 8, ['#FFF3B0', '#FFE29A']); c.restore(); }
  else if (tipo === 'napalm') { caja(c, -20, -8, 34, 16, 6, '#E5324B'); c.fillStyle = '#FF9F43'; c.beginPath(); c.moveTo(13, -8); c.lineTo(29, 0); c.lineTo(13, 8); c.fill(); caja(c, -25, -13, 8, 26, 2, '#FFC857'); }
  else if (tipo === 'estrella') { c.fillStyle = 'rgba(255,200,87,.35)'; c.beginPath(); c.moveTo(-6, -12); c.lineTo(-30, -26); c.lineTo(-12, 6); c.fill(); estrella(c, 18, ['#FFC857', '#FFE29A']); }
  else regalo(c, 17, '#1F9D6B', '#FFC857');
};
const proyectil = (c, tipo, hijo) => { if (hijo && tipo === 'napalm') return bola(c, 0, -6, 8, '#FF8A2B'), bola(c, 0, -3, 4.5, '#FFE29A'); if (hijo) return bola(c, 0, 0, 5, '#FFC857'), bola(c, 1, -1, 2, '#FF5C74'); if (tipo === 'rafaga') return bola(c, 0, 0, 5, '#fff'); if (tipo === 'bola' || tipo === 'reno' || tipo === 'vela') { c.scale(.85, .85); return arma(c, tipo); } if (tipo === 'estrella') c.scale(1.8, 1.8); c.scale(.55, .55); if (tipo === 'bazuca') { bola(c, 0, 0, 13, '#fff'); bola(c, -4, 4, 5, '#C9D8FF'); } else if (tipo === 'trineo') regalo(c, 13, '#E5324B', '#fff'); else { if (tipo === 'mega') c.scale(1.5, 1.5); arma(c, tipo); } };
const ojos = (c, x, y, sep = 9) => { bola(c, x, y, 2.7, '#12152F'); bola(c, x + sep, y, 2.7, '#12152F'); };
const gorro = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x - r * .5, y - r * 1.5, x - r * .75, y - r * 1.9); c.quadraticCurveTo(x + r * .9, y - r * 1.5, x + r, y); c.fill(); caja(c, x - r - 2, y - 3, r * 2 + 4, 8, 4, '#fff'); bola(c, x - r * .75, y - r * 1.9, 5, '#fff'); };
const figura = (c, tipo, col) => { // mira a +x, pies en 0
  if (tipo === 'muneco') { bola(c, 0, -23, 25, '#F3F6FF'); bola(c, 0, -56, 18, '#F3F6FF'); caja(c, -17, -45, 34, 8, 4, col); ojos(c, 3, -60); c.fillStyle = '#FF8A3D'; c.beginPath(); c.moveTo(10, -56); c.lineTo(28, -53); c.lineTo(10, -50); c.fill(); gorro(c, 0, -69, 14, col); bola(c, 4, -30, 2.4, '#12152F'); bola(c, 5, -20, 2.4, '#12152F'); }
  else if (tipo === 'pinguino') { c.fillStyle = '#2B3568'; c.beginPath(); c.ellipse(0, -30, 21, 30, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(6, -25, 14, 22, 0, 0, TAU); c.fill(); bola(c, 5, -46, 9, '#fff'); ojos(c, 4, -48, 8); c.fillStyle = '#FFB020'; c.beginPath(); c.moveTo(12, -45); c.lineTo(26, -41); c.lineTo(12, -38); c.fill(); caja(c, -10, -4, 13, 5, 2, '#FFB020'); caja(c, 5, -4, 13, 5, 2, '#FFB020'); gorro(c, 0, -56, 13, col); }
  else if (tipo === 'oso') { c.fillStyle = '#E3E9FA'; c.beginPath(); c.ellipse(0, -30, 33, 31, 0, 0, TAU); c.fill(); caja(c, -24, -10, 18, 11, 5, '#CBD4F0'); caja(c, 6, -10, 18, 11, 5, '#CBD4F0'); bola(c, -7, -76, 7, '#E3E9FA'); bola(c, 21, -76, 7, '#E3E9FA'); bola(c, 7, -65, 19, '#E3E9FA'); bola(c, 18, -60, 9, '#fff'); bola(c, 24, -63, 3.6, '#12152F'); ojos(c, 6, -69); caja(c, -12, -50, 36, 9, 4, col); caja(c, -12, -48, 9, 20, 4, col); }
  else { caja(c, -8, -14, 6, 14, 2, '#fff'); caja(c, 4, -14, 6, 14, 2, '#fff'); caja(c, -9, -4, 14, 6, 3, '#1F9D6B'); caja(c, 4, -4, 14, 6, 3, '#1F9D6B'); c.fillStyle = '#1F9D6B'; c.beginPath(); c.moveTo(-6, -42); c.lineTo(8, -42); c.lineTo(19, -10); c.lineTo(-17, -10); c.fill(); caja(c, -13, -25, 28, 5, 1, '#12152F'); c.fillStyle = '#F2B48C'; c.beginPath(); c.moveTo(-12, -55); c.lineTo(-27, -61); c.lineTo(-10, -47); c.fill(); bola(c, 1, -52, 14, '#F2B48C'); ojos(c, 4, -54, 8); gorro(c, 1, -62, 13, col); }
};
const icono = (pinta, esc, dx, dy) => { const v = el('canvas'); v.width = 128; v.height = 104; v.setAttribute('aria-hidden', 'true'); const c = v.getContext('2d'); c.translate(dx, dy); c.scale(esc, esc); pinta(c); return v; };

/* ================= MÓDULO ================= */
export const montar = boton => {
  const globo = boton.querySelector('b');
  let J = null, N = null, latido = 0, gente = [], sala = null, idSala = null, bajas = [], invitadas = new Set(), partida = null, sinPermiso = false, bajaLinea = null, bajaInv = null, invitacion = null;

  const dlg = el('dialog', 'be-dlg'); dlg.setAttribute('aria-label', 'Batalla de nieve en equipo');
  dlg.innerHTML = `
    <button class="be-btn be-salir" type="button">Salir</button>
    <section class="be-vista" data-v="aviso"><h2></h2><p></p><div class="be-pie"></div></section>
    <section class="be-vista" data-v="sala" hidden>
      <h2>Batalla de nieve en equipo</h2>
      <p>Invita a quien esté en línea, elijan cómo jugar y empiecen. Cualquiera en la sala puede cambiar las opciones.</p>
      <div class="be-cols"><div class="be-caja"><h3>En línea ahora</h3><ul data-l="linea"></ul></div><div class="be-caja"><h3>En tu sala</h3><ul data-l="sala"></ul></div></div>
      <div class="be-caja be-opc"><div class="be-modos"><div role="group" aria-label="Equipos"><h3>Equipos</h3><div class="be-seg"><button type="button" data-o="solos" data-val="">Al azar</button><button type="button" data-o="solos" data-val="1">Cada quien el suyo</button></div><small data-l="nEq"></small></div><div role="group" aria-label="Armas"><h3>Armas</h3><div class="be-seg"><button type="button" data-o="ruleta" data-val="">Normal</button><button type="button" data-o="ruleta" data-val="1">Ruleta</button></div><small data-l="nAr"></small></div></div><h3>Escenario</h3><div class="be-mapas" role="group" aria-label="Escenario"></div></div>
      <div class="be-pie be-fija"><button class="be-btn pri" type="button" data-a="empezar" disabled>Sortear equipos y empezar</button></div>
      <p data-l="nota" role="status"></p>
    </section>
    <section class="be-vista" data-v="sorteo" hidden><h2>Sorteando equipos…</h2><p></p><div class="be-sorteo"></div></section>
    <section class="be-campo" data-v="campo" hidden>
      <header class="be-marc"><div></div><span><output></output><small class="be-viento"></small></span><div></div></header>
      <div class="be-lienzo"><canvas tabindex="0" aria-label="Campo de batalla. A y D para caminar, W para saltar, flechas arriba y abajo para apuntar, espacio para cargar y disparar"></canvas><p class="be-av" role="status"></p><button class="be-btn be-son" type="button"></button></div>
      <footer class="be-panel">
        <div class="be-copos"><b>0</b><small>copos</small></div>
        <div data-l="prep"><h4 data-l="quedan"></h4><div class="be-fila" data-l="tipos"></div></div>
        <div data-l="lucha"><div class="be-fila be-armas" data-l="armas"></div><p class="be-esp" data-l="espera"></p></div>
        <div class="be-mover" data-l="mover"><button class="be-btn" type="button" data-m="-1" aria-label="Caminar a la izquierda">◀</button><button class="be-btn" type="button" data-m="salta">Saltar</button><button class="be-btn" type="button" data-m="1" aria-label="Caminar a la derecha">▶</button><button class="be-btn" type="button" data-a="todo">Ver todo</button><button class="be-btn" type="button" data-a="pasar">Pasar</button><button class="be-btn pri" type="button" data-a="mejorar"></button></div>
      </footer>
    </section>
    <section class="be-vista" data-v="fin" hidden><h2></h2><p></p><table class="be-tabla"><thead><tr><th>Jugador</th><th>Equipo</th><th>Derribadas</th></tr></thead><tbody></tbody></table><div class="be-pie"><button class="be-btn pri" type="button" data-a="revancha">Revancha con nuevo sorteo</button><button class="be-btn" type="button" data-a="sala">Volver a la sala</button></div></section>`;
  document.body.append(dlg);
  const $ = q => dlg.querySelector(q), V = v => $(`[data-v="${v}"]`), L = l => $(`[data-l="${l}"]`);
  let vista = 'aviso';
  const ver = v => { vista = v; for (const s of dlg.querySelectorAll('[data-v]')) s.hidden = s.dataset.v !== v; };
  const abrir = () => { if (dlg.open) return; dlg.showModal(); document.documentElement.classList.add('cs-abierta'); };
  const cerrar = () => { if (dlg.open) dlg.close(); };
  dlg.addEventListener('close', () => { document.documentElement.classList.remove('cs-abierta'); dispatchEvent(new Event('mailo-casita-cierra')); bajaLinea?.(); bajaLinea = null; });
  dlg.addEventListener('cancel', e => { e.preventDefault(); if (vista !== 'campo' && vista !== 'sorteo') salir(); }); // Esc no saca a nadie a media batalla
  const aviso = (titulo, texto, ...botones) => { const s = V('aviso'); s.querySelector('h2').textContent = titulo; s.querySelector('p').textContent = texto; s.querySelector('.be-pie').replaceChildren(...botones); ver('aviso'); };

  /* ---------- presencia ---------- */
  const vigente = g => J.ahora() - g.visto < VIGENTE;
  const contar = () => { const n = J && J.yo() ? gente.filter(g => g.uid !== J.yo().uid && vigente(g)).length : 0; globo.hidden = !n; globo.textContent = n; boton.setAttribute('aria-label', n ? `Jugar en equipo, ${n} en línea` : 'Jugar en equipo'); };
  const latir = async () => { if (!J?.yo()) return; try { await J.latir(idSala || ''); if (!bajaLinea) gente = await J.enLinea(); sinPermiso = false; } catch (e) { if (e.code === 'permission-denied') sinPermiso = true; } contar(); };
  const oirLinea = () => { bajaLinea ??= J.oirEnLinea(g => { gente = g; contar(); if (vista === 'sala') pintarSala(); }); };
  const conectar = () => {
    clearInterval(latido); bajaInv?.(); bajaInv = null; const y = J.yo(); boton.classList.toggle('mkt', !!y); guarda(localStorage, CLAVE, y ? '1' : null); if (!y) { contar(); return; }
    latir(); latido = setInterval(latir, LATIDO);
    bajaInv = J.oirInvitacion(i => { invitacion = i && i.sala !== idSala && J.ahora() - i.ts < 300000 ? i : null; pintarInvitacion(); });
    const previa = lee(sessionStorage, CLAVE_SALA); if (previa && !idSala) volver(previa); // recargó la página a media batalla
  };
  const cargar = async () => {
    if (J) return J; const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('jugador');
    if (local) N = (await import('./batalla-local.js')).crear(local); // solo para probar en esta computadora
    else { if (!window.MailoNube) await import(VERSION_NUBE); N = window.MailoNube; }
    if (!N.configurada) throw new Error('sin nube'); J = N.juego; let previo; N.alCambiarSesion(() => { const u = J.yo()?.uid; if (u !== previo) { previo = u; conectar(); if (dlg.open && vista === 'aviso') entrarASala(); } }); return J;
  };
  // quien nunca ha entrado con cuenta no descarga nada de Firebase
  if (lee(localStorage, CLAVE) || document.getElementById('pr-entrar') || new URLSearchParams(location.search).get('jugador')) { if (window.MailoNube || !document.getElementById('pr-entrar') || new URLSearchParams(location.search).get('jugador')) cargar().catch(() => { }); else addEventListener('nube-lista', () => cargar().catch(() => { }), { once: true }); }
  addEventListener('pagehide', () => { if (J?.yo()) J.irse().catch(() => { }); });

  /* ---------- invitación recibida ---------- */
  const tira = el('div', 'be-invita'); tira.hidden = true; tira.setAttribute('role', 'alert'); const tiraT = el('span'), tiraSi = el('button', 'be-btn pri', 'Unirme'), tiraNo = el('button', 'be-btn', 'Ahora no'); tiraSi.type = tiraNo.type = 'button'; tira.append(tiraT, tiraSi, tiraNo); document.body.append(tira);
  const pintarInvitacion = () => { const si = !!invitacion && !(partida && !partida.cerrada); tira.hidden = !si; if (!si) return; (dlg.open ? dlg : document.body).append(tira); tiraT.textContent = `${corto(invitacion.nombre)} te invita a una batalla de nieve`; };
  tiraNo.onclick = () => { invitacion = null; pintarInvitacion(); J.quitarInvitacion().catch(() => { }); };
  tiraSi.onclick = async () => { const i = invitacion; invitacion = null; pintarInvitacion(); J.quitarInvitacion().catch(() => { }); abrir(); await soltar(); try { await J.entrar(i.sala); oirSala(i.sala); oirLinea(); ver('sala'); pintarSala(); } catch { aviso('Esa sala ya no está disponible', 'Puede que se haya llenado o que ya la hayan cerrado.', irASala()); } };
  const irASala = () => { const b = el('button', 'be-btn pri', 'Ir a la sala'); b.type = 'button'; b.onclick = entrarASala; return b; };

  /* ---------- sala ---------- */
  const fila = (n, nota, color, ...fin) => { const li = el('li'), i = el('i', 'be-ini', n[0]?.toUpperCase()), s = el('span', '', n); i.style.setProperty('--c', color); if (nota) s.append(el('small', '', nota)); li.append(i, s, ...fin); return li; };
  const pintarSala = () => {
    const y = J.yo(); if (!y) return; const dentro = sala?.dentro?.length ? sala.dentro : [y.uid], otros = gente.filter(g => g.uid !== y.uid && !dentro.includes(g.uid) && vigente(g)).sort((a, b) => a.nombre.localeCompare(b.nombre));
    L('linea').replaceChildren(...otros.map(g => { const b = el('button', 'be-btn', invitadas.has(g.uid) ? 'Invitar otra vez' : 'Invitar'); b.type = 'button'; b.disabled = dentro.length > 3; b.onclick = () => invitar(g, b); return fila(g.nombre, invitadas.has(g.uid) ? 'Invitación enviada' : g.sala ? 'En otra sala' : 'Disponible', '#2A3270', b); }));
    if (!otros.length) L('linea').append(el('li', 'libre', 'Nadie más por ahora. Aparecen aquí cuando abren Mailo con su cuenta.'));
    L('sala').replaceChildren(...dentro.map((u, i) => fila(u === y.uid ? y.nombre : sala?.nombres?.[u] || 'Equipo', u === y.uid ? 'Tú' : 'Dentro', GORROS[i])), ...Array.from({ length: 4 - dentro.length }, () => { const li = el('li', 'libre'); li.append(el('i', 'be-ini', '+'), el('span', '', 'Lugar libre')); return li; }));
    const n = dentro.length, e = $('[data-a="empezar"]'); e.disabled = n < 2; pintarOpciones(n); e.textContent = n < 2 ? 'Falta al menos una persona' : opc().solos && n > 2 ? `Empezar: ${n} equipos, todos contra todos` : `Sortear equipos y empezar ${['1 contra 1', '2 contra 1', '2 contra 2'][n - 2]}`;
  };
  /* opciones de la partida: viven en la sala, así todos ven lo mismo */
  let opcMia = { mapa: -1, ruleta: false, solos: false }; try { opcMia = { ...opcMia, ...JSON.parse(lee(localStorage, CLAVE_JUEGO) || '{}') }; } catch { }
  const opc = () => ({ ...opcMia, ...sala?.opciones }), cambiar = (k, v) => { opcMia = { ...opc(), [k]: v }; guarda(localStorage, CLAVE_JUEGO, JSON.stringify(opcMia)); if (sala) sala.opciones = opcMia; if (idSala) J.opciones(idSala, opcMia).catch(fallo); pintarSala(); };
  dlg.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => cambiar(b.dataset.o, !!b.dataset.val); });
  const fichas = [{ nombre: 'Sorpresa', nota: 'Uno distinto cada vez' }, ...MAPAS].map((m, i) => { const b = el('button', 'be-mapa'), f = el('i'); b.type = 'button'; if (i) { const c = TEMAS[i - 1].cielo; f.style.background = `url(assets/mapas/${i - 1}.jpg?v=1) center/cover, linear-gradient(${c.join()})`; } else f.textContent = '?'; b.append(f, el('span', '', m.nombre), el('small', '', m.nota)); b.onclick = () => cambiar('mapa', i - 1); $('.be-mapas').append(b); return b; });
  const pintarOpciones = n => {
    const o = opc(); dlg.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', !!o[b.dataset.o] === !!b.dataset.val)); fichas.forEach((b, i) => b.setAttribute('aria-pressed', o.mapa === i - 1));
    L('nEq').textContent = n < 3 ? 'Con 2 personas siempre es 1 contra 1. Las opciones cuentan desde 3.' : o.solos ? `${n} equipos, todos contra todos. Quien queda en medio tiene figuras más resistentes.` : n === 3 ? '2 contra 1' : '2 contra 2';
    L('nAr').textContent = o.ruleta ? `En cada turno la ruleta elige tu arma. Con ${GIRO} copos giras otra vez.` : 'Crea y mejora tus armas con copos.';
  };
  const nota = t => { L('nota').textContent = t; };
  const fallo = e => nota(e?.code === 'permission-denied' ? 'La base de datos todavía no permite el juego en equipo. Falta publicar sus reglas.' : e?.code === 'resource-exhausted' ? 'Se acabó el uso gratuito de hoy en la base de datos. Mañana se puede jugar otra vez.' : 'No se pudo conectar. Revisa tu internet e inténtalo otra vez.');
  const invitar = async (g, b) => { b.disabled = true; try { if (!idSala) { const id = await J.crearSala(); await J.opciones(id, opcMia); oirSala(id); } await J.invitar(g.uid, idSala); invitadas.add(g.uid); nota(''); } catch (e) { fallo(e); } pintarSala(); };
  const oirSala = id => {
    bajas.forEach(f => f()); idSala = id; guarda(sessionStorage, CLAVE_SALA, id); let primera = true;
    bajas = [J.oirSala(id, s => {
      if (!s) { if (primera) guarda(sessionStorage, CLAVE_SALA, null); sala = null; if (!partida) { idSala = null; if (vista === 'sala') pintarSala(); } return; }
      primera = false; sala = s;
      if (s.estado === 'jugando' && s.inicio && (partida?.ronda !== s.ronda || partida.semilla !== s.semilla)) // si dos piden revancha a la vez, vale el último sorteo
        empezar(s); else if (vista === 'sala') pintarSala(); else if (vista === 'fin') pintarFin();
    })];
  };
  const soltar = async () => { // salir de la sala; la última persona la borra
    const id = idSala, s = sala, y = J?.yo(); bajas.forEach(f => f()); bajas = []; idSala = sala = null; invitadas.clear(); guarda(sessionStorage, CLAVE_SALA, null); terminar();
    if (id && y) try { if (s && s.dentro.every(u => u === y.uid)) await J.borrarSala(id); else await J.dejar(id); } catch { }
  };
  const salir = () => { cerrar(); soltar(); };
  const volver = async id => { try { await J.entrar(id); oirSala(id); } catch { guarda(sessionStorage, CLAVE_SALA, null); } };
  const entrarASala = async () => {
    const y = J.yo();
    if (!y) {
      const dentro = N.info().usuario, a = el('a', 'be-btn pri', 'Entrar con mi cuenta'); a.href = 'parrilla.html'; const enP = document.getElementById('pr-entrar'); if (enP) a.onclick = e => { e.preventDefault(); cerrar(); enP.click(); };
      return dentro ? aviso('Tu cuenta aún no está en el equipo', 'Pide a administración que agregue tu correo en Parrilla → Equipo y vuelve a intentarlo.') : aviso('Este modo es para el equipo', 'Entra con tu cuenta en Parrilla y regresa a este botón. Para jugar sin cuenta, la nieve de la portada sigue abierta para cualquiera.', a);
    }
    ver('sala'); nota(''); pintarSala(); oirLinea(); await latir(); if (sinPermiso) fallo({ code: 'permission-denied' }); if (vista === 'sala') pintarSala();
  };
  boton.onclick = async () => { abrir(); aviso('Conectando…', ''); try { await cargar(); if (partida && !partida.cerrada) return ver('campo'); await new Promise(r => setTimeout(r, N.info().usuario ? 0 : 900)); if (vista === 'aviso') await entrarASala(); } catch { aviso('No se pudo conectar', 'Revisa tu internet y vuelve a intentarlo.'); } };
  $('.be-salir').onclick = salir;
  const arrancar = async b => { b.disabled = true; try { const vivos = sala.dentro.filter(u => u === J.yo().uid || gente.some(g => g.uid === u && vigente(g))), q = vivos.length > 1 ? vivos : sala.dentro; if (q.length < 2) throw 0; const o = opc(), otros = MAPAS.map((m, i) => i).filter(i => i !== sala.juego?.mapa); await J.iniciar(idSala, { ronda: (sala.ronda || 0) + 1, semilla: Math.floor(Math.random() * 2 ** 31), equipos: sortear(q, o.solos && q.length > 2), juego: { mapa: o.mapa < 0 ? otros[Math.floor(Math.random() * otros.length)] : o.mapa, ruleta: !!o.ruleta } }); } catch (e) { b.disabled = false; ver('sala'); pintarSala(); fallo(e); } };
  $('[data-a="empezar"]').onclick = e => arrancar(e.currentTarget);
  $('[data-a="revancha"]').onclick = e => arrancar(e.currentTarget);
  $('[data-a="sala"]').onclick = () => { terminar(); ver('sala'); pintarSala(); oirLinea(); };

  /* ================= BATALLA ================= */
  const lienzo = $('.be-lienzo canvas'), cx = lienzo.getContext('2d'), av = $('.be-av'), marcL = dlg.querySelectorAll('.be-marc>div'), reloj = $('.be-marc output'), vientoE = $('.be-viento');
  let W = 0, H = 0, cuadro = 0, efectos = [], letras = [], temblor = 0, marc = [], avT = 0, antes = 0, tierra = null;
  const cam = { x: MURO, y: 330, z: .6 }, copos = Array.from({ length: 80 }, () => [Math.random(), Math.random(), .8 + Math.random() * 1.8]);
  const estrellas = Array.from({ length: 80 }, () => [Math.random(), Math.random() * .7, .6 + Math.random() * 1.5, Math.random()]);
  const medir = () => { const c = lienzo.parentElement, r = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; if (!W) return; lienzo.width = W * r; lienzo.height = H * r; cx.setTransform(r, 0, 0, r, 0, 0); tres?.medir(W, H); };
  new ResizeObserver(medir).observe(lienzo.parentElement);
  const decir = (t, s = 3) => { av.textContent = t; av.hidden = !t; avT = performance.now() + s * 1000; };
  const PX = x => (x - cam.x) * cam.z + W / 2, PY = y => H / 2 - (y - cam.y) * cam.z, MX = px => (px - W / 2) / cam.z + cam.x, MY = py => cam.y - (py - H / 2) / cam.z;
  /* escenario 3D (batalla-3d.js); si el equipo no puede con WebGL, queda el dibujo plano */
  let tres = null, pide3 = null; const P = (x, y) => tres ? tres.proyectar(x, y) : [PX(x), PY(y)], Q = (px, py) => tres ? tres.plano(px, py) : [MX(px), MY(py)];
  const cargar3 = () => pide3 ??= import('./batalla-3d.js?v=7').then(m => { tres = m.crear(lienzo.parentElement); medir(); iconos3(); }).catch(e => console.warn('Batalla en 3D:', e));
  const iconos3 = () => { if (!tres) return; botonesArma.forEach(({ b, k }) => tres.icono(b.querySelector('canvas'), 'arma', k)); if (partida) botonesTipo.forEach(b => tres.icono(b.querySelector('canvas'), 'figura', b.dataset.k, partida.color[partida.yo] || COLOR[0])); };
  const yoEn = () => partida.motor.s.jug.find(j => j.u === partida.yo), miTurno = () => { const s = partida.motor.s; return !!s.act && !s.fin && s.jug[s.act.j].u === partida.yo; }, girando = () => partida.giro && performance.now() - partida.giro.t0 < (calma.matches ? 0 : 2600), puedoTirar = () => miTurno() && partida.motor.s.fase === 'turno' && !!activa(partida.motor.s) && !girando();
  const nomEq = q => { const p = partida; return p.solos ? `Equipo de ${corto(p.nombres[p.uids.find(u => p.equipos[u] === q)])}` : EQUIPO[q]; }, lugar = e => { const n = partida.lados; return [ANCHO * e / n, ANCHO * (e + 1) / n]; };
  const nombre = i => corto(partida.nombres[partida.motor.s.jug[i].u]);

  /* ---------- controles ---------- */
  const botonesTipo = Object.entries(TIPOS).map(([k, t]) => { const b = el('button', 'be-op'); b.type = 'button'; b.dataset.k = k; b.append(el('span', '', t.nombre), el('small', '', t.nota)); L('tipos').append(b); b.onclick = () => { if (partida.tipo === k) return crear(k); partida.tipo = k; panel(true); decir('Toca tu zona del campo para colocarla'); }; return b; });
  const botonesArma = Object.entries(ARMAS).map(([k, a]) => { const b = el('button', 'be-op'); b.type = 'button'; b.title = `${a.nombre}: ${a.nota.toLowerCase()}`; b.append(icono(c => arma(c, k), 1.7, 62, 54), el('span', '', a.nombre), el('small')); L('armas').append(b); b.onclick = () => { const j = yoEn(); if (!j) return; const rul = partida.motor.s.ruleta; if (!rul && !j.armas[k]) { mandar({ k: 'arma', arma: k }); decir(`${a.nombre}: ${a.nota.toLowerCase()}`); } partida.arma = k; panel(true); if (a.cielo) partida.todo = true; if (rul || j.armas[k]) decir(a.mueve ? 'Toca el lugar a donde quieres ir. Después todavía puedes disparar' : a.cielo ? 'Toca el punto donde caerá' : a.deja ? 'Toca para dejarla a tus pies y aléjate: truena a los 6 segundos' : a.corre ? 'Toca hacia el lado al que debe correr: embiste durante 6 segundos y al final truena' : a.cerca ? 'Acércate a un rival y toca hacia él' : a.recto ? 'Toca hacia donde quieras disparar' : `${a.nota}. Mantén presionado para cargar y suelta`); }; return { b, k }; });
  const mejorar = $('[data-a="mejorar"]'); mejorar.onclick = () => mandar(partida.motor.s.ruleta ? { k: 'gira' } : { k: 'mejora', arma: partida.arma });
  $('[data-a="todo"]').onclick = () => { partida.todo = !partida.todo; panel(true); }; $('[data-a="pasar"]').onclick = () => { if (puedoTirar()) mandar({ k: 'pasa' }); };
  let huella = '';
  const panel = forzar => {
    const s = partida.motor.s, j = yoEn(), prep = s.fase === 'prepara'; $('.be-panel').hidden = !j; if (!j) return; const n = j.armas[partida.arma], tiro = puedoTirar(), h = [prep, j.copos, j.quedan, partida.tipo, partida.arma, tiro, miTurno(), partida.todo, j.turnos, s.act?.giros, s.act?.arma, !!girando(), Object.values(j.armas)].join(); if (!forzar && h === huella) return; huella = h;
    $('.be-copos b').textContent = j.copos; $('.be-copos small').textContent = j.copos === 1 ? 'copo' : 'copos'; L('prep').hidden = !prep; L('lucha').hidden = L('mover').hidden = prep;
    L('quedan').textContent = j.quedan ? `Coloca tus figuras: te quedan ${j.quedan} de 7` : 'Listo, ya colocaste tus 7 figuras'; botonesTipo.forEach(b => { b.disabled = !j.quedan; b.setAttribute('aria-pressed', partida.tipo === b.dataset.k); });
    botonesArma.forEach(({ b, k }) => { const A = ARMAS[k], v = j.armas[k], espera = (j.usos[k] || 0) - j.turnos + (miTurno() ? 0 : 0); b.setAttribute('aria-pressed', partida.arma === k); b.classList.toggle('falta', !v); b.disabled = !v && j.copos < A.costo; b.lastChild.textContent = j.santo && k === 'santa' ? 'Infinita' : !v ? `${A.costo} copos` : espera > 0 ? espera === 1 ? 'En 1 turno' : `En ${espera} turnos` : `Nivel ${v}`; });
    mejorar.disabled = !n || n > 2 || j.copos < MEJORA[n]; mejorar.textContent = !n ? 'Primero crea esta arma' : n > 2 ? 'Nivel máximo' : `Mejorar a nivel ${n + 1}: ${MEJORA[n]} copos`;
    L('armas').classList.toggle('rul', s.ruleta); if (s.ruleta) { // solo se ve el arma que tocó (y la granada infinita)
      botonesArma.forEach(({ b, k }) => { const toco = miTurno() && !girando() && s.act.arma === k, inf = j.santo && k === 'santa'; b.hidden = !toco && !inf; b.disabled = !miTurno(); b.classList.remove('falta'); b.lastChild.textContent = toco ? `Nivel ${s.act.nivel}` : 'Infinita'; });
      L('espera').textContent = !miTurno() ? 'La ruleta elegirá tu arma en tu turno' : girando() ? 'Girando…' : ''; mejorar.disabled = !tiro || j.copos < GIRO; mejorar.textContent = `Girar otra vez: ${GIRO} copos`; } else { L('espera').textContent = ''; botonesArma.forEach(({ b }) => { b.hidden = false; }); }
    L('mover').querySelectorAll('[data-m]').forEach(b => { b.disabled = !miTurno(); }); $('[data-a="pasar"]').disabled = !tiro; $('[data-a="todo"]').textContent = partida.todo ? 'Acercar' : 'Ver todo';
  };
  const ahoraT = () => Math.floor((J.ahora() - partida.t0) / 1000 * TPS);
  const mandar = e => { const p = partida; if (!p?.mio || p.motor.s.fin) return; const j = { ...e, de: p.yo, n: p.n = Math.max(p.n + 1, Math.floor(J.ahora() - p.t0) + 1e6), t: Math.max(1, p.motor.s.t + 1, miTurno() || p.motor.s.fase === 'prepara' ? 1 : ahoraT() + 1) }; p.motor.agregar(j); J.jugar(idSala, p.ronda, j).catch(() => decir('Tu última jugada no salió. Revisa tu conexión.')); };
  const crear = (tipo, x) => { const j = yoEn(); if (!j?.quedan || partida.motor.s.fase !== 'prepara') return; if (x === undefined) { const [a, b] = zona(partida.lados, j.eq); x = a + 20 + ((7 - j.quedan) * 263) % 640 / 640 * (b - a - 40); } mandar({ k: 'crear', tipo, x: Math.round(x) }); };
  const andar = d => { const p = partida; if (!p || p.anda === d) return; if (d && !miTurno()) return; p.anda = d; p.todo = false; mandar({ k: 'anda', x: d }); }, saltar = () => { if (miTurno()) mandar({ k: 'salta' }); };
  L('mover').querySelectorAll('[data-m]').forEach(b => { const m = b.dataset.m; if (m === 'salta') { b.onclick = saltar; return; } b.onpointerdown = e => { b.setPointerCapture(e.pointerId); andar(+m); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => andar(0); });

  /* puntería: apunta con el puntero, mantén presionado para cargar y suelta */
  const apuntar = (px, py) => { const f = activa(partida.motor.s); if (!f) return; const [mx, my] = Q(px, py), a = mx - f.x, b = my - f.y - 18, d = Math.hypot(a, b) || 1; partida.mira = [a / d, b / d]; };
  const cargaDe = () => partida.carga ? Math.min(1, (performance.now() - partida.carga) / 1500) : 0;
  const empezarCarga = () => { const p = partida; if (!puedoTirar()) return; const j = yoEn(); if (!lista(p.motor.s, j, p.arma)) return decir(j.armas[p.arma] ? 'Esa arma todavía se está recargando. Elige otra.' : 'Primero crea esa arma con tus copos.'); andar(0); p.carga = performance.now(); const A = ARMAS[p.arma]; if (directa(A)) soltarTiro(); };
  const soltarTiro = () => { const p = partida, q = cargaDe(); if (!p?.carga) return; p.carga = 0; if (!puedoTirar()) return; const A = ARMAS[p.arma], directo = directa(A); if (!directo && q < .07) return decir('Mantén presionado para cargar fuerza y suelta para disparar'); const v = directo ? 10 : Math.max(3, q * FUERZA); mandar(A.cielo ? { k: 'fuego', arma: p.arma, x: Math.round(p.blanco ?? MURO), y: 0 } : { k: 'fuego', arma: p.arma, x: Math.round(p.mira[0] * v * 100), y: Math.round(p.mira[1] * v * 100) }); if (A.mueve) p.arma = 'bazuca'; p.todo = false; };
  let arrastre = null, orbita = null;
  lienzo.addEventListener('contextmenu', e => { e.preventDefault(); if (partida) partida.carga = 0; });
  lienzo.addEventListener('pointerdown', e => {
    const p = partida; if (p && e.button === 2 && tres) { orbita = [e.clientX, e.clientY]; lienzo.setPointerCapture?.(e.pointerId); return; } if (!p || e.button) return; lienzo.setPointerCapture?.(e.pointerId); const r = lienzo.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, [x, y] = Q(px, py), s = p.motor.s;
    if (s.fase === 'prepara') { if (!p.mio || !p.tipo) return; const [a, b] = lugar(p.mio.eq); if (x < a || x > b) return decir('Esa zona es de otro equipo. Coloca tus figuras en la tuya.'); return crear(p.tipo, x); }
    if (!puedoTirar()) { arrastre = [px, py, cam.x, cam.y]; return; }
    const m = Math.max(26, 24 / cam.z), o = s.figs.find(f => s.jug[f.j].u === p.yo && f.id !== s.act.f && Math.hypot(f.x - x, f.y + 18 - y) < m); if (o && !s.act.movio) { mandar({ k: 'elige', id: o.id }); return decir('Cambiaste de figura'); }
    p.blanco = x; apuntar(px, py); empezarCarga();
  });
  lienzo.addEventListener('pointermove', e => { const p = partida; if (!p) return; if (orbita) { tres.girar((orbita[0] - e.clientX) * .005, (e.clientY - orbita[1]) * .004); orbita = [e.clientX, e.clientY]; return; } const r = lienzo.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; if (arrastre) { p.libre = performance.now() + 2500; cam.x = arrastre[2] - (px - arrastre[0]) / cam.z; cam.y = arrastre[3] + (py - arrastre[1]) / cam.z; return; } if (puedoTirar()) { p.blanco = Q(px, py)[0]; apuntar(px, py); } });
  for (const t of ['pointerup', 'pointercancel']) lienzo.addEventListener(t, () => { if (orbita) { orbita = null; return; } arrastre = null; if (partida?.carga) soltarTiro(); });
  dlg.addEventListener('keydown', e => {
    if (vista !== 'campo' || !partida || partida.motor.s.fase === 'prepara' || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), p = partida, enBoton = e.target.closest?.('button');
    if (k === 'a' || k === 'arrowleft') andar(-1); else if (k === 'd' || k === 'arrowright') andar(1); else if (k === 'w' || k === 'enter' && !enBoton) { if (!e.repeat) saltar(); }
    else if (k === 'arrowup' || k === 'arrowdown') { const g = (k === 'arrowup' ? .05 : -.05) * (p.mira[0] < 0 ? -1 : 1), [a, b] = p.mira; p.mira = [a * Math.cos(g) - b * Math.sin(g), a * Math.sin(g) + b * Math.cos(g)]; }
    else if (k === ' ' && !enBoton) { if (!e.repeat) { const f = activa(p.motor.s); p.blanco ??= f?.x; empezarCarga(); } } else if (+k >= 1 && +k <= 9) botonesArma[k - 1].b.hidden || botonesArma[k - 1].b.click(); else if (k === 'q' || k === 'e') { const mias = botonesArma.filter(o => p.motor.s.ruleta ? !o.b.hidden : yoEn()?.armas[o.k]), i = mias.findIndex(o => o.k === p.arma), o = mias[(i + (k === 'e' ? 1 : mias.length - 1)) % mias.length]; o?.b.click(); o?.b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else return; e.preventDefault();
  });
  dlg.addEventListener('keyup', e => { if (!partida) return; const k = e.key.toLowerCase(); if ((['a', 'arrowleft'].includes(k) && partida.anda < 0) || (['d', 'arrowright'].includes(k) && partida.anda > 0)) andar(0); else if (k === ' ' && partida.carga) soltarTiro(); });
  addEventListener('blur', () => { if (partida?.anda) andar(0); });

  const empezar = s => {
    terminar(); abrir(); invitacion = null; pintarInvitacion(); const y = J.yo().uid, uids = Object.keys(s.equipos).sort(), eq = s.equipos[y];
    const J2 = s.juego || {}, lados = Math.max(2, ...uids.map(u => s.equipos[u] + 1)), solos = uids.length > 2 && lados === uids.length, dir = (eq + .5) / lados > .5 ? -.7 : .7;
    partida = { ronda: s.ronda, semilla: s.semilla, yo: y, nombres: { ...s.nombres }, equipos: s.equipos, lados, solos, mapa: J2.mapa || 0, t0: s.inicio + SORTEO, motor: new Motor(s.semilla, s.equipos, uids.filter(u => esSanto(u, s.nombres[u])), J2), mio: y in s.equipos ? { eq } : null, tipo: 'muneco', arma: 'bazuca', mira: [dir || .7, .7], anda: 0, carga: 0, todo: false, libre: 0, n: 0, uids, color: Object.fromEntries(uids.map((u, i) => [u, solos ? COLOR[s.equipos[u]] : GORROS[s.equipos[u] * 2 + uids.slice(0, i).filter(o => s.equipos[o] === s.equipos[u]).length % 2]])) };
    botonesTipo.forEach(b => { b.querySelector('canvas')?.remove(); b.prepend(icono(c => figura(c, b.dataset.k, partida.color[y] || COLOR[0]), 1.02, 60, 100)); }); cargar3(); prepararCoro(); iconos3(); tres?.centrar();
    bajas.push(partida.baja = J.oirJugadas(idSala, s.ronda, e => partida?.ronda === s.ronda && partida.semilla === s.semilla && partida.motor.agregar(e)));
    bajaLinea?.(); bajaLinea = null; efectos = []; letras = []; huella = ''; tierra = null; const caja = V('sorteo').querySelector('.be-sorteo'), M = MAPAS[partida.mapa] || MAPAS[0]; caja.className = 'be-sorteo' + (lados > 2 ? ' varios' : ''); V('sorteo').querySelector('p').textContent = `${M.nombre}: ${M.nota.toLowerCase()}${J2.ruleta ? '. Modo ruleta' : ''}`;
    caja.replaceChildren(...Array.from({ length: lados }, (_, q) => { const c = el('div', 'be-eq'), us = uids.filter(u => s.equipos[u] === q); c.style.setProperty('--c', COLOR[q]); c.append(el('strong', '', solos ? `Equipo ${q + 1}` : EQUIPO[q]), ...us.map(u => { const n = el('span', '', corto(partida.nombres[u]) + (u === y ? ' (tú)' : '')); n.dataset.n = n.textContent; return n; })); if (!solos && us.length < uids.length - us.length) c.append(el('small', '', 'Juega un turno por cada turno de la pareja y empieza con un copo extra')); return q === 1 && lados === 2 ? [el('b', '', 'VS'), c] : [c]; }).flat());
    marc = Array.from({ length: lados }, (_, q) => { const c = el('div'); c.style.setProperty('--c', COLOR[q]); return c; }); const mitad = Math.ceil(lados / 2); marcL[0].replaceChildren(...marc.slice(0, mitad)); marcL[1].replaceChildren(...marc.slice(mitad)); marcL[0].parentElement.classList.toggle('varios', lados > 2);
    ver(J.ahora() < partida.t0 ? 'sorteo' : 'campo'); medir(); panel(true); decir(''); cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(bucle);
  };
  const terminar = () => { if (!partida) return; coro?.pause(); partida.baja?.(); bajas = bajas.filter(f => f !== partida.baja); partida = null; cancelAnimationFrame(cuadro); };
  const pintarFin = () => {
    const p = partida; if (!p) return; const s = p.motor.s, g = s.fin.gana, sec = V('fin'); sec.querySelector('h2').textContent = g < 0 ? '¡Empate!' : p.mio && g === p.mio.eq ? p.solos ? '¡Ganaste!' : '¡Ganó tu equipo!' : `Ganó el ${nomEq(g)}`;
    const mejor = [...s.jug].sort((a, b) => b.bajas - a.bajas)[0]; sec.querySelector('p').textContent = (s.fin.tiempo ? 'Se acabó el tiempo y se contó la vida que quedaba. ' : '') + (mejor.bajas ? `Quien más derribó: ${corto(p.nombres[mejor.u])}, con ${mejor.bajas}.` : '');
    sec.querySelector('tbody').replaceChildren(...[...s.jug].sort((a, b) => b.bajas - a.bajas).map(j => { const tr = el('tr'), e = el('td', '', nomEq(j.eq)); e.style.color = COLOR[j.eq]; tr.append(el('td', '', p.nombres[j.u] || 'Equipo'), e, el('td', '', j.bajas)); return tr; }));
    const n = sala?.dentro?.length || 1, r = $('[data-a="revancha"]'); r.disabled = n < 2; r.textContent = n < 2 ? 'Ya no hay con quién jugar' : opc().solos && n > 2 ? 'Revancha: todos contra todos' : 'Revancha con nuevo sorteo';
  };

  /* ---------- efectos ---------- */
  const FRASES = { dano: ['¡Ay, mi bufanda!', '¡Eso dolió!', '¡Con el gorro no!', '¡Me derrito!'], falla: ['¡Ni cerca!', '¡Uy, casi!', '¿Y esa puntería?'], turno: ['¡Ahora sí!', '¡Va una bola!', 'Miren y aprendan', '¡A la carga!'], baja: ['¡Feliz Navidad!', '¡Jo, jo, jo!', '¡Uno menos!'] };
  const frase = (k, id, x, y) => { const l = FRASES[k]; letras = letras.filter(e => !e.globo); letras.push({ txt: l[Math.floor(Math.random() * l.length)], globo: true, id, x, y, t: 0, d: 1.9 }); };
  const chispas = (x, y, n, cols, v = 1) => { if (calma.matches) n = Math.ceil(n / 4); for (let i = 0; i < n && efectos.length < 500; i++) { const a = Math.random() * TAU, q = (40 + Math.random() * 200) * v; efectos.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q + 90 * v, r: 1.5 + Math.random() * 3.5, t: 0, d: .4 + Math.random() * .7, c: cols[i % cols.length] }); } };
  /* ---------- granada santa: luz y coro (voces en audio/aleluya.mp3; melodía propia) ---------- */
  const SILABAS = [[0, '¡A'], [.8, 'LE'], [1.12, 'LU'], [1.5, 'YA!']], ANTES = 3.4; let coro = null, sonido = lee(localStorage, 'mailo-sonido') !== 'no';
  const bSon = $('.be-son'), pintaSon = () => { bSon.textContent = sonido ? 'Sonido: sí' : 'Sonido: no'; bSon.setAttribute('aria-pressed', sonido); if (coro) coro.muted = !sonido; }; bSon.onclick = () => { sonido = !sonido; guarda(localStorage, 'mailo-sonido', sonido ? null : 'no'); pintaSon(); }; pintaSon();
  const prepararCoro = () => { if (!coro) { coro = new Audio('audio/aleluya.mp3?v=1'); coro.preload = 'auto'; coro.volume = .85; coro.muted = !sonido; } };
  const cantar = desde => { prepararCoro(); partida.cantoT = performance.now() - desde * 1000; try { coro.currentTime = desde > .25 ? desde : 0; } catch { } coro.play().catch(() => { }); };
  const santa = (s, dt, ahora) => { // cuánto brilla el cielo (0 a 1) y cuándo empieza el coro
    const p = partida, g = s.tiros.find(t => t.arma === 'santa'), falta = g ? (g.mecha - (s.t - g.nace)) / TPS : 99; p.brillo ??= 0; p.destello ??= 0;
    if (g) { p.gx = g.x; p.gy = g.y; if (falta < ANTES && p.canto !== g.ataque) { p.canto = g.ataque; cantar(Math.min(ANTES, ANTES - falta)); } }
    p.brillo += (((g && falta < ANTES) || performance.now() < (p.fulgor || 0) ? 1 : 0) - p.brillo) * (1 - Math.exp(-dt * 3)); if (p.brillo < .004) p.brillo = 0; p.destello = Math.max(0, p.destello - dt * 1.5);
    if (p.brillo > .3 && !calma.matches) for (let i = 0; i < 2 && efectos.length < 460; i++) efectos.push({ x: cam.x + (Math.random() - .5) * W / cam.z, y: cam.y + H / cam.z * .55, vx: (Math.random() - .5) * 30, vy: 60, r: 1.4 + Math.random() * 1.6, t: 0, d: 1.7, c: i ? '#FFD95A' : '#FFF3B0' });
  };
  const pintarGloria = () => {
    const p = partida; if (p.brillo > .01) { const [x] = P(p.gx, p.gy), g = cx.createRadialGradient(x, -H * .1, 10, x, H * .2, Math.max(W, H) * .9); g.addColorStop(0, `rgba(255,250,214,${.8 * p.brillo})`); g.addColorStop(.35, `rgba(255,222,120,${.3 * p.brillo})`); g.addColorStop(1, `rgba(255,190,60,${.08 * p.brillo})`); cx.fillStyle = g; cx.fillRect(0, 0, W, H); }
    const e = p.cantoT ? (performance.now() - p.cantoT) / 1000 : 99; if (e < 4.6) { // la letra, sílaba por sílaba
      const tam = Math.max(26, Math.min(84, W * .072)); cx.font = `700 ${tam}px Unbounded, system-ui, sans-serif`; cx.textAlign = 'left'; cx.lineJoin = 'round'; const an = SILABAS.map(q => cx.measureText(q[1]).width), hueco = tam * .1, y = Math.max(tam * 1.5, H * .3); let x = (W - an.reduce((a, b) => a + b, 0) - hueco * 3) / 2;
      SILABAS.forEach(([t0, txt], i) => { const q = Math.max(0, Math.min(1, (e - t0) / .18)); if (q) { cx.save(); cx.globalAlpha = q * Math.min(1, (4.6 - e) * 1.6); cx.translate(x + an[i] / 2, y - (calma.matches ? 0 : Math.sin(e * 3 + i) * 4)); const z = calma.matches ? 1 : 1 + .35 * (1 - q); cx.scale(z, z); const g = cx.createLinearGradient(0, -tam, 0, tam * .1); g.addColorStop(0, '#FFFBE0'); g.addColorStop(.55, '#FFD95A'); g.addColorStop(1, '#F0A51E'); cx.lineWidth = tam * .16; cx.strokeStyle = '#6B3A08'; cx.strokeText(txt, -an[i] / 2, 0); cx.fillStyle = g; cx.fillText(txt, -an[i] / 2, 0); cx.restore(); } x += an[i] + hueco; }); }
    if (p.destello > 0) { cx.fillStyle = `rgba(255,252,232,${p.destello * (calma.matches ? .3 : .95)})`; cx.fillRect(0, 0, W, H); }
  };
  const mostrar = fx => { const p = partida, T_ = TEMAS[p.mapa] || TEMAS[0]; for (const f of fx) {
    if (f.k === 'pum' && f.arma === 'santa') { p.gx = f.x; p.gy = f.y; p.fulgor = performance.now() + 2000; p.destello = 1; if (!(performance.now() - p.cantoT < 6000)) cantar(0); }
    if (f.k === 'pum') { chispas(f.x, f.y, Math.min(70, f.area), f.arma === 'pinata' ? ['#FF5C74', '#FFC857', '#C6FF3D', '#22D3EE'] : tres ? [T_.tierra[3], T_.tierra[0], T_.tierra[3], T_.tierra[1], '#FFB347'] : ['#fff', '#DDE7FF', '#8FA8E8'], .6 + f.area / 70); efectos.push({ onda: f.area, x: f.x, y: f.y, t: 0, d: tres ? 1.5 : .35 }); if (f.area > 40 && f.arma !== 'santa') { letras = letras.filter(e => !e.pum); letras.push({ pum: true, txt: f.area > 90 ? '¡KABUUM!' : f.area > 62 ? '¡KABUM!' : ['¡PUM!', '¡PAF!', '¡BUM!'][Math.floor(Math.random() * 3)], x: f.x, y: f.y + f.area * .7 + 74, t: 0, d: 1.05, giro: (Math.random() - .5) * .3, tam: f.area > 62 ? 46 : 34 }); } if (!calma.matches) temblor = Math.max(temblor, f.area / 7); p.dolio = false; p.visto = 25; }
    else if (f.k === 'dano') { p.dolio = true; letras.push({ txt: '-' + f.n, x: f.x, y: f.y + 50, t: 0, d: 1.3 }); if (Math.random() < .5) frase('dano', f.id, f.x, f.y); }
    else if (f.k === 'cae') chispas(f.x, f.y + 16, 40, ['#fff', '#DDE7FF', COLOR[f.eq]], 1.1); else if (f.k === 'agua' || f.k === 'chapuzon') { chispas(f.x, p.motor.s.agua, 26, [T_.mar[0], T_.mar[2]], 1); if (f.k === 'agua') letras.push({ txt: MAPAS[p.mapa].caida, x: f.x, y: p.motor.s.agua + 40, t: 0, d: 1.6 }); }
    else if (f.k === 'nace') chispas(f.x, f.y + 8, 14, ['#fff'], .6); else if (f.k === 'tiro') chispas(f.x, f.y, 8, ['#fff'], .4);
    else if (f.k === 'trineo') p.trineo = { x: f.x, t: 0 }; else if (f.k === 'premio') decir(p.motor.s.jug[f.j].u === p.yo ? '¡Te cae una torreta! Camina al muro y dispara sola al final de tus turnos' : `¡Cae una torreta para ${nombre(f.j)}!`, 4); else if (f.k === 'vida') decir('¡Cae un corazón! Tócalo con una figura herida para curarla', 3.4); else if (f.k === 'cura') { letras.push({ txt: '+' + f.n, x: f.x, y: f.y + 54, t: 0, d: 1.6 }); chispas(f.x, f.y + 20, 26, ['#FF5C74', '#FFC1CC', '#fff'], .7); if (p.motor.s.jug[f.j].u === p.yo) decir(`¡Tu figura recuperó ${f.n} de vida!`); } else if (f.k === 'torre') chispas(f.x, f.y + 4, 20, ['#fff', '#DDE7FF'], .7); else if (f.k === 'rota') chispas(f.x, f.y + 14, 36, ['#7B4DFF', '#FFC857', '#12152F', '#fff'], 1); else if (f.k === 'humo') chispas(f.x, f.y + 16, 30, ['#fff', '#C6FF3D', '#C9D8FF'], .8); else if (f.k === 'baston') chispas(f.x, f.y, 14, ['#FF5C74', '#fff'], .7);
    else if (f.k === 'arma' && p.motor.s.jug[f.j].u === p.yo) decir(`¡Listo! ${ARMAS[f.arma].nombre}, nivel ${p.motor.s.jug[f.j].armas[f.arma]}`);
    else if (f.k === 'baja' && p.motor.s.jug[f.j].u === p.yo) decir('¡Derribaste a un rival! Ganaste copos para crear o mejorar armas.', 3.4);
    else if (f.k === 'ruleta') { p.giro = { t0: performance.now(), j: f.j, arma: f.arma }; p.carga = 0; if (p.motor.s.jug[f.j].u === p.yo) p.arma = f.arma; }
    else if (f.k === 'sube') decir('¡Muerte súbita! El nivel empieza a subir.', 3);
    else if (f.k === 'turno') { const s = p.motor.s, yo = s.jug[f.j].u === p.yo, a = activa(s); p.anda = p.carga = p.libre = 0; p.todo = false; p.dolio = true; decir(yo ? '¡Tu turno! Muévete, apunta y mantén presionado para cargar' : `Turno de ${nombre(f.j)}`, yo ? 5 : 2.6); if (yo) { if (s.ruleta) p.arma = s.act?.arma || 'bazuca'; else if (!lista(s, s.jug[f.j], p.arma)) p.arma = 'bazuca'; if (a) p.mira = [a.dir * .75, .66]; } if (a && Math.random() < .45) frase('turno', a.id, a.x, a.y); }
  } };

  /* ---------- ruleta: todos la ven girar; el arma ya la decidió el motor ---------- */
  const pintarRuleta = s => {
    const p = partida, g = p.giro; if (!g || !s.act) return; const e = (performance.now() - g.t0) / 1000, F = calma.matches ? 0 : 2.6; if (e > F + 1.3) return; const u = F ? Math.min(1, e / F) : 1, sale = Math.min(1, (F + 1.3 - e) * 4), entra = Math.min(1, e * 5);
    const R = Math.min(W * .4, H * .33, 170), x = W / 2, y = R + (W < 700 ? 92 : 78), n = RULETA.length, seg = TAU / n, k = Math.max(0, RULETA.indexOf(s.act.arma)), rot = -Math.PI / 2 - (k + .5) * seg - (1 - u) ** 3 * TAU * 4;
    cx.save(); cx.globalAlpha = sale; cx.translate(x, y - (1 - entra) * R * 2.4); bola(cx, 0, 5, R + 13, 'rgba(8,10,34,.45)'); bola(cx, 0, 0, R + 11, '#C81F38'); bola(cx, 0, 0, R + 4, '#FFF6DC');
    for (let i = 0; i < n; i++) { const a = rot + i * seg; cx.fillStyle = u === 1 && i === k ? '#C6FF3D' : ['#FFD25A', '#1F9D6B', '#2F7FE0', '#FF9F43', '#E8483F', '#12A5E3', '#D9488F'][i % 7]; cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, R, a, a + seg); cx.fill(); cx.save(); cx.rotate(a + seg / 2); cx.translate(R * .73, 0); cx.rotate(Math.PI / 2); const z = R / 215; cx.scale(z, z); arma(cx, RULETA[i]); cx.restore(); }
    for (let i = 0; i < 22; i++) { const a = i * TAU / 22; bola(cx, Math.cos(a) * (R + 7.5), Math.sin(a) * (R + 7.5), 2.6, (i + Math.floor(e * 8)) % 2 ? '#FFE27A' : '#fff'); }
    bola(cx, 0, 0, R * .3, '#FFF6DC'); bola(cx, 0, 0, R * .25, '#C81F38'); cx.save(); if (u === 1) { cx.scale(R / 175, R / 175); arma(cx, s.act.arma); } else { cx.fillStyle = '#fff'; cx.font = `700 ${R * .3}px Unbounded, system-ui, sans-serif`; cx.textAlign = 'center'; cx.fillText('?', 0, R * .11); } cx.restore();
    cx.fillStyle = '#FFC83D'; cx.strokeStyle = '#7A3A08'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(-13, -R - 19); cx.lineTo(13, -R - 19); cx.lineTo(0, -R + 10); cx.closePath(); cx.fill(); cx.stroke();
    if (u === 1) { const t = `${ARMAS[s.act.arma].nombre}, nivel ${s.act.nivel}`; cx.font = '600 17px Inter, system-ui, sans-serif'; const w = cx.measureText(t).width + 32; caja(cx, -w / 2, R + 20, w, 36, 14, '#12152F'); cx.fillStyle = '#C6FF3D'; cx.textAlign = 'center'; cx.fillText(t, 0, R + 44); } cx.restore();
  };

  /* ---------- terreno pintado (los cráteres se recortan conforme aparecen) ---------- */
  const pintarTierra = s => {
    const T = terreno(s), Q = TEMAS[s.mapa], K = innerWidth < 800 ? 1 : 1.5;
    if (!tierra || tierra.n > s.hoyos.length || (tierra.n && String(tierra.fin) !== String(s.hoyos[tierra.n - 1]))) { // primera vez, o una jugada tardía cambió la historia
      const v = el('canvas'); v.width = ANCHO * K; v.height = ALTO * K; const c = v.getContext('2d'); c.setTransform(K, 0, 0, -K, 0, ALTO * K); const linea = () => { c.beginPath(); c.moveTo(0, -40); for (let x = 0; x <= ANCHO; x += 4) c.lineTo(x, suelo(T, x)); c.lineTo(ANCHO, -40); c.closePath(); };
      linea(); const g = c.createLinearGradient(0, 380, 0, 40); g.addColorStop(0, Q.tierra[0]); g.addColorStop(1, Q.tierra[1]); c.fillStyle = g; c.fill();
      c.save(); linea(); c.clip(); let q = s.semilla >>> 0; const z = () => (q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; for (let i = 0; i < 90; i++) { const x = z() * ANCHO, y = suelo(T, x) - 34 - z() * 200, r = 5 + z() * 11; c.fillStyle = i % 9 ? [Q.tierra[0], Q.tierra[1], Q.tierra[2]][i % 3] : ['#FF5C74', '#C6FF3D', '#FFC857'][i % 3]; c.beginPath(); c.arc(x, y, i % 9 ? r : 6, 0, TAU); c.fill(); }
      c.lineJoin = 'round'; c.beginPath(); for (let x = -4; x <= ANCHO; x += 4) c.lineTo(x, suelo(T, Math.max(0, x))); c.strokeStyle = Q.tierra[4]; c.lineWidth = 46; c.stroke(); c.strokeStyle = Q.tierra[3]; c.lineWidth = 32; c.stroke(); c.restore();
      for (const [MX_, tope] of topes) { const base = 60, alto = tope - base; c.fillStyle = Q.muro[0]; c.fillRect(MX_ - GRUESO, base, GRUESO * 2, alto); c.save(); c.beginPath(); c.rect(MX_ - GRUESO, base, GRUESO * 2, alto); c.clip(); c.strokeStyle = Q.muro[2]; c.lineWidth = 2.5; for (let y = tope, i = 0; y > base; y -= 24, i++) { c.beginPath(); c.moveTo(MX_ - GRUESO, y); c.lineTo(MX_ + GRUESO, y); const x = MX_ + (i % 2 ? -9 : 9); c.moveTo(x, y); c.lineTo(x, y - 24); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(MX_ - GRUESO + 5, y - 9, 15, 4); } c.fillStyle = '#F6F8FF'; c.fillRect(MX_ - GRUESO, tope - 9, GRUESO * 2, 9); c.restore(); }
      tierra = { v, c, n: 0, fin: null };
    }
    for (; tierra.n < s.hoyos.length; tierra.n++) { const [x, y, r] = tierra.fin = s.hoyos[tierra.n], c = tierra.c; c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(20,14,24,.75)'; c.beginPath(); c.arc(x, y, r + 6, 0, TAU); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
    cx.drawImage(tierra.v, PX(0), PY(ALTO), ANCHO * cam.z, ALTO * cam.z);
  };
  const mirar = (s, dt) => {
    const p = partida, ancho = z => Math.max(0, ANCHO / 2 - W / 2 / z), cerca = Math.max(.5, Math.min(1.25, W / (W < 700 ? 560 : 1000))), todo = Math.min(W / (ANCHO + 40), H / 620); let x, y, z;
    if (s.fase === 'prepara' && p.mio) { const [a, b] = zona(p.lados, p.mio.eq); z = Math.min(W / (b - a + 200), H / 560, 1.5); x = (a + b) / 2; y = 270; } else if (p.todo || s.fase === 'prepara' || s.fin) { z = todo; x = MURO; y = 300; }
    else { const q = s.tiros.at(-1) || (!miTurno() && [...s.torres, ...s.vidas].find(t => t.aire)), f = activa(s); z = cerca; if (q) { p.visto = 22; p.foco = [q.x, q.y]; } else if (p.visto > 0) p.visto -= dt * TPS; else if (f) p.foco = [f.x, f.y + 40]; [x, y] = p.foco || [MURO, 300]; if (q && q.y > 700) y = 560; if (p.brillo > .3) { z = Math.max(.36, todo); y = 300; } }
    if (p.libre > performance.now() && !p.todo) return; x = Math.max(MURO - ancho(z), Math.min(MURO + ancho(z), x)); y = Math.max(H / 2 / z - 10, y); const k = calma.matches ? 1 : 1 - Math.exp(-dt * 5); cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k; cam.z += (z - cam.z) * k;
  };
  const E_FIG = .46;
  const en = (x, y, f, e = 1, volteo) => { cx.save(); cx.translate(PX(x), PY(y)); cx.scale((volteo ? -1 : 1) * cam.z * e, cam.z * e); f(cx); cx.restore(); };
  const rotulo = (t, x, y, tam, col) => { cx.font = `600 ${tam}px Inter, system-ui, sans-serif`; cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.lineWidth = 4; cx.strokeStyle = 'rgba(8,10,34,.85)'; cx.strokeText(t, x, y); cx.fillStyle = col; cx.fillText(t, x, y); };
  const pintar = (s, resto, dt, ahora) => {
    const p = partida; santa(s, dt, ahora); mirar(s, dt); let sx = 0, sy = 0; if (temblor > .3) { sx = (Math.random() - .5) * temblor; sy = (Math.random() - .5) * temblor; temblor *= .88; }
    const A = activa(s), mio = miTurno(), W_ = A && s.fase === 'turno' ? girando() ? null : mio ? p.arma : s.ruleta ? s.act.arma : 'bazuca' : null;
    cx.save(); if (tres) {
      tres.mirar({ x: cam.x + sx / cam.z, y: cam.y + sy / cam.z, z: cam.z }); efectos = efectos.filter(e => (e.t += dt) < e.d); for (const e of efectos) if (!e.onda) { e.x += e.vx * dt; e.y += e.vy * dt; e.vy -= 420 * dt; }
      if (p.trineo && (p.trineo.t += dt / 1.8) > 1) p.trineo = null; if (!calma.matches) for (const t of s.tiros) if (!t.fuego && Math.random() < .5) efectos.push({ x: t.x, y: t.y + 5, vx: 0, vy: 40, r: 2.6, t: 0, d: .5, c: '#F4F8FF' });
      tres.pintar(s, { resto, dt, ahora, efectos, cx: cam.x, colorDe: f => p.color[s.jug[f.j].u], colores: COLOR, arma: W_, cielo: W_ && ARMAS[W_].cielo, mira: p.mira, mia: mio, activa: A, trineo: p.trineo, gloria: { k: p.brillo, x: p.gx ?? MURO, y: p.gy ?? 250 } });
      cx.clearRect(0, 0, W, H); if (s.fase === 'prepara' && p.mio) { const [a, b] = lugar(p.mio.eq), [m1] = P(a, 250), [m2] = P(b, 250); cx.fillStyle = 'rgba(10,15,46,.42)'; if (a > 0) cx.fillRect(0, 0, m1, H); if (b < ANCHO) cx.fillRect(m2, 0, W - m2, H); }
    } else {
    const g = cx.createLinearGradient(0, 0, 0, H); TEMAS[s.mapa].cielo.forEach((c, i) => g.addColorStop(i / 3, c)); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#fff'; for (const [a, b, r, f] of estrellas) { cx.globalAlpha = .35 + .3 * Math.sin(ahora / 900 + f * 9); cx.fillRect(a * W, b * H, r, r); } cx.globalAlpha = 1; bola(cx, W * .82 - cam.x * .03, H * .2, 26, '#F6F1D8');
    
    for (const [prof, col, alto] of [[.25, TEMAS[s.mapa].c[0], 300], [.5, TEMAS[s.mapa].niebla, 210]]) { cx.fillStyle = col; for (let i = -2; i < 14; i++) { const x = W / 2 + (i * 230 - cam.x * prof - 300) * cam.z * 1.1, k = alto * (.7 + ((i * 37 + 74) % 5) / 9) * cam.z, b = PY(40) - 30 * cam.z; cx.beginPath(); cx.moveTo(x - k * .75, H); cx.lineTo(x - k * .6, b); cx.lineTo(x, b - k); cx.lineTo(x + k * .6, b); cx.lineTo(x + k * .75, H); cx.fill(); } }
    for (const c of copos) { c[0] += (s.viento * .11 + .006) * dt; c[1] += .05 * c[2] * dt; if (c[1] > 1) c[1] = 0; c[0] = (c[0] + 1) % 1; cx.globalAlpha = .6; cx.fillStyle = '#fff'; cx.fillRect(c[0] * W, c[1] * H, c[2], c[2]); } cx.globalAlpha = 1; // la nevada muestra el viento
    pintarTierra(s); if (s.fase === 'prepara' && p.mio) { cx.globalAlpha = .1; cx.fillStyle = COLOR[p.mio.eq]; const [a, b] = zona(p.lados, p.mio.eq); cx.fillRect(PX(a), 0, (b - a) * cam.z, H); cx.globalAlpha = 1; }
    for (const t of s.tumbas) en(t.x, t.y, k => { k.fillStyle = '#fff'; k.beginPath(); k.ellipse(0, 1, 15, 9, 0, Math.PI, 0); k.fill(); gorro(k, 0, -6, 7, COLOR[t.eq]); });
    }
    for (const f of s.figs) {
      const j = s.jug[f.j], x = f.px + (f.x - f.px) * resto, y = f.py + (f.y - f.py) * resto, act = A === f, andando = act && s.act.anda && f.quieta, ap = act && mio && W_, izq = ap ? p.mira[0] < 0 : f.dir < 0, bote = calma.matches ? 0 : andando ? Math.abs(Math.sin(ahora / 80)) * 4 : Math.abs(Math.sin(ahora / 420 + f.id)) * 1.2;
      if (!tres) en(x, y + bote, k => { figura(k, f.tipo, p.color[j.u]); if (act && W_) { k.translate(8, -38); if (ap && !ARMAS[W_].cielo) k.rotate(-Math.atan2(p.mira[1], Math.abs(p.mira[0]))); k.translate(20, 0); arma(k, W_); } }, E_FIG, izq);
      if (!tres && s.t - f.golpe < 5) { cx.globalAlpha = .4; en(x, y + 18, k => bola(k, 0, 0, 20, '#FF5C74')); cx.globalAlpha = 1; }
      const [tx, ty] = P(x, y + (tres ? 54 : 50)); if (cam.z > .42) rotulo(corto(p.nombres[j.u]), tx, ty - 13, 11, p.color[j.u]); rotulo(f.hp, tx, ty, cam.z > .42 ? 13 : 11, '#fff'); if (act && !s.fin) { const b = ty - 30 - (calma.matches ? 0 : Math.abs(Math.sin(ahora / 260)) * 7); cx.fillStyle = '#C6FF3D'; cx.beginPath(); cx.moveTo(tx - 8, b - 10); cx.lineTo(tx + 8, b - 10); cx.lineTo(tx, b); cx.fill(); }
    }
    for (const v of s.vidas) { const y = v.py + (v.y - v.py) * resto; if (!tres) en(v.x, y + 14, k => { bola(k, -5, -4, 7, '#FF3B5C'); bola(k, 5, -4, 7, '#FF3B5C'); k.beginPath(); k.moveTo(-11.5, -1); k.lineTo(0, 13); k.lineTo(11.5, -1); k.fill(); caja(k, -1.5, -7, 3, 10, 1, '#fff'); caja(k, -5, -3.5, 10, 3, 1, '#fff'); }); if (cam.z > .42) rotulo('+' + VIDA.cura, ...P(v.x, y + 40), 12, '#8CFFB5'); }
    for (const t of s.torres) { const y = t.py + (t.y - t.py) * resto, c = p.color[s.jug[t.j].u];
      const tX = t.px + (t.x - t.px) * resto; if (!tres) en(tX, y, k => { caja(k, -12, -10, 24, 10, 3, '#4A2AA8'); bola(k, 0, -18, 10, c); k.scale(t.dir, 1); caja(k, 4, -23, 20, 7, 3, '#12152F'); if (t.aire) { k.fillStyle = '#FF5C74'; k.beginPath(); k.arc(0, -62, 26, Math.PI, 0); k.fill(); } });
      if (cam.z > .42) { const [tx, ty] = P(tX, y + 44); rotulo('Torreta de ' + corto(p.nombres[s.jug[t.j].u]), tx, ty - 13, 10, c); rotulo(t.hp, tx, ty, 12, '#fff'); } }
    if (A && puedoTirar()) { // mira y fuerza
      const [a, b] = p.mira, q = cargaDe(), D = ARMAS[p.arma], x0 = A.x, y0 = A.y + 18; if (D.cielo) { if (p.blanco !== undefined) { cx.strokeStyle = '#C6FF3D'; cx.lineWidth = 2; cx.setLineDash([7, 6]); cx.beginPath(); { const [a1, b1] = P(p.blanco, s.agua), [a2, b2] = P(p.blanco, ALTO + 200); cx.moveTo(a1, b1); cx.lineTo(a2, b2); } cx.stroke(); cx.setLineDash([]); } }
      else { const R = D.cerca ? 44 : 92; cx.strokeStyle = '#C6FF3D'; cx.lineWidth = 2.5; const [mx, my] = P(x0 + a * R, y0 + b * R); cx.beginPath(); cx.arc(mx, my, 8, 0, TAU); cx.moveTo(mx - 12, my); cx.lineTo(mx + 12, my); cx.moveTo(mx, my - 12); cx.lineTo(mx, my + 12); cx.stroke(); for (let i = 0; i < 12; i++) if (q > i / 12) { const [bx, by] = P(x0 + a * (24 + i * 6.2), y0 + b * (24 + i * 6.2)); bola(cx, bx, by, (2.5 + i * .55) * cam.z, `hsl(${78 - i * 7} 100% 60%)`); } }
    }
    for (const t of s.tiros) { const x = t.px + (t.x - t.px) * resto, y = t.py + (t.y - t.py) * resto, giro = t.arma === 'carambano' || t.arma === 'bazuca' ? -Math.atan2(t.vy, t.vx) : ['reno', 'vela'].includes(t.arma) ? 0 : t.arma === 'bola' ? -x / 17 : t.arma === 'esfera' || t.arma === 'mega' || t.arma === 'pinata' ? -x / 12 : ahora / 160; if (!tres && !calma.matches && Math.random() < .7) efectos.push({ x, y, vx: 0, vy: 20, r: 2.4, t: 0, d: .45, c: '#DDE7FF' }); if (!tres) en(x, y + (t.arma === 'reno' ? 16 : t.arma === 'bola' ? 13 : t.arma === 'vela' ? 9 : 0), k => { k.rotate(giro); proyectil(k, t.arma, t.hijo); }, 1, t.dir < 0); if (t.mecha && !t.fuego) rotulo(Math.max(1, Math.ceil((t.mecha - (s.t - t.nace)) / TPS)), ...P(x, y + (t.arma === 'reno' || t.arma === 'bola' || t.arma === 'santa' ? 46 : 30)), 20, '#FFC857'); }
    if (!tres) {
    if (p.trineo) { const t = p.trineo; t.t += dt / 1.8; en(t.x - 700 + 1400 * t.t, 700, k => arma(k, 'trineo'), 2.2); if (t.t > 1) p.trineo = null; }
    efectos = efectos.filter(e => (e.t += dt) < e.d); for (const e of efectos) { cx.globalAlpha = 1 - e.t / e.d; if (e.onda) { en(e.x, e.y, k => bola(k, 0, 0, e.onda * (.5 + .5 * e.t / e.d), '#fff')); continue; } e.x += e.vx * dt; e.y += e.vy * dt; e.vy -= 420 * dt; en(e.x, e.y, k => bola(k, 0, 0, e.r, e.c)); } cx.globalAlpha = 1;
    // agua helada
    const ya = PY(s.agua); if (ya < H) { cx.fillStyle = TEMAS[s.mapa].mar[0]; cx.beginPath(); cx.moveTo(-9, H + 9); for (let x = -9; x <= W + 12; x += 12) cx.lineTo(x, ya + (calma.matches ? 0 : Math.sin(x / 34 + ahora / 520) * 4)); cx.lineTo(W + 9, H + 9); cx.fill(); cx.strokeStyle = '#A9E6FF'; cx.lineWidth = 2; cx.beginPath(); for (let x = -9; x <= W + 12; x += 12) cx.lineTo(x, ya + (calma.matches ? 0 : Math.sin(x / 34 + ahora / 520) * 4)); cx.stroke(); }
    }
    pintarGloria(); letras = letras.filter(e => (e.t += dt) < e.d); for (const e of letras) {
      if (e.pum) { const [a, b] = P(e.x, e.y + e.t * 26), q = Math.min(1, e.t / .12), z = calma.matches ? 1 : q < 1 ? .3 + q : 1.3 - Math.min(.3, (e.t - .12) * 2); cx.save(); cx.globalAlpha = Math.min(1, (e.d - e.t) * 4); cx.translate(a, b); cx.rotate(e.giro); cx.scale(z, z); cx.font = `700 ${e.tam * Math.max(.6, Math.min(1, cam.z))}px Unbounded, system-ui, sans-serif`; cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.lineWidth = 10; cx.strokeStyle = '#7A1020'; cx.strokeText(e.txt, 0, 0); cx.lineWidth = 4; cx.strokeStyle = '#fff'; cx.strokeText(e.txt, 0, 0); cx.fillStyle = '#FFC21F'; cx.fillText(e.txt, 0, 0); cx.restore(); continue; }
      if (!e.globo) { cx.globalAlpha = Math.min(1, (e.d - e.t) * 3); rotulo(e.txt, ...P(e.x, e.y + e.t * 34), '+-'.includes(e.txt[0]) ? 20 : 17, e.txt[0] === '-' ? '#FF8A9B' : e.txt[0] === '+' ? '#8CFFB5' : '#7FD8FF'); cx.globalAlpha = 1; continue; }
      const f = s.figs.find(f => f.id === e.id); if (f) { e.x = f.x; e.y = f.y; } cx.font = '600 13px Inter, system-ui, sans-serif'; const w = cx.measureText(e.txt).width + 20, x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, P(e.x, e.y + 50)[0])), y = P(e.x, e.y + 50)[1] - 58; caja(cx, x - w / 2, y - 14, w, 28, 12, '#fff'); cx.beginPath(); cx.moveTo(x - 6, y + 13); cx.lineTo(x + 6, y + 13); cx.lineTo(x, y + 21); cx.fill(); cx.fillStyle = '#12152F'; cx.textAlign = 'center'; cx.fillText(e.txt, x, y + 5);
    }
    pintarRuleta(s);
    cx.restore();
  };
  const bucle = ahora => { if (!partida) return; cuadro = requestAnimationFrame(bucle); avanzar(ahora); };
  const avanzar = ahora => {
    const p = partida, dt = Math.min(.05, Math.max(0, (ahora - antes) / 1000) || 0); antes = ahora; const t = (J.ahora() - p.t0) / 1000 * TPS;
    if (t < 0) { if (vista !== 'sorteo') return; const listo = t > -2.6 * TPS; V('sorteo').querySelector('h2').textContent = p.solos ? listo ? '¡Cada quien con su equipo!' : 'Sorteando lugares…' : listo ? '¡Equipos listos!' : 'Sorteando equipos…'; for (const n of V('sorteo').querySelectorAll('span')) n.textContent = listo || calma.matches ? n.dataset.n : corto(p.nombres[p.uids[Math.floor(ahora / 110 + n.dataset.n.length) % p.uids.length]]); return; }
    if (vista === 'sorteo') { ver('campo'); medir(); decir('Elige una figura y toca tu zona del campo para colocarla', 6); lienzo.focus?.(); }
    if (vista !== 'campo') return; const m = p.motor;
    // en turnos ajenos se mira con medio segundo de retraso: así las jugadas que tardan en llegar no provocan saltos
    const real = miTurno() || m.s.fase === 'prepara' ? t : t - 10; let meta = Math.min(Math.floor(real), LIMITE + 60); if (m.s.fin && p.fin) meta = Math.min(meta, p.fin + 50);
    mostrar(m.hasta(Math.min(meta, m.s.t + 900))); const s = m.s; if (s.fin) p.fin ??= s.t; else p.fin = null;
    if (p.anda && !miTurno()) p.anda = 0; if (p.carga && !puedoTirar()) p.carga = 0; panel(); if (ahora > avT) av.hidden = true;
    const seg = Math.max(0, Math.ceil((s.hasta - s.t) / TPS)); reloj.textContent = s.fase === 'prepara' || s.fase === 'turno' ? seg : '–'; reloj.style.color = seg < 6 && s.fase === 'turno' ? '#FF8A9B' : '#C6FF3D'; const v = Math.round(Math.abs(s.viento) * 5), vt = s.fase === 'prepara' ? 'Preparación' : !v ? 'Sin viento' : s.viento < 0 ? '◀'.repeat(v) + ' viento' : 'viento ' + '▶'.repeat(v); if (vientoE.textContent !== vt) vientoE.textContent = vt;
    marc.forEach((c, q) => { const fs = s.figs.filter(f => f.eq === q), hp = fs.reduce((a, f) => a + f.hp, 0); p.tot ??= new Array(p.lados).fill(0); if (s.fase === 'prepara' || !p.tot[q]) p.tot[q] = Math.max(p.tot[q], hp); const h = `${fs.length}|${hp}`; if (c.dataset.h === h) return; c.dataset.h = h; const b = el('i', 'be-vida'); b.style.setProperty('--v', p.tot[q] ? Math.min(1, hp / p.tot[q]) : 0); c.replaceChildren(p.uids.filter(u => p.equipos[u] === q).map(u => corto(p.nombres[u])).join(' y '), b, el('small', '', `${fs.length} en pie`)); });
    pintar(s, s.fin ? 1 : Math.max(0, Math.min(1, real - s.t)), dt, ahora);
    if (s.fin && s.t >= p.fin + 45) { p.cerrada = true; ver('fin'); pintarFin(); oirLinea(); }
  };
  window.MailoBatalla = { estado: () => ({ vista, sala: sala && { dentro: sala.dentro.length, estado: sala.estado, ronda: sala.ronda }, enLinea: gente.length, invitacion: !!invitacion, eq: partida?.mio?.eq, mio: !!partida && miTurno(), tiro: !!partida && puedoTirar(), s: partida?.motor.s, arma: partida?.arma, color: partida?.color }), camara: (x, y, z) => { partida.libre = performance.now() + 1e7; partida.todo = false; Object.assign(cam, { x, y, z }); }, avanzar: () => partida && avanzar(performance.now()), mandar: e => mandar(e), pos: (x, y) => { const r = lienzo.getBoundingClientRect(); const [a, b] = P(x, y); return [r.left + a, r.top + b]; }, tres: () => tres?.datos() };
};

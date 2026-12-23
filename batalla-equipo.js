/* =========================================================
   Mailo · batalla de nieve en equipo (en línea)
   Solo para las cuentas de marketing registradas en Mailo: a nadie más le
   aparece el botón (y las reglas de Firestore tampoco lo dejan entrar). El juego de la portada
   para todo público sigue igual (nieve-juego.js).
   - presencia: cada 2 min se avisa "estoy en línea"
   - invitaciones y sala de 2 a 4 personas; el reparto es al azar: 1:1, 2:1 o 2:2
   - batalla: batalla-sim.js calcula lo mismo en cada computadora; por la red
     solo viajan las jugadas (nube.js → juego)
   ========================================================= */
import { Motor, TIPOS, ARMAS, MEJORA, TPS, ANCHO, MURO, PREPARA, LIMITE, LADRILLO, LANZAR_CADA, sortear } from './batalla-sim.js?v=1';

const VERSION_NUBE = './nube.js?v=4', LATIDO = 120000, VIGENTE = 270000, SORTEO = 5500, CLAVE = 'mailo-equipo', CLAVE_SALA = 'mailo-sala';
const COLOR = ['#22D3EE', '#FF5C74'], EQUIPO = ['Equipo Hielo', 'Equipo Fuego'];
const GORROS = ['#22D3EE', '#4F7BFF', '#FF5C74', '#FF9F43']; // cada persona, su color
const calma = matchMedia('(prefers-reduced-motion: reduce)');
const guarda = (st, k, v) => { try { v === null ? st.removeItem(k) : st.setItem(k, v); } catch { } }, lee = (st, k) => { try { return st.getItem(k); } catch { return null; } };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const corto = n => String(n || 'Equipo').split(' ')[0];
const TAU = Math.PI * 2;

/* ================= DIBUJO (unidades del campo; y crece hacia arriba → negativo) ================= */
const bola = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const caja = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const arma = (c, tipo, nivel = 0, retro = 0) => { // apunta a +x, centrada en la mano
  c.save(); c.translate(-retro * 6, 0);
  if (tipo === 'pistola') { caja(c, -8, -6, 26, 10, 3, '#C6FF3D'); caja(c, -5, -12, 15, 7, 3, '#22D3EE'); caja(c, 18, -4, 7, 5, 1, '#FF5C74'); caja(c, -6, 2, 7, 12, 2, '#1F9D6B'); }
  else if (tipo === 'maquina') { caja(c, -14, -7, 32, 13, 4, '#FF8A1F'); caja(c, 18, -9, 12, 17, 3, '#D96A0B'); for (const x of [-7, 1, 9]) caja(c, x, -8, 3, 15, 1, '#FFC857'); bola(c, -4, 11, 7, '#FFC857'); }
  else if (tipo === 'bazuca') { caja(c, -26, -10, 56, 15, 6, '#7B4DFF'); caja(c, 26, -14, 11, 23, 4, '#4A2AA8'); caja(c, -30, -12, 8, 19, 3, '#4A2AA8'); caja(c, 2, -11, 5, 17, 1, '#FFC857'); }
  else { caja(c, -16, 6, 36, 7, 3, '#8A5A34'); c.save(); c.translate(-4, 6); c.rotate(-.9 + retro * 1.3); caja(c, -2, -3, 32, 6, 3, '#B07A4A'); bola(c, 31, -3, 8, '#8A5A34'); bola(c, 31, -7, 6, '#fff'); c.restore(); bola(c, -10, 15, 5, '#5A3A22'); bola(c, 14, 15, 5, '#5A3A22'); }
  for (let i = 0; i < nivel; i++) bola(c, -8 + i * 9, -17, 3.4, '#FFC857');
  c.restore();
};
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
      <p>Invita a quien esté en línea. Los equipos salen al azar: con 2 personas es 1 contra 1, con 3 es 2 contra 1 y con 4 es 2 contra 2.</p>
      <div class="be-cols"><div class="be-caja"><h3>En línea ahora</h3><ul data-l="linea"></ul></div><div class="be-caja"><h3>En tu sala</h3><ul data-l="sala"></ul></div></div>
      <div class="be-pie"><button class="be-btn pri" type="button" data-a="empezar" disabled>Sortear equipos y empezar</button></div>
      <p data-l="nota" role="status"></p>
    </section>
    <section class="be-vista" data-v="sorteo" hidden><h2>Sorteando equipos…</h2><div class="be-sorteo"><div class="be-eq" style="--c:${COLOR[0]}"></div><b>VS</b><div class="be-eq" style="--c:${COLOR[1]}"></div></div></section>
    <section class="be-campo" data-v="campo" hidden>
      <header class="be-marc"><div></div><output></output><div></div></header>
      <div class="be-lienzo"><canvas aria-label="Campo de batalla"></canvas><p class="be-av" role="status"></p></div>
      <footer class="be-panel">
        <div class="be-copos"><b>0</b><small>copos</small></div>
        <div><h4 data-l="quedan"></h4><div class="be-fila" data-l="tipos"></div></div>
        <div><h4 data-l="elegida"></h4><div class="be-fila" data-l="armas"></div></div>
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
    const n = dentro.length, e = $('[data-a="empezar"]'); e.disabled = n < 2; e.textContent = n < 2 ? 'Falta al menos una persona' : `Sortear equipos y empezar ${['1 contra 1', '2 contra 1', '2 contra 2'][n - 2]}`;
  };
  const nota = t => { L('nota').textContent = t; };
  const fallo = e => nota(e?.code === 'permission-denied' ? 'La base de datos todavía no permite el juego en equipo. Falta publicar sus reglas.' : e?.code === 'resource-exhausted' ? 'Se acabó el uso gratuito de hoy en la base de datos. Mañana se puede jugar otra vez.' : 'No se pudo conectar. Revisa tu internet e inténtalo otra vez.');
  const invitar = async (g, b) => { b.disabled = true; try { if (!idSala) oirSala(await J.crearSala()); await J.invitar(g.uid, idSala); invitadas.add(g.uid); nota(''); } catch (e) { fallo(e); } pintarSala(); };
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
  const arrancar = async b => { b.disabled = true; try { const vivos = sala.dentro.filter(u => u === J.yo().uid || gente.some(g => g.uid === u && vigente(g))), q = vivos.length > 1 ? vivos : sala.dentro; if (q.length < 2) throw 0; await J.iniciar(idSala, { ronda: (sala.ronda || 0) + 1, semilla: Math.floor(Math.random() * 2 ** 31), equipos: sortear(q) }); } catch (e) { b.disabled = false; ver('sala'); pintarSala(); fallo(e); } };
  $('[data-a="empezar"]').onclick = e => arrancar(e.currentTarget);
  $('[data-a="revancha"]').onclick = e => arrancar(e.currentTarget);
  $('[data-a="sala"]').onclick = () => { terminar(); ver('sala'); pintarSala(); oirLinea(); };

  /* ================= BATALLA ================= */
  const lienzo = $('.be-lienzo canvas'), cx = lienzo.getContext('2d'), av = $('.be-av'), marc = dlg.querySelectorAll('.be-marc div'), reloj = $('.be-marc output');
  let W = 0, H = 0, E = 1, suelo = 0, cuadro = 0, efectos = [], temblor = 0, avT = 0;
  const estrellas = Array.from({ length: 70 }, () => [Math.random(), Math.random() * .8, .6 + Math.random() * 1.5, Math.random()]);
  const medir = () => { const c = lienzo.parentElement, r = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; if (!W) return; lienzo.width = W * r; lienzo.height = H * r; cx.setTransform(r, 0, 0, r, 0, 0); E = Math.min(W / ANCHO, H / 400); suelo = H - Math.min(54, H * .16); };
  new ResizeObserver(medir).observe(lienzo.parentElement);
  const decir = (t, s = 3) => { av.textContent = t; av.hidden = !t; avT = performance.now() + s * 1000; };
  const gira = () => partida.mio?.eq === 1; // tu equipo siempre se ve a la izquierda
  const X = x => (W - ANCHO * E) / 2 + (gira() ? ANCHO - x : x) * E, aX = px => { const x = (px - (W - ANCHO * E) / 2) / E; return gira() ? ANCHO - x : x; };

  const botonesTipo = Object.entries(TIPOS).map(([k, t]) => { const b = el('button', 'be-op'); b.type = 'button'; b.dataset.k = k; b.append(el('span', '', t.nombre), el('small', '', t.nota)); L('tipos').append(b); b.onclick = () => { if (partida.tipo === k) return crear(k); partida.tipo = k; partida.sel = 0; panel(true); decir('Toca tu lado del campo para colocarla'); }; return b; });
  const botonesArma = [...Object.entries(ARMAS).filter(([k]) => k !== 'pistola'), ['mejora', { nombre: 'Mejorar' }]].map(([k, a]) => { const b = el('button', 'be-op'); b.type = 'button'; b.append(icono(c => k === 'mejora' ? (c.fillStyle = '#FFC857', c.beginPath(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(i => { const r = i % 2 ? 11 : 26, g = i * Math.PI / 5 - Math.PI / 2; c.lineTo(Math.cos(g) * r, Math.sin(g) * r); }), c.fill()) : arma(c, k), k === 'mejora' ? 1.5 : 1.7, 62, 52), el('span', '', a.nombre), el('small')); L('armas').append(b); b.onclick = () => { const f = elegida(); if (!f) return; mandar(k === 'mejora' ? { k: 'mejora', id: f.id } : { k: 'arma', id: f.id, arma: k }); }; return { b, k }; });
  const yoEn = () => partida.motor.s.jug.find(j => j.u === partida.yo), elegida = () => partida.motor.s.figs.find(f => f.id === partida.sel && partida.motor.s.jug[f.j].u === partida.yo);
  let huella = '';
  const panel = forzar => {
    const s = partida.motor.s, j = yoEn(); $('.be-panel').hidden = !j; if (!j) return; const f = elegida(), h = [j.copos, j.quedan, partida.tipo, partida.sel, f?.arma, f?.nivel, s.t >= j.crea].join(); if (!forzar && h === huella) return; huella = h;
    $('.be-copos b').textContent = j.copos; $('.be-copos small').textContent = j.copos === 1 ? 'copo' : 'copos'; L('quedan').textContent = j.quedan ? `Crear figura: te quedan ${j.quedan} de 7` : 'Ya usaste tus 7 figuras';
    botonesTipo.forEach(b => { b.disabled = !j.quedan; b.setAttribute('aria-pressed', partida.tipo === b.dataset.k); });
    L('elegida').textContent = f ? `${TIPOS[f.tipo].nombre} con ${ARMAS[f.arma].nombre.toLowerCase()}, nivel ${f.nivel + 1}` : 'Toca una de tus figuras para armarla';
    botonesArma.forEach(({ b, k }) => { const c = k === 'mejora' ? (f && f.nivel < 2 ? MEJORA[f.nivel + 1] : null) : ARMAS[k].costo, puesta = f && f.arma === k; b.disabled = !f || c === null && !!f || puesta || j.copos < c; b.lastChild.textContent = puesta ? 'Puesta' : c === null ? f ? 'Al máximo' : 'De nivel' : `${c} copos`; });
  };
  const mandar = e => { const p = partida; if (!p.mio || p.motor.s.fin) return; const j = { ...e, de: p.yo, n: p.n = Math.max(p.n + 1, Math.floor(J.ahora() - p.t0) + 1e6), t: Math.max(1, p.motor.s.t + 3) }; p.motor.agregar(j); J.jugar(idSala, p.ronda, j).catch(() => decir('Tu última jugada no salió. Revisa tu conexión.')); };
  const crear = (tipo, x) => { const s = partida.motor.s, j = yoEn(); if (!j?.quedan || s.t < j.crea || partida.espera > s.t) return; if (x === undefined) { const m = 7 - j.quedan; x = 130 + (m * 137) % 370; if (j.eq) x = ANCHO - x; } partida.espera = s.t + 14; mandar({ k: 'crear', tipo, x: Math.round(x) }); if (j.quedan === 1) partida.tipo = null; };
  lienzo.addEventListener('pointerdown', e => {
    const p = partida; if (!p?.mio || p.motor.s.fin || p.motor.s.t < 1) return; const r = lienzo.getBoundingClientRect(), x = aX(e.clientX - r.left), y = (suelo - (e.clientY - r.top)) / E, s = p.motor.s, mio = p.mio.eq ? x > MURO : x < MURO;
    if (mio) {
      const m = Math.max(34, 22 / E); let f = null, d = m; for (const o of s.figs) if (s.jug[o.j].u === p.yo && y < TIPOS[o.tipo].alto + 30 && Math.abs(o.x - x) < d) { d = Math.abs(o.x - x); f = o; }
      if (f && !(p.tipo && d > 24)) { p.sel = p.sel === f.id ? 0 : f.id; p.tipo = null; return panel(true); }
      if (p.tipo) return crear(p.tipo, x); p.sel = 0; return panel(true);
    }
    if (s.t < PREPARA) return decir('El muro abre fuego en unos segundos. Prepara tus figuras.');
    const j = yoEn(); if (s.t < j.lanza || p.lanza > s.t) return; p.lanza = s.t + LANZAR_CADA; mandar({ k: 'lanzar', x: Math.round(x), y: Math.round(Math.max(0, Math.min(300, y))) });
  });

  const empezar = s => {
    terminar(); abrir(); invitacion = null; pintarInvitacion(); const y = J.yo().uid, uids = Object.keys(s.equipos).sort();
    partida = { ronda: s.ronda, semilla: s.semilla, yo: y, nombres: { ...s.nombres }, equipos: s.equipos, t0: s.inicio + SORTEO, motor: new Motor(s.semilla, s.equipos), mio: y in s.equipos ? { eq: s.equipos[y] } : null, tipo: 'muneco', sel: 0, n: 0, espera: 0, lanza: 0, uids, color: Object.fromEntries(uids.map((u, i) => [u, GORROS[s.equipos[u] * 2 + uids.slice(0, i).filter(o => s.equipos[o] === s.equipos[u]).length % 2]])) };
    botonesTipo.forEach(b => { b.querySelector('canvas')?.remove(); b.prepend(icono(c => figura(c, b.dataset.k, partida.color[y] || COLOR[0]), 1.02, 60, 100)); });
    bajas.push(partida.baja = J.oirJugadas(idSala, s.ronda, e => partida?.ronda === s.ronda && partida.motor.agregar(e)));
    bajaLinea?.(); bajaLinea = null; efectos = []; huella = ''; const [a, b] = V('sorteo').querySelectorAll('.be-eq'), lados = partida.mio?.eq === 1 ? [1, 0] : [0, 1];
    [a, b].forEach((c, i) => { const q = lados[i], us = uids.filter(u => s.equipos[u] === q); c.style.setProperty('--c', COLOR[q]); c.replaceChildren(el('strong', '', EQUIPO[q]), ...us.map(u => { const n = el('span', '', corto(partida.nombres[u]) + (u === y ? ' (tú)' : '')); n.dataset.n = n.textContent; return n; })); if (us.length < uids.length - us.length) c.append(el('small', '', 'Va con refuerzo: figuras más resistentes y más copos')); marc[i].style.setProperty('--c', COLOR[q]); marc[i].dataset.q = q; });
    ver(J.ahora() < partida.t0 ? 'sorteo' : 'campo'); medir(); panel(true); decir(''); cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(bucle);
  };
  const terminar = () => { if (!partida) return; partida.baja?.(); bajas = bajas.filter(f => f !== partida.baja); partida = null; cancelAnimationFrame(cuadro); };
  const pintarFin = () => {
    const p = partida; if (!p) return; const s = p.motor.s, g = s.fin.gana, sec = V('fin'); sec.querySelector('h2').textContent = g < 0 ? '¡Empate!' : p.mio ? g === p.mio.eq ? '¡Ganó tu equipo!' : `Ganó el ${EQUIPO[g]}` : `Ganó el ${EQUIPO[g]}`;
    const mejor = [...s.jug].sort((a, b) => b.bajas - a.bajas)[0]; sec.querySelector('p').textContent = (s.fin.tiempo ? 'Se acabó el tiempo y se contaron las figuras en pie. ' : '') + (mejor.bajas ? `Quien más derribó: ${corto(p.nombres[mejor.u])}, con ${mejor.bajas}.` : '');
    sec.querySelector('tbody').replaceChildren(...[...s.jug].sort((a, b) => b.bajas - a.bajas).map(j => { const tr = el('tr'), e = el('td', '', EQUIPO[j.eq]); e.style.color = COLOR[j.eq]; tr.append(el('td', '', p.nombres[j.u] || 'Equipo'), e, el('td', '', j.bajas)); return tr; }));
    const n = sala?.dentro?.length || 1, r = $('[data-a="revancha"]'); r.disabled = n < 2; r.textContent = n < 2 ? 'Ya no hay con quién jugar' : 'Revancha con nuevo sorteo';
  };

  /* ---------- cuadro ---------- */
  const chispas = (x, y, n, cols, v = 1) => { if (calma.matches) n = Math.ceil(n / 4); for (let i = 0; i < n && efectos.length < 420; i++) { const a = Math.random() * TAU, q = (40 + Math.random() * 170) * v; efectos.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q + 90 * v, r: 2 + Math.random() * 4, t: 0, d: .4 + Math.random() * .6, c: cols[i % cols.length] }); } };
  const mostrar = fx => { for (const f of fx) {
    if (f.k === 'pum') { chispas(f.x, f.y, f.area ? 24 : 4, ['#fff', '#BFD3FF'], f.area ? 1.4 : .7); if (f.area > 70 && !calma.matches) temblor = Math.max(temblor, 5); }
    else if (f.k === 'cae') chispas(f.x, 40, 36, ['#fff', '#DDE7FF', COLOR[f.eq]], 1.5);
    else if (f.k === 'bloque') { chispas(f.x, f.y, 22, ['#8FD6F5', '#D6F3FF'], 1.1); temblor = calma.matches ? 0 : Math.max(temblor, 4); }
    else if (f.k === 'nace') chispas(f.x, 12, 16, ['#fff'], .8); else if (f.k === 'arma') chispas(f.x, 60, 16, ['#FFC857', '#C6FF3D'], .8);
    else if (f.k === 'baja' && partida.motor.s.jug[f.j].u === partida.yo) decir('¡Derribaste una figura! Ganaste copos para mejorar armas.', 2.4);
    else if (f.k === 'inicia') decir('¡Fuego! Toca el lado rival para lanzar bolas de nieve.', 4);
  } };
  const pintar = (s, resto, dt, ahora) => {
    cx.save(); cx.clearRect(0, 0, W, H); const g = cx.createLinearGradient(0, 0, 0, suelo); g.addColorStop(0, '#0B0F2E'); g.addColorStop(1, '#2A3A86'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#fff'; for (const [a, b, r, f] of estrellas) { cx.globalAlpha = .35 + .3 * Math.sin(ahora / 900 + f * 9); cx.fillRect(a * W, b * suelo, r, r); } cx.globalAlpha = 1;
    if (temblor > .2) { cx.translate((Math.random() - .5) * temblor, (Math.random() - .5) * temblor); temblor *= .86; }
    cx.fillStyle = '#1C2766'; for (const [a, h] of [[.08, 110], [.2, 160], [.33, 90], [.7, 130], [.84, 175], [.95, 100]]) { const x = a * W, k = h * Math.max(.45, E); cx.beginPath(); cx.moveTo(x - k * .42, suelo); cx.lineTo(x, suelo - k); cx.lineTo(x + k * .42, suelo); cx.fill(); }
    cx.fillStyle = '#DCE6FF'; cx.fillRect(-9, suelo, W + 18, H); const izq = gira() ? 1 : 0; for (const q of [0, 1]) { cx.globalAlpha = .28; cx.fillStyle = COLOR[q ? 1 - izq : izq]; cx.fillRect(q ? W / 2 : -9, suelo, W / 2 + 9, 6); } cx.globalAlpha = 1;
    const u = (x, y, f, volteo) => { cx.save(); cx.translate(X(x), suelo - y * E); cx.scale(volteo ? -E : E, E); f(cx); cx.restore(); };
    // muro de hielo
    s.muro.forEach((col, c) => col.forEach((hp, i) => u(MURO + (c - .5) * LADRILLO, i * LADRILLO, k => { const q = hp / s.muroMax; k.fillStyle = `hsl(200 ${45 + q * 30}% ${58 + q * 18}%)`; k.beginPath(); k.roundRect(-18, -LADRILLO + 1, 36, LADRILLO - 2, 5); k.fill(); k.fillStyle = 'rgba(255,255,255,.5)'; k.fillRect(-13, -LADRILLO + 6, 16, 4); if (q < .7) { k.strokeStyle = '#3B6C93'; k.lineWidth = 2; k.beginPath(); k.moveTo(-12, -30); k.lineTo(-2, -20); k.lineTo(-7, -9); if (q < .4) { k.moveTo(-2, -20); k.lineTo(12, -13); k.moveTo(-2, -20); k.lineTo(9, -31); } k.stroke(); } })));
    const mira = eq => (eq === 1) !== gira(); // hacia dónde ve cada equipo en pantalla
    for (const f of s.figs) {
      const T = TIPOS[f.tipo], j = s.jug[f.j], ret = Math.max(0, 1 - (s.t + resto - f.tiro) / 4), sal = Math.max(0, 1 - (s.t + resto - f.nace) / 9), dolor = s.t - f.golpe < 3;
      if (f.id === partida.sel && j.u === partida.yo) u(f.x, 0, k => { k.strokeStyle = '#C6FF3D'; k.lineWidth = 4; k.beginPath(); k.ellipse(0, 2, T.radio + 14, 10, 0, 0, TAU); k.stroke(); });
      u(f.x, sal * 120 + (calma.matches ? 0 : Math.abs(Math.sin(ahora / 420 + f.id)) * 2), k => { figura(k, f.tipo, partida.color[j.u]); k.translate(20, -T.alto * .4); arma(k, f.arma, f.nivel, ret); }, mira(f.eq));
      if (dolor) { cx.globalAlpha = .4; u(f.x, 0, k => bola(k, 0, -T.alto * .45, T.radio + 6, '#FF5C74')); cx.globalAlpha = 1; }
      u(f.x, T.alto + 26, k => { caja(k, -24, 0, 48, 7, 3, 'rgba(8,10,34,.75)'); caja(k, -23, 1, 46 * Math.max(0, f.hp / f.max), 5, 2, partida.color[j.u]); });
    }
    for (const p of s.tiros) { const x = p.x + p.vx * resto, y = p.y + p.vy * resto - p.g * resto * resto / 2, r = p.arma === 'bazuca' ? 10 : p.arma === 'catapulta' || p.arma === 'bola' ? 9 : p.arma === 'maquina' ? 4 : 5.5; u(x, y, k => { bola(k, 0, 0, r + 2, COLOR[p.eq]); bola(k, 0, 0, r, '#fff'); }); }
    efectos = efectos.filter(e => (e.t += dt) < e.d); for (const e of efectos) { e.x += e.vx * dt; e.y = Math.max(0, e.y + e.vy * dt); e.vy -= 420 * dt; cx.globalAlpha = 1 - e.t / e.d; u(e.x, e.y, k => bola(k, 0, 0, e.r, e.c)); } cx.globalAlpha = 1;
    cx.restore();
  };
  let antes = 0;
  const bucle = ahora => {
    const p = partida; if (!p) return; cuadro = requestAnimationFrame(bucle); avanzar(ahora);
  };
  const avanzar = ahora => {
    const p = partida, dt = Math.min(.05, (ahora - antes) / 1000 || 0); antes = ahora; const t = (J.ahora() - p.t0) / 1000 * TPS;
    if (t < 0) { if (vista !== 'sorteo') return; const listo = t > -2.6 * TPS; V('sorteo').querySelector('h2').textContent = listo ? '¡Equipos listos!' : 'Sorteando equipos…'; for (const n of V('sorteo').querySelectorAll('span')) n.textContent = listo || calma.matches ? n.dataset.n : corto(p.nombres[p.uids[Math.floor(ahora / 110 + n.dataset.n.length) % p.uids.length]]); return; }
    if (vista === 'sorteo') { ver('campo'); medir(); decir('Coloca tus figuras: elige una y toca tu lado del campo.', 6); }
    if (vista !== 'campo') return; const m = p.motor, fin = m.s.fin; let meta = Math.min(Math.floor(t), LIMITE + 60); if (fin && p.fin) meta = Math.min(meta, p.fin + 50);
    mostrar(m.hasta(Math.min(meta, m.s.t + 600))); const s = m.s; if (s.fin) p.fin ??= s.t; else p.fin = null;
    if (p.sel && !elegida()) p.sel = 0; panel(); if (ahora > avT) av.hidden = true;
    const falta = s.t < PREPARA ? PREPARA - s.t : LIMITE - s.t, seg = Math.max(0, Math.ceil(falta / TPS)); reloj.textContent = s.t < PREPARA ? seg : `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`; reloj.style.color = s.t < PREPARA ? '#C6FF3D' : '';
    for (const c of marc) { const q = +c.dataset.q, h = p.uids.filter(u => p.equipos[u] === q).map(u => corto(p.nombres[u])).join(' y ') + '|' + `${s.figs.filter(f => f.eq === q).length} en pie, ${s.jug.reduce((a, j) => a + (j.eq === q ? j.quedan : 0), 0)} por crear`; if (c.dataset.h !== h) { c.dataset.h = h; const [a, b] = h.split('|'); c.replaceChildren(a, el('small', '', b)); } }
    pintar(s, s.fin ? 0 : Math.max(0, Math.min(1, t - s.t)), dt, ahora);
    if (s.fin && s.t >= p.fin + 45) { p.cerrada = true; ver('fin'); pintarFin(); oirLinea(); }
  };
  window.MailoBatalla = { estado: () => ({ vista, sala: sala && { dentro: sala.dentro.length, estado: sala.estado, ronda: sala.ronda }, enLinea: gente.length, invitacion: !!invitacion, eq: partida?.mio?.eq, s: partida?.motor.s }), avanzar: () => partida && avanzar(performance.now()), mandar: e => mandar(e), pos: (x, y) => { const r = lienzo.getBoundingClientRect(); return [r.left + X(x), r.top + suelo - y * E]; } };
};

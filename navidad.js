/* =========================================================
   Mailo · tema navideño de temporada
   Se apaga solo el 7 de enero de 2027. No toca los correos ni la
   parrilla: solo decora la página. Cada persona puede quitarlo con el
   botón (se recuerda en su navegador).
   Para retirarlo: borrar navidad.js/.css y su <script> en las 3 páginas.
   Para verlo fuera de fecha: ?navidad=1
   ========================================================= */
(() => {
  const FIN = new Date(2027, 0, 7), CLAVE = 'mailo-navidad';
  if (new Date() >= FIN && !new URLSearchParams(location.search).has('navidad')) return;

  const raiz = document.documentElement;
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  const leer = () => { try { return localStorage.getItem(CLAVE) !== 'no'; } catch { return true; } };
  const guardar = v => { try { localStorage.setItem(CLAVE, v ? 'si' : 'no'); } catch { } };

  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = 'navidad.css?v=19'; document.head.append(css);

  /* ---------- gorro en el logo ---------- */
  document.querySelectorAll('.logo').forEach(l => l.insertAdjacentHTML('beforeend',
    `<svg class="nv-gorro" viewBox="0 0 64 48" aria-hidden="true">
      <path d="M8 36C10 16 24 4 38 6c10 1 15 9 17 19-6-6-11-7-14-5 3 5 5 10 5 16z" fill="#E5324B"/>
      <path d="M28 10c-8 5-13 14-14 25" fill="none" stroke="#B71F38" stroke-width="3" stroke-linecap="round" opacity=".6"/>
      <circle cx="55" cy="28" r="6.5" fill="#fff"/>
      <rect x="3" y="33" width="48" height="12" rx="6" fill="#fff"/>
    </svg>`));

  /* ---------- serie de luces ---------- */
  const cabecera = document.querySelector('.nav, .p-top');
  const serie = document.createElement('div');
  serie.className = 'nv-serie'; serie.setAttribute('aria-hidden', 'true');
  if (cabecera) cabecera.append(serie);
  const COLORES = ['#FF4D63', '#FFC857', '#3DDC97', '#22D3EE'];
  let anchoPrevio = 0;
  const luces = () => {
    const w = serie.clientWidth; if (!w || w === anchoPrevio) return; anchoPrevio = w;
    const n = Math.max(2, Math.round(w / 170)), paso = w / n, caida = 13;
    let cable = 'M0 2', focos = '', k = 0;
    for (let i = 0; i < n; i++) {
      const x = i * paso;
      cable += ` Q${(x + paso / 2).toFixed(1)} ${2 + caida * 2} ${(x + paso).toFixed(1)} 2`;
      for (const t of [.14, .38, .62, .86]) {
        const px = x + paso * t, py = 2 + 4 * caida * t * (1 - t), c = COLORES[k % 4];
        focos += `<g class="nv-foco" style="--c:${c};--d:${(k % 4) * .55}s" transform="translate(${px.toFixed(1)} ${py.toFixed(1)})"><rect x="-2" y="-1" width="4" height="4" rx="1" fill="#3A4070"/><path d="M0 3c3.6 2.6 3.6 7.4 0 10.5-3.6-3.1-3.6-7.9 0-10.5z"/></g>`;
        k++;
      }
    }
    serie.innerHTML = `<svg width="${w}" height="34" viewBox="0 0 ${w} 34"><path d="${cable}" fill="none" stroke="#3A4070" stroke-width="1.4"/>${focos}</svg>`;
  };

  /* ---------- nieve (detrás del contenido) ---------- */
  const lienzo = document.createElement('canvas');
  lienzo.className = 'nv-nieve'; lienzo.setAttribute('aria-hidden', 'true');
  const gl = document.getElementById('gl');
  gl ? gl.after(lienzo) : document.body.prepend(lienzo);
  const cx = lienzo.getContext('2d');
  let W = 0, H = 0, copos = [], cuadro = 0, antes = 0;
  const medir = () => {
    const r = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    lienzo.width = W * r; lienzo.height = H * r; cx.setTransform(r, 0, 0, r, 0, 0);
    const n = W < 760 ? 45 : 110;
    copos = Array.from({ length: n }, () => {
      const z = Math.random(); // 0 lejos · 1 cerca
      return { x: Math.random() * W, y: Math.random() * H, r: .8 + z * 2.4, v: 14 + z * 38, a: .25 + z * .5, f: Math.random() * 6.28, o: 8 + z * 18 };
    });
  };
  const paso = dt => {
    cx.clearRect(0, 0, W, H); cx.fillStyle = '#fff';
    for (const c of copos) {
      c.y += c.v * dt; c.f += dt * .6;
      if (c.y > H + 6) { c.y = -6; c.x = Math.random() * W; }
      cx.globalAlpha = c.a; cx.beginPath(); cx.arc(c.x + Math.sin(c.f) * c.o, c.y, c.r, 0, 6.283); cx.fill();
    }
    cx.globalAlpha = 1;
  };
  const bucle = t => { if (!raiz.classList.contains('cs-abierta')) paso(Math.min((t - antes) / 1000, .05)); antes = t; cuadro = requestAnimationFrame(bucle); };
  const mover = () => {
    cancelAnimationFrame(cuadro); cuadro = 0;
    if (!raiz.classList.contains('navidad') || document.hidden) return;
    if (calma.matches) return paso(0); // nieve quieta
    antes = performance.now(); cuadro = requestAnimationFrame(bucle);
  };

  /* ---------- botón ---------- */
  const boton = document.createElement('button');
  boton.type = 'button'; boton.className = 'nv-boton';
  boton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3 10.4l3.4-.9L5.5 6M21 13.6l-3.4.9.9 3.5M21 10.4l-3.4-.9.9-3.5M3 13.6l3.4.9-.9 3.5"/></svg><span></span>';
  const botones = document.createElement('div'); botones.className = 'nv-botones'; botones.append(boton);
  // el juego: siempre en la portada; en Envío y Parrilla solo si lo piden, para no estorbar al trabajar
  const portada = !document.body.classList.contains('panel-body');
  let jugar = portada;
  const botonJuego = document.createElement('button');
  botonJuego.type = 'button'; botonJuego.className = 'nv-boton';
  botonJuego.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="16" r="5.5"/><circle cx="12" cy="7" r="3.6"/><path d="M10.8 6.5h.01M13.2 6.5h.01M12 14.5h.01M12 17h.01M6.8 14 3 11.5M17.2 14l3.8-2.5"/></svg><span></span>';
  if (!portada) botones.append(botonJuego);
  // batalla en línea, solo para el equipo (batalla-equipo.js)
  const botonEquipo = document.createElement('button');
  botonEquipo.type = 'button'; botonEquipo.className = 'nv-boton be-abrir';
  botonEquipo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M2.5 19c.4-3.6 2.6-5.4 5.5-5.4s5.100 1.800 5.500 5.400M15.500 14.200c3.300-.500 5.500 1.200 6 4.300"/></svg><span>Jugar en equipo</span><b hidden></b>';
  botones.append(botonEquipo);
  import('./batalla-equipo.js?v=13').then(m => m.montar(botonEquipo)).catch(e => { console.warn('Batalla en equipo:', e); botonEquipo.remove(); });
  const juego = () => {
    const si = raiz.classList.contains('navidad');
    botonJuego.hidden = botonEquipo.hidden = !si; botonJuego.setAttribute('aria-pressed', jugar);
    botonJuego.querySelector('span').textContent = jugar ? 'Guardar la nieve' : 'Jugar con nieve';
    window.MailoNieve?.encender(si && jugar);
  };
  botonJuego.onclick = () => { jugar = !jugar; juego(); };
  addEventListener('mailo-nieve', juego);
  const guion = document.createElement('script'); guion.src = 'nieve-juego.js?v=8'; document.head.append(guion);
  const casita = document.createElement('script'); casita.type = 'module'; casita.src = 'casita.js?v=13'; document.head.append(casita);
  // en computadora va en la cabecera; en celular, al final de la página (nunca encima del contenido)
  const chico = matchMedia('(max-width:900px)');
  const ubicar = () => {
    const cta = document.querySelector('.nav-cta'), nav = document.querySelector('.p-nav');
    if (chico.matches || !(cta || nav)) (document.querySelector('footer:not(.be-panel)') || document.querySelector('main') || document.body).append(botones);
    else cta ? cta.prepend(botones) : nav.after(botones);
  };
  ubicar(); chico.addEventListener('change', ubicar);

  const poner = si => {
    raiz.classList.toggle('navidad', si);
    boton.setAttribute('aria-pressed', si);
    boton.querySelector('span').textContent = si ? 'Quitar tema navideño' : 'Poner tema navideño';
    if (si) { anchoPrevio = 0; luces(); }
    mover(); juego();
  };
  boton.onclick = () => { const v = !raiz.classList.contains('navidad'); guardar(v); poner(v); };

  let espera;
  addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { medir(); luces(); mover(); }, 150); });
  document.addEventListener('visibilitychange', mover);
  calma.addEventListener('change', mover);
  medir();
  css.onload = () => poner(leer());
  window.MailoNavidad = { paso, poner };
})();

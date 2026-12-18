/* Mailo · interacciones de la landing */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- nav: fondo al hacer scroll + menú móvil ---------- */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 20);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const burger = $('.burger');
  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
  });
  $$('#menu a').forEach(a => a.addEventListener('click', () => { nav.classList.remove('open'); burger.setAttribute('aria-expanded', false); }));

  if ($('.seg')) {
  /* ---------- hero: selector de canal ---------- */
  const canales = {
    email: {
      lbl: 'Email', kpi: '+42%', sub: 'newsletter@tutienda.mx',
      cls: '', reply: '',
      html: '<div class="img"></div><b>Rebajas de invierno ❄️</b><br>Hola Ana, tu carrito te espera con 20&nbsp;% de descuento hasta medianoche.<div class="mcta">Ver mi descuento →</div>'
    },
    sms: {
      lbl: 'SMS', kpi: '+31%', sub: 'SMS · TUTIENDA',
      cls: 'sms', reply: '',
      html: 'TUTIENDA: Ana, tu carrito tiene 20% OFF solo hoy. Usa INVIERNO20 → tutienda.mx/c/8f2'
    },
    wa: {
      lbl: 'WhatsApp', kpi: '+58%', sub: '✓ Cuenta de empresa verificada',
      cls: '', reply: 'Lo quiero 🙌',
      html: '<div class="img"></div>¡Hola Ana! 👋 Tu carrito sigue apartado y hoy tiene <b>20&nbsp;% de descuento</b>.<div class="mcta">Comprar ahora</div><div class="mcta alt">Hablar con un asesor</div>'
    }
  };
  const seg = $('.seg'), pill = $('.pill', seg), msg = $('#msg'), reply = $('#reply');
  const btns = $$('button', seg);
  const movePill = b => { pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft - 5}px)`; };
  const setCanal = (key, animate = true) => {
    const d = canales[key];
    btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.c === key));
    movePill(btns.find(b => b.dataset.c === key));
    $('#canal-lbl').textContent = d.lbl;
    $('#canal-kpi').textContent = d.kpi;
    $('#canal-sub').textContent = d.sub;
    reply.classList.remove('show');
    const paint = () => {
      msg.className = 'msg ' + d.cls; msg.innerHTML = d.html;
      reply.textContent = d.reply;
      if (d.reply) requestAnimationFrame(() => reply.classList.add('show'));
    };
    if (animate && !reduce) { msg.classList.add('swap'); setTimeout(paint, 220); } else paint();
  };
  let heroAuto = null, heroIdx = 0;
  const order = ['email', 'sms', 'wa'];
  btns.forEach(b => b.addEventListener('click', () => { clearInterval(heroAuto); heroIdx = order.indexOf(b.dataset.c); setCanal(b.dataset.c); }));
  setCanal('email', false);
  addEventListener('resize', () => movePill(btns.find(b => b.getAttribute('aria-pressed') === 'true')));
  document.fonts?.ready.then(() => movePill(btns.find(b => b.getAttribute('aria-pressed') === 'true')));
  // rota solo hasta que el usuario elija un canal
  if (!reduce) heroAuto = setInterval(() => { heroIdx = (heroIdx + 1) % 3; setCanal(order[heroIdx]); }, 4500);
  }

  /* ---------- acordeón con autoplay ---------- */
  const acc = $('#acc'), accBtns = $$('.acc-btn', acc), vis = $$('.vis');
  const DUR = 6000;
  let cur = 0, timer = null, paused = reduce, hover = false;
  const open = i => {
    cur = i;
    accBtns.forEach((b, j) => {
      b.setAttribute('aria-expanded', j === i);
      const p = $('.prog', b); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
    });
    vis.forEach(v => v.classList.toggle('on', +v.dataset.v === i + 1));
    schedule();
  };
  const schedule = () => {
    clearTimeout(timer);
    if (paused || hover) return;
    timer = setTimeout(() => open((cur + 1) % accBtns.length), DUR);
  };
  accBtns.forEach((b, i) => b.addEventListener('click', () => open(i)));
  // pausa al pasar el mouse o enfocar con teclado (WCAG 2.2.2)
  const stop = () => { hover = true; acc.classList.add('paused'); clearTimeout(timer); };
  const go = () => { hover = false; if (!paused) { acc.classList.remove('paused'); open(cur); } };
  acc.addEventListener('mouseenter', stop); acc.addEventListener('mouseleave', go);
  acc.addEventListener('focusin', stop); acc.addEventListener('focusout', go);
  const tgl = $('#acc-toggle');
  const syncTgl = () => { tgl.textContent = paused ? '▶ Reproducir' : '❚❚ Pausar'; tgl.setAttribute('aria-pressed', paused); acc.classList.toggle('paused', paused); };
  tgl.addEventListener('click', () => { paused = !paused; syncTgl(); paused ? clearTimeout(timer) : open(cur); });
  syncTgl();
  // empieza a correr solo cuando la sección es visible
  new IntersectionObserver(([e]) => { if (e.isIntersecting) open(cur); else clearTimeout(timer); }, { threshold: .35 }).observe(acc);

  // mapa de calor de "mejor hora"
  const heat = $('#heat');
  const vals = [.1,.15,.2,.35,.5,.3,.25,.2,.3,.55,.9,.4, .1,.2,.25,.4,.6,.35,.2,.15,.35,.7,1,.5, .05,.1,.2,.3,.45,.3,.2,.1,.25,.5,.8,.35];
  vals.forEach(a => { const i = document.createElement('i'); if (a === 1) i.className = 'best'; i.style.setProperty('--a', a); heat.appendChild(i); });

  /* ---------- automatización: chispa que recorre el flujo ---------- */
  const flow = $('#flow'), spark = $('#spark'), nodes = $$('.node', flow);
  if (!reduce && spark && spark.animate) {
    let running = false;
    const run = async () => {
      if (running) return; running = true;
      while (running) {
        for (let i = 0; i < nodes.length; i++) {
          nodes.forEach((n, j) => n.classList.toggle('lit', j === i));
          if (getComputedStyle(spark).display === 'none') { await wait(1100); continue; }
          const r = flow.getBoundingClientRect(), n = nodes[i].getBoundingClientRect();
          const x = n.left + n.width / 2 - r.left;
          spark.style.opacity = 1;
          await spark.animate([{ left: spark.style.left || '10%' }, { left: x + 'px' }], { duration: i ? 700 : 1, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }).finished;
          spark.style.left = x + 'px';
          await wait(900);
        }
        spark.style.opacity = 0; nodes.forEach(n => n.classList.remove('lit'));
        await wait(700);
      }
    };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    new IntersectionObserver(([e]) => { if (e.isIntersecting) run(); else running = false; }, { threshold: .4 }).observe(flow);
  }

  /* ---------- simulador de ROI ---------- */
  // tasas ilustrativas por campaña: clic sobre contactos alcanzados
  const TASAS = { email: { clic: .025, nombre: 'Email' }, sms: { clic: .06, nombre: 'SMS' }, wa: { clic: .12, nombre: 'WhatsApp' } };
  const CONV = .035;   // pedidos / clic
  const ALCANCE = { email: 1, sms: .6, wa: .55 }; // % de contactos con opt-in en cada canal
  const fmt = n => n.toLocaleString('es-MX', { maximumFractionDigits: 0 });
  const mxn = n => '$' + fmt(n);
  const con = $('#r-con'), tic = $('#r-tic'), cam = $('#r-cam');
  const fill = r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%');
  let shown = 0, raf;
  const tween = to => {
    cancelAnimationFrame(raf);
    const from = shown, t0 = performance.now(), d = reduce ? 0 : 500;
    const step = t => { const k = d ? Math.min(1, (t - t0) / d) : 1; const e = 1 - Math.pow(1 - k, 3); shown = from + (to - from) * e; $('#o-total').textContent = mxn(shown); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  const calc = () => {
    [con, tic, cam].forEach(fill);
    const c = +con.value, t = +tic.value, m = +cam.value;
    $('#o-con').textContent = fmt(c); $('#o-tic').textContent = mxn(t); $('#o-cam').textContent = m;
    const sel = $$('.toggles input:checked').map(i => i.value);
    let clics = 0, best = null, bestV = 0;
    sel.forEach(k => { const v = c * ALCANCE[k] * TASAS[k].clic * m; clics += v; if (v > bestV) { bestV = v; best = k; } });
    const pedidos = clics * CONV, total = pedidos * t;
    const soloEmail = c * TASAS.email.clic * m * CONV * t;
    tween(total);
    $('#o-clk').textContent = fmt(clics);
    $('#o-ped').textContent = fmt(pedidos);
    $('#o-best').textContent = best ? TASAS[best].nombre : '—';
    $('#o-mult').textContent = sel.length > 1 && soloEmail ? `${(total / soloEmail).toFixed(1)}× lo que venderías solo con email` : sel.length ? 'Agrega otro canal para multiplicar' : 'Elige al menos un canal';
  };
  [con, tic, cam].forEach(r => r.addEventListener('input', calc));
  $$('.toggles input').forEach(i => i.addEventListener('change', calc));
  calc();

  /* ---------- aparición al hacer scroll ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px' });
  $$('.rv').forEach(el => io.observe(el));
})();

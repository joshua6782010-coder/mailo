/* =========================================================
   Mailo · Parrilla de contenido
   Lee el HTML de una parrilla (const posts=[…]) y la muestra en
   calendario, por semanas y como original. Todo queda en este equipo
   (IndexedDB); nada se sube a ningún servidor.
   ========================================================= */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ESTADOS = ['Pendiente', 'En producción', 'En revisión', 'Autorizado', 'Programado', 'Publicado'];
  const COLOR_EST = { 'Pendiente': '#8A90B8', 'En producción': '#4F7BFF', 'En revisión': '#FFB547', 'Autorizado': '#22D3EE', 'Programado': '#7B4DFF', 'Publicado': '#C6FF3D' };
  const PALETA = ['#4F7BFF', '#22D3EE', '#C6FF3D', '#7B4DFF', '#FF8A5C', '#FFB547', '#FF5CA8', '#3DDC97'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  // campos que se muestran en el detalle, en este orden (los demás van al final)
  const CAMPOS = [['audience', 'Audiencia'], ['objective', 'Objetivo'], ['brief', 'Brief'], ['cta', 'Llamado a la acción'], ['check', 'Antes de producir'], ['copy', 'Copy'], ['hashtags', 'Hashtags'], ['notes', 'Notas']];
  const OCULTOS = new Set(['id', 'brand', 'bi', 'date', 'day', 'week', 'phase', 'format', 'title', 'focus']);

  /* ---------------- nube (Firebase, ver nube.js) ---------------- */
  const nube = () => window.MailoNube ? Promise.resolve(window.MailoNube)
    : new Promise((ok, mal) => { addEventListener('nube-lista', () => ok(window.MailoNube), { once: true }); setTimeout(() => mal(new Error('sin conexión')), 15000); });
  let esAdmin = false, meses = [], dejarDeOir = null;

  /* ---------------- lectura del archivo ---------------- */
  // devuelve el texto literal de "nombre = [ … ]" respetando comillas
  const literal = (src, nombre) => {
    const m = new RegExp('\\b' + nombre + '\\s*=\\s*\\[').exec(src);
    if (!m) return null;
    let i = m.index + m[0].length - 1, prof = 0, q = null;
    for (let j = i; j < src.length; j++) {
      const c = src[j];
      if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || c === '`') q = c;
      else if (c === '[' || c === '{') prof++;
      else if ((c === ']' || c === '}') && --prof === 0) return src.slice(i, j + 1);
    }
    return null;
  };
  const arreglo = (src, nombre) => {
    const t = literal(src, nombre); if (!t) return null;
    try { return JSON.parse(t); } catch { }
    try { return JSON.parse(t.replace(/'((?:[^'\\]|\\.)*)'/g, (_, x) => JSON.stringify(x.replace(/\\'/g, "'")))); } catch { return null; }
  };
  const limpiarHtml = html => html.replace(/<script\b[^>]*>(?:(?!<\/script>)[\s\S])*?(__CF\$cv\$params|\/cdn-cgi\/)[\s\S]*?<\/script>/gi, '');

  const analizar = (html, nombreArchivo) => {
    const doc = new DOMParser().parseFromString(html, 'text/html'); // no ejecuta scripts
    let posts = null;
    for (const n of ['posts', 'publicaciones', 'piezas', 'items', 'data']) {
      const a = arreglo(html, n);
      if (Array.isArray(a) && a.length && typeof a[0] === 'object' && ('title' in a[0] || 'titulo' in a[0])) { posts = a; break; }
    }
    const marcas = arreglo(html, 'brands') || arreglo(html, 'marcas');
    const logos = (arreglo(html, 'logos') || []).filter(x => typeof x === 'string' && /^(data:image\/|https:\/\/)/.test(x));
    const colores = arreglo(html, 'colors') || arreglo(html, 'colores');
    const texto = (doc.title + ' ' + (doc.body?.textContent || '')).toLowerCase();
    const mm = new RegExp('(' + MESES.join('|') + ')\\s*(?:de\\s*|·\\s*)?(20\\d\\d)').exec(texto);
    const hoy = new Date();
    doc.querySelectorAll('br').forEach(b => b.replaceWith(' '));
    const h1 = doc.querySelector('h1')?.textContent.trim().replace(/\s+/g, ' ');
    return {
      nombre: nombreArchivo,
      titulo: (doc.title || h1 || nombreArchivo).split('·')[0].trim() || nombreArchivo,
      sub: [doc.title.split('·').slice(1).join('·').trim(), h1].filter(Boolean).join(' — '),
      mesDetectado: !!mm,
      mes: mm ? MESES.indexOf(mm[1]) : hoy.getMonth(),
      anio: mm ? +mm[2] : hoy.getFullYear(),
      posts: posts ? posts.map(normalizar) : null,
      marcas: Array.isArray(marcas) ? marcas : null, logos, colores: Array.isArray(colores) ? colores : null,
      html: limpiarHtml(html)
    };
  };
  const normalizar = p => ({
    ...p,
    id: p.id ?? p.codigo ?? Math.random().toString(36).slice(2, 8),
    title: p.title ?? p.titulo ?? '',
    brand: p.brand ?? p.marca ?? '',
    format: p.format ?? p.formato ?? '',
    focus: p.focus ?? p.enfoque ?? '',
    phase: p.phase ?? p.fase ?? '',
    date: p.date ?? p.dia ?? p.fecha ?? '',
    week: p.week ?? p.semana ?? ''
  });

  /* ---------------- estado ---------------- */
  let P = null;                 // parrilla abierta
  let vista = 'cal', marca = '';
  const estadoDe = p => P.estados?.[p.id] || 'Pendiente';
  const marcasDe = () => P.marcas || [...new Set(P.posts.map(p => p.brand))];
  const colorMarca = b => { const ms = marcasDe(), i = ms.indexOf(b); return (P.colores && P.colores[i] && P.colores.length === ms.length) ? P.colores[i] : PALETA[(i < 0 ? 0 : i) % PALETA.length]; };
  const diaNum = p => { const d = String(p.date); const iso = /^\d{4}-\d{2}-(\d{2})/.exec(d); return iso ? +iso[1] : parseInt(d, 10); };

  /* ---------------- subir (solo administración) ---------------- */
  const idMes = (anio, mes) => `${anio}-${String(mes + 1).padStart(2, '0')}`;
  const nomMes = id => { const [a, m] = id.split('-'); return `${MESES[+m - 1]} ${a}`; };
  const abrirArchivo = async f => {
    if (!f || !esAdmin) return;
    if (!/\.html?$/i.test(f.name) && f.type !== 'text/html') return aviso('Ese archivo no es HTML.');
    const datos = analizar(await f.text(), f.name);
    if (!datos.mesDetectado) {
      const r = prompt('No encontré el mes en el archivo. ¿De qué mes es? (formato AAAA-MM, ej. 2027-01)', idMes(datos.anio, datos.mes));
      const m = /^(20\d\d)-(\d{2})$/.exec(r || ''); if (!m) return;
      datos.anio = +m[1]; datos.mes = +m[2] - 1;
    }
    const id = idMes(datos.anio, datos.mes);
    const previa = meses.find(x => x.id === id);
    if (previa && !confirm(`Ya hay una parrilla de ${nomMes(id)}. ¿Reemplazarla por «${f.name}»?\nLos estados se conservan en las publicaciones con el mismo código.`)) return;
    aviso('Subiendo…', 0);
    try {
      const n = await nube();
      await n.guardar({ ...datos, id, estados: previa?.estados || {} });
      meses = await n.listar();
      await abrirMes(id);
      aviso('Publicada ✓ Ya la ve todo el equipo');
    } catch (e) { console.error(e); aviso('No se pudo subir: ' + (e.code || e.message)); }
  };
  const textoEstado = () => esAdmin ? 'Administración' : 'Solo lectura';
  let tAviso;
  const aviso = (t, ms = 4000) => { const e = $('#pr-estado'); clearTimeout(tAviso); e.textContent = t; e.classList.add('aviso'); if (ms) tAviso = setTimeout(() => { e.textContent = textoEstado(); e.classList.remove('aviso'); }, ms); };

  /* ---------------- abrir un mes publicado ---------------- */
  const pintarMeses = () => {
    $('#pr-mes-sel').innerHTML = meses.map(m => `<option value="${esc(m.id)}">${esc(nomMes(m.id))}</option>`).join('');
    if (P) $('#pr-mes-sel').value = P.id;
  };
  $('#pr-mes-sel').onchange = e => abrirMes(e.target.value);
  const abrirMes = async id => {
    const n = await nube();
    const datos = await n.cargar(id); if (!datos) return;
    P = datos; pintarMeses(); mostrar();
    if (dejarDeOir) dejarDeOir();
    dejarDeOir = n.escuchar(id, d => { // cambios de otros, en vivo
      if (!P || P.id !== id) return;
      const reemplazo = (d.version || 0) !== (P.version || 0); // solo cambia al subir otra parrilla
      if (reemplazo) { abrirMes(id); return; }
      P.estados = d.estados || {}; pintar();
    });
  };

  /* ---------------- vista ---------------- */
  const mostrar = () => {
    $('#pr-vacio').hidden = true; $('#pr-vista').hidden = false;
    document.body.classList.add('con-parrilla');
    marca = '';
    $('#pr-archivo-nom').textContent = P.nombre;
    $('#pr-titulo').textContent = P.titulo;
    $('#pr-sub').textContent = P.sub || '';
    $('#pr-iframe').srcdoc = ''; P._htmlCargado = false;
    const conDatos = !!P.posts;
    $$('.pr-seg [data-v]').forEach(b => { if (b.dataset.v !== 'orig') b.hidden = !conDatos; });
    if (!conDatos) { cambiarVista('orig'); $('#pr-stats').innerHTML = `<div class="pr-nota">No encontré las publicaciones dentro de este archivo, así que se muestra tal cual.</div>`; $('#pr-filtros').hidden = true; $('#pr-marcas').innerHTML = ''; $('#pr-cuenta').textContent = ''; return; }
    $('#pr-filtros').hidden = false;
    llenarFiltros(); pintarMarcas(); pintar();
    cambiarVista(vista === 'orig' ? 'cal' : vista);
    window.scrollTo({ top: 0 });
  };
  const vacio = () => {
    $('#pr-vista').hidden = true; $('#pr-vacio').hidden = false; document.body.classList.remove('con-parrilla'); P = null;
    $('#pr-cargando').hidden = true;
    $('#pr-lead').textContent = esAdmin ? 'Sube el HTML de la parrilla del mes. En cuanto lo subas, todo el equipo la verá en calendario, por semana y por marca.' : 'Aún no hay una parrilla publicada. En cuanto la administración la suba, aparecerá aquí.';
  };
  $('#pr-cambiar').onclick = () => $('#pr-archivo').click();
  $('#pr-borrar').onclick = async () => {
    if (!P || !esAdmin || !confirm(`¿Eliminar la parrilla de ${nomMes(P.id)}? Nadie podrá verla después.`)) return;
    try { const n = await nube(); await n.borrar(P.id); meses = await n.listar(); if (meses.length) abrirMes(meses[0].id); else vacio(); aviso('Eliminada'); }
    catch (e) { aviso('No se pudo eliminar: ' + (e.code || e.message)); }
  };
  const cargarOriginal = async () => {
    if (!P || P._htmlCargado) return; P._htmlCargado = true;
    try { $('#pr-iframe').srcdoc = await (await nube()).html(P.id, P.nHtml || 0); } catch { P._htmlCargado = false; aviso('No se pudo cargar el original'); }
  };

  const opciones = (sel, vals, etiqueta = v => v) => { const s = $(sel), primero = s.options[0].outerHTML; s.innerHTML = primero + vals.map(v => `<option value="${esc(v)}">${esc(etiqueta(v))}</option>`).join(''); };
  const llenarFiltros = () => {
    const u = k => [...new Set(P.posts.map(p => p[k]).filter(v => v !== '' && v != null))];
    opciones('#f-sem', u('week').sort((a, b) => a - b), w => 'Semana ' + String(w).padStart(2, '0'));
    opciones('#f-fmt', u('format').sort());
    opciones('#f-enf', u('focus'));
    opciones('#f-est', ESTADOS);
    ['#f-q', '#f-sem', '#f-fmt', '#f-enf', '#f-est'].forEach(s => $(s).value = '');
  };
  const pintarMarcas = () => {
    const ms = marcasDe();
    $('#pr-marcas').innerHTML = `<button class="pr-chip ${!marca ? 'on' : ''}" data-m="">Todas</button>` + ms.map((b, i) =>
      `<button class="pr-chip ${marca === b ? 'on' : ''}" data-m="${esc(b)}" style="--c:${colorMarca(b)}" title="${esc(b)}">${P.logos[i] ? `<img src="${esc(P.logos[i])}" alt="">` : ''}<span>${esc(b)}</span></button>`).join('');
  };
  $('#pr-marcas').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; marca = b.dataset.m; pintarMarcas(); pintar(); });

  const filtrados = () => {
    const q = $('#f-q').value.trim().toLowerCase(), w = $('#f-sem').value, f = $('#f-fmt').value, t = $('#f-enf').value, s = $('#f-est').value;
    return P.posts.filter(p => (!marca || p.brand === marca) && (!w || String(p.week) === w) && (!f || p.format === f) && (!t || p.focus === t) && (!s || estadoDe(p) === s)
      && (!q || Object.values(p).join(' ').toLowerCase().includes(q)));
  };
  ['#f-q', '#f-sem', '#f-fmt', '#f-enf', '#f-est'].forEach(s => $(s).addEventListener(s === '#f-q' ? 'input' : 'change', () => pintar()));
  $('#f-limpiar').onclick = () => { ['#f-q', '#f-sem', '#f-fmt', '#f-enf', '#f-est'].forEach(s => $(s).value = ''); marca = ''; pintarMarcas(); pintar(); };

  const pintarStats = () => {
    const ps = P.posts, ms = marcasDe();
    const cuenta = k => ps.reduce((o, p) => (o[p[k]] = (o[p[k]] || 0) + 1, o), {});
    const enf = Object.entries(cuenta('focus')).filter(([k]) => k);
    const pub = ps.filter(p => ['Programado', 'Publicado'].includes(estadoDe(p))).length;
    const listos = ps.filter(p => estadoDe(p) !== 'Pendiente').length;
    $('#pr-stats').innerHTML = [
      [ps.length, 'publicaciones'],
      [ms.length, ms.length === 1 ? 'marca' : 'marcas'],
      ...enf.slice(0, 2).map(([k, v]) => [v, k]),
      [`${pub}<small>/${ps.length}</small>`, 'programadas o publicadas', Math.round(pub / ps.length * 100)]
    ].map(([n, l, pct]) => `<div class="pr-stat"><strong>${n}</strong><span>${esc(l)}</span>${pct != null ? `<i class="pr-bar"><b style="width:${pct}%"></b></i>` : ''}</div>`).join('')
      + `<div class="pr-stat pr-stat-est">${ESTADOS.map(e => { const n = ps.filter(p => estadoDe(p) === e).length; return n ? `<span title="${e}"><i style="background:${COLOR_EST[e]}"></i>${e} · ${n}</span>` : ''; }).join('')}<em>${listos} en marcha</em></div>`;
  };

  const tarjeta = (p, mini) => {
    const est = estadoDe(p);
    return mini
      ? `<button class="pr-pz" data-id="${esc(p.id)}" style="--c:${colorMarca(p.brand)}"><span class="pr-pz-m">${esc(p.brand)} · ${esc(p.format)}</span><span class="pr-pz-t">${esc(p.title)}</span><i class="pr-dot" style="background:${COLOR_EST[est]}" title="${esc(est)}"></i></button>`
      : `<button class="pr-card" data-id="${esc(p.id)}" style="--c:${colorMarca(p.brand)}">
          <span class="pr-card-top"><span class="pr-fecha">${esc(p.day || '')} ${esc(p.date)}</span><span class="pr-pills">${p.focus ? `<span class="pr-pill ${/venta/i.test(p.focus) ? 'venta' : ''}">${esc(p.focus)}</span>` : ''}<span class="pr-pill">${esc(p.format)}</span></span></span>
          <span class="pr-card-m">${esc(p.brand)}</span>
          <span class="pr-card-t">${esc(p.title)}</span>
          <span class="pr-card-pie"><span><i class="pr-dot" style="background:${COLOR_EST[est]}"></i>${esc(est)}</span><span class="pr-ver">Ver detalle →</span></span>
        </button>`;
  };

  const pintar = () => {
    if (!P?.posts) return;
    const lista = filtrados();
    $('#pr-cuenta').textContent = `${lista.length} de ${P.posts.length} publicaciones`;
    pintarStats();
    // calendario del mes
    const primero = new Date(P.anio, P.mes, 1), dias = new Date(P.anio, P.mes + 1, 0).getDate();
    const hueco = (primero.getDay() + 6) % 7, hoy = new Date();
    let celdas = DIAS.map(d => `<div class="pr-dsem">${d}</div>`).join('');
    for (let i = 0; i < hueco; i++) celdas += '<div class="pr-dia fuera"></div>';
    for (let d = 1; d <= dias; d++) {
      const del = lista.filter(p => diaNum(p) === d);
      const fin = [5, 6].includes((hueco + d - 1) % 7);
      const esHoy = hoy.getFullYear() === P.anio && hoy.getMonth() === P.mes && hoy.getDate() === d;
      celdas += `<div class="pr-dia ${fin ? 'fin' : ''} ${del.length ? 'con' : 'sin'} ${esHoy ? 'hoy' : ''}"><span class="pr-dn">${d}<small>${DIAS[(hueco + d - 1) % 7]}</small></span>${del.map(p => tarjeta(p, true)).join('')}</div>`;
    }
    $('#pr-cal').innerHTML = `<p class="pr-mes">${MESES[P.mes]} ${P.anio}</p><div class="pr-grid-cal">${celdas}</div>`;
    // semanas
    const semanas = [...new Set(lista.map(p => p.week))].sort((a, b) => a - b);
    $('#pr-sem').innerHTML = lista.length ? semanas.map(w => {
      const g = lista.filter(p => p.week === w).sort((a, b) => diaNum(a) - diaNum(b));
      const ds = g.map(diaNum).filter(n => !isNaN(n)), fase = g.find(p => p.phase)?.phase || '';
      return `<div class="pr-semana"><span class="pr-wn">Semana ${String(w).padStart(2, '0')}</span><span class="pr-wt">${esc(fase)}</span><span class="pr-ln"></span><span class="pr-wr">${ds.length ? String(Math.min(...ds)).padStart(2, '0') + ' — ' + String(Math.max(...ds)).padStart(2, '0') + ' ' + MESES[P.mes].slice(0, 3) : ''}</span></div><div class="pr-cards">${g.map(p => tarjeta(p)).join('')}</div>`;
    }).join('') : '<p class="pr-nada">No hay publicaciones con esos filtros.</p>';
  };

  const cambiarVista = v => {
    vista = v; if (v === 'orig') cargarOriginal();
    $$('.pr-seg [data-v]').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v));
    $('#pr-cal').hidden = v !== 'cal'; $('#pr-sem').hidden = v !== 'sem'; $('#pr-orig').hidden = v !== 'orig';
    const conFiltros = v !== 'orig' && !!P?.posts;
    $('#pr-filtros').hidden = !conFiltros; $('#pr-cuenta').hidden = !conFiltros; $('#pr-marcas').style.visibility = conFiltros ? '' : 'hidden';
  };
  $('.pr-seg').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) cambiarVista(b.dataset.v); });

  /* ---------------- detalle ---------------- */
  let actual = null;
  $('#m-estado').innerHTML = ESTADOS.map(e => `<option>${e}</option>`).join('');
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-id]'); if (!c || !P?.posts) return;
    actual = P.posts.find(p => String(p.id) === c.dataset.id); if (!actual) return;
    $('#m-id').innerHTML = `<i style="background:${colorMarca(actual.brand)}"></i>${esc(actual.brand)} / ${esc(actual.id)}`;
    $('#m-titulo').textContent = actual.title;
    $('#m-meta').innerHTML = [`${actual.day || ''} ${actual.date} ${MESES[P.mes].slice(0, 3)} ${P.anio}`, actual.format, actual.focus, actual.phase].filter(x => String(x).trim()).map(x => `<span class="pr-pill">${esc(x)}</span>`).join('');
    const extra = Object.keys(actual).filter(k => !OCULTOS.has(k) && !CAMPOS.some(([c]) => c === k) && typeof actual[k] !== 'object');
    $('#m-campos').innerHTML = [...CAMPOS, ...extra.map(k => [k, k])].filter(([k]) => actual[k]).map(([k, l]) => `<div class="pr-m-bl"><h4>${esc(l)}</h4><p>${esc(actual[k])}</p></div>`).join('');
    $('#m-estado').value = estadoDe(actual);
    $('#m-estado').disabled = !esAdmin; $('#m-ro').hidden = esAdmin;
    $('#pr-modal').showModal();
  });
  $('#m-estado').onchange = async e => {
    if (!esAdmin) return;
    P.estados = { ...P.estados, [actual.id]: e.target.value }; pintar();
    try { await (await nube()).estado(P.id, actual.id, e.target.value); } catch (err) { aviso('No se guardó el estado: ' + (err.code || err.message)); }
  };
  $('#pr-modal').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  /* ---------------- arrastrar y soltar ---------------- */
  const input = $('#pr-archivo');
  input.addEventListener('change', () => { abrirArchivo(input.files[0]); input.value = ''; });
  const drop = $('#pr-drop');
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  drop.addEventListener('pointermove', e => { const r = drop.getBoundingClientRect(); drop.style.setProperty('--mx', `${e.clientX - r.left}px`); drop.style.setProperty('--my', `${e.clientY - r.top}px`); });
  let arr = 0;
  const conArchivo = e => [...(e.dataTransfer?.types || [])].includes('Files');
  document.addEventListener('dragenter', e => { if (!conArchivo(e) || !esAdmin) return; e.preventDefault(); if (arr++ === 0) { document.body.classList.add('arrastrando'); window.MailoFondo?.estado('atrae'); } });
  document.addEventListener('dragover', e => { if (conArchivo(e) && esAdmin) e.preventDefault(); });
  const fin = () => { arr = 0; document.body.classList.remove('arrastrando'); window.MailoFondo?.estado('base'); };
  document.addEventListener('dragleave', e => { if (conArchivo(e) && --arr <= 0) fin(); });
  document.addEventListener('drop', e => { if (!conArchivo(e) || !esAdmin) return; e.preventDefault(); fin(); abrirArchivo(e.dataTransfer.files[0]); });

  /* ---------------- inicio ---------------- */
  $('#pr-entrar').onclick = async () => { try { await (await nube()).entrar(); } catch (e) { if (e.code !== 'auth/popup-closed-by-user') aviso('No se pudo entrar: ' + (e.code || e.message)); } };
  $('#pr-salir').onclick = async () => (await nube()).salir();
  const aplicarSesion = ({ usuario, admin }) => {
    esAdmin = admin;
    document.body.classList.toggle('es-admin', admin);
    $$('.solo-admin').forEach(b => b.hidden = !admin);
    $('#pr-drop').hidden = !admin;
    $('#pr-entrar').hidden = !!usuario; $('#pr-salir').hidden = !usuario;
    $('#pr-estado').textContent = usuario && !admin ? 'Esta cuenta no administra' : textoEstado();
    if (!P && listo) vacio(); // actualiza el texto del estado vacío
  };
  let listo = false;
  nube().then(async n => {
    if (!n.configurada) { $('#pr-cargando').textContent = 'Falta conectar Mailo con Firebase.'; $('#pr-estado').textContent = 'Sin conexión'; return; }
    n.alCambiarSesion(aplicarSesion);
    meses = await n.listar(); listo = true;
    if (meses.length) await abrirMes(meses[0].id); else vacio();
  }).catch(e => { console.error(e); $('#pr-cargando').textContent = 'No se pudo conectar. Revisa tu internet y recarga la página.'; $('#pr-estado').textContent = 'Sin conexión'; });
  window.__parrilla = { analizar, abrirArchivo, abrirMes };
})();

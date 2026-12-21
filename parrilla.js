/* =========================================================
   Mailo · Parrilla de contenido
   Lee el HTML de una parrilla (const posts=[…]) y la muestra en
   calendario, por semanas y como original. Se guarda en Firebase (nube.js):
   la administración sube; el equipo toma publicaciones y cambia estados;
   cada movimiento queda en el registro para el reporte.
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
  let esAdmin = false, esEditor = false, yo = null, meses = [], dejarDeOir = null, equipo = [];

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
  const respDe = p => P.asignados?.[p.id] || null;
  const iniciales = n => String(n || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('');
  const puedeMover = p => esAdmin || (esEditor && (!respDe(p) || respDe(p).email === yo?.email));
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
  const textoEstado = () => esAdmin ? 'Administración' : esEditor ? `Equipo · ${yo?.nombre || ''}` : yo ? 'Sin permiso de edición' : 'Solo lectura';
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
      P.estados = d.estados || {}; P.asignados = d.asignados || {}; pintar(); if (actual && $('#pr-modal').open) pintarDetalle();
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
    llenarResp();
    ['#f-q', '#f-sem', '#f-fmt', '#f-enf', '#f-est', '#f-resp'].forEach(s => $(s).value = '');
  };
  const llenarResp = () => {
    const v = $('#f-resp').value;
    const gente = [...new Map(Object.values(P.asignados || {}).map(a => [a.email, a.nombre])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
    $('#f-resp').innerHTML = '<option value="">Todos los responsables</option>' + (yo && (esEditor || esAdmin) ? '<option value="@yo">Mis publicaciones</option>' : '')
      + '<option value="@libre">Sin asignar</option>' + gente.map(([e, n]) => `<option value="${esc(e)}">${esc(n)}</option>`).join('');
    $('#f-resp').value = [...$('#f-resp').options].some(o => o.value === v) ? v : '';
  };
  const pintarMarcas = () => {
    const ms = marcasDe();
    $('#pr-marcas').innerHTML = `<button class="pr-chip ${!marca ? 'on' : ''}" data-m="">Todas</button>` + ms.map((b, i) =>
      `<button class="pr-chip ${marca === b ? 'on' : ''}" data-m="${esc(b)}" style="--c:${colorMarca(b)}" title="${esc(b)}">${P.logos[i] ? `<img src="${esc(P.logos[i])}" alt="">` : ''}<span>${esc(b)}</span></button>`).join('');
  };
  $('#pr-marcas').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; marca = b.dataset.m; pintarMarcas(); pintar(); });

  const filtrados = () => {
    const q = $('#f-q').value.trim().toLowerCase(), w = $('#f-sem').value, f = $('#f-fmt').value, t = $('#f-enf').value, s = $('#f-est').value, r = $('#f-resp').value;
    const okResp = p => !r || (r === '@libre' ? !respDe(p) : respDe(p)?.email === (r === '@yo' ? yo?.email : r));
    return P.posts.filter(p => (!marca || p.brand === marca) && (!w || String(p.week) === w) && (!f || p.format === f) && (!t || p.focus === t) && (!s || estadoDe(p) === s) && okResp(p)
      && (!q || Object.values(p).join(' ').toLowerCase().includes(q)));
  };
  ['#f-q', '#f-sem', '#f-fmt', '#f-enf', '#f-est', '#f-resp'].forEach(s => $(s).addEventListener(s === '#f-q' ? 'input' : 'change', () => pintar()));
  $('#f-limpiar').onclick = () => { ['#f-q', '#f-sem', '#f-fmt', '#f-enf', '#f-est', '#f-resp'].forEach(s => $(s).value = ''); marca = ''; pintarMarcas(); pintar(); };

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
      ? `<button class="pr-pz" data-id="${esc(p.id)}" style="--c:${colorMarca(p.brand)}"><span class="pr-pz-m">${esc(p.brand)} · ${esc(p.format)}</span><span class="pr-pz-t">${esc(p.title)}</span>${respDe(p) ? `<span class="pr-ini" title="${esc(respDe(p).nombre)}">${esc(iniciales(respDe(p).nombre))}</span>` : ''}<i class="pr-dot" style="background:${COLOR_EST[est]}" title="${esc(est)}"></i></button>`
      : `<button class="pr-card" data-id="${esc(p.id)}" style="--c:${colorMarca(p.brand)}">
          <span class="pr-card-top"><span class="pr-fecha">${esc(p.day || '')} ${esc(p.date)}</span><span class="pr-pills">${p.focus ? `<span class="pr-pill ${/venta/i.test(p.focus) ? 'venta' : ''}">${esc(p.focus)}</span>` : ''}<span class="pr-pill">${esc(p.format)}</span></span></span>
          <span class="pr-card-m">${esc(p.brand)}</span>
          <span class="pr-card-t">${esc(p.title)}</span>
          <span class="pr-card-pie"><span><i class="pr-dot" style="background:${COLOR_EST[est]}"></i>${esc(est)}</span><span class="pr-ver">${respDe(p) ? `<span class="pr-ini">${esc(iniciales(respDe(p).nombre))}</span>${esc(respDe(p).nombre.split(' ')[0])}` : 'Ver detalle →'}</span></span>
        </button>`;
  };

  const pintar = () => {
    if (!P?.posts) return;
    llenarResp(); const lista = filtrados();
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
    pintarDetalle();
    $('#pr-modal').showModal();
    if (esAdmin) nube().then(n => n.equipo()).then(e => { equipo = e; if ($('#pr-modal').open) pintarDetalle(); }).catch(() => { });
  });
  const pintarDetalle = () => {
    const r = respDe(actual), mio = r && r.email === yo?.email;
    $('#m-resp').textContent = r ? r.nombre : 'Sin asignar';
    $('#m-estado').value = estadoDe(actual);
    $('#m-estado').disabled = !puedeMover(actual);
    $('#m-ro').hidden = puedeMover(actual);
    $('#m-ro').textContent = !yo ? 'Entra con tu cuenta para cambiar el estado.' : (esEditor && r && !mio) ? `La tiene ${r.nombre}. Solo esa persona o la administración pueden moverla.` : 'Tu cuenta no tiene permiso para cambiar estados.';
    const tomar = $('#m-tomar');
    tomar.hidden = !esEditor || (r && !mio);
    tomar.textContent = mio ? 'Soltar' : 'Tomar esta publicación';
    const sel = $('#m-asignar'); sel.hidden = !esAdmin;
    if (esAdmin) {
      const gente = [...equipo]; if (r && !gente.some(g => g.email === r.email)) gente.push(r);
      sel.innerHTML = '<option value="">Sin asignar</option>' + gente.map(g => `<option value="${esc(g.email)}">${esc(g.nombre)}</option>`).join('');
      sel.value = r ? r.email : '';
    }
  };
  $('#m-estado').onchange = async e => {
    if (!puedeMover(actual)) return;
    const de = estadoDe(actual), a = e.target.value, tomar = esEditor && !respDe(actual);
    P.estados = { ...P.estados, [actual.id]: a };
    if (tomar) P.asignados = { ...P.asignados, [actual.id]: { email: yo.email, nombre: yo.nombre } };
    pintar(); pintarDetalle();
    try { await (await nube()).estado(P.id, actual, a, { de, tomar }); aviso(tomar ? 'Guardado · ahora es tuya' : 'Estado guardado'); }
    catch (err) { aviso('No se guardó el estado: ' + (err.code || err.message)); }
  };
  $('#m-tomar').onclick = async () => {
    const r = respDe(actual), mio = r && r.email === yo?.email;
    const persona = mio ? null : { email: yo.email, nombre: yo.nombre };
    P.asignados = { ...P.asignados }; if (persona) P.asignados[actual.id] = persona; else delete P.asignados[actual.id];
    pintar(); pintarDetalle();
    try { await (await nube()).asignar(P.id, actual, persona, r?.nombre || ''); aviso(persona ? 'Ahora es tuya' : 'La soltaste'); }
    catch (err) { aviso('No se pudo: ' + (err.code || err.message)); }
  };
  $('#m-asignar').onchange = async e => {
    if (!esAdmin) return;
    const r = respDe(actual), g = equipo.find(x => x.email === e.target.value) || (r && r.email === e.target.value ? r : null);
    const persona = g ? { email: g.email, nombre: g.nombre } : null;
    P.asignados = { ...P.asignados }; if (persona) P.asignados[actual.id] = persona; else delete P.asignados[actual.id];
    pintar(); pintarDetalle();
    try { await (await nube()).asignar(P.id, actual, persona, r?.nombre || ''); aviso('Responsable guardado'); }
    catch (err) { aviso('No se pudo: ' + (err.code || err.message)); }
  };
  $('#pr-modal').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  /* ---------------- reporte (administración) ---------------- */
  let reg = [];
  const fechaCorta = d => d ? d.toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
  const textoAccion = x => x.accion === 'estado' ? `${x.de || 'Pendiente'} → <b>${esc(x.a)}</b>` : x.accion === 'toma' ? `tomó${x.a && x.a !== x.nombre ? ' para ' + esc(x.a) : ''}` : x.accion === 'suelta' ? 'soltó' : x.accion === 'subida' ? 'subió la parrilla' : esc(x.accion);
  const abrirReporte = async () => {
    if (!esAdmin || !P) return;
    $('#r-mes').textContent = `Reporte · ${nomMes(P.id)}`;
    $('#r-act').innerHTML = '<p class="pr-nada">Cargando…</p>'; $('#pr-reporte').showModal();
    const n = await nube();
    try { [reg, equipo] = await Promise.all([n.registro(P.id), n.equipo()]); } catch (e) { $('#r-act').innerHTML = `<p class="pr-nada">No se pudo leer el registro (${esc(e.code || e.message)}).</p>`; return; }
    // por persona: publicaciones a su cargo y en qué estado van
    const gente = new Map(equipo.map(g => [g.email, { nombre: g.nombre, posts: [], cambios: 0, ultimo: null }]));
    Object.entries(P.asignados || {}).forEach(([id, a]) => { if (!gente.has(a.email)) gente.set(a.email, { nombre: a.nombre, posts: [], cambios: 0, ultimo: null }); gente.get(a.email).posts.push(id); });
    reg.forEach(x => { const g = gente.get(x.email); if (g && x.accion !== 'subida') { g.cambios++; if (!g.ultimo || x.ts > g.ultimo) g.ultimo = x.ts; } });
    const libres = P.posts.filter(p => !respDe(p)).length;
    $('#r-gente').innerHTML = [...gente.entries()].map(([e, g]) => {
      const ps = P.posts.filter(p => g.posts.includes(String(p.id)));
      const pub = ps.filter(p => ['Programado', 'Publicado'].includes(estadoDe(p))).length;
      const est = ESTADOS.map(s => { const k = ps.filter(p => estadoDe(p) === s).length; return k ? `<span><i style="background:${COLOR_EST[s]}"></i>${s} ${k}</span>` : ''; }).join('');
      return `<div class="pr-r-p"><div class="pr-r-p-top"><span class="pr-ini grande">${esc(iniciales(g.nombre))}</span><div><strong>${esc(g.nombre)}</strong><small>${esc(e)}</small></div></div>
        <div class="pr-r-n"><b>${ps.length}</b> a su cargo · <b>${pub}</b> programadas o publicadas · <b>${g.cambios}</b> movimientos</div>
        <div class="pr-r-est">${est || '<span>Sin publicaciones todavía</span>'}</div><small class="pr-r-ult">Último movimiento: ${fechaCorta(g.ultimo)}</small></div>`;
    }).join('') + `<div class="pr-r-p pr-r-libre"><strong>${libres}</strong><span>publicaciones sin responsable</span></div>`;
    $('#r-act').innerHTML = reg.length ? `<table><thead><tr><th>Cuándo</th><th>Quién</th><th>Publicación</th><th>Qué hizo</th></tr></thead><tbody>${reg.map(x =>
      `<tr><td>${fechaCorta(x.ts)}</td><td>${esc(x.nombre)}</td><td>${x.post ? `<span class="pr-r-cod">${esc(x.post)}</span> ` : ''}${esc(x.titulo)}</td><td>${textoAccion(x)}</td></tr>`).join('')}</tbody></table>` : '<p class="pr-nada">Todavía no hay movimientos este mes.</p>';
    pintarEquipo();
  };
  const pintarEquipo = () => {
    $('#r-equipo').innerHTML = equipo.map(g => `<li><span>${esc(g.nombre)}</span><small>${esc(g.email)}</small><button class="mini pr-peligro" type="button" data-quitar="${esc(g.email)}">Quitar</button></li>`).join('') || '<li><small>Nadie todavía.</small></li>';
  };
  $('#pr-reporte-btn').onclick = abrirReporte;
  $('#r-csv').onclick = () => {
    const c = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const filas = [['Fecha', 'Persona', 'Correo', 'Accion', 'Codigo', 'Marca', 'Publicacion', 'De', 'A'].join(','),
      ...reg.map(x => [x.ts ? x.ts.toISOString() : '', x.nombre, x.email, x.accion, x.post, x.marca, x.titulo, x.de, x.a].map(c).join(','))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + filas.join('\n')], { type: 'text/csv' }));
    a.download = `reporte-parrilla-${P.id}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#r-agregar').onclick = async () => {
    const nombre = $('#r-nombre').value.trim(), email = $('#r-email').value.trim().toLowerCase();
    if (!nombre || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return aviso('Escribe nombre y un correo válido');
    try { const n = await nube(); await n.agregarPersona(email, nombre); equipo = await n.equipo(); pintarEquipo(); $('#r-nombre').value = $('#r-email').value = ''; aviso('Agregada al equipo'); }
    catch (e) { aviso('No se pudo agregar: ' + (e.code || e.message)); }
  };
  $('#r-equipo').addEventListener('click', async e => {
    const b = e.target.closest('[data-quitar]'); if (!b || !confirm(`¿Quitar el acceso de ${b.dataset.quitar}? Sus movimientos se conservan en el reporte.`)) return;
    try { const n = await nube(); await n.quitarPersona(b.dataset.quitar); equipo = await n.equipo(); pintarEquipo(); } catch (er) { aviso('No se pudo quitar: ' + (er.code || er.message)); }
  });
  ['#pr-reporte', '#pr-entrada'].forEach(s => $(s).addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); }));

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
  $('#pr-entrar').onclick = () => { $('#e-msg').textContent = ''; $('#pr-entrada').showModal(); };
  $('#e-google').onclick = async () => {
    try { await (await nube()).entrar(); $('#pr-entrada').close(); }
    catch (e) { if (e.code !== 'auth/popup-closed-by-user') $('#e-msg').textContent = 'No se pudo entrar: ' + (e.code || e.message); }
  };
  $('#e-enviar').onclick = async () => {
    const email = $('#e-correo').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#e-msg').textContent = 'Escribe un correo válido.'; return; }
    $('#e-msg').textContent = 'Enviando…';
    try { await (await nube()).enviarEnlace(email); $('#e-msg').textContent = `Listo. Abre el correo que llegó a ${email} (revisa también Correo no deseado) y pulsa el enlace en este mismo equipo.`; }
    catch (e) { $('#e-msg').textContent = 'No se pudo enviar: ' + (e.code || e.message); }
  };
  $('#pr-salir').onclick = async () => (await nube()).salir();
  const aplicarSesion = async ({ usuario, admin, editor }) => {
    esAdmin = admin; esEditor = editor; yo = usuario;
    document.body.classList.toggle('es-editor', editor);
    if (admin) { try { equipo = await (await nube()).equipo(); } catch { equipo = []; } }
    document.body.classList.toggle('es-admin', admin);
    $$('.solo-admin').forEach(b => b.hidden = !admin);
    $('#pr-drop').hidden = !admin;
    $('#pr-entrar').hidden = !!usuario; $('#pr-salir').hidden = !usuario;
    $('#pr-estado').textContent = textoEstado();
    if (P?.posts) { pintar(); if (actual && $('#pr-modal').open) pintarDetalle(); }
    if (!P && listo) vacio(); // actualiza el texto del estado vacío
  };
  let listo = false;
  nube().then(async n => {
    if (!n.configurada) { $('#pr-cargando').textContent = 'Falta conectar Mailo con Firebase.'; $('#pr-estado').textContent = 'Sin conexión'; return; }
    const enlace = await n.completarEnlace();
    if (enlace && enlace !== 'ok') aviso('El enlace ya no sirve (' + enlace + '). Pide uno nuevo.', 8000);
    n.alCambiarSesion(aplicarSesion);
    meses = await n.listar(); listo = true;
    if (meses.length) await abrirMes(meses[0].id); else vacio();
  }).catch(e => { console.error(e); $('#pr-cargando').textContent = 'No se pudo conectar. Revisa tu internet y recarga la página.'; $('#pr-estado').textContent = 'Sin conexión'; });
  window.__parrilla = { analizar, abrirArchivo, abrirMes };
})();

/* Mailo · panel de envío de email HTML */
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const st = { html: '', archivo: '', cfg: null, dests: [], invalidos: [], revision: null };
  const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const kb = n => (n / 1024).toFixed(1) + ' KB';
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------- configuración del servidor ---------------- */
  fetch('/api/config').then(r => r.json()).then(cfg => {
    st.cfg = cfg;
    const e = $('#estado');
    if (cfg.configurado) {
      e.className = 'estado ok'; e.textContent = `Conectado · ${cfg.remitente}`;
      $('#envio-directo').hidden = false;
      $('#info-remitente').innerHTML = `Envío directo desde <b>${esc(cfg.remitente)}</b>${cfg.responder_a ? ` · respuestas a ${esc(cfg.responder_a)}` : ''}`;
      $('#pv-from').textContent = cfg.nombre + ` <${cfg.remitente}>`;
    } else modoOutlook();
  }).catch(modoOutlook);
  function modoOutlook() {
    const e = $('#estado');
    e.className = 'estado outlook'; e.textContent = 'Modo Outlook · sin conexión';
    $('#info-remitente').innerHTML = 'Sale de tu propia cuenta de Outlook. Usa <code>{{nombre}}</code> si llenas el paso 3.';
    $('#pv-from').textContent = 'Tu cuenta de Outlook';
  }

  /* ---------------- 1 · plantilla ---------------- */
  const drop = $('#drop'), archivo = $('#archivo'), codigo = $('#codigo');
  const setHtml = (html, nombre) => {
    st.html = html; st.archivo = nombre || st.archivo;
    if (codigo.value !== html) codigo.value = html;
    drop.classList.toggle('cargado', !!html.trim());
    drop.querySelector('strong').textContent = html.trim() ? (st.archivo || 'Código pegado') : 'Arrastra tu archivo .html';
    drop.querySelector('span').textContent = html.trim() ? 'clic o arrastra otro para reemplazarlo' : 'o haz clic para elegirlo';
    const bytes = new Blob([html]).size;
    $('#info-html').textContent = html.trim() ? `${kb(bytes)} · ${(html.match(/<img\b/gi) || []).length} imágenes` : 'Aún no hay plantilla.';
    actualizar();
  };
  const leer = f => {
    if (!f) return;
    if (!/\.html?$/i.test(f.name) && f.type !== 'text/html') return alert('Elige un archivo .html');
    f.text().then(t => setHtml(t, f.name));
  };
  archivo.addEventListener('change', () => leer(archivo.files[0]));
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => leer(e.dataTransfer.files[0]));
  $('#btn-pegar').addEventListener('click', () => { codigo.hidden = !codigo.hidden; if (!codigo.hidden) codigo.focus(); });
  let tCod;
  codigo.addEventListener('input', () => { clearTimeout(tCod); tCod = setTimeout(() => setHtml(codigo.value, st.archivo || 'Código pegado'), 350); });
  $('#btn-ejemplo').addEventListener('click', () => fetch('plantillas/ejemplo.html').then(r => r.text()).then(t => {
    setHtml(t, 'ejemplo.html');
    if (!$('#asunto').value) { $('#asunto').value = 'Hola {{nombre}}, esto es lo nuevo del mes'; actualizar(); }
  }));

  /* ---------------- 2 · asunto ---------------- */
  $('#asunto').addEventListener('input', () => actualizar());

  /* ---------------- 3 · destinatarios ---------------- */
  const parseLista = txt => {
    const dests = [], invalidos = [], vistos = new Set();
    txt.split(/\r?\n/).forEach((linea, n) => {
      const celdas = linea.split(/[,;\t]/).map(c => c.trim().replace(/^"|"$/g, '')).filter(Boolean);
      if (!celdas.length) return;
      const email = celdas.find(c => c.includes('@'));
      if (!email) { if (n > 0 || !/mail|correo|nombre|name/i.test(linea)) invalidos.push(celdas[0]); return; } // la 1.ª línea puede ser encabezado
      const e = email.toLowerCase();
      if (!EMAIL_RE.test(e)) { invalidos.push(email); return; }
      if (vistos.has(e)) return;
      vistos.add(e);
      dests.push({ email: e, nombre: celdas.find(c => c !== email && !c.includes('@')) || '' });
    });
    return { dests, invalidos };
  };
  const lista = $('#lista');
  lista.addEventListener('input', () => actualizar());
  $('#csv').addEventListener('change', e => e.target.files[0]?.text().then(t => {
    const { dests } = parseLista(t);
    lista.value = dests.map(d => d.nombre ? `${d.email}, ${d.nombre}` : d.email).join('\n');
    actualizar();
  }));

  /* ---------------- 4 · revisión ---------------- */
  const revisar = html => {
    const r = [];
    const add = (nivel, texto, det) => r.push({ nivel, texto, det });
    if (!html.trim()) return [{ nivel: 'info', texto: 'Carga una plantilla para revisarla.' }];
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const imgs = [...doc.querySelectorAll("img")];
    const locales = imgs.filter(i => { const s = (i.getAttribute('src') || '').trim(); return s && !/^(https?:|cid:|data:)/i.test(s); });
    const sinSrc = imgs.filter(i => !(i.getAttribute('src') || '').trim());
    const http = imgs.filter(i => /^http:/i.test(i.getAttribute('src') || ''));
    const data = imgs.filter(i => /^data:/i.test(i.getAttribute('src') || ''));
    const bgLocal = (html.match(/url\(\s*['"]?(?!https?:|data:|cid:)[^)'"]+/gi) || []).length + [...doc.querySelectorAll('[background]')].filter(e => !/^https?:/i.test(e.getAttribute('background'))).length;
    if (locales.length || bgLocal) add('error', `${locales.length + bgLocal} imagen(es) con ruta local`, `Ej.: ${esc((locales[0]?.getAttribute('src') || 'fondo CSS').slice(0, 60))}. El destinatario no podrá verlas: súbelas a internet y usa la URL completa (https://…).`);
    if (sinSrc.length) add('error', `${sinSrc.length} imagen(es) sin dirección (src vacío)`);
    if (data.length) add('aviso', `${data.length} imagen(es) incrustadas en base64`, 'Gmail las bloquea. Mejor súbelas y enlázalas con https://.');
    if (http.length) add('aviso', `${http.length} imagen(es) con http:// sin seguridad`, 'Cámbialas a https:// o algunos correos no las mostrarán.');
    const scripts = doc.querySelectorAll('script').length;
    if (scripts) add('error', `${scripts} script(s) de JavaScript`, 'Ningún correo los ejecuta y pueden mandarte a spam. "Corregir" los quita.');
    const extCss = doc.querySelectorAll('link[rel~="stylesheet"]').length;
    if (extCss) add('aviso', `${extCss} hoja(s) de estilo externas`, 'Los correos las ignoran. "Corregir" las quita; pega ese CSS en un <style>.');
    const estilos = [...doc.querySelectorAll('style')].map(s => s.textContent).join('\n');
    const reglasNoMedia = estilos.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@font-face\s*\{[^}]*\}/g, '');
    if (/\{[^}]*:[^}]*\}/.test(reglasNoMedia)) add('aviso', 'CSS dentro de <style>', 'Outlook y algunas apps lo ignoran. Se pasa a estilos inline al enviar (o pulsa "Corregir").');
    const raros = ['form', 'input', 'video', 'audio', 'iframe', 'object', 'embed', 'canvas'].filter(t => doc.querySelector(t));
    if (raros.length) add('aviso', `Elementos que los correos no soportan: ${raros.map(t => '<' + t + '>').join(', ')}`, 'Usa una imagen con enlace en su lugar.');
    const anchos = [...doc.querySelectorAll('[width],[style*="width"]')].map(e => {
      const a = parseInt(e.getAttribute('width'));
      const m = /(?:^|;)\s*(?:max-)?width\s*:\s*(\d+)px/i.exec(e.getAttribute('style') || '');
      return Math.max(isNaN(a) || /%/.test(e.getAttribute('width') || '') ? 0 : a, m ? +m[1] : 0);
    });
    const cssAnchos = [...estilos.matchAll(/(?:^|[;{\s])width\s*:\s*(\d+)px/gi)].map(m => +m[1]);
    const maxW = Math.max(0, ...anchos, ...cssAnchos);
    if (maxW > 640) add('aviso', `Ancho de ${maxW}px`, 'Lo recomendable es 600px para que no se corte en Outlook ni en el celular.');
    const sinAlt = imgs.filter(i => !i.hasAttribute('alt')).length;
    if (sinAlt) add('aviso', `${sinAlt} imagen(es) sin texto alternativo (alt)`, 'Si el correo bloquea imágenes, no se entiende el mensaje.');
    const bytes = new Blob([html]).size;
    if (bytes > 102 * 1024) add('aviso', `Pesa ${kb(bytes)}`, 'Gmail recorta los correos de más de 102 KB y oculta el final ("Mensaje recortado").');
    if (/@font-face|fonts\.googleapis/i.test(html)) add('info', 'Usa fuentes web', 'Outlook las cambia por Times. Define una fuente de respaldo como Arial.');
    const usaNombre = /\{\{\s*nombre\s*\}\}/.test(html + $('#asunto').value);
    if (usaNombre && st.dests.some(d => !d.nombre)) add('aviso', `${st.dests.filter(d => !d.nombre).length} destinatario(s) sin nombre`, 'Donde dice {{nombre}} quedará vacío. Agrega el nombre después de una coma.');
    const textoPlano = doc.body?.innerText?.trim().length || 0;
    if (imgs.length && textoPlano < 80) add('aviso', 'Casi todo es imagen', 'Los filtros de spam desconfían de correos sin texto. Agrega texto real.');
    if (!/baja|unsubscribe|darte de baja|dejar de recibir/i.test(html)) add('info', 'No hay forma de darse de baja', 'Agrega una línea como "Responde BAJA para no recibir más correos".');
    if (!r.some(x => x.nivel === 'error' || x.nivel === 'aviso')) add('ok', 'Listo para enviar', 'Se verá bien en Gmail, Outlook y el celular.');
    const orden = { error: 0, aviso: 1, info: 2, ok: 3 };
    return r.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  };

  /* --------- inliner: pasa las reglas de <style> a style="" --------- */
  const especificidad = sel => {
    const s = sel.replace(/::?[\w-]+(\([^)]*\))?/g, m => (m.startsWith('::') ? ' ' : ' .x '));
    const ids = (s.match(/#[\w-]+/g) || []).length;
    const cls = (s.match(/\.[\w-]+|\[[^\]]+\]/g) || []).length;
    const tags = (s.replace(/[#.][\w-]+|\[[^\]]+\]/g, ' ').match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length;
    return ids * 10000 + cls * 100 + tags;
  };
  const declaraciones = css => {
    const out = []; let buf = '', prof = 0;
    for (const ch of css) {
      if (ch === '(') prof++; if (ch === ')') prof--;
      if (ch === ';' && !prof) { out.push(buf); buf = ''; } else buf += ch;
    }
    if (buf.trim()) out.push(buf);
    return out.map(d => { const i = d.indexOf(':'); if (i < 0) return null;
      let v = d.slice(i + 1).trim(); const imp = /!important\s*$/i.test(v); v = v.replace(/\s*!important\s*$/i, '');
      return { p: d.slice(0, i).trim().toLowerCase(), v, imp }; }).filter(Boolean);
  };
  const NO_INLINE = /:(hover|active|focus|visited|link|target|checked|before|after|first-line|first-letter|placeholder|-webkit|-moz|root)/i;
  const inlinear = html => new Promise(resolve => {
    const ifr = document.createElement('iframe');
    ifr.setAttribute('sandbox', 'allow-same-origin');
    ifr.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:600px;visibility:hidden';
    document.body.appendChild(ifr);
    ifr.onload = () => {
      const doc = ifr.contentDocument;
      doc.querySelectorAll('script, link[rel~="stylesheet"]').forEach(e => e.remove());
      const reglas = [], conservar = []; let orden = 0;
      for (const sheet of doc.styleSheets) {
        let rules; try { rules = sheet.cssRules; } catch { continue; }
        for (const r of rules) {
          if (r instanceof ifr.contentWindow.CSSStyleRule) {
            const inl = [], keep = [];
            r.selectorText.split(',').map(s => s.trim()).forEach(s => (NO_INLINE.test(s) ? keep : inl).push(s));
            const decl = declaraciones(r.style.cssText);
            inl.forEach(s => reglas.push({ sel: s, spec: especificidad(s), orden: orden++, decl }));
            if (keep.length) conservar.push(`${keep.join(', ')} { ${r.style.cssText} }`);
          } else conservar.push(r.cssText); // @media, @font-face…
        }
      }
      reglas.sort((a, b) => a.spec - b.spec || a.orden - b.orden);
      const originales = new Map([...doc.querySelectorAll('[style]')].map(e => [e, e.getAttribute('style')]));
      const acum = new Map();
      for (const r of reglas) {
        let els; try { els = doc.querySelectorAll(r.sel); } catch { continue; }
        els.forEach(el => {
          if (/^(html|head|style|meta|title)$/i.test(el.tagName)) return;
          let m = acum.get(el); if (!m) acum.set(el, m = new Map());
          r.decl.forEach(d => { const prev = m.get(d.p); if (prev?.imp && !d.imp) return; m.delete(d.p); m.set(d.p, d); });
        });
      }
      acum.forEach((m, el) => {
        const css = [...m.values()].map(d => `${d.p}:${d.v}`).join('; ');
        const orig = originales.get(el);
        el.setAttribute('style', orig ? `${css}; ${orig}` : css);
      });
      doc.querySelectorAll('style').forEach(s => s.remove());
      if (conservar.length) { const s = doc.createElement('style'); s.textContent = '\n' + conservar.join('\n') + '\n'; doc.head.appendChild(s); }
      const dt = doc.doctype ? '<!DOCTYPE html>\n' : '';
      const out = dt + doc.documentElement.outerHTML;
      ifr.remove();
      resolve(out);
    };
    ifr.srcdoc = html;
  });

  $('#btn-corregir').addEventListener('click', async () => {
    const antes = new Blob([st.html]).size;
    const nuevo = await inlinear(st.html);
    setHtml(nuevo, st.archivo);
    mostrar('ok', `<b>Corregido.</b> CSS pasado a inline y scripts quitados (${kb(antes)} → ${kb(new Blob([nuevo]).size)}).`);
  });

  /* ---------------- vista previa ---------------- */
  const vista = $('#vista'), frame = $('#pv-frame');
  const personalizar = (t, d) => t.replace(/\{\{\s*nombre\s*\}\}/g, d?.nombre || '').replace(/\{\{\s*email\s*\}\}/g, d?.email || '');
  let ultimoSrc = '';
  const pintarVista = () => {
    const d = st.dests.find(x => x.email === $('#ver-como').value);
    $('#pv-empty').hidden = !!st.html.trim();
    $('.pv-mail').classList.toggle('vacia', !st.html.trim());
    $('#pv-subj').textContent = personalizar($('#asunto').value, d) || 'Sin asunto';
    $('#pv-to').textContent = 'para: ' + (d ? (d.nombre ? `${d.nombre} <${d.email}>` : d.email) : '—');
    // los enlaces de la vista previa se abren aparte; los scripts no corren (sandbox)
    const src = personalizar(st.html, d).replace(/<head([^>]*)>/i, '<head$1><base target="_blank">');
    if (src !== ultimoSrc) { ultimoSrc = src; vista.srcdoc = src; }
  };
  $$('.mini-seg button').forEach(b => b.addEventListener('click', () => {
    $$('.mini-seg button').forEach(x => x.setAttribute('aria-pressed', x === b));
    frame.classList.toggle('movil', b.dataset.w === 'movil');
  }));
  $('#ver-como').addEventListener('change', pintarVista);

  /* ---------------- estado general ---------------- */
  const actualizar = () => {
    const { dests, invalidos } = parseLista(lista.value);
    st.dests = dests; st.invalidos = invalidos;
    $('#info-lista').textContent = dests.length || invalidos.length
      ? `${dests.length} válido(s)${invalidos.length ? ` · ${invalidos.length} con error: ${invalidos.slice(0, 2).join(', ')}` : ''}`
      : 'Un correo por línea · nombre opcional después de una coma';
    const sel = $('#ver-como'), prev = sel.value;
    sel.innerHTML = '<option value="">(sin destinatario)</option>' + dests.slice(0, 50).map(d => `<option value="${esc(d.email)}">${esc(d.nombre || d.email)}</option>`).join('');
    sel.value = dests.some(d => d.email === prev) ? prev : (dests[0]?.email || '');
    st.revision = revisar(st.html);
    $('#checks').innerHTML = st.revision.map(x => `<li class="${x.nivel}"><div>${esc(x.texto)}${x.det ? `<small>${x.det}</small>` : ''}</div></li>`).join('');
    $('#btn-corregir').disabled = !st.html.trim();
    const errores = st.revision.filter(x => x.nivel === 'error').length;
    const listo = st.html.trim() && $('#asunto').value.trim();
    const max = st.cfg?.max || 200;
    $('#btn-enviar').disabled = !listo || !dests.length || errores > 0 || dests.length > max;
    $('#btn-enviar').textContent = errores ? `Corrige ${errores} error(es) para enviar`
      : dests.length > max ? `Máximo ${max} por envío`
      : `Enviar a ${dests.length || 'la'} ${dests.length === 1 ? 'destinatario' : 'destinatarios'}`.replace('a la destinatarios', 'a la lista');
    $('#btn-prueba').disabled = !listo;
    $('#btn-copiar').disabled = !st.html.trim();
    $('#btn-eml').disabled = !st.html.trim();
    $('#btn-eml').textContent = dests.length > 1 ? `Descargar ${Math.min(dests.length, 10)} borradores de Outlook` : 'Descargar borrador de Outlook';
    pintarVista();
    progreso(errores);
  };

  /* ---------------- progreso de pasos y estado del fondo ---------------- */
  const pasos = $$('.p-steps > .step');
  const progreso = (errores = st.revision?.filter(x => x.nivel === 'error').length || 0) => {
    const html = !!st.html.trim(), asunto = !!$('#asunto').value.trim();
    const avisos = (st.revision || []).filter(x => x.nivel === 'aviso').length;
    const hecho = [html, asunto, st.dests.length > 0, html && errores === 0, !!st.entregado];
    pasos.forEach((p, i) => p.classList.toggle('hecho', hecho[i]));
    // el paso activo es el primero pendiente (el 3 es opcional)
    const activo = [0, 1, 3, 4].find(i => !hecho[i]);
    pasos.forEach((p, i) => p.classList.toggle('activo', i === activo));
    const req = [hecho[0], hecho[1], hecho[3], hecho[4]].filter(Boolean).length;
    $('#p-prog').style.transform = `scaleX(${req / 4})`;
    const estado = !html ? 'vacio' : errores ? 'error' : avisos ? 'aviso' : asunto ? 'listo' : 'cargado';
    window.MailoFondo?.estado(estado);
  };
  const celebrar = () => {
    st.entregado = true; progreso();
    window.MailoFondo?.celebrar();
    const pv = $('.pv-mail'); pv.classList.add('celebra');
    setTimeout(() => pv.classList.remove('celebra'), 2000);
  };

  addEventListener('load', () => progreso()); // el fondo WebGL carga como módulo, después de este archivo

  /* soltar el archivo en cualquier parte de la ventana */
  let arrastres = 0;
  const conArchivo = e => [...(e.dataTransfer?.types || [])].includes('Files');
  document.addEventListener('dragenter', e => { if (!conArchivo(e)) return; e.preventDefault(); if (arrastres++ === 0) { document.body.classList.add('arrastrando'); window.MailoFondo?.estado('atrae'); } });
  document.addEventListener('dragover', e => { if (conArchivo(e)) e.preventDefault(); });
  const soltarFin = () => { arrastres = 0; document.body.classList.remove('arrastrando'); progreso(); };
  document.addEventListener('dragleave', e => { if (!conArchivo(e)) return; if (--arrastres <= 0) soltarFin(); });
  document.addEventListener('drop', e => {
    if (!conArchivo(e)) return; e.preventDefault(); soltarFin();
    if (!drop.contains(e.target)) leer(e.dataTransfer.files[0]);
  });

  /* luz que sigue al cursor en la zona de arrastre */
  drop.addEventListener('pointermove', e => {
    const r = drop.getBoundingClientRect();
    drop.style.setProperty('--mx', `${e.clientX - r.left}px`); drop.style.setProperty('--my', `${e.clientY - r.top}px`);
  });

  /* inclinación 3D suave de la vista previa */
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(pointer:fine)').matches) {
    const pvSec = $('.p-preview'), pvMail = $('.pv-mail');
    pvSec.addEventListener('pointermove', e => {
      const r = pvSec.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      pvMail.style.setProperty('--ry', `${x * 3}deg`); pvMail.style.setProperty('--rx', `${-y * 2.4}deg`);
    });
    pvSec.addEventListener('pointerleave', () => { pvMail.style.setProperty('--ry', '0deg'); pvMail.style.setProperty('--rx', '0deg'); });
  }

  /* ---------------- 5 · enviar ---------------- */
  const mostrar = (tipo, html) => { const r = $('#resultado'); r.hidden = false; r.className = 'resultado ' + tipo; r.innerHTML = html; };
  const enviar = async (destinatarios, prueba) => {
    const html = await inlinear(st.html);   // siempre se envía con CSS inline
    const asunto = (prueba ? '[PRUEBA] ' : '') + $('#asunto').value.trim();
    mostrar('', `Enviando a ${destinatarios.length}…`);
    $$('#btn-enviar, #btn-prueba').forEach(b => b.disabled = true);
    try {
      const resp = await fetch('/api/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ asunto, html, destinatarios, prueba }) });
      const d = await resp.json();
      if (!resp.ok) return mostrar('err', `<b>No se envió.</b> ${esc(d.error || 'Error desconocido')}`);
      const fallos = d.resultados.filter(x => !x.ok);
      mostrar(fallos.length ? 'err' : 'ok',
        (d.simulacion
          ? `<b>Simulación:</b> ${d.enviados} correo(s) guardados en <code>${esc(d.carpeta)}</code>. Ábrelos con doble clic para verlos en tu programa de correo.`
          : `<b>${d.enviados} de ${d.enviados + d.fallidos} enviado(s).</b>`) +
        (fallos.length ? `<ul>${fallos.map(f => `<li>✕ ${esc(f.email)} · ${esc(f.error)}</li>`).join('')}</ul>` : ''));
    } catch (e) {
      mostrar('err', '<b>Sin conexión con el servidor.</b> Ábrelo con <code>python servidor.py</code>.');
    } finally { actualizar(); }
  };
  $('#btn-prueba').addEventListener('click', () => {
    const e = $('#prueba').value.trim().toLowerCase();
    if (!EMAIL_RE.test(e)) { $('#prueba').focus(); return mostrar('err', 'Escribe un correo válido para la prueba.'); }
    const d = st.dests.find(x => x.email === $('#ver-como').value);
    enviar([{ email: e, nombre: d?.nombre || 'Prueba' }], true);
  });
  const dlg = $('#confirmar');
  $('#btn-enviar').addEventListener('click', () => {
    const avisos = st.revision.filter(x => x.nivel === 'aviso').length;
    $('#confirmar-txt').innerHTML = `Se enviará <b>"${esc($('#asunto').value)}"</b> a <b>${st.dests.length}</b> destinatario(s), uno por uno (nadie ve los correos de los demás).` +
      (avisos ? `<br><br>Hay ${avisos} aviso(s) en la revisión.` : '') +
      (st.cfg && !st.cfg.configurado ? '<br><br>Estás en <b>modo simulación</b>: no saldrá ningún correo.' : '');
    dlg.returnValue = ''; dlg.showModal();
  });
  dlg.addEventListener('close', () => { if (dlg.returnValue === 'si') enviar(st.dests, false); });

  /* ---------------- modo Outlook: copiar y borrador .eml ---------------- */
  const destActual = () => st.dests.find(x => x.email === $('#ver-como').value) || st.dests[0];
  const listoParaOutlook = async d => {
    const html = personalizar(await inlinear(st.html), d);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return { html, doc, cuerpo: doc.body.innerHTML, texto: (doc.body.textContent || '').replace(/[\u034f\u00a0]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim() };
  };
  // El portapapeles se escribe en el mismo clic (con promesas) para no perder el permiso del navegador
  // mientras se prepara el HTML; si no se puede, se usa la copia clásica con el contenido ya listo.
  let cache = null;
  const precalentar = async () => {
    if (!st.html.trim()) { cache = null; return; }
    const d = destActual(), clave = st.html + '|' + (d?.email || '');
    if (cache?.clave === clave) return;
    const r = await listoParaOutlook(d);
    cache = { clave, ...r };
  };
  const copiaClasica = cuerpo => {
    const div = document.createElement('div');
    div.contentEditable = 'true';
    div.style.cssText = 'position:fixed;left:-10000px;top:0;width:640px;background:#fff';
    div.innerHTML = cuerpo;
    document.body.appendChild(div);
    const r = document.createRange(); r.selectNodeContents(div);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    const ok = document.execCommand('copy');
    sel.removeAllRanges(); div.remove();
    return ok;
  };
  $('#btn-copiar').addEventListener('click', async () => {
    const d = destActual();
    const listo = listoParaOutlook(d);
    let ok = false;
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': listo.then(x => new Blob([x.cuerpo], { type: 'text/html' })),
        'text/plain': listo.then(x => new Blob([x.texto], { type: 'text/plain' }))
      })]);
      ok = true;
    } catch {
      const x = cache || await listo;
      ok = copiaClasica(x.cuerpo);
    }
    const asunto = personalizar($('#asunto').value.trim(), d);
    if (ok) celebrar();
    mostrar(ok ? 'ok' : 'err', ok
      ? `<b>Copiado ✓</b> Ahora en Outlook: <b>Nuevo correo → Ctrl + V</b>.${asunto ? `<br>Asunto: <code>${esc(asunto)}</code>` : ''}${d ? `<br>Para: <code>${esc(d.email)}</code>` : ''}`
      : '<b>No se pudo copiar.</b> Usa mejor "Descargar borrador de Outlook".');
  });
  $('#btn-copiar').addEventListener('pointerenter', precalentar);
  $('#btn-copiar').addEventListener('focus', precalentar);

  // .eml con X-Unsent: 1 → Outlook lo abre como correo nuevo listo para enviar
  const b64 = s => { const b = new TextEncoder().encode(s); let bin = ''; b.forEach(x => bin += String.fromCharCode(x)); return btoa(bin); };
  const cab = s => /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`;
  const armarEml = (asunto, html, texto, d) => {
    const lim = 'mailo-' + Math.random().toString(36).slice(2);
    const corta = s => s.replace(/.{76}/g, '$&\r\n');
    return [
      'X-Unsent: 1',
      d ? `To: ${d.nombre ? `${cab(d.nombre)} <${d.email}>` : d.email}` : null,
      `Subject: ${cab(asunto || '')}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${lim}"`,
      '',
      `--${lim}`, 'Content-Type: text/plain; charset="utf-8"', 'Content-Transfer-Encoding: base64', '', corta(b64(texto)), '',
      `--${lim}`, 'Content-Type: text/html; charset="utf-8"', 'Content-Transfer-Encoding: base64', '', corta(b64(html)), '',
      `--${lim}--`, ''
    ].filter(x => x !== null).join('\r\n');
  };
  const nombreArchivo = (s, d) => ((s || 'correo') + (d ? ' - ' + (d.nombre || d.email) : '')).replace(/[\\/:*?"<>|]+/g, '').slice(0, 80) + '.eml';
  $('#btn-eml').addEventListener('click', async () => {
    const lista = st.dests.length ? st.dests.slice(0, 10) : [null];
    for (const d of lista) {
      const { html, texto } = await listoParaOutlook(d);
      const asunto = personalizar($('#asunto').value.trim(), d);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([armarEml(asunto, html, texto, d)], { type: 'message/rfc822' }));
      a.download = nombreArchivo(asunto, lista.length > 1 ? d : null);
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      await new Promise(r => setTimeout(r, 300));
    }
    celebrar();
    mostrar('ok', `<b>${lista.length} borrador(es) descargado(s) ✓</b> Ábrelos desde Descargas con doble clic: Outlook los abre como correo nuevo. Revisa y da <b>Enviar</b>.` +
      (st.dests.length > 10 ? '<br>Se descargaron los primeros 10.' : ''));
  });
  window.__mailo = { armarEml, listoParaOutlook }; // para pruebas

  actualizar();
})();

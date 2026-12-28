/* =========================================================
   Mailo · nube de la parrilla (Firebase)
   Lectura pública. Escriben:
   - administración (ADMIN_UIDS): todo
   - equipo (documentos equipo/{correo}): solo toma de publicaciones y estados
   Lo garantizan las reglas de Firestore (firestore.rules), no este archivo.

   parrillas/{AAAA-MM}             datos, estados {post: estado}, asignados {post: {email, nombre}}
   parrillas/{AAAA-MM}/partes/*    logos (l0…) y el HTML original en trozos (h0…)
   parrillas/{AAAA-MM}/registro/*  quién hizo qué y cuándo (solo lo lee la administración)
   equipo/{correo}                 {nombre}: quién puede trabajar la parrilla
   enlinea/, invitaciones/, salas/ batalla de nieve en equipo (batalla-equipo.js), sin correos
   ========================================================= */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch, onSnapshot,
  serverTimestamp, FieldPath, deleteField, query, orderBy, limit, where, updateDoc, arrayUnion, arrayRemove } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { FIREBASE, ADMIN_UIDS } from './nube-config.js?v=2';

const configurada = FIREBASE.projectId && FIREBASE.projectId !== 'PENDIENTE';
const TROZO = 250000; // caracteres por trozo (< 1 MiB por documento aun con acentos)
const CLAVE_CORREO = 'mailo-correo-entrada';

let app, auth, db, usuario = null, rol = null, nombreEquipo = '';
const oyentes = new Set();
const correo = () => (usuario?.email || '').toLowerCase();
const info = () => ({
  usuario: usuario ? { nombre: nombreEquipo || usuario.displayName || usuario.email, uid: usuario.uid, email: correo() } : null,
  admin: rol === 'admin', editor: rol === 'editor', rol
});
const avisar = () => oyentes.forEach(f => f(info()));

if (configurada) {
  app = initializeApp(FIREBASE);
  auth = getAuth(app); db = getFirestore(app);
  onAuthStateChanged(auth, async u => {
    usuario = u; rol = null; nombreEquipo = '';
    if (u && ADMIN_UIDS.includes(u.uid)) rol = 'admin';
    else if (u && u.email) {
      try { const d = await getDoc(doc(db, 'equipo', correo())); if (d.exists()) { rol = 'editor'; nombreEquipo = d.data().nombre || ''; } } catch { }
    }
    avisar();
  });
}

/* llegada desde el enlace del correo */
const completarEnlace = async () => {
  if (!configurada || !isSignInWithEmailLink(auth, location.href)) return null;
  let email = localStorage.getItem(CLAVE_CORREO);
  if (!email) email = prompt('Para terminar de entrar, escribe tu correo:');
  if (!email) return null;
  try {
    await signInWithEmailLink(auth, email.trim(), location.href);
    localStorage.removeItem(CLAVE_CORREO);
    history.replaceState(null, '', location.pathname);
    return 'ok';
  } catch (e) { history.replaceState(null, '', location.pathname); return e.code || 'error'; }
};

const partes = id => collection(db, 'parrillas', id, 'partes');
const quien = () => ({ email: correo(), nombre: info().usuario?.nombre || correo() });

window.MailoNube = {
  configurada,
  info,
  alCambiarSesion: f => { oyentes.add(f); f(info()); return () => oyentes.delete(f); },
  entrar: () => signInWithPopup(auth, new GoogleAuthProvider()),
  enviarEnlace: async email => {
    email = email.trim().toLowerCase();
    await sendSignInLinkToEmail(auth, email, { url: location.origin + location.pathname, handleCodeInApp: true });
    localStorage.setItem(CLAVE_CORREO, email);
  },
  completarEnlace,
  salir: () => signOut(auth),

  /* lista de meses publicados (sin logos ni HTML), del más reciente al más viejo */
  listar: async () => (await getDocs(collection(db, 'parrillas'))).docs.map(d => d.data()).sort((a, b) => b.id.localeCompare(a.id)),

  /* una parrilla con sus logos; el HTML original se pide aparte (pesa más) */
  cargar: async id => {
    const d = await getDoc(doc(db, 'parrillas', id)); if (!d.exists()) return null;
    const p = d.data();
    const ls = await Promise.all(Array.from({ length: p.nLogos || 0 }, (_, i) => getDoc(doc(db, 'parrillas', id, 'partes', 'l' + i))));
    p.logos = ls.map(x => x.data()?.t || '');
    return p;
  },
  html: async (id, n) => (await Promise.all(Array.from({ length: n }, (_, i) => getDoc(doc(db, 'parrillas', id, 'partes', 'h' + i))))).map(x => x.data()?.t || '').join(''),

  /* cambios en vivo (estados, responsables o reemplazo) */
  escuchar: (id, f) => onSnapshot(doc(db, 'parrillas', id), d => d.exists() && f(d.data())),

  guardar: async p => {
    const viejo = await getDocs(partes(p.id));
    const lote = writeBatch(db);
    viejo.forEach(d => lote.delete(d.ref));
    const trozos = []; for (let i = 0; i < p.html.length; i += TROZO) trozos.push(p.html.slice(i, i + TROZO));
    p.logos.forEach((t, i) => lote.set(doc(db, 'parrillas', p.id, 'partes', 'l' + i), { t }));
    trozos.forEach((t, i) => lote.set(doc(db, 'parrillas', p.id, 'partes', 'h' + i), { t }));
    lote.set(doc(db, 'parrillas', p.id), {
      id: p.id, nombre: p.nombre, titulo: p.titulo, sub: p.sub, mes: p.mes, anio: p.anio,
      posts: p.posts || null, marcas: p.marcas || null, colores: p.colores || null,
      estados: p.estados || {}, asignados: p.asignados || {}, nLogos: p.logos.length, nHtml: trozos.length, version: Date.now(),
      actualizado: serverTimestamp(), por: usuario?.displayName || ''
    });
    lote.set(doc(collection(db, 'parrillas', p.id, 'registro')), { ...quien(), accion: 'subida', post: '', titulo: p.nombre, marca: '', de: '', a: '', ts: serverTimestamp() });
    await lote.commit();
  },

  /* cambia el estado y deja constancia; si la publicación está libre, se la asigna a quien la mueve */
  estado: async (id, post, valor, { de = '', tomar = false } = {}) => {
    const lote = writeBatch(db), q = quien();
    const cambios = [new FieldPath('estados', String(post.id)), valor];
    if (tomar) cambios.push(new FieldPath('asignados', String(post.id)), q);
    lote.update(doc(db, 'parrillas', id), ...cambios, 'actualizado', serverTimestamp());
    lote.set(doc(collection(db, 'parrillas', id, 'registro')), { ...q, accion: 'estado', post: String(post.id), titulo: post.title || '', marca: post.brand || '', de, a: valor, ts: serverTimestamp() });
    if (tomar) lote.set(doc(collection(db, 'parrillas', id, 'registro')), { ...q, accion: 'toma', post: String(post.id), titulo: post.title || '', marca: post.brand || '', de: '', a: q.nombre, ts: serverTimestamp() });
    await lote.commit();
  },

  /* tomar o soltar una publicación; la administración puede asignarla a cualquiera (persona = {email, nombre} o null) */
  asignar: async (id, post, persona, de = '') => {
    const lote = writeBatch(db);
    lote.update(doc(db, 'parrillas', id), new FieldPath('asignados', String(post.id)), persona || deleteField(), 'actualizado', serverTimestamp());
    lote.set(doc(collection(db, 'parrillas', id, 'registro')), { ...quien(), accion: persona ? 'toma' : 'suelta', post: String(post.id), titulo: post.title || '', marca: post.brand || '', de, a: persona ? persona.nombre : '', ts: serverTimestamp() });
    await lote.commit();
  },

  /* reporte (solo administración) */
  registro: async id => (await getDocs(query(collection(db, 'parrillas', id, 'registro'), orderBy('ts', 'desc'), limit(1000)))).docs.map(d => ({ ...d.data(), ts: d.data().ts?.toDate?.() || null })),
  equipo: async () => (await getDocs(collection(db, 'equipo'))).docs.map(d => ({ email: d.id, ...d.data() })),
  agregarPersona: (email, nombre) => setDoc(doc(db, 'equipo', email.trim().toLowerCase()), { nombre: nombre.trim() }),
  quitarPersona: email => deleteDoc(doc(db, 'equipo', email)),

  borrar: async id => {
    const lote = writeBatch(db);
    (await getDocs(partes(id))).forEach(d => lote.delete(d.ref));
    lote.delete(doc(db, 'parrillas', id));
    await lote.commit();
  }
};

/* ---------- batalla en equipo: quién está en línea, invitaciones, salas y jugadas ----------
   Cuida la cuota gratuita que comparte con la parrilla: un aviso de presencia cada 2 min
   y un documento por jugada (no por cuadro). */
let desfase = 0; // reloj del servidor menos el de esta computadora
const yo = () => rol ? { uid: usuario.uid, nombre: (info().usuario.nombre || 'Equipo').split('@')[0].slice(0, 40) } : null;
const ref = (...r) => doc(db, ...r), ms = v => v?.toMillis?.() || 0;
window.MailoNube.juego = {
  yo, ahora: () => Date.now() + desfase,
  latir: async (sala = '') => {
    const a = Date.now(), r = ref('enlinea', usuario.uid); await setDoc(r, { ...yo(), sala, visto: serverTimestamp() });
    const b = Date.now(); if (b - a < 4000) { const v = ms((await getDoc(r)).data()?.visto); if (v) desfase = v - (a + b) / 2; }
  },
  irse: () => deleteDoc(ref('enlinea', usuario.uid)),
  enLinea: async () => (await getDocs(collection(db, 'enlinea'))).docs.map(d => ({ ...d.data(), visto: ms(d.data().visto) })),
  oirEnLinea: f => onSnapshot(collection(db, 'enlinea'), q => f(q.docs.map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { ...x, visto: ms(x.visto) }; })), () => { }),
  invitar: (uid, sala) => setDoc(ref('invitaciones', uid), { de: usuario.uid, nombre: yo().nombre, sala, ts: serverTimestamp() }),
  oirInvitacion: f => onSnapshot(ref('invitaciones', usuario.uid), d => { const x = d.data({ serverTimestamps: 'estimate' }); f(x ? { ...x, ts: ms(x.ts) } : null); }, () => { }),
  quitarInvitacion: () => deleteDoc(ref('invitaciones', usuario.uid)),
  crearSala: async () => { const r = doc(collection(db, 'salas')), y = yo(); await setDoc(r, { id: r.id, dentro: [y.uid], nombres: { [y.uid]: y.nombre }, estado: 'espera', ronda: 0, creada: serverTimestamp() }); return r.id; },
  oirSala: (id, f) => onSnapshot(ref('salas', id), d => { const x = d.data({ serverTimestamps: 'none' }); f(x ? { ...x, inicio: ms(x.inicio) } : null); }, () => f(null)),
  entrar: id => updateDoc(ref('salas', id), 'dentro', arrayUnion(usuario.uid), new FieldPath('nombres', usuario.uid), yo().nombre),
  dejar: id => updateDoc(ref('salas', id), 'dentro', arrayRemove(usuario.uid)),
  opciones: (id, opciones) => updateDoc(ref('salas', id), { opciones }),
  iniciar: (id, { ronda, semilla, equipos, juego }) => updateDoc(ref('salas', id), { estado: 'jugando', ronda, semilla, equipos, juego, inicio: serverTimestamp() }),
  jugar: (id, r, e) => setDoc(doc(collection(db, 'salas', id, 'jugadas')), { ...e, r, de: usuario.uid }),
  oirJugadas: (id, r, f) => onSnapshot(query(collection(db, 'salas', id, 'jugadas'), where('r', '==', r)), q => q.docChanges().forEach(c => c.type === 'added' && f(c.doc.data())), () => { }),
  borrarSala: async id => { const js = (await getDocs(collection(db, 'salas', id, 'jugadas'))).docs; for (let i = 0; i < js.length; i += 400) { const l = writeBatch(db); js.slice(i, i + 400).forEach(d => l.delete(d.ref)); await l.commit(); } await deleteDoc(ref('salas', id)); }
};
dispatchEvent(new Event('nube-lista'));

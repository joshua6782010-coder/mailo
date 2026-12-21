/* =========================================================
   Mailo · nube de la parrilla (Firebase)
   Lectura pública; solo las cuentas de ADMIN_UIDS escriben
   (lo garantizan las reglas de Firestore, no este archivo).

   parrillas/{AAAA-MM}            datos: título, posts, marcas, colores, estados
   parrillas/{AAAA-MM}/partes/*   logos (l0…) y el HTML original en trozos (h0…)
   ========================================================= */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, writeBatch, updateDoc, onSnapshot, serverTimestamp, FieldPath } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { FIREBASE, ADMIN_UIDS } from './nube-config.js?v=2';

const configurada = FIREBASE.projectId && FIREBASE.projectId !== 'PENDIENTE';
const TROZO = 250000; // caracteres por trozo (< 1 MiB por documento aun con acentos)

let app, auth, db, usuario = null;
const oyentes = new Set();
if (configurada) {
  app = initializeApp(FIREBASE);
  auth = getAuth(app); db = getFirestore(app);
  onAuthStateChanged(auth, u => { usuario = u; oyentes.forEach(f => f(info())); });
}
const info = () => ({ usuario: usuario ? { nombre: usuario.displayName || usuario.email, uid: usuario.uid } : null, admin: !!usuario && ADMIN_UIDS.includes(usuario.uid) });

const partes = id => collection(db, 'parrillas', id, 'partes');

window.MailoNube = {
  configurada,
  info,
  alCambiarSesion: f => { oyentes.add(f); f(info()); return () => oyentes.delete(f); },
  entrar: () => signInWithPopup(auth, new GoogleAuthProvider()),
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

  /* cambios en vivo (estados o reemplazo) */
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
      estados: p.estados || {}, nLogos: p.logos.length, nHtml: trozos.length, version: Date.now(),
      actualizado: serverTimestamp(), por: usuario?.displayName || ''
    });
    await lote.commit();
  },
  estado: (id, postId, valor) => updateDoc(doc(db, 'parrillas', id), new FieldPath('estados', String(postId)), valor, 'actualizado', serverTimestamp()),
  borrar: async id => {
    const lote = writeBatch(db);
    (await getDocs(partes(id))).forEach(d => lote.delete(d.ref));
    lote.delete(doc(db, 'parrillas', id));
    await lote.commit();
  }
};
dispatchEvent(new Event('nube-lista'));

/* Mailo · rival de la PC para la batalla. Solo decide jugadas; las reglas son las mismas del motor.
   Dificultad media: busca un buen tiro con las cuentas del juego y le agrega un poco de error a la puntería. */
import { ARMAS, TIPOS, FUERZA, GENKI, activa, lista, trayecto, piso, terreno, solido, nivelDe } from './batalla-sim.js?v=12';

export const crearPC = (motor, u, azar = Math.random) => {
  let n = 0, r = { turno: -1 }; const dado = q => azar() < q, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const mandar = e => motor.agregar({ ...e, de: u, n: n++, t: motor.s.t + 1 });
  const pisa = (s, f, a, d) => piso(terreno(s), f.x + Math.cos(a) * d, f.z + Math.sin(a) * d) > s.agua + 26; // hay tierra firme adelante
  const rumboA = (s, f, a) => { for (const g of [0, .5, -.5, 1, -1, 1.6, -1.6]) if (pisa(s, f, a + g, 40) && pisa(s, f, a + g, 80)) return a + g; return null; };
  const anda = a => mandar({ k: 'anda', x: Math.round(Math.cos(a) * 100), y: Math.round(Math.sin(a) * 100) });
  const mejorTiro = (s, f, j) => {
    const riv = s.figs.filter(o => o.eq !== f.eq).sort((a, b) => dist(a, f) - dist(b, f)), mios = s.figs.filter(o => o.eq === f.eq), ops = []; if (!riv.length) return null;
    const vale = (p, W, k) => { let v = 0; const R = W.area + 14, da = (o, m) => { const d = Math.hypot(o.x - p[0], o.y + 16 - p[1], o.z - p[2]); if (d < R) v += Math.min(o.hp, W.fija ? o.max * W.fija : W.golpe * k * Math.min(1, (1 - d / R) * 1.35 + .12)) * m; }; riv.forEach(o => da(o, 1)); mios.forEach(o => da(o, -1.4)); return v; };
    for (const a of Object.keys(ARMAS)) {
      const W = ARMAS[a]; if (W.mueve || !lista(s, j, a)) continue; const k = 1 + .27 * (nivelDe(s, j, a) - 1);
      if (W.cerca) { if (dist(riv[0], f) < 44 && Math.abs(riv[0].y - f.y) < 30) ops.push({ v: 34, a, x: (riv[0].x - f.x) * 10, y: 0, z: (riv[0].z - f.z) * 10 }); continue; }
      if (W.deja) { if (dist(riv[0], f) < 75) ops.push({ v: 40, a, x: 100, y: 0, z: 0, huye: true }); continue; }
      if (W.corre) { if (dist(riv[0], f) < 420) ops.push({ v: 42, a, x: (riv[0].x - f.x) * 10, y: 0, z: (riv[0].z - f.z) * 10 }); continue; }
      for (const o of riv.slice(0, 6)) {
        if (W.cielo) { ops.push({ v: vale([o.x, o.y + 8, o.z], W, k) * (W.cielo > 1 ? 1.5 : 1), a, cielo: [o.x, o.z] }); continue; }
        const dx = o.x - f.x, dy = o.y - f.y - 2, dz = o.z - f.z;
        for (const N of W.recto ? [1] : [34, 48, 66, 88]) {
          let vx = dx / N, vy = dy / N, vz = dz / N; if (W.recto) { const l = Math.hypot(dx, dy, dz) || 1; vx = dx / l * 24; vy = dy / l * 24; vz = dz / l * 24; } else { vy += s.g * (N + 1) / 2; if (!W.mecha) vx -= s.viento * .085 * (N + 1) / 2; } const fu = Math.hypot(vx, vy, vz); if (!W.recto && fu > FUERZA) continue;
          const h = Math.hypot(vx, vz) || 1, p = trayecto(s, f.x + vx / h * 6, f.y + 18, f.z + vz / h * 6, vx, vy, vz, a, W.recto ? 70 : N + 12); let m = p.at(-1), c = 1e9; if (!W.mecha) for (const q of p) { const d = Math.hypot(q[0] - o.x, q[1] - o.y - 16, q[2] - o.z); if (d < c) { c = d; if (d < 20) { m = q; break; } } }
          ops.push({ v: vale(m, W, k) * (W.mecha ? .75 : 1) * (W.balas ? 2.6 : 1), a, x: vx * 100, y: vy * 100, z: vz * 100 });
        }
      }
    }
    ops.sort((a, b) => b.v - a.v); const buenas = ops.filter(o => o.v > 6 && o.v > ops[0].v * .6); return buenas.length ? buenas[Math.floor(azar() * Math.min(4, buenas.length))] : null;
  };
  const dispara = (s, f, j) => {
    const o = mejorTiro(s, f, j); if (!o) { const m = s.figs.filter(q => q.eq !== f.eq).sort((a, b) => dist(a, f) - dist(b, f))[0], a = s.ruleta ? s.act.arma : 'bazuca'; if (!m || !lista(s, j, a)) return mandar({ k: 'pasa' }); if (ARMAS[a].cielo) return mandar({ k: 'fuego', arma: a, x: Math.round(m.x), y: Math.round(m.z) }); const l = dist(m, f) || 1, v = Math.min(1500, 900 + l); return mandar({ k: 'fuego', arma: a, x: Math.round((m.x - f.x) / l * v * .66), y: Math.round(v * .75), id: Math.round((m.z - f.z) / l * v * .66) }); }
    const e = dado(.5) ? .26 : .11, w = () => (azar() - .5) * 2; r.huye = o.huye;
    if (o.cielo) mandar({ k: 'fuego', arma: o.a, x: Math.round(o.cielo[0] + w() * e * 420), y: Math.round(o.cielo[1] + w() * e * 420) });
    else { const g = w() * e * .55, k = 1 + w() * e, c = Math.cos(g), i = Math.sin(g); mandar({ k: 'fuego', arma: o.a, x: Math.round((o.x * c - o.z * i) * k), y: Math.round(o.y * k), id: Math.round((o.x * i + o.z * c) * k) }); }
  };
  /* se llama en cada cuadro, después de avanzar el motor */
  return () => {
    const s = motor.s, i = s.jug.findIndex(j => j.u === u), j = s.jug[i]; if (!j || s.fin) return;
    if (s.fase === 'prepara') { if (j.quedan > 0 && s.t > (7 - j.quedan) * 12 + 8 && r.puse !== j.quedan) { r.puse = j.quedan; const k = Object.keys(TIPOS); mandar({ k: 'crear', tipo: k[Math.floor(azar() * k.length)], x: 0, y: 0 }); } return; }
    if (!s.act || s.act.j !== i) return; const f = activa(s); if (!f) return;
    if (r.turno !== s.turno) r = { turno: s.turno, paso: 0, va: s.t + (s.ruleta ? 40 : 10) + Math.floor(azar() * 10) };
    if (r.paso === 1) { // caminando: se detiene antes del agua y brinca si algo le estorba
      if (!pisa(s, f, r.a, 34)) r.va = 0; else if (f.quieta && s.t % 8 === 0) { if (r.x !== undefined && Math.hypot(f.x - r.x, f.z - r.z) < 3 && !r.salto) { r.salto = true; mandar({ k: 'salta', x: Math.round(Math.cos(r.a) * 100), y: Math.round(Math.sin(r.a) * 100) }); } r.x = f.x; r.z = f.z; }
    }
    if (s.t < r.va) return;
    if (r.paso === 0) {
      if (s.fase !== 'turno') return; if (!j.genki && j.bajas >= GENKI.meta && dado(.35)) { const R = s.figs.filter(o => o.eq !== f.eq), nota = c => R.reduce((q, o) => q + (dist(o, c) < GENKI.area ? o.hp : 0), 0), c = R.sort((a, b) => nota(b) - nota(a))[0]; if (c && nota(c) > 90) { mandar({ k: 'genki', x: Math.round(c.x), y: Math.round(c.z) }); r.paso = 9; return; } } if (j.escudos && dado(.6)) mandar({ k: 'escudo' });
      if (!s.ruleta && dado(.65)) { const c = Object.keys(ARMAS).filter(a => ARMAS[a].costo && !ARMAS[a].mueve && !j.armas[a] && ARMAS[a].costo <= j.copos); if (c.length) mandar({ k: 'arma', arma: c[Math.floor(azar() * c.length)] }); }
      const m = s.figs.filter(o => o.eq !== f.eq).sort((a, b) => dist(a, f) - dist(b, f))[0], d = m ? dist(m, f) : 0, a = m && rumboA(s, f, Math.atan2(m.z - f.z, m.x - f.x) + (azar() - .5) * .9);
      if (m && a !== null && (d > 330 ? dado(.85) : d > 90 && dado(.55))) { r.a = a; r.paso = 1; r.va = s.t + 16 + Math.floor(azar() * 32); anda(a); } else { r.paso = 2; r.va = s.t + 6; }
    } else if (r.paso === 1) { mandar({ k: 'anda', x: 0, y: 0 }); r.paso = 2; r.va = s.t + 8; }
    else if (r.paso === 2) { if (s.fase !== 'turno' || !f.quieta) return; dispara(s, f, j); r.paso = 3; r.va = s.t + 8; }
    else if (r.paso === 3 && s.fase === 'vuela' && f.quieta) { const m = s.figs.filter(o => o.eq !== f.eq).sort((a, b) => dist(a, f) - dist(b, f))[0]; r.paso = 9; if (m && (r.huye || dado(.4))) { const a = rumboA(s, f, Math.atan2(f.z - m.z, f.x - m.x)); if (a !== null) { r.a = a; anda(a); r.paso = 4; r.va = s.t + (r.huye ? 70 : 26); } } }
    else if (r.paso === 4) { mandar({ k: 'anda', x: 0, y: 0 }); r.paso = 9; }
  };
};

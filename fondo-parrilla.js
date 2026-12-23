/* Mailo · fondo de la parrilla: nebulosa y estrellas que se atenúan al leer */
import * as THREE from './js/vendor/three.module.min.js';
import { Resorte, crearNebula, crearEstrellas } from './js/particulas.js';

const canvas = document.getElementById('gl');
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); } catch { renderer = null; }
if (!renderer) document.documentElement.classList.add('no-gl');
else {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(DPR); renderer.setClearColor(0x05060f, 1);
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(40, 1, .1, 100);
  camara.position.z = 6;
  const nebula = crearNebula(), estrellas = crearEstrellas(innerWidth < 900 ? 600 : 1200, DPR);
  escena.add(nebula, estrellas);
  const sDim = new Resorte(0, 1, 1), sT = new Resorte(1.2, .6, 1), sPx = new Resorte(0, 1.2, 1), sPy = new Resorte(0, 1.2, 1);
  let px = 0, py = 0, objT = 1.2;
  addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; py = -(e.clientY / innerHeight * 2 - 1); }, { passive: true });
  window.MailoFondo = { estado: e => { objT = e === 'atrae' ? 2.6 : 1.2; }, paso: dt => cuadro(performance.now(), dt) };
  const ajustar = () => { renderer.setSize(innerWidth, innerHeight, false); camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix(); nebula.material.uniforms.uRes.value.set(innerWidth, innerHeight); };
  addEventListener('resize', ajustar); ajustar();
  let ultimo = performance.now(), t = 0;
  function cuadro(ahora, dtF) {
    const dt = dtF ?? Math.min((ahora - ultimo) / 1000, .05); ultimo = ahora; t += reduce ? 0 : dt;
    // con una parrilla abierta el fondo se oscurece para que se lea mejor
    const dim = sDim.paso(document.body.classList.contains('con-parrilla') ? .75 : 0, dt);
    const nu = nebula.material.uniforms;
    nu.uTime.value = t; nu.uT.value = sT.paso(objT, dt); nu.uDim.value = dim; nu.uMouse.value.set(sPx.paso(px, dt), sPy.paso(py, dt));
    estrellas.material.uniforms.uTime.value = t; estrellas.material.uniforms.uDim.value = dim;
    estrellas.rotation.y = t * .006;
    if (!document.documentElement.classList.contains('cs-abierta')) renderer.render(escena, camara); // descansa mientras la casita ocupa la pantalla
    if (dtF === undefined && !document.hidden) requestAnimationFrame(cuadro);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { ultimo = performance.now(); requestAnimationFrame(cuadro); } });
  requestAnimationFrame(cuadro);
}

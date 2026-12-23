(function(){
  const items = document.querySelectorAll('#cerv-historia .his-item, #cerv-historia .his-aside-card');
  if(!items.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if(e.isIntersecting){ e.target.classList.add('visible'); obs.unobserve(e.target); }});
  }, { threshold: 0, rootMargin: "0px 0px 15% 0px" });
  items.forEach(el => obs.observe(el));

  // Línea de tiempo: se completa al hacer scroll y va marcando cada puntito.
  const track = document.querySelector('#cerv-historia .his-track');
  if(!track) return;
  const hitos = [...track.querySelectorAll('.his-item')];
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pendiente = false;

  function centroDe(item){
    const dot = item.querySelector('.his-dot');
    return dot.offsetTop + item.offsetTop + dot.offsetHeight / 2;
  }

  function actualizar(){
    pendiente = false;
    const inicio = 18;
    const fin = centroDe(hitos[hitos.length - 1]);
    track.style.setProperty('--his-fin', (track.offsetHeight - fin) + 'px');
    const total = Math.max(0, fin - inicio);
    const r = track.getBoundingClientRect();
    const punto = window.innerHeight * 0.6 - r.top;     // altura de lectura en pantalla
    const largo = quieto ? total : Math.min(total, Math.max(0, punto - inicio));
    track.style.setProperty('--his-largo', largo + 'px');
    hitos.forEach(h => h.classList.toggle('alcanzado', centroDe(h) <= inicio + largo + 2));
  }

  function pedir(){ if(!pendiente){ pendiente = true; requestAnimationFrame(actualizar); } }
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir);
  actualizar();
})();

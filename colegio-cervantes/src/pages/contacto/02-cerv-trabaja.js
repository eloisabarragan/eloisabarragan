(function(){
  const fileInput = document.getElementById('trCvInput');
  const fileName  = document.getElementById('trFileName');
  if(fileInput){
    fileInput.addEventListener('change', () => {
      if(fileInput.files.length){ fileName.textContent = '📄 ' + fileInput.files[0].name; fileName.className = 'ok'; }
      else { fileName.textContent = 'Ningún archivo seleccionado'; fileName.className = ''; }
    });
  }
  // Área de interés: selección múltiple
  const area = document.getElementById('trArea');
  const areaTxt = document.getElementById('trAreaTxt');
  const pintarArea = () => {
    const elegidas = [...area.querySelectorAll('input:checked')].map(i => i.nextElementSibling.textContent);
    areaTxt.textContent = elegidas.length ? elegidas.join(', ') : areaTxt.dataset.vacio;
    area.classList.toggle('vacio', !elegidas.length);
  };
  if(area){
    pintarArea();
    area.addEventListener('change', pintarArea);
    document.addEventListener('click', e => { if(area.open && !area.contains(e.target)) area.open = false; });
    area.addEventListener('keydown', e => { if(e.key === 'Escape' && area.open){ area.open = false; area.querySelector('summary').focus(); } });
  }
  const f = document.getElementById('trForm');
  const ok = document.getElementById('trOk');
  const err = document.getElementById('trErr');
  if(f){
    f.addEventListener('submit', async e => {
      e.preventDefault();
      ok.style.display = 'none'; err.style.display = 'none';
      const req = [...f.querySelectorAll('[required]')];
      if(req.some(el => !el.value.trim())){ err.textContent = 'Completá todos los campos obligatorios.'; err.style.display = 'block'; return; }
      if(area && !area.querySelector('input:checked')){ err.textContent = 'Elegí al menos un área de interés.'; err.style.display = 'block'; area.open = true; return; }
      try {
        const res = await cervEnviar(f);
        if(!res.ok) throw new Error();
        ok.style.display = 'block'; f.reset(); if(area){ area.open = false; pintarArea(); }
        fileName.textContent = 'Ningún archivo seleccionado'; fileName.className = '';
      } catch { err.textContent = '❌ Ocurrió un error. Intentá nuevamente o enviá tu CV por mail.'; err.style.display = 'block'; }
    });
  }
  const els = document.querySelectorAll('#cerv-trabaja .tr-anim');
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if(e.isIntersecting){ e.target.classList.add('visible'); obs.unobserve(e.target); }});
  }, { threshold: 0, rootMargin: "0px 0px 15% 0px" });
  els.forEach(el => obs.observe(el));
})();

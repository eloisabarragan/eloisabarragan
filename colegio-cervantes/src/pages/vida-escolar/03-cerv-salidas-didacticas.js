(function(){
  const els=document.querySelectorAll('#cerv-salidas-didacticas .sal-media, #cerv-salidas-didacticas .sal-card');
  if(!els.length) return;
  const obs=new IntersectionObserver(entries=>{ entries.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('visible'); obs.unobserve(e.target); } }); },{threshold: 0, rootMargin: "0px 0px 15% 0px"});
  els.forEach(el=>obs.observe(el));
})();

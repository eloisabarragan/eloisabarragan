(function(){
  const els = document.querySelectorAll('#cerv-proyecto-educativo .pe-hero, #cerv-proyecto-educativo .pe-pilar, #cerv-proyecto-educativo .pe-ejes');
  if(!els.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if(e.isIntersecting){ e.target.classList.add('visible'); obs.unobserve(e.target); }});
  }, { threshold: 0, rootMargin: "0px 0px 15% 0px" });
  els.forEach(el => obs.observe(el));
})();

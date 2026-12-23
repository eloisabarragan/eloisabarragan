(function(){
  const items = document.querySelectorAll('#cerv-primaria-opcionales .po-item');
  if(!items.length) return;
  const io = new IntersectionObserver(entries=>{
    entries.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('is-visible'); io.unobserve(e.target); } });
  }, {threshold: 0, rootMargin: "0px 0px 15% 0px"});
  items.forEach(el=>io.observe(el));
})();

// Page behaviour: project stars in the margin, the phone menu, and tappable constellation stars.
(() => {
  // each project's star lights up as you reach it
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('inview', e.isIntersecting)),
    { rootMargin: '-35% 0px -35% 0px' });
  document.querySelectorAll('.project').forEach(el => io.observe(el));

  // phone menu
  const header = document.querySelector('.nav'), btn = document.querySelector('.menu-btn');
  const setMenu = open => { header.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); };
  btn.addEventListener('click', e => { e.stopPropagation(); setMenu(!header.classList.contains('open')); });
  header.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  // on phones, the first tap on a star shows its name; the second opens the project
  const stars = [...document.querySelectorAll('.star')], phone = matchMedia('(max-width: 759px)');
  stars.forEach(a => a.addEventListener('click', e => {
    if (!phone.matches || a.classList.contains('reveal')) return;
    e.preventDefault();
    stars.forEach(s => s.classList.remove('reveal'));
    a.classList.add('reveal');
  }));
  document.addEventListener('click', e => {
    if (!e.target.closest('.star')) stars.forEach(s => s.classList.remove('reveal'));
    if (!e.target.closest('.nav')) setMenu(false);
  });

})();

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

// Reading focus: the section nearest the reading line stays crisp.
// Project rows and smaller toolkit/education blocks are handled separately.
(() => {
  const units = [...document.querySelectorAll(
    '#experience .sec-head, #experience .project, ' +
    '#work .sec-head, #work .project, ' +
    '#toolkit .sec-head, #toolkit .kit > div, ' +
    '#education .sec-head, #education .two > div, ' +
    '#sky-how .sec-head, #sky-how .how > div, #contact'
  )];
  if (!units.length) return;
  const hero = document.querySelector('.sky');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  units.forEach(unit => unit.classList.add('focus-unit'));
  let pending = false;

  function update() {
    pending = false;
    const readingLine = innerHeight * .46;
    const heroRect = hero && hero.getBoundingClientRect();
    const readingContent = !heroRect || heroRect.bottom < readingLine;
    document.documentElement.classList.toggle('reading-focus-ready', readingContent && !reduceMotion.matches);

    let active = null, best = Infinity;
    if (readingContent) {
      for (const unit of units) {
        const rect = unit.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > innerHeight) continue;
        const distance = rect.top > readingLine ? rect.top - readingLine
          : rect.bottom < readingLine ? readingLine - rect.bottom : 0;
        if (distance < best) { best = distance; active = unit; }
      }
    }
    units.forEach(unit => unit.classList.toggle('is-focused', unit === active));
  }

  const request = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  addEventListener('hashchange', request);
  document.querySelectorAll('details').forEach(d => d.addEventListener('toggle', request));
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', request);
  update();
})();

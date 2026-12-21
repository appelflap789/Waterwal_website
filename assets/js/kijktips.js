(() => {
  const section = document.querySelector('#kijktips');
  const track = section.querySelector('.films');
  const cards = [...track.children];
  const mobile = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = document.createElement('div');
  controls.className = 'filmControls';
  controls.innerHTML = '<button aria-label="Vorige video">←</button><span></span><button aria-label="Volgende video">→</button><button></button>';
  track.after(controls);
  const [prev,next,toggle] = controls.querySelectorAll('button');
  let index = 0, timer, visible = false, paused = reduced.matches;
  function schedule() {
    clearTimeout(timer);
    toggle.textContent = paused ? 'Afspelen' : 'Pauze';
    toggle.setAttribute('aria-label', paused ? 'Automatisch wisselen starten' : 'Automatisch wisselen pauzeren');
    if (mobile.matches && visible && !paused && !document.hidden && !track.contains(document.activeElement))
      timer = setTimeout(() => change(1), 2000);
  }
  function change(dir = 0) {
    const old = cards[index];
    index = (index + dir + cards.length) % cards.length;
    const current = cards[index];
    for (const card of cards) {
      card.getAnimations().forEach(a => a.cancel());
      card.inert = mobile.matches && card !== current;
    }
    if (dir && !reduced.matches && mobile.matches) {
      const motion = { duration: 360, easing: 'ease-in-out' };
      old.animate([{visibility:'visible',transform:'translateX(0)'},{visibility:'visible',transform:'translateX('+(-100*dir)+'%)'}],motion);
      current.animate([{transform:'translateX('+(100*dir)+'%)'},{transform:'translateX(0)'}],motion);
    }
    controls.querySelector('span').textContent = (index+1)+' / '+cards.length;
    schedule();
  }
  prev.onclick = () => change(-1);
  next.onclick = () => change(1);
  toggle.onclick = () => { paused = !paused; schedule(); };
  track.addEventListener('focusin',schedule);
  track.addEventListener('focusout',() => setTimeout(schedule,0));
  track.addEventListener('pointerdown',() => clearTimeout(timer));
  for (const name of ['pointerup','pointercancel']) track.addEventListener(name,schedule);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',() => { paused = reduced.matches; schedule(); });
  mobile.addEventListener('change',() => change());
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(track);
  change();
  section.classList.add('carousel');
})();

(() => {
  const section = document.querySelector('#kijktips');
  const track = section.querySelector('.films');
  const cards = [...track.children];
  const mobile = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0, timer, visible = false, start = null, suppress = false;
  function schedule() {
    clearTimeout(timer);
    if (mobile.matches && visible && !start && !reduced.matches && !document.hidden && !track.contains(document.activeElement))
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
      const motion = { duration: 300, easing: 'ease-in-out' };
      old.animate([{visibility:'visible',transform:'translateX(0)'},{visibility:'visible',transform:'translateX('+(-100*dir)+'%)'}],motion);
      current.animate([{transform:'translateX('+(100*dir)+'%)'},{transform:'translateX(0)'}],motion);
    }
    schedule();
  }
  track.addEventListener('pointerdown', e => {
    suppress = false;
    if (!mobile.matches || !e.isPrimary) return;
    start = {x:e.clientX, y:e.clientY, id:e.pointerId};
    schedule();
  });
  window.addEventListener('pointerup', e => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX-start.x, dy = e.clientY-start.y;
    start = null;
    suppress = Math.abs(dx)>10;
    if (Math.abs(dx)>30 && Math.abs(dx)>Math.abs(dy)) change(dx<0 ? 1 : -1);
    else schedule();
  });
  track.addEventListener('click',e => {
    if (suppress && e.detail) e.preventDefault();
  },true);
  track.addEventListener('pointercancel',() => { start = null; schedule(); });
  track.addEventListener('keydown',e => {
    if (!mobile.matches || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    change(e.key==='ArrowRight' ? 1 : -1);
    cards[index].focus({preventScroll:true});
  });
  track.addEventListener('focusin',schedule);
  track.addEventListener('focusout',() => setTimeout(schedule,0));
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',schedule);
  mobile.addEventListener('change',() => { start=null; change(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(track);
  change();
  section.classList.add('carousel');
})();

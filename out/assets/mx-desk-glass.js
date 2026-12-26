(() => {
  const root = document.documentElement;
  const nav = document.querySelector('header.top nav.hdr-sw');
  const onAccount = location.pathname.replace(/\.html$|\/$/g,'') === '/live';
  if (onAccount) {
    const title = document.querySelector('.head h1');
    if (title && title.textContent.trim() === 'Live & Journal') title.textContent = 'Journal';
  }
  function unify() {
    if (!nav) return;
    const live = nav.querySelector('a.hdr-lv');
    const journal = nav.querySelector('a[href$="#journal"]');
    if (!live) return;
    const label = live.querySelector('span');
    if (label && label.textContent.trim() === 'Live') {
      label.textContent = 'Journal';
      live.title = 'Journal and live account';
      live.setAttribute('aria-label',live.title);
    }
    if (journal && onAccount) {
      journal.classList.add('on');
      journal.setAttribute('aria-current','page');
    }
  }
  unify();
  if (nav) new MutationObserver(unify).observe(nav,{childList:true});
  if (root.dataset.look !== 'liquid') return;
  const sky = document.createElement('div');
  sky.className = 'au-desk-sky';
  sky.setAttribute('aria-hidden','true');
  document.body.prepend(sky);
  function motion() {
    try { root.toggleAttribute('data-au-still',localStorage.mxInk === 'off'); } catch {}
  }
  motion();
  window.addEventListener('storage',motion);
  document.addEventListener('change',()=>requestAnimationFrame(motion));
})();

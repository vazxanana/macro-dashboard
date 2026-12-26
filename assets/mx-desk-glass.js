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
  function modePicker() {
    const legacy = document.getElementById('ms-pf-theme');
    if (!legacy || !window.MS_ACCT) return;
    const group = document.createElement('div');
    group.className = 'au-modes';
    group.setAttribute('role','group');
    group.setAttribute('aria-label','Colour mode');
    group.innerHTML = '<b>Colour mode</b><button type="button" data-mode-choice="dark">Dark</button><button type="button" data-mode-choice="light">Light</button>';
    const buttons = group.querySelectorAll('button');
    function sync() {
      const light = root.dataset.theme === 'light';
      buttons.forEach(button => button.setAttribute('aria-pressed',String((button.dataset.modeChoice === 'light') === light)));
    }
    group.addEventListener('click', event => {
      const mode = event.target.closest('button')?.dataset.modeChoice;
      if (!mode || root.dataset.theme === mode) return;
      if (window.msSetTheme) window.msSetTheme(mode);
      else legacy.click();
      sync();
    });
    legacy.hidden = true;
    legacy.before(group);
    sync();
    new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
  }
  function finish() {
    if (!window.mxLook) return;
    const name = document.querySelector('header.top .brand .hdr-wm b,header.top .mx-logo .wm-a');
    if (name) {
      name.textContent = 'Aureum Desk';
      name.classList.add('au-desk-name');
      const suffix = name.parentElement.querySelector('small');
      if (suffix && suffix.textContent.trim() === 'Desk') suffix.hidden = true;
    }
    modePicker();
    const option = document.querySelector('#ms-pf-lk [data-mx-look="liquid"] span');
    if (option) option.textContent = 'Liquid Glass';
    if (root.dataset.look === 'liquid') addSky();
  }
  if (window.mxLookReady) window.mxLookReady.then(finish);
  else finish();
  function addSky() {
    if (document.querySelector('.au-desk-sky')) return;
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
  }
})();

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
    const picker = document.getElementById('ms-pf-lk');
    const dark = picker?.querySelector('[data-mx-look="standard"]');
    if (!dark || !window.mxLook.solid) return;
    legacy.hidden = true;
    const light = dark.cloneNode(true);
    dark.after(light);
    for (const btn of [dark,light]) {
      const isDark = btn === dark;
      btn.removeAttribute('data-mx-look');
      btn.dataset.solid = isDark ? 'dark' : 'light';
      btn.querySelector('span').textContent = isDark ? 'Dark' : 'Light';
      btn.querySelector('small').textContent = isDark ? 'Solid dark panels' : 'Solid light panels';
      btn.querySelector('i').style.setProperty('--sw',isDark ? 'linear-gradient(135deg,#333945,#0b0d11)' : 'linear-gradient(135deg,#fff,#cbd7ea)');
      btn.addEventListener('click',() => window.mxLook.solid(btn.dataset.solid));
    }
    const sync = () => {
      for (const btn of [dark,light]) {
        const mode = root.dataset.theme === 'light' ? 'light' : 'dark';
        const checked = window.mxLook.get() === 'standard' && btn.dataset.solid === mode;
        if (btn.getAttribute('aria-checked') !== String(checked)) btn.setAttribute('aria-checked',String(checked));
      }
    };
    sync();
    new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
    new MutationObserver(sync).observe(picker,{attributes:true,subtree:true,attributeFilter:['aria-checked']});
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

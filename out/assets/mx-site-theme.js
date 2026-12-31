// Appearance is visual only. Account permissions and page visibility stay with the desk.
(() => {
  const root = document.documentElement;
  const gate = document.getElementById('ms-gate');
  const key = 'mxLastSkin';
  const themes = {dark:'Dark', light:'Light', deep:'Deep Water', glass:'Liquid Glass'};
  let chooser;
  function save(value) {
    try { localStorage.setItem(key,value); } catch {}
  }
  function sync() {
    if (window.mxLook) {
      const skin = root.dataset.look === 'liquid' ? 'glass' :
        root.dataset.look === 'deep' ? 'deep' : root.dataset.theme === 'light' ? 'light' : 'dark';
      root.dataset.deskSkin = skin;
      save(skin);
    } else if (gate && root.hasAttribute('data-gate')) {
      let skin;
      try { skin = localStorage.getItem(key); } catch {}
      root.dataset.deskSkin = Object.hasOwn(themes,skin) ? skin : 'dark';
      if (!chooser) {
        const host = gate.querySelector('.gate-brand');
        if (!host) return;
        chooser = document.createElement('select');
        chooser.setAttribute('aria-label','Sign-in appearance');
        chooser.className = 'desk-gate-theme';
        for (const [value,label] of Object.entries(themes)) chooser.add(new Option(label,value));
        chooser.onchange = () => {save(chooser.value); sync();};
        host.append(chooser);
      }
      chooser.value = root.dataset.deskSkin;
    } else delete root.dataset.deskSkin;
  }
  if (window.mxLookReady) window.mxLookReady.then(sync);
  sync();
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-look','data-theme','data-gate']});
})();

// Charts Pro for somebody new (22 Dec 2026, owner: "build the new visitor improvements"): three things to try, shown once to a guest on a first
// visit. Never over a shared chart or a pop-out, never again once closed or done (kept in this browser only; nothing is sent anywhere).
(function () {
  const KEY = 'cp-new', STEPS = [['mk', 'Mark the structure', 'Breaks, zones and the market cycle, on gold'], ['rp', 'Replay a past day', 'Hide what came next, then step candle by candle'], ['ind', 'Add an indicator', 'Averages, RSI, volume profile and more']];
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return 'off'; } }, put = (v) => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  // what is still to try: null when the card is not to be shown
  function left(saved) { if (saved === 'off') return null; const done = String(saved || '').split(','), L = STEPS.filter((s) => !done.includes(s[0])); return L.length ? L : null; }
  function mount(H) {   // H.run(step), H.host
    let el = null; const first = !get();
    const close = () => { put('off'); if (el) el.remove(); el = null; };
    function paint(full) {
      const L = left(get()); if (!L) { close(); return; }
      if (!el) { el = document.createElement('section'); el.className = 'cp-new'; el.setAttribute('aria-label', 'New here'); H.host.appendChild(el);
        el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.x !== undefined) { close(); return; }
          const k = b.dataset.go; put([...String(get() || '').split(',').filter((x) => x && x !== 'seen'), k].join(',')); paint(false); H.run(k); });
        el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }); }
      el.classList.toggle('pill', !full);
      const X = '<button type="button" class="x" data-x aria-label="Close the tips">×</button>';
      el.innerHTML = full ? `<div class="h"><b>New here? Three things to try</b>${X}</div>` + L.map(([k, t, s]) => `<button type="button" class="s" data-go="${k}"><b>${t}</b><small>${s}</small></button>`).join('') + '<p>Free, no account needed. For learning and paper trading.</p>'
        : `<button type="button" class="n" data-go="${L[0][0]}"><small>Try next</small> <b>${L[0][1]}</b></button>${X}`;
    }
    if (!left(get())) return; if (first) put('seen'); paint(first);
  }
  const api = { left, mount, STEPS }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.CPGuest = api;
})();

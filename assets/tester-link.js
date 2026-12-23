// The Desk's Astraea links (17 Dec 2026, owner: "I dont see Astraea button on main page"): the strategy tester (/tester) is for the owner and the
// "macro" account only, so its links in the header switch and Home's places row start hidden and show for those two. The page itself
// checks again (tester.html), and the server too (api/tester.js): this only decides whether a button is drawn.
// Studio (/studio, 23 Dec 2026, owner: "on the tab with the others") is for every signed-in member: its links show here too.
(function () {
  var links = function () { return document.querySelectorAll('[data-tester]'); };
  function show(on) { links().forEach(function (a) { a.hidden = !on; }); }
  fetch('/api/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (me) {
    var u = me && me.account && me.account.u; document.querySelectorAll('[data-studio]').forEach(function (a) { a.hidden = !u || me.account.role === 'public'; }); show(u === 'owner' || u === 'macro' || u === 'fred');
  }).catch(function () { show(false); });
})();

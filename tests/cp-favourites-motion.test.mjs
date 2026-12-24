import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('favourite tray reveals on hover and toggle, glides and stays open while dragged', () => {
  const src = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8');
  assert.match(css, /prefers-reduced-motion:no-preference[^}]+\.fav-tray \{ transition:max-width/);
  assert.match(css, /pointer:coarse[^}]+--fav-size:44px/);
  const motion = src.slice(src.indexOf('  function favMotion('), src.indexOf('  function favs('));
  const rectangle = (left = 0, width = 36) => ({
    getBoundingClientRect() { return { left, width, top: 4, height: 36, right: left + width }; },
    matches() { return this.focusVisible === true; }
  });
  const cursor = {
    ...rectangle(4), attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    focus() { document.activeElement = this; el.fire('focusin', { target: this }); },
    closest() { return this; }
  };
  const draw = { ...rectangle(60), closest(s) { return s.includes('data-dt') ? this : null; } };
  const tray = {
    active: null, hover: null, inert: true,
    contains(x) { return x === draw; },
    querySelector(s) { return s.includes(':hover') ? this.hover : this.active; }
  };
  const values = {}, classes = new Set(), handlers = {};
  const el = {
    ...rectangle(0, 200), clientLeft: 0, clientTop: 0,
    addEventListener(k, h) { handlers[k] = h; },
    fire(k, e = {}) { handlers[k](e); },
    querySelector(s) { return s === '.fav-tray' ? tray : cursor; },
    contains(x) { return x === draw || x === cursor; },
    classList: { add(k) { classes.add(k); }, toggle(k, v) { v ? classes.add(k) : classes.delete(k); }, contains(k) { return classes.has(k); } },
    style: { setProperty(k, v) { values[k] = v; } }
  };
  const docHandlers = {};
  const document = { activeElement: null, addEventListener(k, h) { docHandlers[k] = h; } };
  const sync = vm.runInNewContext(motion + '; favMotion(el)', { document, el });
  const expanded = (open) => {
    assert.equal(cursor.attrs['aria-expanded'], String(open));
    assert.equal(tray.inert, !open);
  };
  sync();
  expanded(false);
  assert.equal(values['--fav-x'], '4px');
  el.fire('pointerenter', { pointerType: 'mouse' });
  expanded(true);
  el.fire('pointerover', { pointerType: 'mouse', target: draw });
  assert.equal(values['--fav-x'], '60px');
  el.fire('fav-drag', { detail: true });
  el.fire('pointerleave', { pointerType: 'mouse' });
  expanded(true);
  el.fire('fav-drag', { detail: false });
  expanded(false);
  el.fire('pointerenter', { pointerType: 'touch' });
  expanded(false);
  el.fire('click', { target: cursor, detail: 1 });
  expanded(true);
  tray.active = draw;
  sync();
  assert.equal(values['--fav-x'], '60px');
  docHandlers.pointerdown({ target: {} });
  expanded(false);
  el.fire('click', { target: cursor, detail: 0 });
  expanded(true);
  document.activeElement = draw;
  el.fire('focusin', { target: draw });
  el.fire('keydown', { key: 'Escape', preventDefault() {}, stopPropagation() {} });
  expanded(false);
  assert.equal(document.activeElement, cursor);
});

test('in full screen the floating tools stay inside the body, where the page styles reach them', () => {
  const src = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8'), line = /const fsHost = (\(\) => .*);/.exec(src)[1];
  const root = {}, body = {}, pane = {}, host = (full) => vm.runInNewContext(`(${line})()`, { document: { fullscreenElement: full, documentElement: root, body, querySelector: () => null } });
  assert.equal(host(root), body); assert.equal(host(null), body); assert.equal(host(pane), pane);
});

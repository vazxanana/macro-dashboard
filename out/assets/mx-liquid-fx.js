/* Liquid's ink and smoke (23 Dec 2026, owner: "I want the same effect he got like glass Smokey liquid"). Loaded by mx-look.js only
   while the Liquid theme is on. One layer behind every page's cards (z-index -1, never in the way of a click):
   - ink: a drop follows the pointer, stretches, then breaks up into smoke. A small fluid simulation on the graphics card (velocity,
     swirl, pressure, dye), written for this file. It runs only while there is ink to move and stops by itself;
   - smoke: two soft drifting textures, so the glass has something to blur on a phone or without a graphics card;
   - the word behind the page, seen for a moment while a view of the Desk wipes in.
   Nothing moves with "reduce motion", or with the member's own switch off (localStorage mxInk = 'off'). */
(function () {
  'use strict';
  var R = document.documentElement, W = window, still = W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  function off() { try { return localStorage.getItem('mxInk') === 'off'; } catch (e) { return false; } }
  function dark() { return R.dataset.theme === 'dark' || R.dataset.theme === 'midnight'; }
  // the member's own colour (assets/mx-look.js), lighter on the dark side; without one the ink is black, or near white
  function shade(d) { var h = W.mxLiquid && W.mxLiquid.get().ink; if (!/^#[0-9a-f]{6}$/i.test(h || '')) return d ? [.93, .94, .95] : [.02, .02, .02]; return [1, 3, 5].map(function (i) { var v = parseInt(h.slice(i, i + 2), 16) / 255; return d ? v + (1 - v) * .35 : v; }); }
  var box, cv, word, ink = null;

  // a cloud texture: a few octaves of smooth noise, dense in the middle of each wisp and clear between them
  function cloud(seed) {
    var w = 256, h = 160, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; if (!x) return '';
    function r(i, j, k) { var n = Math.sin(i * 127.1 + j * 311.7 + (k + seed) * 74.7) * 43758.5453; return n - Math.floor(n); }
    function noise(u, v, k, per) { var i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); var i1 = (i + 1) % per; i %= per;
      return (r(i, j, k) * (1 - a) + r(i1, j, k) * a) * (1 - b) + (r(i, j + 1, k) * (1 - a) + r(i1, j + 1, k) * a) * b; }
    var im = x.createImageData(w, h), p = 0;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var s = 0, amp = .5, per = 4; for (var k = 0; k < 5; k++) { s += amp * noise(i / w * per, j / h * per * .7, k, per); amp *= .5; per *= 2; }
      var edge = Math.sin(Math.PI * i / w) * Math.sin(Math.PI * j / h), a = Math.max(0, s - .42) * 3.1 * edge;
      im.data[p + 3] = Math.min(255, a * 255); p += 4;
    }
    x.putImageData(im, 0, 0); return c.toDataURL('image/png');
  }

  function Ink(canvas) {
    var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: R.dataset.lqSoft === undefined });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    var VS = '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}', H = '#version 300 es\nprecision highp float;precision highp sampler2D;in vec2 v;out vec4 o;uniform vec2 px;';
    function sh(t, s) { var q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); return q; }
    var vs = sh(gl.VERTEX_SHADER, VS), bad = false;
    function prog(fs) {
      var g = gl.createProgram(), u = {}; gl.attachShader(g, vs); gl.attachShader(g, sh(gl.FRAGMENT_SHADER, H + fs)); gl.bindAttribLocation(g, 0, 'p'); gl.linkProgram(g);
      if (!gl.getProgramParameter(g, gl.LINK_STATUS)) { bad = true; return null; }
      for (var i = 0, n = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS); i < n; i++) { var a = gl.getActiveUniform(g, i).name; u[a] = gl.getUniformLocation(g, a); }
      return { g: g, u: u };
    }
    var P = {
      splat: prog('uniform sampler2D t;uniform vec2 a,b;uniform float ar,r;uniform vec4 c;void main(){vec2 s=vec2(ar,1.),q=(v-a)*s,d=(b-a)*s;float h=clamp(dot(q,d)/max(dot(d,d),1e-7),0.,1.);float m=exp(-dot(q-d*h,q-d*h)/r);o=texture(t,v)+c*m;}'),
      advect: prog('uniform sampler2D t,vel;uniform float dt,k;uniform vec2 vp;void main(){o=texture(t,v-dt*texture(vel,v).xy*vp)/(1.+k*dt);}'),
      curl: prog('uniform sampler2D vel;void main(){float l=texture(vel,v-vec2(px.x,0.)).y,r=texture(vel,v+vec2(px.x,0.)).y,b=texture(vel,v-vec2(0.,px.y)).x,t=texture(vel,v+vec2(0.,px.y)).x;o=vec4(.5*(r-l-t+b));}'),
      swirl: prog('uniform sampler2D vel,w;uniform float dt,k;void main(){float l=abs(texture(w,v-vec2(px.x,0.)).x),r=abs(texture(w,v+vec2(px.x,0.)).x),b=abs(texture(w,v-vec2(0.,px.y)).x),t=abs(texture(w,v+vec2(0.,px.y)).x),c=texture(w,v).x;vec2 f=vec2(t-b,l-r);f=f/(length(f)+1e-4)*k*c;o=vec4(clamp(texture(vel,v).xy+f*dt,-900.,900.),0.,1.);}'),
      div: prog('uniform sampler2D vel;void main(){float l=texture(vel,v-vec2(px.x,0.)).x,r=texture(vel,v+vec2(px.x,0.)).x,b=texture(vel,v-vec2(0.,px.y)).y,t=texture(vel,v+vec2(0.,px.y)).y;o=vec4(.5*(r-l+t-b));}'),
      press: prog('uniform sampler2D q,d;void main(){o=vec4((texture(q,v-vec2(px.x,0.)).x+texture(q,v+vec2(px.x,0.)).x+texture(q,v-vec2(0.,px.y)).x+texture(q,v+vec2(0.,px.y)).x-texture(d,v).x)*.25);}'),
      grad: prog('uniform sampler2D q,vel;void main(){vec2 g=vec2(texture(q,v+vec2(px.x,0.)).x-texture(q,v-vec2(px.x,0.)).x,texture(q,v+vec2(0.,px.y)).x-texture(q,v-vec2(0.,px.y)).x)*.5;o=vec4(texture(vel,v).xy-g,0.,1.);}'),
      // thick dye is ink with an edge, thin dye is smoke
      show: prog('uniform sampler2D t;uniform vec3 c;uniform float top;void main(){float d=max(texture(t,v).x,0.),core=smoothstep(.42,.60,d),smoke=1.-exp(-d*1.25),a=max(core*top,smoke*.62*top);o=vec4(c*a,a);}')
    };
    if (bad) return null;
    var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    function tex(w, h) {
      var t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) bad = true; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t: t, f: f, w: w, h: h };
    }
    function pair(w, h) { return { a: tex(w, h), b: tex(w, h), swap: function () { var q = this.a; this.a = this.b; this.b = q; } }; }
    function drop(q) { if (!q) return; (q.a ? [q.a, q.b] : [q]).forEach(function (e) { gl.deleteTexture(e.t); gl.deleteFramebuffer(e.f); }); }
    var vel, dye, pr, dv, cu, asp = 1, quality = 1;
    function size() {
      [vel, dye, pr, dv, cu].forEach(drop); var w = Math.max(1, W.innerWidth), h = Math.max(1, W.innerHeight); asp = w / h; canvas.width = Math.round(w * quality); canvas.height = Math.round(h * quality);
      var s = 112, d = Math.round(Math.min(560, h * .75) * quality), g = function (n) { return [Math.round(n * Math.max(1, asp)), Math.round(n * Math.max(1, 1 / asp))]; }, a = g(s), b = g(d);
      vel = pair(a[0], a[1]); pr = pair(a[0], a[1]); dv = tex(a[0], a[1]); cu = tex(a[0], a[1]); dye = pair(Math.min(b[0], 1400), Math.min(b[1], 1400));
    }
    size(); if (bad) return null;
    function draw(p, to, set) {
      gl.useProgram(p.g); if (to) { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); } else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); }
      var unit = 0; for (var k in set) { var u = p.u[k], x = set[k]; if (u == null) continue; if (x && x.t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x.t); gl.uniform1i(u, unit++); } else if (x.length) gl['uniform' + x.length + 'fv'](u, x); else gl.uniform1f(u, x); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    var raf = 0, last = 0, until = 0, slow = 0, seen = 0, X = 0, Y = 0, tx = 0, ty = 0, here = false, dead = false;
    function put(x0, y0, x1, y1, amount, r, push) {
      var w = W.innerWidth, h = W.innerHeight, a = [x0 / w, 1 - y0 / h], b = [x1 / w, 1 - y1 / h];
      draw(P.splat, vel.b, { t: vel.a, a: a, b: b, ar: asp, r: r * 2.2, c: [(x1 - x0) * push, (y0 - y1) * push, 0, 0] }); vel.swap();
      draw(P.splat, dye.b, { t: dye.a, a: a, b: b, ar: asp, r: r, c: [amount, 0, 0, 0] }); dye.swap();
    }
    function frame(now) {
      raf = 0; if (dead) return; var ms = last ? now - last : 16, dt = Math.min(.025, Math.max(.008, ms / 1000)); last = now;
      // a machine that cannot keep up draws it smaller, then not at all
      if (ms < 250) { seen++; if (ms > 36) slow++; if (seen >= 50) { if (slow > 25 && R.dataset.lqSoft === undefined) { if (quality > .6) { quality = .5; size(); } else { api.stop(); return; } } seen = slow = 0; } }
      var s = [1 / vel.a.w, 1 / vel.a.h], S = 112;
      if (here) {   // the drop runs after the pointer, never exactly under it
        var k = 1 - Math.pow(.0009, dt), nx = X + (tx - X) * k, ny = Y + (ty - Y) * k, m = Math.hypot(nx - X, ny - Y);
        if (m > .4) { put(X, Y, nx, ny, Math.min(.30, .10 + m * .010), .00032 + Math.min(.0003, m * .000012), 26); X = nx; Y = ny; }
      }
      draw(P.curl, cu, { px: s, vel: vel.a }); draw(P.swirl, vel.b, { px: s, vel: vel.a, w: cu, dt: dt, k: 17 }); vel.swap();
      draw(P.div, dv, { px: s, vel: vel.a }); for (var i = 0; i < 12; i++) { draw(P.press, pr.b, { px: s, q: pr.a, d: dv }); pr.swap(); }
      draw(P.grad, vel.b, { px: s, q: pr.a, vel: vel.a }); vel.swap();
      var vp = [1 / (S * Math.max(1, asp)), 1 / (S * Math.max(1, 1 / asp))];
      draw(P.advect, vel.b, { t: vel.a, vel: vel.a, dt: dt, k: 1.5, vp: vp }); vel.swap(); draw(P.advect, dye.b, { t: dye.a, vel: vel.a, dt: dt, k: 1.55, vp: vp }); dye.swap();
      var d = dark(); draw(P.show, null, { t: dye.a, c: shade(d), top: d ? .55 : .9 });
      if (now < until) raf = requestAnimationFrame(frame); else { clear(); last = 0; here = false; }
    }
    function clear() { [vel.a, vel.b, dye.a, dye.b, pr.a, pr.b].forEach(function (q) { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); gl.clear(gl.COLOR_BUFFER_BIT); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT); }
    function wake() { if (dead) return; until = performance.now() + 4200; if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
    var api = {
      to: function (x, y) { if (!here) { X = x; Y = y; here = true; } tx = x; ty = y; wake(); },
      drop: function (x, y) { if (dead) return; X = tx = x; Y = ty = y; here = true; put(x - 2, y - 7, x + 2, y + 7, .8, .0011, 16); wake(); },
      size: function () { if (!dead) { size(); clear(); } },
      stop: function () { dead = true; if (raf) cancelAnimationFrame(raf); raf = 0; canvas.style.display = 'none'; }
    };
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); api.stop(); });
    return api;
  }

  // the word behind the page while a view of the Desk wipes in
  var lastView = '', wt = 0;
  function wipe() { var v = (location.hash || '#home').split(/[/?]/)[0]; if (v === lastView) return; var first = !lastView; lastView = v; if (!first) sweep(); }
  function sweep() {
    if (!box || off() || still && still.matches) return;
    R.classList.remove('lq-wipe'); void box.offsetWidth; R.classList.add('lq-wipe'); clearTimeout(wt); wt = setTimeout(function () { R.classList.remove('lq-wipe'); }, 760);
  }
  function start() {
    if (box || !document.body) return;
    box = document.createElement('div'); box.id = 'lq-fx'; box.setAttribute('aria-hidden', 'true');
    [1, 2].forEach(function (n) { var i = document.createElement('i'); i.className = 'lq-s lq-s' + n; var u = cloud(n * 9); if (u) { i.style.webkitMaskImage = i.style.maskImage = 'url("' + u + '")'; } box.appendChild(i); });
    word = document.createElement('b'); word.textContent = 'Aureum.'; box.appendChild(word); cv = document.createElement('canvas'); box.appendChild(cv); document.body.appendChild(box);
    if (document.getElementById('v-journal') && document.getElementById('v-home')) { wipe(); addEventListener('hashchange', wipe); }
    if (off() || still && still.matches) { R.classList.add('lq-still'); return; }
    var tried = false, get = function () { if (!tried) { tried = true; try { ink = Ink(cv); } catch (e) { ink = null; } R.dataset.lqInk = ink ? 'on' : 'none'; if (!ink) cv.remove(); } return ink; };   // made at the first move, not while the page loads
    addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch' && get()) ink.to(e.clientX, e.clientY); }, { passive: true });
    addEventListener('pointerdown', function (e) { if (get()) ink.drop(e.clientX, e.clientY); }, { passive: true });
    var rz = 0; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (ink) ink.size(); }, 250); });
  }
  W.mxInk = { get: function () { return !off(); }, set: function (on) { try { if (on) localStorage.removeItem('mxInk'); else localStorage.setItem('mxInk', 'off'); } catch (e) {} location.reload(); }, wipe: sweep };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
})();

/* The glass bubbles: the pets' skin (22 Dec 2026, owner: "The bubbles make it the new skin of the pets"), after a screenshot of clear and navy glass drops
   that melt into each other. A small ray-marched scene in WebGL, no library: seven drops joined smoothly, bent light inside, a bright rim, a glow in the
   pet's own colour, two eyes on the front drop. Decoration only (aria-hidden). 24 frames a second while it is on screen, slower asleep, one still picture
   when the reader asks for less motion or the machine is slow, and null where WebGL is missing (the pet keeps its drawn body).
   AureumMolecule(host, {size, tint, read, ink}) (ink: the other skin, below) returns {canvas, stop, slow} or null; read() gives {mood, x, y, quiet} (gaze -1..1). */
(function (root) {
  'use strict';
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = 'precision highp float;uniform vec2 r;uniform float t,z0,sq,by,bl;uniform vec2 gz;uniform vec3 K;' +
    'float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}';
  var INK = INK_NOISE +
    'vec3 q(int i){float a=t*.22;vec3 v;if(i==0)v=vec3(-.72,.52+.05*sin(a*2.1),-.1);else if(i==1)v=vec3(-.28+.04*sin(a*1.7),.30,.22);else if(i==2)v=vec3(.12,.66+.04*cos(a*1.9),-.15);else if(i==3)v=vec3(.52,.36,.05+.06*sin(a));else if(i==4)v=vec3(.90,.10+.05*sin(a*2.6),-.12);else if(i==5)v=vec3(.02,-.24+.05*cos(a*1.5),.30);else v=vec3(-.08+.05*sin(a*1.3),-.98+.05*cos(a),.05);float c=cos(sin(a)*.38),s=sin(sin(a)*.38);v.xz=mat2(c,-s,s,c)*v.xz;v*=1.-sq*.34;v.y+=by;v.x+=gz.x*.05*(1.+v.z);v.y+=gz.y*.04*(1.+v.z);return v;}' +
    // each drop: radius, and how dark its glass is (0 clear, 1 navy)
    'vec2 sc(int i){if(i==0)return vec2(.32,.75);if(i==1)return vec2(.36,.30);if(i==2)return vec2(.31,.9);if(i==3)return vec2(.40,1.);if(i==4)return vec2(.23,.05);if(i==5)return vec2(.36,.0);return vec2(.33,.08);}' +
    'float map(vec3 p){float d=9.;for(int i=0;i<7;i++)d=sm(d,length(p-q(i))-sc(i).x,.20);return d;}' +
    'float tone(vec3 p){float w=0.,m=0.;for(int i=0;i<7;i++){vec2 s=sc(i);float k=exp(-7.*max(0.,length(p-q(i))-s.x*.6));w+=k;m+=k*s.y;}return m/max(w,1e-4);}' +
    'vec3 nor(vec3 p){vec2 e=vec2(.004,-.004);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}' +
    // the room the glass mirrors: a soft window above left, a strip at the right, blue below
    'vec3 env(vec3 d){float a=smoothstep(.80,.90,dot(d,normalize(vec3(-.5,.75,.45))))*(.55+.45*smoothstep(-.2,.9,d.y));float b=smoothstep(.945,.975,dot(d,normalize(vec3(.88,.05,.46))));float c=smoothstep(.0,1.,-d.y);return vec3(.035,.06,.11)+vec3(.95,.97,1.)*(a*1.05+b*.8)+K*.8*c*.6;}' +
    'void main(){vec2 u=(2.*gl_FragCoord.xy-r)/min(r.x,r.y)*z0;vec3 o=vec3(u.x,u.y-.14,3.),d=vec3(0.,0.,-1.);float z=0.,h=1.;for(int i=0;i<46;i++){h=map(o+d*z);if(h<.004||z>5.)break;z+=h;}' +
    'float g=exp(-1.5*dot(u-vec2(-.02,-.35),u-vec2(-.02,-.35)));float eg=smoothstep(z0,z0*.55,length(u));vec3 glow=K*g*.5;float ga=g*.42*eg;' +
    'if(h>.02){gl_FragColor=vec4(glow*eg,ga);return;}' +
    'vec3 p=o+d*z,n=nor(p),e=refract(d,n,.72);float len=0.;for(int i=0;i<14;i++){float s=-map(p+e*(len+.03));if(s<.002)break;len+=max(s,.02);}' +
    'float m=tone(p);vec3 b=p+e*len,nb=-nor(b),x=refract(e,nb,1.3);if(dot(x,x)<.01)x=reflect(e,nb);float f=pow(1.-max(dot(n,-d),0.),3.);' +
    'vec3 clear=vec3(.62,.70,.84),navy=K*K*.2;vec3 ab=mix(vec3(.75,.45,.16),(6.4*(1.-K)+.1),m);vec3 inn=(min(env(x),vec3(.7))*.55+mix(clear*.45,K*K*vec3(1.3,1.1,.95),m)*(.15+.6*g))*exp(-ab*len);' +
    'float under=exp(-9.*dot(p.xy-vec2(.0,-.42),p.xy-vec2(.0,-.42)));inn+=K*1.3*under*.6*(1.-m);vec3 c=inn+navy*m+env(reflect(d,n))*(.34+.66*f)+vec3(.80,.88,1.)*pow(f,1.6)*.6-vec3(.05,.045,.03)*smoothstep(.25,.02,f)*(1.-m);' +
    'c=c/(1.+c*.32);vec3 l=(p-q(1))/.36;vec2 w=l.xy-vec2(.10+gz.x*.22,-.02+gz.y*.18);w.x=abs(w.x)-.30;float ey=length(vec2(w.x/.135,w.y/(.29*bl+.022)));float lit=smoothstep(1.12,.88,ey)*step(.15,l.z);c+=vec3(.75,.88,1.)*exp(-2.6*max(ey-1.,0.))*.35*step(.0,l.z);c=mix(c,vec3(1.),lit);float al=mix(.46,.95,m);al=clamp(mix(al,1.,max(f,lit))+dot(max(c-.35,0.),vec3(.5)),0.,1.);c=max(c,0.);gl_FragColor=vec4(pow(c,vec3(.86))*al,al);}';
  // Ink (24 Dec 2026, owner: "his skin, make like Moving ink and smoke with sharp eyes"): a flat picture, so it is light enough for a machine without a
  // graphics card too. A drop of black ink whose edge is pulled about by noise and goes up in smoke, three beads that join and leave it, a wet
  // shine, and two slanted blades for eyes. D: 1 on a dark page (pale smoke), M: how much of the mood's colour the eyes take.
  var INK_NOISE = 'precision highp float;uniform vec2 r;uniform float t,z0,sq,by,bl,D,M;uniform vec2 gz;uniform vec3 K;' +
    'float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
    'float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}' +
    'float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s/.9375;}' +
    'float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}';
  var INK = INK_NOISE +
    'void main(){vec2 u=(2.*gl_FragCoord.xy-r)/min(r.x,r.y)*z0;float a=t*.55;vec2 p=u-vec2(gz.x*.05,-.20+by+gz.y*.04);' +
    'float tw=sq*2.4*exp(-1.6*dot(p,p));p=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*p;' +
    'vec2 w=vec2(fb(p*1.9+vec2(0.,-a)),fb(p*1.9+vec2(5.2,1.3-a*.8)))-.5;float up=smoothstep(-.35,1.1,p.y);vec2 q=p+w*(.34+.95*up);' +
    'vec2 b=q;b.y*=b.y>0.?.80:1.12;float d=length(b)-.55*(1.-.16*sq);' +
    'for(int i=0;i<3;i++){float k=float(i)*2.1+a*.42;vec2 o=vec2(sin(k)*(.62+.10*sin(a+k)),-.10+cos(k*1.3)*.46);d=sm(d,length(q-o)-(.10+.03*sin(k*2.)),.26);}' +
    'float core=smoothstep(.035,-.035,d),n=fb(q*2.6+vec2(0.,-a*1.7)),fine=fb(q*5.5+vec2(3.,-a*2.4));' +
    'float sk=smoothstep(.62,.0,d)*smoothstep(.30,.70,n*.72+fine*.28+.16*(1.-up));sk*=smoothstep(z0,z0*.66,length(u));' +
    'vec3 S=mix(mix(vec3(.13,.14,.16),vec3(.80,.83,.87),D),K,.16);' +
    'float sh=smoothstep(.56,.80,fb(q*2.2+vec2(a*.5,-a*.6)))*.20+smoothstep(-.42,.0,d)*smoothstep(.2,.95,dot(normalize(p+1e-4),normalize(vec2(-.55,.8))))*.38;' +
    'vec3 c=vec3(.014,.015,.020)+sh*vec3(.74,.78,.86)+K*.05*smoothstep(-.3,.05,d);' +
    'vec2 e=u-vec2(gz.x*.17,-.17+by+gz.y*.13);e.x=abs(e.x)-.235;e.y-=.50*e.x;float g=1.-e.x*e.x/.0342,hi=.052*bl+.007,lo=.125*bl+.007;float in1=min(hi*g-e.y,e.y+lo*g);' +
    'float px=2.*z0/min(r.x,r.y),lit=smoothstep(-px,px*1.2,in1)*step(0.,g);vec3 E=mix(vec3(1.),min(K*1.5,vec3(1.)),M*.75);' +
    'c+=E*exp(-26.*max(-in1,0.))*.26*core;float al=core+(1.-core)*sk*.86;c=mix(S*sk*.86/max(al,.001)*(1.-core)+c*core/max(al,.001),E,lit);al=max(al,lit);gl_FragColor=vec4(c*al,al);}';
  // Saturn has no solid body. Warped, translucent ink ribbons separate
  // into curls, with a second layer travelling at a different speed.
  var SHADOW = INK_NOISE +
    'void main(){vec2 u=2.*gl_FragCoord.xy/r-1.;vec2 p=u-vec2(gz.x*.055,by*.65+gz.y*.04);float a=t*.29;' +
    'vec2 flow=vec2(fb(p*1.75+vec2(.1,-a)),fb(p*1.85+vec2(4.2,-a*.78)))-.5;' +
    'vec2 q=p+flow*(.48+.22*sq);q.y+=.12*sin(4.*q.x+a);' +
    'float n=fb(q*3.25+vec2(.0,-a*1.55));float f=fb(q*6.5+vec2(7.,-a*2.));' +
    'float rim=1.-smoothstep(.72,.995,max(abs(u.x),abs(u.y)));' +
    'float field=1.-smoothstep(.28,1.04,length(q*vec2(.96,1.15)));' +
    'float curl=n*.75+f*.25;float bands=abs(sin(13.*curl+3.1*q.y));' +
    'float ink=smoothstep(.29,.61,curl)*smoothstep(.23,.81,bands)*field;' +
    'float haze=smoothstep(.21,.7,f)*field*.38;' +
    'vec2 e=p-vec2(gz.x*.085,gz.y*.075);e.x=abs(e.x)-.237;e.y-=.42*e.x;' +
    'float k=e.x/.202;float lid=max(0.,1.-abs(k+.15)*(.87-.18*k));float h=(.005+.056*bl)*lid*(1.36-.58*k);' +
    'float blade=min(.202-abs(e.x),min(h*.39-e.y,h*1.23+e.y));' +
    'float px=1.65/min(r.x,r.y);float eye=smoothstep(-px,px,blade);' +
    'float shade=1.-smoothstep(.105,.24+.22*curl,length(e*vec2(.69,1.24))+.095*(.5-f));' +
    'float alpha=max(shade,min(1.,ink*1.65+haze))*rim;' +
    'vec3 mist=mix(vec3(.045,.063,.10),vec3(.50,.57,.66),D);' +
    'vec3 col=mix(mist,vec3(.009,.012,.022),max(shade,smoothstep(.1,.92,ink)));' +
    'vec3 light=mix(vec3(.97,.99,1.),min(K*1.5,vec3(1.)),M*.5);' +
    'col+=light*.17*exp(-42.*abs(blade));alpha=max(alpha,eye);' +
    'gl_FragColor=vec4(mix(col,light,eye)*alpha,alpha);}';
  root.AureumMolecule = function (host, opt) {
    var c = document.createElement('canvas'), gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
    // no graphics card: the browser draws on the processor and building this picture freezes the page, so the drawn body stays
    var info = gl.getExtension('WEBGL_debug_renderer_info'), by = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    if (!(opt && opt.ink) && /swiftshader|llvmpipe|softpipe|basic render/i.test(by)) { var end = gl.getExtension('WEBGL_lose_context'); if (end) end.loseContext(); return null; }
    var make = function (k, s) { var x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); return gl.getShaderParameter(x, gl.COMPILE_STATUS) ? x : null; }, v = make(gl.VERTEX_SHADER, VS), f = make(gl.FRAGMENT_SHADER, opt && opt.shadow ? SHADOW : opt && opt.ink ? INK : FS), pr = gl.createProgram(); if (!v || !f) return null;
    gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); var a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    opt = opt || {}; var S = opt.size || 180, px = Math.round(S * Math.min(3, 2 * (devicePixelRatio || 1))), U = {}, last = 0, seen = false, dead = false, run = false, slow = false, clock = 4;
    ['r', 't', 'z0', 'sq', 'by', 'bl', 'gz', 'K', 'D', 'M'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    c.width = c.height = px; c.className = 'gm'; c.setAttribute('aria-hidden', 'true'); gl.viewport(0, 0, px, px); gl.uniform2f(U.r, px, px); gl.uniform1f(U.z0, opt.zoom || 1.24);
    var own = opt.tint || [.27, .46, .75], MOOD = { error: [.86, .30, .36], success: [.24, .70, .54], happy: null }, now = { sq: 0, by: 0, bl: 1, x: 0, y: 0, v: 1, M: 0, K: own.slice() };
    var still = matchMedia('(prefers-reduced-motion: reduce)'), one = new Uint8Array(4), read = function () { return opt.read ? opt.read() : {}; };
    var paint = function (dt, snap) {
      var s = read(), m = s.mood || 'idle', e = snap ? 1 : Math.min(1, dt * 5), to = function (k, v) { now[k] += (v - now[k]) * e; }, K = MOOD[m] || own;
      var work = m === 'thinking' || m === 'working', beat = performance.now() / 1000, shut = !snap && beat % 5.2 < .13;
      to('sq', m === 'sleeping' ? .75 : work ? .3 + .3 * Math.sin(beat * 3.2) : 0); to('v', m === 'sleeping' ? .35 : work ? 7 : m === 'happy' || m === 'success' ? 3.5 : 1);
      to('by', !snap && (m === 'happy' || m === 'greeting' || m === 'success') ? .13 * Math.abs(Math.sin(beat * 6)) : 0); now.bl += ((m === 'sleeping' || shut ? 0 : m === 'curious' ? 1.15 : 1) - now.bl) * (snap ? 1 : Math.min(1, dt * 22));
      to('M', MOOD[m] ? 1 : 0); to('x', s.x || 0); to('y', s.y || 0); for (var i = 0; i < 3; i++) now.K[i] += (K[i] - now.K[i]) * e; clock += dt * now.v;
      gl.uniform1f(U.t, clock); gl.uniform1f(U.sq, now.sq); gl.uniform1f(U.by, now.by); gl.uniform1f(U.bl, now.bl); gl.uniform1f(U.M, now.M); gl.uniform1f(U.D, /dark|midnight/.test(document.documentElement.dataset.theme || 'dark') ? 1 : 0); gl.uniform2f(U.gz, now.x, now.y); gl.uniform3f(U.K, now.K[0], now.K[1], now.K[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    host.append(c); paint(0, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);   // the first picture also builds the program, so the second one is timed
    var t0 = performance.now(); paint(0, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); slow = performance.now() - t0 > 22;
    c.addEventListener('webglcontextlost', function () { stop(); if (opt.lost) opt.lost(); });
    function calm() { return slow || still.matches || read().quiet; }
    function tick(t) { if (dead || !seen || document.hidden || calm()) { run = false; return; } var gap = now.v < .5 ? 110 : 41; if (t - last > gap - 15) { paint(Math.min(.12, (t - last) / 1000)); last = t; }
      setTimeout(function () { requestAnimationFrame(tick); }, gap - performance.now() % gap); }   // sleeps between its pictures, two pets on one beat (one frame for both): asking for every frame kept the whole page drawing (25 Dec 2026)
    function go() { if (!run && !dead) { run = true; last = performance.now(); requestAnimationFrame(tick); } }
    function look() { if (!dead && calm()) paint(0, true); go(); }   // a still pet changes its face and light with its mood, without moving
    var io = root.IntersectionObserver && new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) go(); }); if (io) io.observe(c); document.addEventListener('visibilitychange', go);
    function stop() { if (dead) return; dead = true; if (io) io.disconnect(); document.removeEventListener('visibilitychange', go); c.remove(); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    return { canvas: c, stop: stop, look: look, slow: slow };
  };
})(window);

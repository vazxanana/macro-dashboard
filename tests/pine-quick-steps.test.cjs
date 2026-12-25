// The quick steps of the Pine engine (25 Dec 2026) give what the full walk of the tree gives, on the parts where they could differ.
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js');
let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;let last=3000;
const B=Array.from({length:260},(_,i)=>{const o=last,c=o+Math.sin(i/9)*4+(rnd()-.5)*10;last=c;return {time:1735689600+i*3600,open:o,high:Math.max(o,c)+rnd()*3,low:Math.min(o,c)-rnd()*3,close:c,volume:Math.round(100+rnd()*900)};});
const go=(code,extra={})=>{try{const r=H.runScript(code,B,M,3600,{},{scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true,market:'btcusd',...extra});return JSON.stringify({p:r.plots,h:r.hlines,m:r.marks,d:r.drawings,b:r.bt,t:r.trades,n:r.notes});}catch(e){return 'stops: '+e.message;}};
const same=(name,body,head='//@version=5\nindicator("t", overlay=true)\n')=>test(name,()=>{const quick=go(head+body),full=go(head+body,{plainWalk:true});assert.equal(quick,full);assert.ok(quick.length>20);if(!/stop/.test(name))assert.doesNotMatch(quick,/^stops/);});
same('names: a block’s own variable hides the outer one, and := reaches the right one',`x = 1.0
f(x) =>
    y = x * 2
    if close > open
        y := y + 1
        x = 5
        y += x
    y + x
if close > open
    x := x + 1
    x = 100
    x := x + 1
plot(x)
plot(f(close))
plot(f(3)[1])`);
same('var, varip and history inside functions called from two places',`count(src) =>
    var n = 0
    varip z = 0.0
    n += src > src[1] ? 1 : 0
    z := z + src
    prev = n
    n - nz(prev[3]) + z * 0
plot(count(close))
plot(count(high))
g(a, int b = 3) =>
    var float keep = na
    if a > nz(keep, 0)
        keep := a
    keep[b]
plot(g(close))
plot(g(low, b = 1))`);
same('loops: for up and down, while, break, continue, a loop’s value, switch',`t = 0.0
for i = 0 to 9
    if i == 3
        continue
    if i > 7
        break
    t += close[i] * i
for i = 5 to 1 by 2
    t -= i
j = 0
while j < 4
    j += 1
    if j == 3
        break
best = for k = 0 to 4
    k * 2
for [n, v] in array.from(1.5, 2.5)
    t += n * v
kind = switch
    close > open => "up"
    close < open => "down"
    => "flat"
q = 0
switch kind
    "up" => q := 1
    "down" => q := -1
plot(t)
plot(j + best + q)`);
same('arithmetic: na, division by zero, text, near-equal numbers, whole-number division',`a = close > open ? close : na
plot(a + 1)
plot(a > 5 ? 1 : 0)
plot(1 / (bar_index % 2))
plot(5 / 2 + 7 % 3 - -2)
plot(0.1 + 0.2 == 0.3 ? 1 : 0)
plot(0.1 + 0.2 != 0.3 ? 1 : 0)
plot(str.length("a" + "b" + str.tostring(bar_index)))
plot(not na(a) and a >= open or bar_index <= 3 ? math.max(a, 2) : math.min(open, high))
plot(int(close) + math.round(close, 1) + math.pow(close, .5) + math.sum(close, 5) + math.abs(-3) + math.log(close))
plot(nz(a, 7) + nz(a))`);
same('objects, methods, lists and matrices',`type box2
    float top = 0.0
    int n = 1
method add(box2 this, float v) =>
    this.top += v
    this.n += 1
    this
method push(array<float> this, float v, int most) =>
    this.push(v)
    if this.size() > most
        this.shift()
    this
var b = box2.new()
b.add(close).add(1)
var q = array.new<float>()
q.push(close, 5)
q.set(0, q.get(0) + 1)
var m = matrix.new<float>(2, 2, 1)
m.set(0, 1, close)
m.add_row(1, array.from(open, high))
r = m.remove_row(0)
m.add_col(2, array.from(1.0, 2.0))
m.remove_col(0)
plot(b.top)
plot(b.n + (b[1]).n)
plot(q.size() + q.avg())
plot(m.rows() * 10 + m.columns() + m.get(1, 1) + r.get(1))
[u, w] = ta.bb(close, 20, 2)[0] ? [1, 2] : [3, 4]
var line l = na
if bar_index % 50 == 0
    l := line.new(bar_index, low, bar_index + 1, high)
l.set_y2(close)
plot(l.get_y2())`.replace('[u, w] = ta.bb(close, 20, 2)[0] ? [1, 2] : [3, 4]','[u, w] = close > open ? [1, 2] : [3, 4]\nplot(u + w)'));
same('built-in series and their history, colours, a request for another timeframe',`f() => [hl2[2], hlc3[1], volume[3], time[1], bar_index[4]]
[a, b, c, d, e] = f()
plot(a + b + c + d + e)
plot((close - open)[2] + (high)[1])
d2 = request.security(syminfo.tickerid, "240", ta.ema(close, 3)[1], lookahead = barmerge.lookahead_on)
plot(d2, color = close > open ? color.new(color.red, 20) : color.green)
plot(hour + dayofweek + (barstate.islast ? 1 : 0))`);
same('a strategy that fills and asks for its own state','if ta.crossover(ta.sma(close, 3), ta.sma(close, 9))\n    strategy.entry("L", strategy.long)\n    strategy.exit("x", "L", stop = close - 5, limit = close + 9)\nif strategy.position_size > 0 and bar_index % 7 == 0\n    strategy.close("L")\nplot(strategy.position_size)\nplot(strategy.closedtrades[1])','//@version=5\nstrategy("t", calc_on_order_fills = true)\n');
same('stops: an unknown name','plot(nothere)');
same('stops: a negative history index','plot(close[bar_index - 20])');
same('stops: a wrong argument type','f(int a) => a\nplot(f("x"))');
test('a script that never ends is still stopped',()=>assert.match(go('//@version=5\nindicator("t")\nx = 0\nwhile true\n    x += 1\nplot(x)',{budget:2e6}),/too long/));
test('a copy of the tree for request.security starts clean: the same run twice gives the same',()=>{const c='//@version=5\nindicator("t")\nf(x) =>\n    var n = 0\n    n += 1\n    n + x\nplot(request.security(syminfo.tickerid, "240", f(close)))\nplot(request.security(syminfo.tickerid, "D", f(close)))\nplot(f(close))';assert.equal(go(c),go(c));assert.equal(go(c),go(c,{plainWalk:true}));});

test('a maths function inside a library works its input out once: math.max(ta.change(x), 0) is not always zero',()=>{
  const code='//@version=5\nindicator("t")\nimport a/L/1 as l\nplot(l.up(close))\nplot(math.max(ta.change(close), 0))',lib='//@version=5\nlibrary("L")\nexport up(float src) => math.max(ta.change(src), 0)\nplot(1)';
  for(const plainWalk of [false,true]){const r=JSON.parse(go(code,{plainWalk,librarySources:{'a/L/1':lib}})).p;assert.deepEqual(r[0].v,r[1].v);assert.ok(r[0].v.some(v=>v>0));}
});
test('a table cell in a run for request.security is not drawn, but what it says is still worked out',()=>{
  const code='//@version=5\nindicator("t")\nvar t = table.new(position.top_right, 1, 1)\nvar q = array.new<float>()\nadd() =>\n    q.push(1)\n    str.tostring(q.size())\ntable.cell(t, 0, 0, add())\nplot(request.security(syminfo.tickerid, "240", q.size()))',v=JSON.parse(go(code)).p[0].v.filter(x=>x!==null);
  assert.ok(v.at(-1)>5);assert.equal(go(code),go(code,{plainWalk:true}));
});

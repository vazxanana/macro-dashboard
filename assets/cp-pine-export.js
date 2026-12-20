/* Historical Pine-to-JavaScript export. Emit text from an allowlisted AST;
   never evaluate exported code in Charts Pro or send source to a provider. */
(function (root) {
  'use strict';
  const js = JSON.stringify;
  const bad = (node, why) => { const e = Error(why); e.line = node?.ln; throw e; };
  const fields = ['time','open','high','low','close','volume'];
  const comparisons = new Set(['==','!=','<','<=','>','>=']);
  const inputKinds = {int:'number',float:'number',bool:'boolean',string:'string',timeframe:'string',color:'string'};
  const lineStyles = new Set(['solid','dotted','dashed','arrow_left','arrow_right','arrow_both'].map(s=>'line.style_'+s));
  const labelSizes = new Set(['auto','tiny','small','normal','large','huge'].map(s=>'size.'+s));
  const textAligns = new Set(['left','center','right'].map(s=>'text.align_'+s));
  const timeFrame = /^(?:[1-9]\d{0,3}|(?:[1-9]\d{0,2})?[DWM]|(?:1|5|10|15|30|45)S)$/;
  const knownNames = new Set([...lineStyles,...labelSizes,...textAligns,'format.mintick','format.percent','format.volume']);
  function compile(source, engine = root?.MS_SCRIPT) {
    if (!engine?.parseForIndicatorExport) throw Error('The Pine exporter is still loading.');
    const {ast,version,colors} = engine.parseForIndicatorExport(source);
    const scope = new Map(fields.map((name,j)=>[name,{id:'b'+j,type:'number',ro:true}]));
    const funcs = new Map(), buffers = ['const '+fields.map((_,j)=>'b'+j+' = []').join(', ')+';'], body = [], definitions = [];
    let header = null, next = 0, plotCount = 0, fuel = 0;
    const inputs = new Set(), titles = new Set();
    const alloc = () => 's'+next++;
    const tick = n => { if (++fuel > 4000) bad(n,'JavaScript export is too complex'); };
    const value = (s,t) => ({s,t});
    const exact = (v,t,n) => { if(v.t!=='na'&&v.t!==t)bad(n,'Expected '+t+' in JavaScript export'); return v.s; };
    const literal = (n,t) => {
      if(n?.k!=='lit'||typeof n.v!==t||(t==='number'&&!Number.isFinite(n.v)))bad(n,'Expected a literal '+t+' in JavaScript export');
      return n.v;
    };
    function args(n, names, required=0) {
      const result = Object.create(null);
      if(n.args.length>names.length)bad(n,'Too many arguments for '+n.f.v+' in JavaScript export');
      n.args.forEach((v,j)=>result[names[j]]=v);
      Object.entries(n.named).forEach(([k,v])=>{
        if(!names.includes(k)||Object.hasOwn(result,k))bad(n,'Unsupported or duplicate argument '+k+' for '+n.f.v+' in JavaScript export');
        result[k]=v;
      });
      if(names.slice(0,required).some(k=>!result[k]))bad(n,'Missing argument for '+n.f.v);
      return result;
    }
    const fnBody = (n, emitted, local) => {
      if(local&&['idx'].includes(n.k))bad(n,'Function-local series history is not supported in JavaScript export');
      return expr(n,emitted,local);
    };
    function condition(v,n) {
      if(v.t!=='boolean'&&(version===6||!['number','na'].includes(v.t)))bad(n,'Expected a boolean condition in JavaScript export');
      return 'truth('+v.s+')';
    }
    function color(n, pre, local) {
      const v=expr(n,pre,local);
      if(v.t!=='color'&&v.t!=='na')bad(n,'Use a Pine color or color.new() for JavaScript export');
      return v.s;
    }
    function expr(n, pre, local=null, depth=0) {
      tick(n);
      if(depth>72)bad(n,'Expression is too deeply nested for JavaScript export');
      const go=a=>expr(a,pre,local,depth+1), num=a=>exact(go(a),'number',a);
      switch(n.k){
        case 'lit':
          if(n.v===null)return value('NaN','na');
          if(typeof n.v==='number'&&!Number.isFinite(n.v))bad(n,'Unsupported non-finite literal');
          return value(js(n.v),typeof n.v==='string'&&/^#[a-f\d]{6}$/i.test(n.v)?'color':typeof n.v);
        case 'name': {
          if(local?.has(n.v))return local.get(n.v);
          const s=scope.get(n.v);
          if(s){if(local&&!s.ro)bad(n,'Functions that capture a mutable series are not supported in JavaScript export');return value(s.id+'[i]',s.type);}
          if(n.v==='bar_index')return value('i','number');
          if(n.v.startsWith('color.')&&Object.hasOwn(colors,n.v.slice(6)))return value(js(colors[n.v.slice(6)]),'color');
          if(knownNames.has(n.v))return value(js(n.v),'string');
          break;
        }
        case 'idx': {
          const s=n.a.k==='name'&&scope.get(n.a.v);
          if(local||!s)bad(n,'History export requires a named, top-level series');
          const offset=num(n.i);
          const lookup='helpers.get('+s.id+', i, offset('+offset+'))';
          return value(version===6&&s.type==='boolean'?'truth('+lookup+')':lookup,s.type);
        }
        case 'neg': return value('(-'+num(n.a)+')','number');
        case 'not': return value('(!'+condition(go(n.a),n.a)+')','boolean');
        case 'and': case 'or': {
          if(version===5)bad(n,'Pine v5 and/or eager evaluation is not supported in JavaScript export');
          return value('('+condition(go(n.a),n.a)+' '+(n.k==='and'?'&&':'||')+' '+condition(expr(n.b,null,local,depth+1),n.b)+')','boolean');
        }
        case 'tern': {
          const c=go(n.c),a=expr(n.a,null,local,depth+1),b=expr(n.b,null,local,depth+1);
          if(a.t!==b.t&&a.t!=='na'&&b.t!=='na')bad(n,'Mixed conditional types are not supported in JavaScript export');
          return value('('+condition(c,n.c)+' ? '+a.s+' : '+b.s+')',a.t==='na'?b.t:a.t);
        }
        case 'bin': {
          const left=go(n.a),right=go(n.b);
          if(comparisons.has(n.o)){
            if(left.t!=='na'&&right.t!=='na'&&left.t!==right.t)bad(n,'Mixed comparison types are not supported in JavaScript export');
            return value('compare('+js(n.o)+', '+left.s+', '+right.s+')','boolean');
          }
          if(n.o==='+'&&left.t==='string'&&right.t==='string')return value('('+left.s+' + '+right.s+')','string');
          const a=exact(left,'number',n.a),b=exact(right,'number',n.b);
          if(n.o==='%')return value('mod('+a+', '+b+')','number');
          const term='('+a+' '+n.o+' '+b+')';
          return value(n.intDivide?'finite(Math.trunc('+term+'))':'finite('+term+')','number');
        }
        case 'call': {
          const f=n.f.v;
          if(f==='na'){
            const v=go(args(n,['x'],1).x);
            if(version===6&&v.t==='boolean')bad(n,'Pine v6 booleans cannot be na');
            return value('missing('+v.s+')','boolean');
          }
          if(f==='nz'){
            const a=args(n,['source','replacement'],1);
            return value('nz('+num(a.source)+', '+(a.replacement?num(a.replacement):'0')+')','number');
          }
          if(f==='color.new'){
            const a=args(n,['color','transp'],2);
            return value('rgba('+color(a.color,pre,local)+', '+num(a.transp)+')','color');
          }
          if(f==='time'){
            const a=args(n,['timeframe'],1), frame=go(a.timeframe);
            return value('helpers.time(frame('+exact(frame,'string',a.timeframe)+'), i)','number');
          }
          if(f==='str.tostring'){
            const a=args(n,['value','format'],1);
            return value('helpers.str.tostring('+go(a.value).s+(a.format?', '+exact(go(a.format),'string',a.format):'')+')','string');
          }
          if(['ta.change','ta.sma','ta.ema','ta.rsi'].includes(f)){
            const change=f==='ta.change', a=args(n,change?['source']:['source','length'],change?1:2);
            if(!pre||local)bad(n,'Stateful calculations must run at top level or in a top-level expression for JavaScript export');
            const s=alloc();
            buffers.push('const '+s+' = [];');
            const at=num(a.source);
            if(!change && a.length.k!=='lit' && !(a.length.k==='name'&&scope.get(a.length.v)?.simple))bad(a.length,'Use a literal or numeric input for the calculation length');
            pre.push(s+'[i] = '+at+';');
            return value('asNumber(helpers.'+f+'('+s+(change?'':', length('+num(a.length)+')')+', i))','number');
          }
          if(funcs.has(f)){
            const fn=funcs.get(f),a=args(n,fn.params,fn.params.length);
            return value(fn.id+'(i'+fn.params.map(k=>', '+exact(go(a[k]),'number',a[k])).join('')+')',fn.returnType);
          }
          break;
        }
      }
      bad(n,'Unsupported Pine expression '+(n.f?.v||n.v||n.k)+' in JavaScript export');
    }
    function declare(n,out,nested){
      if(nested)bad(n,'Block-local declarations are not supported in JavaScript export');
      if(scope.has(n.name)||funcs.has(n.name))bad(n,'Duplicate or reserved series '+n.name);
      if(!/^(?:(?:var|varip)(?: |$))?(?:float|int|bool|color|string)?$/.test(n.declarationType))bad(n,'Unsupported declaration in JavaScript export');
      const id=alloc(), pre=n.isVar?null:[], op=n.e.f?.v;
      let v,simple=false;
      if(n.e.k==='call'&&op?.startsWith('input.')){
        const kind=op.slice(6);
        if(!Object.hasOwn(inputKinds,kind)||n.isVar)bad(n,'Unsupported input type or declaration in JavaScript export');
        const bound=kind==='int'||kind==='float';
        const a=args(n.e,bound?['defval','title','minval','maxval','step']:['defval','title'],1);
        const title=a.title?literal(a.title,'string'):n.name;
        if(inputs.has(title))bad(n,'Duplicate input title '+title);
        inputs.add(title);
        const d=expr(a.defval,null), type=kind==='color'?'color':inputKinds[kind];
        if(d.t!==type)bad(n,'Input default has the wrong type');
        function boundValue(k){
          if(!a[k])return 'undefined';
          return exact(expr(a[k],null),'number',a[k]);
        }
        const literalDefault=a.defval.k==='lit'||(a.defval.k==='neg'&&a.defval.a.k==='lit')||(kind==='color'&&a.defval.k==='name'&&a.defval.v.startsWith('color.'));
        if(!literalDefault||['minval','maxval','step'].some(k=>a[k]&&a[k].k!=='lit'&&!(a[k].k==='neg'&&a[k].a.k==='lit')))bad(n,'Input defaults and constraints must be constant literals');
        const input=alloc();
        buffers.push('const '+input+' = readInput('+[js(n.name),js(title),d.s,js(kind),boundValue('minval'),boundValue('maxval'),boundValue('step')].join(', ')+');');
        v=value(input,type);simple=true;
      }else v=expr(n.e,pre);
      const namedType=n.declarationType.replace(/^var(?:ip)?\s*/,'');
      const type=({int:'number',float:'number',bool:'boolean',color:'color',string:'string'})[namedType]||v.t;
      if(type!=='na'&&v.t!=='na'&&type!==v.t)bad(n,'Declaration type does not match its value');
      if(version===6&&type==='boolean'&&v.t==='na')bad(n,'Pine v6 booleans cannot be na');
      if(type==='na')bad(n,'Give an na initializer an explicit type for JavaScript export');
      buffers.push('const '+id+' = [];');
      if(n.isVar){
        const keep=alloc();
        buffers.push('let '+keep+';');
        out.push('if (i === 0) '+keep+' = '+v.s+';',id+'[i] = '+keep+';');
        scope.set(n.name,{id,keep,type});
      }else{
        out.push(...pre,id+'[i] = '+v.s+';');
        scope.set(n.name,{id,type,simple});
      }
    }
    function effect(n,out,nested) {
      const f=n.f?.v;
      if(n.k!=='call')bad(n,'Unsupported statement in JavaScript export');
      if(f==='plot'){
        if(nested)bad(n,'Pine plot() must be at top level');
        if(++plotCount>64)bad(n,'Too many exported plots');
        const a=args(n,['series','title','color'],1), title=a.title?literal(a.title,'string'):'Plot '+plotCount;
        if(titles.has(title))bad(n,'Give each exported plot a unique title');
        titles.add(title);
        const pre=[], v=exact(expr(a.series,pre),'number',a.series), c=a.color?color(a.color,pre):js('#2962ff');
        out.push(...pre,'draw.plot('+js(title)+', i, '+v+', '+c+');');
        return;
      }
      if(f==='line.new'){
        const a=args(n,['x1','y1','x2','y2','xloc','extend','color','style','width'],4);
        if((a.xloc&&a.xloc.v!=='xloc.bar_index')||(a.extend&&a.extend.v!=='extend.none'))bad(n,'Export supports bar-index lines without extension');
        if(a.style&&!(a.style.k==='name'&&lineStyles.has(a.style.v)))bad(a.style,'Unsupported line style');
        out.push('draw.line.new('+[...['x1','y1','x2','y2'].map(k=>exact(expr(a[k],null),'number',a[k])),a.color?color(a.color,null):js('#2962ff'),a.width?'lineWidth('+exact(expr(a.width,null),'number',a.width)+')':'1',js(a.style?.v||'line.style_solid')].join(', ')+');');
        return;
      }
      if(f==='label.new'){
        const a=args(n,['x','y','text','xloc','yloc','color','style','textcolor','size','textalign'],2);
        if((a.xloc&&a.xloc.v!=='xloc.bar_index')||(a.yloc&&a.yloc.v!=='yloc.price')||a.style||a.textcolor)bad(n,'Export labels use bar index and price; the draw interface has no style or text-color parameter');
        if(a.size&&!(a.size.k==='name'&&labelSizes.has(a.size.v)))bad(a.size,'Unsupported label size');
        if(a.textalign&&!(a.textalign.k==='name'&&textAligns.has(a.textalign.v)))bad(a.textalign,'Unsupported label alignment');
        out.push('draw.label.new('+['x','y'].map(k=>exact(expr(a[k],null),'number',a[k])).concat([a.text?exact(expr(a.text,null),'string',a.text):js(''),a.color?color(a.color,null):js('#2962ff'),js(a.size?.v||'size.normal'),js(a.textalign?.v||'text.align_center')]).join(', ')+');');
        return;
      }
      bad(n,'Unsupported Pine statement '+(f||n.k)+' in JavaScript export');
    }
    function stmt(n,out,nested=false){
      tick(n);
      if(n.k==='decl')return declare(n,out,nested);
      if(n.k==='expr')return effect(n.e,out,nested);
      if(n.k==='set'){
        const x=scope.get(n.name);
        if(!x||x.ro||x.simple||n.op!==':=')bad(n,'Only mutable series support := in JavaScript export');
        const pre=nested?null:[], node=expr(n.e,pre), val=exact(node,x.type,n.e);
        if(version===6&&x.type==='boolean'&&node.t==='na')bad(n,'Pine v6 booleans cannot be na');
        out.push(...(pre||[]),x.id+'[i] = '+(x.keep?x.keep+' = ':'')+val+';');return;
      }
      if(n.k==='if'&&!n.target){
        const pre=nested?null:[], cond=expr(n.c,pre), yes=[], no=[];
        n.body.forEach(s=>stmt(s,yes,true));
        if(n.els?.k==='block')n.els.body.forEach(s=>stmt(s,no,true));else if(n.els)stmt(n.els,no,true);
        out.push(...(pre||[]),'if ('+condition(cond,n.c)+') {',...yes.map(s=>'  '+s),'}');
        if(n.els)out.push('else {',...no.map(s=>'  '+s),'}');
        return;
      }
      if(n.k==='fn'&&!nested){
        if(!n.e||n.methodType||n.parameters.some(p=>p.defaultValue||p.type&&!['int','float'].includes(p.type))||scope.has(n.name)||funcs.has(n.name))bad(n,'Export supports single-expression functions with numeric arguments');
        const id='f'+next++, params=n.params.map((_,j)=>'p'+j);
        const locals=new Map(n.params.map((p,j)=>[p,value(params[j],'number')]));
        const v=fnBody(n.e,null,locals);
        definitions.push('function '+id+'(i'+params.map(p=>', '+p).join('')+') { return '+v.s+'; }');
        funcs.set(n.name,{id,params:n.params,returnType:v.t});
        return;
      }
      bad(n,'Unsupported Pine statement '+n.k+' in JavaScript export');
    }
    if(ast[0]?.e?.f?.v!=='indicator'||ast[0]?.k!=='expr')bad(ast[0],'JavaScript export requires an indicator(), not a strategy or library');
    if(ast[0].e.args.length>3)bad(ast[0],'Use named max_lines_count and max_labels_count for JavaScript export');
    const a=args(ast[0].e,['title','shorttitle','overlay','max_lines_count','max_labels_count'],1);
    literal(a.title,'string');
    if(a.shorttitle)literal(a.shorttitle,'string');
    if(a.overlay)literal(a.overlay,'boolean');
    if(a.max_lines_count||a.max_labels_count){
      const limit=n=>{if(!n)return 50;const l=literal(n,'number');if(!Number.isInteger(l)||l<1||l>500)bad(n,'Drawing limits must be integers from 1–500');return l;};
      header='draw.setLimits('+limit(a.max_lines_count)+', '+limit(a.max_labels_count)+');';
    }
    ast.slice(1).forEach(s=>stmt(s,body));
    if(!plotCount&&!body.some(s=>s.includes('draw.line.new(')||s.includes('draw.label.new(')))bad(ast[0],'The indicator has no supported plots, lines or labels to export');
    const setup = runtime(version).split('\n').filter(Boolean);
    const read = fields.map((f,j)=>'b'+j+'[i] = asNumber(bars[i].'+f+');');
    return ['function runIndicator(bars, inputs, helpers, draw) {',"  'use strict';",...setup.map(s=>'  '+s),...buffers.map(s=>'  '+s),...definitions.map(s=>'  '+s),...(header?['  '+header]:[]),'  for (let i = 0; i < bars.length; i++) {',...read.concat(body).map(s=>'    '+s),'  }','  return draw.export();','}'].join('\n')+'\n';
  }
  function runtime(version){
    return `
const asNumber = x => typeof x === 'number' && Number.isFinite(x) ? x : NaN;
const finite = asNumber;
const missing = x => x == null || Number.isNaN(x);
const truth = x => !missing(x) && Boolean(x);
const nz = (x, replacement) => missing(x) ? replacement : x;
const offset = x => { if (!Number.isSafeInteger(x) || x < 0) throw Error('Invalid history offset'); return x; };
const length = x => { if (!Number.isSafeInteger(x) || x < 1) throw Error('Invalid indicator length'); return x; };
const frame = x => { if (typeof x !== 'string' || (!${timeFrame.toString()}.test(x) && x !== '')) throw Error('Invalid timeframe'); return x; };
const lineWidth = x => { if (!Number.isInteger(x) || x < 1) throw Error('Invalid line width'); return x; };
const mod = (a, b) => { const r = a % b; return r === 0 ? 0 : (r < 0) !== (b < 0) ? r + b : r; };
function compare(op, a, b) {
  if (missing(a) || missing(b)) return ${version===6?'false':"op === '==' ? missing(a) && missing(b) : op === '!=' && missing(a) !== missing(b)"};
  if (typeof a === 'number' && typeof b === 'number' && Math.abs(a-b) < 2e-9) { a = Number(a.toFixed(9)); b = Number(b.toFixed(9)); }
  switch (op) { case '==': return a === b; case '!=': return a !== b; case '<': return a < b; case '<=': return a <= b; case '>': return a > b; default: return a >= b; }
}
function rgba(c, t) {
  if (missing(c) || missing(t)) return NaN;
  if (!Number.isFinite(t) || t < 0 || t > 100) throw Error('Invalid Pine transparency');
  const m = /^#([a-f\\d]{6})$/i.exec(c);
  const rgb = m ? [0,2,4].map(i => parseInt(m[1].slice(i,i+2),16)).join(', ') : /^rgba\\((\\d+, \\d+, \\d+), [\\d.]+\\)$/.exec(c)?.[1];
  if (!rgb) throw Error('Invalid Pine color');
  return 'rgba(' + rgb + ', ' + Number((1 - t / 100).toFixed(12)) + ')';
}
function readInput(key, title, def, kind, min, max, step) {
  const src = inputs ?? {};
  const x = Object.hasOwn(src,key) ? src[key] : Object.hasOwn(src,title) ? src[title] : def;
  const valid = kind === 'int' ? Number.isSafeInteger(x) : kind === 'float' ? Number.isFinite(x) : kind === 'bool' ? typeof x === 'boolean' : kind === 'color' ? typeof x === 'string' && /^#[a-f\\d]{6}$/i.test(x) : typeof x === 'string';
  if (!valid || (min !== undefined && x < min) || (max !== undefined && x > max) || (step !== undefined && (!(step > 0) || Math.abs((x - (min ?? def))/step - Math.round((x - (min ?? def))/step)) > 1e-8))) throw Error('Invalid input: ' + title);
  return x;
}`;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {compile};
  if (root) root.CPPineExport = {compile};
})(typeof window !== 'undefined' ? window : null);

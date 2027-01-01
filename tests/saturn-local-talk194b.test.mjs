import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

const movers='Biggest movers today:\n• Gold +1.00%\n• Silver −1.50%\n• Dow +0.50%\n• DAX +1.50%\n• Brent +0.00%\n• Nikkei +1.00%';
function session(rows=movers,begin='compare first and second'){
  let answer=rows;
  const t=talk.create({desk,now:()=>100});
  const ask=q=>{
    t.hear();
    const result=t.rewrite(q,answer);
    assert.ok(!result?.ask,q);
    answer=result?.text||'';
    return answer;
  };
  ask(begin);
  return ask;
}

test('explain the difference between signed and absolute moves with explicit units',()=>{
  const ask=session();
  assert.match(ask('how far apart are they?'),/2\.50 percentage points \(250 basis points\)/);
  assert.match(ask('how did you work that out?'),/subtracted.*0\.01 percentage points.*No quotes were refreshed/);
  assert.match(ask('which one was higher?'),/signed move.*Gold.*2\.50 percentage points/);
  assert.match(ask('which one moved more in absolute terms?'),/absolute move.*Silver.*0\.50 percentage points/);
  assert.match(ask('did they move in the same direction?'),/Opposite directions/);
  assert.match(ask('repeat the current pair'),/Gold.*Silver/s);
});
test('ranks include the complete original list with shared positions',()=>{
  const ask=session();
  assert.match(ask('where did they rank?'),/Gold .*ranks 2 of 6 \(tie across 2 lines\).*Silver .*ranks 6 of 6/);
  assert.match(ask('rank both by absolute move'),/Gold .*ranks 3 of 6.*Silver .*ranks 1 of 6/);
  assert.match(ask('how did you pick that?'),/strictly higher absolute moves/);
  assert.match(ask('where do they rank in the filtered list?'),/same filtered group/);
});
test('filtered rank and original rank remain separate through edits',()=>{
  const ask=session(movers.replace('Brent +0.00%','Brent +0.01%'),'the green ones');
  ask('compare the first and second of those');
  assert.match(ask('rank both in the filtered list'),/Gold .*2 of 5.*Dow .*4 of 5/);
  ask('replace the second with the second line');
  assert.match(ask('rank both in the filtered list'),/same filtered group/);
  ask('undo pair edit');
  assert.match(ask('rank both in the original list'),/Dow .*4 of 6/);
});
test('benchmark both lines, then find neighbours without altering their selection',()=>{
  const ask=session();
  assert.match(ask('compare the pair against the third line'),/Dow \+0\.50%.*Gold .*0\.50 percentage points above.*Silver .*2\.00 percentage points below/);
  assert.match(ask('which other market was closest to the first one?'),/Nikkei.*0\.00 percentage points/);
  assert.match(ask('which move was farthest from the second?'),/DAX.*3\.00 percentage points/);
  const between=ask('which markets were between them?');
  assert.match(between,/Dow.*Brent/);
  assert.doesNotMatch(between,/Nikkei|DAX/);
  assert.match(ask('which markets were above both?'),/DAX/);
  assert.match(ask('which markets were below both?'),/No other lines/);
  assert.match(ask('repeat the current pair'),/Gold.*Silver/s);
});
test('gap changes use selection history and distinguish flat from down',()=>{
  const ask=session();
  assert.match(ask('did the gap change?'),/no earlier pair edit/);
  ask('replace the second with the fifth');
  assert.match(ask('did the gap narrow?'),/Narrower by 1\.50 percentage points/);
  assert.match(ask('compare their directions'),/flat at the displayed precision/);
  ask('swap the pair');
  assert.match(ask('did their gap change?'),/Unchanged/);
  ask('undo pair edit');
  assert.match(ask('did the gap change?'),/Previous gap 2\.50.*Current gap 1\.00/);
});
test('handle one basis point exactly and decline mixed or unrecognised price formats',()=>{
  const ask=session('Biggest movers today:\n• Gold +0.30%\n• Silver +0.29%');
  assert.match(ask('explain the gap'),/0\.01 percentage points \(1 basis point\)/);
  for(const raw of ['• Gold +1.00%\n• Silver +0.50%', 'Biggest movers today:\n• Gold +1.00%\n• Silver +0.50 USD','Biggest movers today:\n• Gold +1.00%\n• Unknown +0.50%']){
    const read=session(raw);
    assert.match(read('explain the gap'),/signed daily percentage/);
    assert.match(read('show the current pair'),/Gold/);
  }
});

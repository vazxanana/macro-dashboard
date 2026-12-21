const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('Saturn renders rings and eyes with no accretion spiral; the other pets retain their own art',()=>{
  const context=vm.createContext({window:{}});
  vm.runInContext(fs.readFileSync(require.resolve('../assets/companion-avatar.js'),'utf8'),context);
  const avatar=context.window.AureumCompanionAvatar;
  const saturn=avatar.make(true);
  assert.match(saturn,/ac-saturn-rings/);
  assert.match(saturn,/ac-eye-left/);
  assert.match(saturn,/ac-eye-right/);
  assert.doesNotMatch(saturn,/ac-swirl|ac-filament|ac-infall|ac-dust|ac-eddies|ac-vortex-field/);
  assert.match(avatar.make(false),/ac-swirl/);
  assert.match(avatar.make('atassa'),/aq-jets/);
  assert.notEqual(saturn,avatar.make(true),'SVG gradient IDs are isolated by instance');
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
test('Saturn renders rings and eyes with no accretion spiral; the other pets retain their own art',()=>{
  const context=vm.createContext({window:{}});
  vm.runInContext(fs.readFileSync(require.resolve('../assets/companion-avatar.js'),'utf8'),context);
  const avatar=context.window.AureumCompanionAvatar;
  const saturn=avatar.make(true);
  // These are the original Saturn ring dimensions and tilt, not a new planet.
  assert.match(saturn,/class="ac-disk" transform="rotate\(-24 50 50\)"/);
  assert.match(saturn,/rx="37" ry="14" opacity="\.2" stroke-width="6"/);
  assert.match(saturn,/rx="34" ry="12\.8" opacity="\.68" stroke-width="2\.8"/);
  assert.match(saturn,/M16 50A34 12\.8 0 1 1 84 50A34 12\.8 0 1 1 16 50/);
  assert.match(saturn,/ac-front-lens/);
  // Fixed fingerprint of the original disk, core and foreground SVG, from before
  // the avatar enlargement. Vortex removal must not redesign those layers.
  const ring=saturn.match(/<g class="ac-disk".*?<\/g>/)[0];
  const start=saturn.indexOf('<g class="ac-core">');
  assert.equal(createHash('sha256').update(ring+saturn.slice(start)).digest('hex'),
    'f57c289bf431a4e0513db1a3f2336ac530e4474e8caf05a45f8edfdf2d278425');
  assert.match(saturn,/ac-eye-left/);
  assert.match(saturn,/ac-eye-right/);
  assert.doesNotMatch(saturn,/ac-swirl|ac-filament|ac-infall|ac-dust|ac-eddies|ac-corona|ac-ripple-field/);
  assert.match(avatar.make(false),/ac-swirl/);
  assert.match(avatar.make('atassa'),/aq-jets/);
  assert.notEqual(saturn,avatar.make(true),'SVG gradient IDs are isolated by instance');
});

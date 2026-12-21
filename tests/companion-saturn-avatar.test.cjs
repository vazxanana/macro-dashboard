const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
test('Saturn keeps the original rings, Atassa shares the art in copper, and Hyperion keeps the spiral',()=>{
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
  const atassa=avatar.make('atassa');
  assert.match(atassa,/#ffac91/);
  assert.match(atassa,/#a95574/);
  assert.doesNotMatch(atassa,/#82adff|aq-jets|ac-swirl|ac-infall/);
  const recolored=atassa.replaceAll('#fff0e8','#edf5ff').replaceAll('#ffac91','#82adff')
    .replaceAll('#a95574','#4868bb').replaceAll('#ffd1ad','#b9f4ff');
  const fixIDs=markup=>markup.replace(/acv\d+/g,'acv');
  assert.equal(fixIDs(recolored),fixIDs(saturn),'geometry, eyes and layers are identical apart from color');
  assert.notEqual(saturn,avatar.make(true),'SVG gradient IDs are isolated by instance');
});

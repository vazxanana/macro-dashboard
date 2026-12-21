const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
test('Saturn wraps the Aureum logo in the original rings without changing the others',()=>{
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
  const canonical=fs.readFileSync(require.resolve('../assets/aureum-mark.svg'),'utf8');
  assert.match(saturn,/class="ac-aureum-planet"/);
  for(const name of ['planet','rim']){
    const shape=canonical.match(new RegExp('id="aureum-'+name+'"[^>]+d="([^"]+)"'))[1];
    assert.ok(saturn.includes('d="'+shape+'"'),'the original Aureum '+name+' path is retained');
  }
  assert.doesNotMatch(saturn,/ac-eye-left|ac-eye-right/);
  assert.doesNotMatch(saturn,/ac-swirl|ac-filament|ac-infall|ac-dust|ac-eddies|ac-corona|ac-ripple-field/);
  assert.match(avatar.make(false),/ac-swirl/);
  const atassa=avatar.make('atassa');
  assert.match(atassa,/#ffac91/);
  assert.match(atassa,/#a95574/);
  assert.doesNotMatch(atassa,/#82adff|aq-jets|ac-swirl|ac-infall/);
  const recolored=atassa.replaceAll('#fff0e8','#edf5ff').replaceAll('#ffac91','#82adff')
    .replaceAll('#a95574','#4868bb').replaceAll('#ffd1ad','#b9f4ff');
  const fixIDs=markup=>markup.replace(/acv\d+/g,'acv');
  const ring=svg=>svg.match(/<g class="ac-disk".*?<\/g>/)[0];
  const foreground=svg=>svg.slice(svg.indexOf('<g class="ac-vortex-foreground">'));
  assert.equal(fixIDs(ring(saturn)+foreground(saturn)),fixIDs(ring(recolored)+foreground(recolored)),'the existing rear and front rings stay byte-for-byte unchanged after normalizing IDs and color');
  const original=ring(recolored)+recolored.slice(recolored.indexOf('<g class="ac-core">'));
  assert.equal(createHash('sha256').update(original.replace(/acv\d+/g,'acv1')).digest('hex'),
    'f57c289bf431a4e0513db1a3f2336ac530e4474e8caf05a45f8edfdf2d278425','Atassa keeps the prior face and geometry');
  assert.notEqual(saturn,avatar.make(true),'SVG gradient IDs are isolated by instance');
});

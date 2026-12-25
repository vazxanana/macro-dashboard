import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';
const BT = createRequire(import.meta.url)('../assets/backtest-engine.js');
// Evaluate the genuine drawing module with browser registration inert. Expose
// only the internal helpers under test inside the VM (never in deployed code).
export function drawingHelpers(source) {
  const end = /\}\)\(\);\s*$/.exec(source);
  if (!end) throw new Error('Missing drawing module closure');
  const window = { BT };
  const document = { readyState:'loading', addEventListener() {} };
  runInNewContext(source.slice(0,end.index)+'\nwindow.testHooks={parseT,SETF,aligned};\n'+end[0],{
    window,document,addEventListener(){},setInterval(){},setTimeout(){},requestAnimationFrame(){},
  });
  return window.testHooks;
}

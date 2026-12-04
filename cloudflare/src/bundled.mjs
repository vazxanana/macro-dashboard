// Files api/bridge.js reads from the project on Node (vercel.json `includeFiles`), bundled into the Worker, which has no
// project files. wrangler.jsonc `rules` makes each file below a text module: a string inside the Worker's script, never a
// static asset, so only the handler's own checks decide what leaves the API (the two EA sources go to the owner only).
// The handler takes them through useFiles; on Node nothing calls it and the disk is read as before.
import bridge from '../../api/bridge.js';

import eaMt5 from '../../mt5/CouncilBridge.mq5';
import eaCtrader from '../../ctrader/CouncilBridge.cs';

export const BRIDGE_TEXTS = {
  'mt5/CouncilBridge.mq5': eaMt5,
  'ctrader/CouncilBridge.cs': eaCtrader,
};

bridge.useFiles(BRIDGE_TEXTS);

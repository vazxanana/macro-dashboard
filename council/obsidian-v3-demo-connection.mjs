// Private process adapter. The dashboard cannot supply the evidence, clock or risk.
import bridge from '../api/_obsidian-v3-demo-route.js';
import link from '../api/ctrader-link.js';
import switches from '../api/_obsidian-v3-switches.js';

export async function connectDemoSupervisor({makeOwnerV3Supervisor, readHealth, backend, ...deps}) {
  const {db,env,clock=Date.now,readConfig}=deps;
  const readOwnerDemoGrant = selection => link.readOwnerV3DemoGrant({
    key:selection.key, accountId:selection.accountId, kind:selection.kind, env, backend, now:clock()
  });
  const supervisor=await makeOwnerV3Supervisor({...deps,readOwnerDemoGrant,
    readControl:selection=>bridge.readControl(db,selection,clock)});
  async function heartbeat(){
    const config=await readConfig();
    if(config?.revision!==switches.REVISION || config.selection?.kind!=='demo' ||
       config.selection.owned!==true) return false;
    let health=null;
    try {
      if(config.mode==='demo'){
        const grant=await readOwnerDemoGrant(config.selection);
        if(grant) health={...await readHealth(config.selection),grantExpiresAt:grant.exp};
      }
    } catch { /* Revoke the current selection on a failed health check. */ }
    return bridge.publish(db,config,health,clock());
  }
  return {prime:supervisor.prime,heartbeat,async cycle(event){
    if(!await heartbeat())return {state:'blocked',reason:'demo-route-unavailable'};
    return supervisor.cycle(event);
  }};
}

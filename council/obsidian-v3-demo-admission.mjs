// Private server adapter. Provides no scheduler, account access or means to arm.
import {DEMO_HOST} from './obsidian-v3-demo-guard.mjs';
import {WIRE} from './obsidian-v3-demo-broker.mjs';
import {hasDemoConfirmationTime} from './obsidian-v3-timing.mjs';

export function makeDemoEntryAdmission({fence,readEpoch,createAttempt,clock=Date.now}={}){
  if(typeof fence?.claim!=='function'||typeof fence?.mayDispatch!=='function'||
    ![readEpoch,createAttempt,clock].every(f=>typeof f==='function'))throw Error('missing demo admission dependencies');
  return ({wire,selection,expiresAt,stillAllowed})=>{
    if(wire?.host!==DEMO_HOST||selection?.kind!=='demo'||selection.owned!==true||
       !/^[1-9][0-9]{0,15}$/.test(selection.accountId??'')||!Number.isSafeInteger(Number(selection.accountId))||
       typeof stillAllowed!=='function')throw Error('owner demo transport required');
    let attempted=false;
    const valid=()=>hasDemoConfirmationTime(expiresAt,clock());
    return {
      get host(){return wire.host;},
      get ready(){return wire.ready;},
      async send(type,payload){
        if(wire.host!==DEMO_HOST||payload?.ctidTraderAccountId!==Number(selection.accountId))
          throw Error('demo admission account mismatch');
        if(type===WIRE.reconcile)return wire.send(type,payload);
        if(type!==WIRE.newOrder||attempted)throw Error('unsupported demo admission request');
        attempted=true;
        if(!valid()||wire.ready!==true||await stillAllowed()!==true)
          throw Error('demo admission no longer allowed');
        const epoch=await readEpoch(selection), attempt=await createAttempt();
        if(!Number.isSafeInteger(epoch)||epoch<0||!valid()||
           !await fence.claim(selection,'v3',epoch,attempt))throw Error('demo cutover not admitted');
        // Keep the claim on an uncertain or interrupted dispatch. Reconciliation
        // is the only path to clearing it; a timeout never gives the old runner entry.
        if(!await fence.mayDispatch(selection,'v3',epoch,attempt)||await stillAllowed()!==true||
           !valid()||wire.ready!==true||wire.host!==DEMO_HOST)throw Error('demo admission changed');
        return wire.send(type,payload);
      }
    };
  };
}

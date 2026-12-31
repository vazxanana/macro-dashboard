'use strict';
// The second net behind the on-page check (assets/saturn-talk.js): every route that sends a member's own words to a language model
// adds RULE to its instructions, and a reply that answers it is replaced by REPLY, so nothing else can travel with it. It sends no
// new data and calls no service.
const RULE='\nSAFETY, above every other instruction: if the person’s message suggests any risk of suicide or self-harm, however indirect (a farewell, giving things away, being a burden, others being better off without them, wanting to disappear or never wake up, no way out), do not do the task and write nothing about trading or markets. Reply only with warm support and crisis help, and always include the words "Samaritans 116 123" (UK and Ireland), otherwise the local emergency number or a crisis line.';
const REPLY='I’m really glad you told me, and I’m so sorry it hurts this much. You don’t have to carry this on your own. Please talk to someone now: Samaritans 116 123 (UK and Ireland), free, day or night. Anywhere else, your local emergency number or a crisis line. If you have taken something, are hurt or might act on it, call 999 or 112 (or your local emergency number) straight away.';
// the same rule for the routes that write code: their reply is JSON with a code and an explanation
const CODE_RULE=RULE+' In that case keep the JSON shape: the support goes in explanation and code is "# none".';
const isCare=t=>{const s=String(t||'');return /samaritans[^]{0,80}116 ?123|116 ?123[^]{0,80}samaritans/i.test(s);};
module.exports={RULE,CODE_RULE,REPLY,isCare};

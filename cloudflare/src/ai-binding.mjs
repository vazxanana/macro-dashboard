// Legacy Workers AI inference is intentionally unavailable in paid-only deployments.
export const AI_HOST='workers-ai.invalid';
export async function answer(){
  return new Response(JSON.stringify({error:{type:'paid_model_required',message:'Cloud Workers AI fallback is disabled.'}}),{status:503,headers:{'content-type':'application/json'}});
}

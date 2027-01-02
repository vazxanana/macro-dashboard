'use strict';
const session = require('./_session.js');
const markets = new Set(['silver','gold','nasdaq','bitcoin','us30']);
const text = value => typeof value === 'string' && value.length > 0 && value.length <= 4000;
function valid(value) {
  return value && text(value.setup?.description) && Array.isArray(value.setup.history) &&
    value.setup.history.length <= 8 && value.setup.history.every(text) &&
    Array.isArray(value.versions) && value.versions.length <= 256 &&
    value.versions.every((v,i) => v?.number === i+1 && text(v.description) &&
      (v.lesson===undefined || (text(v.lesson) && v.lesson.length<=500)) &&
      [null,'win','loss','scratch','skipped'].includes(v.outcome));
}
async function handle(req,res,d={}) {
  res.setHeader('Cache-Control','private, no-store');
  if (!['GET','POST'].includes(req.method)) return res.status(405).json({});
  if (req.method==='POST' && !(d.sameOrigin || session.sameOrigin)(req)) return res.status(403).json({});
  const env=d.env || process.env;
  const who=await (d.who || (r=>session.fromRequest(r,env,session.defaultDeps(env))))(req);
  if (who?.u!=='owner') return res.status(who?403:401).json({});
  const db=d.db;
  if (!db) return res.status(503).json({});
  await db.prepare('CREATE TABLE IF NOT EXISTS saturn_paper_memory (account TEXT, market TEXT, revision INTEGER, data TEXT, PRIMARY KEY(account,market))').run();
  if (req.method==='GET') {
    const rows=await db.prepare('SELECT market,revision,data FROM saturn_paper_memory WHERE account=?').bind(who.u).all();
    return res.status(200).json({items:rows.results.map(row=>({market:row.market,revision:row.revision,value:JSON.parse(row.data)}))});
  }
  let b;
  try { b=typeof req.body==='string'?JSON.parse(req.body):req.body; } catch {return res.status(400).json({});}
  if (!markets.has(b?.market)||!Number.isSafeInteger(b.revision)||b.revision<0||!valid(b.value)) return res.status(400).json({});
  const data=JSON.stringify(b.value);
  if(data.length>128000) return res.status(413).json({});
  const op=b.revision===0
    ? db.prepare('INSERT OR IGNORE INTO saturn_paper_memory VALUES(?,?,1,?)').bind(who.u,b.market,data)
    : db.prepare('UPDATE saturn_paper_memory SET data=?, revision=revision+1 WHERE account=? AND market=? AND revision=?').bind(data,who.u,b.market,b.revision);
  if(!(await op.run()).meta.changes) return res.status(409).json({});
  return res.status(200).json({revision:b.revision+1});
}
module.exports=(req,res)=>handle(req,res);
module.exports.handle=handle;

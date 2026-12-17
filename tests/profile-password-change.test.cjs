const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../api/_accounts'),S=require('../api/_session'),G=require('../api/_guard'),P=require('../api/profile');
const env={SESSION_SECRET:'test-secret-for-profile-password-change'};
function fixture(){
 G._reset();const original='old-fixture-password',password='new-fixture-password';
 let data={users:{alice:{name:'Alice',role:'viewer',hash:A.sha(original),email:'alice@example.com',perms:{charts:true}},bob:{name:'Bob',role:'viewer',hash:A.sha('unrelated-test-password')}}};
 const deps={blobUsers:async()=>data,builtIns:{}},d={env,deps,store:{get:async()=>({}),put:async()=>{}},loadUsers:async()=>data,saveUsers:async v=>{data=v}};
 const old=S.issue(env,'alice',A.sha(original),S.account('alice',data.users.alice),Date.now()-1000);
 async function call(b,options={}){
  const result={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(j){this.body=j;return this;}};
  await P.handle({method:'POST',headers:{cookie:options.anonymous?'':S.setCookie(old).split(';')[0],host:'aureumdesk.co.uk',origin:options.origin||'https://aureumdesk.co.uk','x-real-ip':'192.0.2.20'},body:b},result,d);
  return result;
 }
 return {call,d,old,original,password,data:()=>data};
}
test('self-service change preserves unrelated records and revokes old credential and session',async()=>{
 const f=fixture(),before=JSON.stringify(f.data().users.bob);
 const res=await f.call({action:'changePassword',currentPassword:f.original,newPassword:f.password,confirmPassword:f.password});
 assert.equal(res.code,200);assert.equal(res.body.ok,true);assert.ok(res.headers['Set-Cookie'].includes('HttpOnly'));
 assert.equal(JSON.stringify(f.data().users.bob),before);
 assert.equal(f.data().users.alice.email,'alice@example.com');assert.deepEqual(f.data().users.alice.perms,{charts:true});
 assert.equal(await S.login(f.d.deps,f.original,'alice'),null);assert.ok(await S.login(f.d.deps,f.password,'alice'));
 assert.equal(await S.current(env,f.d.deps,S.verify(env,f.old)),null);
 const cookie=res.headers['Set-Cookie'].split(';')[0];assert.equal((await S.fromRequest({headers:{cookie}},env,f.d.deps)).u,'alice');
 assert.ok(!JSON.stringify(res.body).includes(f.password));
});
test('reject cross-site, anonymous, targeted, wrong current and mismatched password',async()=>{
 const f=fixture(),b={action:'changePassword',currentPassword:f.original,newPassword:f.password,confirmPassword:f.password};
 assert.equal((await f.call(b,{origin:'https://other.invalid'})).code,403);
 assert.equal((await f.call(b,{anonymous:true})).code,401);
 assert.equal((await f.call({...b,u:'bob'})).code,400);
 assert.equal((await f.call({...b,currentPassword:'wrong'})).code,403);
 assert.equal((await f.call({...b,confirmPassword:'different'})).code,400);
 assert.equal((await f.call({...b,newPassword:'short',confirmPassword:'short'})).code,400);
 assert.ok(await S.login(f.d.deps,f.original,'alice'));
});
test('rate limit prevents repeated member password guesses',async()=>{
 const f=fixture(),b={action:'changePassword',currentPassword:'wrong',newPassword:f.password,confirmPassword:f.password};
 for(let i=0;i<8;i++)assert.equal((await f.call(b)).code,403);
 assert.equal((await f.call(b)).code,429);
});
test('a previously issued session cannot revive if a member reuses an old password',async()=>{
 const f=fixture(),old=S.verify(env,f.old);
 f.data().users.alice.passwordChangedAt=old.iat+1;
 assert.equal(await S.current(env,f.d.deps,old),null);
});

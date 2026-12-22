// Isolated PostgreSQL test. No external database or live credentials.
const {PGlite}=require('@electric-sql/pglite');
const assert=require('node:assert/strict');
const signup=require('../landing/api/waitlist');
const admin=require('../landing/api/waitlist-admin');
const secret=()=>require('node:crypto').randomBytes(32).toString('hex');
const origin='https://test.invalid';
Object.assign(process.env,{WAITLIST_ORIGIN:origin,WAITLIST_ADMIN_PASSWORD:secret(),
  WAITLIST_RATE_SECRET:secret(),SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEY:secret()});
const auth='Basic '+Buffer.from('ikaiva:'+process.env.WAITLIST_ADMIN_PASSWORD).toString('base64');
async function call(fn,body,authorized=false,site=origin){
  const res={code:200,setHeader(){},status(code){this.code=code;return this;},json(data){this.data=data;},send(data){this.data=data;}};
  await fn({method:body?'POST':'GET',headers:{origin:site,authorization:authorized?auth:'',
    'x-vercel-forwarded-for':'192.0.2.1','content-type':'application/json'},body},res);
  return res;
}
(async()=>{
 const db=new PGlite();
 try{
 await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
 await db.exec(require('node:fs').readFileSync(__dirname+'/migrations/202612220001_waitlist.sql','utf8'));
 for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   await assert.rejects(db.query('select * from waitlist_signups'),/permission denied/);
   await assert.rejects(db.query('select waitlist_csv(true)'),/permission denied/);
   await db.exec('reset role');
 }
 await db.exec('set role service_role');
 // Replace only the PostgREST transport with local SQL.
 global.fetch=async(url,opts)=>{
   const a=JSON.parse(opts.body);
   const query=async(q,args)=>(await db.query(q,args)).rows;
   let data;
   if(url.endsWith('waitlist_join')) data=(await query('select waitlist_join($1,$2,$3) as v',[a.p_email,a.p_consent,a.p_bucket]))[0].v;
   else if(url.endsWith('waitlist_page')) data=(await query('select waitlist_page($1,$2,$3,$4) as v',[a.p_search,a.p_status,a.p_oldest,a.p_page]))[0].v;
   else if(url.endsWith('waitlist_csv')) data=(await query('select waitlist_csv($1) as v',[a.p_all]))[0].v;
   else data=await query('update waitlist_signups set status=$1 where id=$2 returning id',[a.status,new URL(url).searchParams.get('id').slice(3)]);
   return {ok:true,json:async()=>data};
 };
 const good={email:'  Person@Example.com ',consent:true};
 assert.equal((await call(admin)).code,401);
 assert.equal((await call(admin,{export:'all'},true,'https://wrong.invalid')).code,403);
 for(const bad of [{email:'bad'}, {email:'=formula@example.com'},{consent:false},{website:'spam'}]){
   assert.equal((await call(signup,{...good,...bad})).code,400);
 }
 assert.equal((await call(signup,good)).code,201);
 assert.equal((await call(signup,{...good,email:'person@example.com'})).data.result,'duplicate');
 const report=async body=>(await call(admin,body,true)).data;
 const page=await report();
 assert.match(page,/person@example.com/);
 assert.match(await report(),/Total signups 1/);
 assert.match(await report({export:'subscribed'}),/person@example.com/);
 const id=page.match(/name="confirm" value="([^"]+)"/)[1];
 assert.match(await report({unsubscribe:id}),/Unsubscribed 1/);
 assert.equal((await call(signup,good)).data.result,'duplicate');
 assert.doesNotMatch(await report({export:'subscribed'}),/person@example.com/);
 assert.match(await report({export:'all'}),/person@example.com,.*,Yes,unsubscribed/);
 for(let i=0;i<7;i++)assert.equal((await call(signup,good)).code,200);
 assert.equal((await call(signup,good)).code,429);
 await db.exec("insert into waitlist_signups(email,consent) select 'test'||i||'@example.org',true from generate_series(1,26)i");
 assert.match(await report({status:'subscribed',order:'Oldest'}),/>Next</);
 assert.match(await report({status:'subscribed',page:'1'}),/Page 2/);
 assert.doesNotMatch(await report({search:'person'}),/test1@example.org/);
 global.fetch=async()=>{throw Error('offline')};
 assert.equal((await call(signup,good)).code,503);
 for(const body of [{export:'all'},{unsubscribe:id}])assert.equal((await call(admin,body,true)).code,503);
 console.log('PASS: local PostgreSQL, RLS privileges, signup, admin, search, pagination, unsubscribe, CSV, limits, failures');
 }finally{await db.close()}
})().catch(e=>{console.error(e.message); process.exitCode=1});

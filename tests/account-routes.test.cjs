const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {join}=require('node:path')
const {randomBytes}=require('node:crypto')
test('production session lives only in a secure cookie, origin and current account are enforced', {timeout:10000}, async t=>{
 const origin='https://drawstep-umber.vercel.app'
 const server=spawn(process.execPath,[join(__dirname,'../server/http.cjs')],{
  env:{...process.env,PORT:'0',DB_PATH:':memory:',APP_ORIGIN:origin},stdio:['ignore','pipe','inherit']
 })
 t.after(()=>server.kill())
 const [line]=await once(server.stdout,'data')
 const url='http://127.0.0.1:'+String(line).match(/port (\d+)/)[1]+'/account'
 const api=(body,extra={})=>fetch(url,{method:'POST',headers:{origin,'content-type':'application/json','x-drawstep':'1',...extra},body:JSON.stringify(body)})
 const session={op:'session'}
 assert.equal((await api(session,{origin:'https://example.com'})).status,403)
 assert.equal((await api(session,{'x-drawstep':''})).status,403)
 const res=await api({op:'register',username:'testuser',name:'Player',password:randomBytes(16).toString('hex')})
 assert.equal(res.status,200)
 const body=await res.json()
 assert.deepEqual(Object.keys(body).sort(),['hasRoom','libraryRevision','progress','recovery','user'])
 const header=res.headers.get('set-cookie')
 for(const value of ['__Host-drawstep=','Path=/','HttpOnly','Secure','SameSite=Lax'])assert.ok(header.includes(value))
 assert.equal(res.headers.get('cache-control'),'no-store')
 const cookie=header.split(';')[0]
 assert.deepEqual((await (await api(session,{cookie})).json()).user,body.user)
 assert.equal((await api({op:'sync',id:'wrong'},{cookie})).status,409)
 const out=await api({op:'logout',id:body.user.id},{cookie})
 assert.ok(out.headers.get('set-cookie').includes('Max-Age=0'))
 assert.equal((await (await api(session,{cookie})).json()).user,null)
})

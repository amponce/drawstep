const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {join}=require('node:path')

test('Fly homepage opens Drawstep while service routes stay on Fly', {timeout:10000}, async t=>{
 const origin='https://drawstep-umber.vercel.app'
 const server=spawn(process.execPath,[join(__dirname,'../server/http.cjs')],{
  env:{...process.env,PORT:'0',DB_PATH:':memory:',APP_ORIGIN:origin},
  stdio:['ignore','pipe','inherit']
 })
 t.after(()=>server.kill())
 const [line]=await once(server.stdout,'data')
 const base='http://127.0.0.1:'+String(line).match(/port (\d+)/)[1]
 for(const method of ['GET','HEAD']){
  const page=await fetch(base+'/?from=fly',{method,redirect:'manual'})
  assert.equal(page.status,302)
  assert.equal(page.headers.get('location'),origin+'/')
 }
 const health=await fetch(base+'/health')
 assert.deepEqual(await health.json(),{ok:true})
 const preflight=await fetch(base+'/api',{method:'OPTIONS',headers:{origin}})
 assert.equal(preflight.status,204)
 assert.equal(preflight.headers.get('access-control-allow-origin'),origin)
 assert.equal((await fetch(base+'/missing')).status,404)
 assert.equal((await fetch(base+'/',{method:'POST',redirect:'manual'})).status,404)
})

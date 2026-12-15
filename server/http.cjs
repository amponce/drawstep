'use strict'
const http=require('node:http')
const fs=require('node:fs')
const {lobby}=require('./lobby.cjs')
const {lifetime,AccountError}=require('./accounts.cjs')
const port=Number(process.env.PORT||8080)
const db=lobby(process.env.DB_PATH||'drawstep.sqlite')
const production=!!process.env.APP_ORIGIN
const cookieName=production?'__Host-drawstep':'drawstep-session'
const allowed=new Set(production?[process.env.APP_ORIGIN]:['http://localhost:'+port,'http://127.0.0.1:'+port])
const limits=new Map()
let bytes=0,hour=-1
function accept(ip){
 const current=Math.floor(Date.now()/3600000)
 if(current!==hour){hour=current;bytes=0}
 const entry=limits.get(ip)
 if(!entry||Date.now()>entry.until){
  if(limits.size>=10000)return false
  limits.set(ip,{until:Date.now()+60000,count:1})
  return true
 }
 return ++entry.count<=240
}
const app=http.createServer(async(req,res)=>{
 const send=(code,obj)=>{
  const body=JSON.stringify(obj)
  bytes+=Buffer.byteLength(body)+512
  res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(body)
 }
 if(req.url==='/health')return send(200,{ok:true})
 if(req.url.split('?')[0]==='/'&&(req.method==='GET'||req.method==='HEAD')){
  if(production){
   res.writeHead(302,{Location:new URL('/',process.env.APP_ORIGIN).href,'Cache-Control':'no-store'})
   return res.end()
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
  if(req.method==='HEAD')return res.end()
  return fs.createReadStream(__dirname+'/../dist/index.html').pipe(res)
 }
 const isAccount=req.url==='/account'
 if(!isAccount&&req.url!=='/api')return send(404,{error:'Unknown route'})
 if(!allowed.has(req.headers.origin))return send(403,{error:'Invalid origin'})
 res.setHeader('Access-Control-Allow-Origin',req.headers.origin)
 res.setHeader('Vary','Origin')
 res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization')
 res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
 res.setHeader('Access-Control-Max-Age','3600')
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 const ip=production?req.headers['fly-client-ip']||'proxy':req.socket.remoteAddress
 if(!accept(ip)||bytes>32*1024*1024)return send(429,{error:'Server busy. Please try again later.'})
 if(isAccount&&req.headers['x-drawstep']!=='1')return send(403,{error:'Invalid request.'})
 if(req.method!=='POST'||req.headers['content-type']?.split(';')[0]!=='application/json')return send(400,{error:'Invalid request.'})
 try{
  let text='',size=0
  req.setEncoding('utf8')
  for await(const chunk of req){
   text+=chunk
   size+=Buffer.byteLength(chunk)
   if(size>(isAccount?384*1024:8192))return send(413,{error:'Request too large.'})
  }
  const key=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  const msg=JSON.parse(text)
  if(!msg||typeof msg.op!=='string')return send(400,{error:'Missing operation.'})
  if(isAccount){
   if(size>16384&&msg.op!=='library')return send(413,{error:'Request too large.'})
   const pair=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))
   const token=pair?.slice(cookieName.length+1)
   const result=await db.account(token,msg,ip)
   if(Object.hasOwn(result,'token')){
    const value=result.token||''
    res.setHeader('Set-Cookie',cookieName+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(value?lifetime:0)+(production?'; Secure':''))
   }
   return send(200,result.body)
  }
  return send(200,db.request(key,msg))
 }catch(e){
  if(e instanceof AccountError)return send(e.status,{error:e.message})
  const message=e.code||e instanceof TypeError||e instanceof SyntaxError?'Request could not be processed.':e.message
  send(400,{error:message})
 }
})
setInterval(()=>{
 for(const [k,v] of limits)if(v.until<Date.now())limits.delete(k)
 db.cleanup()
},30000).unref()
app.listen(port,production&&port?'0.0.0.0':'127.0.0.1',()=>console.log('Drawstep listening on port '+app.address().port))

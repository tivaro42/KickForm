// Optional single-instance gateway. Expose only behind a TLS reverse proxy.
import {createServer} from 'node:http'
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const model=new Function(readFileSync(new URL('../src/assets/model.js',import.meta.url),'utf8')+';return {forecast,table,parse,leagues}')()
const patterns={
 fixtures:/^(date=\d{4}-\d\d-\d\d&timezone=[\w%+.-]+|id=\d+)$/,
 injuries:/^date=\d{4}-\d\d-\d\d&timezone=[\w%+.-]+$/,
 players:/^team=\d+&league=\d+&season=\d{4}&page=[123]$/,
 'fixtures/lineups':/^fixture=\d+$/,'fixtures/statistics':/^fixture=\d+$/,
 odds:/^fixture=\d+$/,'odds/live':/^fixture=\d+$/
}
const fail=(status,message)=>{throw Object.assign(Error(message),{status})}
async function json(req){
 const parts=[];let size=0
 for await(const part of req){size+=part.length;if(size>200000)fail(413,'Too large');parts.push(part)}
 try{return JSON.parse(Buffer.concat(parts).toString())}catch{fail(400,'Invalid JSON')}
}
export function gateway(config,request=fetch){
 const tokens=(config.ACCESS_TOKENS||'').split(',').filter(t=>t.length>=32)
 if(!tokens.length)throw Error('Configure distinct bearer tokens of at least 32 characters')
 const cache=new Map(),limits=new Map(),pending=new Map()
 const file=config.PREFS_FILE
 const prefs=file&&existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{}
 async function data(path){
 const item=cache.get(path)
 if(item?.expires>Date.now())return item.value
 if(pending.has(path))return pending.get(path)
 const task=(async()=>{
 const csv=/^\d{4}\/(E[0-3]|SP1|F1|N1|P1|D1|I1)$/.test(path)
 const [kind,query]=path.split('?')
 if(!csv&&(!Object.hasOwn(patterns,kind)||path.split('?').length!==2||!patterns[kind].test(query)))fail(400,'Unsupported request')
 if(!csv&&!config.FOOTBALL_KEY)fail(503,'Football feed disabled')
 const r=await request(csv?'https://football-data.co.uk/mmz4281/'+path+'.csv':'https://v3.football.api-sports.io/'+path,{redirect:'error',signal:AbortSignal.timeout(20000),headers:csv?{}:{'x-apisports-key':config.FOOTBALL_KEY}})
 if(!r.ok)fail(r.status,'Feed unavailable')
 const value=csv?await r.text():await r.json()
 if(!csv&&Object.keys(value.errors||{}).length)return value
 const ttl=csv?900:kind==='players'?3600:kind==='injuries'?600:query.startsWith('date=')?45:12
 if(cache.size>=100)cache.delete(cache.keys().next().value)
 cache.set(path,{expires:Date.now()+ttl*1000,value})
 return value
 })()
 pending.set(path,task)
 try{return await task}finally{pending.delete(path)}
 }
 return createServer(async(req,res)=>{
 const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body))}
 try{
 const user=tokens.findIndex(t=>req.headers.authorization==='Bearer '+t)
 if(user<0)fail(401,'Access denied')
 const route=req.url.slice(4)
 if(!req.url.startsWith('/v1/'))fail(404,'Unknown path')
 const ai=route==='ai',id=user+'-'+ai,minute=Math.floor(Date.now()/60000)
 const quota=limits.get(id)?.minute===minute?limits.get(id):{minute,count:0}
 limits.set(id,quota)
 if(++quota.count>(ai?4:60))fail(429,'Rate limit')
 if(route==='preferences'){
 const uid=(await import('node:crypto')).createHash('sha256').update(tokens[user]).digest('hex')
 if(req.method==='PUT'){
 const q=await json(req)
 if(!q||typeof q.news!=='boolean'||![q.quiet,q.resume].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))fail(400,'Invalid preferences')
 prefs[uid]={news:q.news,quiet:q.quiet,resume:q.resume}
 if(file){writeFileSync(file+'.tmp',JSON.stringify(prefs),{mode:0o600});renameSync(file+'.tmp',file)}
 }else if(req.method!=='GET')fail(405,'Invalid method')
 return send(200,prefs[uid]||{})
 }
 if(ai){
 if(!config.OPENAI_API_KEY)fail(503,'AI disabled')
 if(req.method!=='POST')fail(405,'POST required')
 const q=await json(req)
 if(!Array.isArray(q.messages)||q.messages.length!==2||q.messages.some(m=>typeof m?.content!=='string'))fail(400,'Invalid analysis')
 const messages=[{role:'system',content:'Discuss football evidence only. Do not promise outcomes. Use only supplied data. Explain gaps.'},{role:'user',content:q.messages.map(m=>m.content).join('\n')}]
 const r=await request('https://api.openai.com/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+config.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-4.1-mini',max_completion_tokens:400,messages})})
 if(!r.ok)fail(r.status,'AI unavailable')
 return send(200,{choices:(await r.json()).choices})
 }
 if(req.method!=='GET')fail(405,'GET required')
 if(/^predictions\/\d+$/.test(route)){
 const f=(await data('fixtures?id='+route.split('/')[1])).response?.[0]
 if(!f||f.fixture.status.short!=='NS'||f.fixture.timestamp*1000<=Date.now()||!model.leagues[f.league.id])fail(422,'Upcoming supported match required')
 const y=Number(f.league.season)
 const rows=model.parse(await data(String(y).slice(-2)+String(y+1).slice(-2)+'/'+model.leagues[f.league.id][2]))
 const lookup=model.table(rows)
 const m=model.forecast({teams:[lookup(f.teams.home.name,0),lookup(f.teams.away.name,1)]})
 return send(200,{model:'4.0-v6',through:rows[0]?.t,markets:m.markets})
 }
 if(!Object.hasOwn(patterns,route.split('?')[0]))fail(404,'Unknown path')
 send(200,await data(route))
 }catch(e){send(e.status||502,{error:e.status?e.message:'Upstream unavailable'})}
 })
}
if(process.argv[1]===fileURLToPath(import.meta.url))gateway(process.env).listen(Number(process.env.PORT||8787),'127.0.0.1')

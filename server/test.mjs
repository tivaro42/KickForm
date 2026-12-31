import {gateway} from './gateway.mjs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
const token=randomUUID()
let calls=0
const app=gateway({ACCESS_TOKENS:token,FOOTBALL_KEY:'fixture-test'},async (url,init)=>{
 assert.equal(init.headers['x-apisports-key'],'fixture-test')
 calls++
 return Response.json({response:[{id:7}]})
})
app.listen(0,'127.0.0.1')
await once(app,'listening')
try{
 const origin='http://127.0.0.1:'+app.address().port+'/v1/'
 const headers={authorization:'Bearer '+token}
 const call=(url,params)=>fetch(origin+url,{headers,...params})
 assert.equal((await fetch(origin+'fixtures?id=7')).status,401)
 for(let i=0;i<2;i++)assert.equal((await (await call('fixtures?id=7')).json()).response[0].id,7)
 assert.equal(calls,1)
 assert.equal((await call('other')).status,404)
 assert.equal((await call('ai',{method:'POST'})).status,503)
 assert.equal((await call('preferences',{method:'PUT',body:JSON.stringify({news:true,quiet:'21:00',resume:'08:00'})})).status,200)
 assert.equal((await (await call('preferences')).json()).news,true)
 for(let i=0;i<60;i++)await call('fixtures?id=7')
 assert.equal((await call('fixtures?id=7')).status,429)
 console.log('Gateway tests passed')
}finally{app.close()}

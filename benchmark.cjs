const fs=require('fs'),assert=require('assert')
const {table,parse,forecast,ids,leagues}=new Function(fs.readFileSync('src/assets/model.js','utf8')+';return {table,parse,forecast,ids,leagues}')()
const results={}
for(const year of ['2425','2526']){
 const scores=Array.from({length:8},()=>({n:0,brier:0,log:0,bins:Array.from({length:5},()=>[0,0,0]),bets:0,net:0}))
 for(const id of ids){
 const rows=parse(fs.readFileSync(process.argv[2]+'/'+year+leagues[id][2]+'.csv','utf8'))
 let day,lookup
 for(const r of rows){
 if(day!==r.t){day=r.t;lookup=table(rows.filter(g=>g.t<day))}
 const teams=[lookup(r.h,0),lookup(r.a,1)]
 if(!teams.every(t=>t.n>=5))continue
 for(const [variant,s] of scores.entries()){
 const m=forecast({teams},variant),p=m.markets.slice(0,3).map(v=>v.p),y=r.x>r.y?0:r.x<r.y?1:2
 assert(Math.abs(p.reduce((a,b)=>a+b)-1)<1e-8)
 s.n++;s.log-=Math.log(p[y])
 p.forEach((q,i)=>{
 const ok=+(y===i),bin=s.bins[Math.min(4,Math.floor(q*5))]
 bin[0]++;bin[1]+=q;bin[2]+=ok;s.brier+=(q-ok)**2
 if(q>=.55&&r.odds[i]>1){s.bets++;s.net+=ok*r.odds[i]-1}
 })
 }
 }
 }
 results[year]=scores.map(({n,brier,log,bins,bets,net},variant)=>({variant,n,brier:brier/n,log:log/n,bins,bets,net:+net.toFixed(2)}))
}
console.log(JSON.stringify(results,null,2))

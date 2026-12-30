const fs=require('fs'),assert=require('assert')
const {table,parse,forecast}=new Function(fs.readFileSync('src/assets/model.js','utf8')+';return {table,parse,forecast}')()
const rows=parse(fs.readFileSync(process.argv[2],'utf8'))
let b=[],bins=[[],[],[],[],[]]
for(const r of rows){
 const lookup=table(rows.filter(g=>g.t<r.t))
 const teams=[lookup(r.h,0),lookup(r.a,1)]
 if(!teams.every(t=>t.n>=5))continue
 const m=forecast({teams})
 assert(Math.abs(m.markets.slice(0,3).reduce((a,v)=>a+v.p,0)-1)<1e-6)
 const p=m.markets[0].p,y=+(r.x>r.y)
 b.push((p-y)**2);bins[Math.floor(p*5)].push(y)
}
assert(b.length>100)
console.log('home win Brier',b.length,b.reduce((a,v)=>a+v)/b.length,bins.map(a=>[a.length,a.filter(Boolean).length]))

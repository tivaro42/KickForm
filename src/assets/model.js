const leagues={
39:['England','Premier League','E0'],40:['England','Championship','E1'],41:['England','League One','E2'],42:['England','League Two','E3'],140:['Spain','La Liga','SP1'],78:['Germany','Bundesliga','D1'],61:['France','Ligue 1','F1'],135:['Italy','Serie A','I1'],88:['Netherlands','Eredivisie','N1'],94:['Portugal','Primeira Liga','P1']}
const ids=[39,40,41,42,140,78,61,135,88,94]
const norm=s=>s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'')
const names={}
for(const pair of ["Nott'm Forest|Nottingham Forest","Man City|Manchester City","Man United|Manchester United","Wolves|Wolverhampton Wanderers","Sheffield Weds|Sheffield Wednesday","QPR|Queens Park Rangers","West Brom|West Bromwich Albion","Peterboro|Peterborough","Bristol Rvs|Bristol Rovers","Ath Bilbao|Athletic Club","Ath Madrid|Atletico Madrid","Betis|Real Betis","Sociedad|Real Sociedad","Vallecano|Rayo Vallecano","Espanol|Espanyol","Dortmund|Borussia Dortmund","Leverkusen|Bayer Leverkusen","Bayern Munich|Bayern München","M'gladbach|Borussia Monchengladbach","Ein Frankfurt|Eintracht Frankfurt","Mainz|FSV Mainz 05","Paris SG|Paris Saint Germain|PSG","Milan|AC Milan","Sp Lisbon|Sporting CP","Sp Braga|SC Braga|Braga","Guimaraes|Vitoria Guimaraes","PSV Eindhoven|PSV","AZ Alkmaar|AZ","Nijmegen|NEC Nijmegen"]){
 const a=pair.split('|').map(norm);for(const n of a)names[n]=a[0]
}
const avg=a=>a.reduce((x,y)=>x+y,0)/(a.length||1)
function parse(csv){
 return csv.trim().split(/\r?\n/).map(l=>{
 const [,date,,h,a,x,y]=l.split(',')
 if(!/^\d+$/.test(x)||!/^\d+$/.test(y))return
 const [d,m,z]=date.split('/').map(Number)
 return {h,a,x:+x,y:+y,t:Date.UTC(z,m-1,d)}
 }).filter(Boolean).sort((a,b)=>b.t-a.t)
}
function table(games){
 const clubs=new Map()
 function add(name,side,x,y){
 const k=norm(name)
 if(!clubs.has(k))clubs.set(k,{g:[],pts:0,diff:0,gf:0})
 const t=clubs.get(k),p=x>y?3:x===y?1:0
 t.g.push({side,x,y,p});t.pts+=p;t.diff+=x-y;t.gf+=x
 }
 for(const r of games){add(r.h,0,r.x,r.y);add(r.a,1,r.y,r.x)}
 const all=[...clubs.values()].sort((a,b)=>b.pts-a.pts||b.diff-a.diff||b.gf-a.gf)
 return function team(name,side){
 const n=norm(name),key=names[n]||n
 const t=clubs.get(key)||clubs.get(key.replace(/(city|united|town|albion|fc|rovers|wanderers|hotspur|county|argyle|stanley|alexandra|athletic)$/,''))||clubs.get(key.replace(/^(afc|fc|sc|sv|vfb|vfl|pec|tsg|1)/,''))
 if(!t)return {name}
 const v=t.g.filter(g=>g.side===side),rate=(a,k)=>avg(a.map(g=>g[k]))
 const form=a=>a.slice(0,6).map(g=>g.p===3?'W':g.p?'D':'L').join('')
 return {name,rank:all.indexOf(t)+1,count:all.length,n:v.length,ppg:rate(t.g,'p'),recent:rate(t.g.slice(0,6),'p'),vp:rate(v.slice(0,6),'p'),form:form(t.g),venue:form(v),gf:rate(v,'x'),ga:rate(v,'y'),cs:avg(v.map(g=>+(g.y===0))),blank:avg(v.map(g=>+(g.x===0))),base:Math.max(.5,avg(games.map(g=>side?g.y:g.x))),through:games[0]?.t}
 }
}
function forecast(m){
 const [h,a]=m.teams
 m.markets=[]
 if(!h.n||!a.n)return m
 const strength=t=>.35*t.ppg+.25*t.recent+.25*t.vp+.15*3*(1-t.rank/t.count)
 function goals(t,o){
 const b=t.base
 const shrink=(x,n)=>(x*n+5*b)/(n+5)
 const rate=shrink(t.gf,t.n)*shrink(o.ga,o.n)/b
 const adjust=.12*(strength(t)-strength(o))+.08*(.55-t.blank-o.cs)
 return Math.max(.15,Math.min(4,(.45*b+.55*rate)*Math.exp(.65*adjust)))
 }
 const x=goals(h,a),y=goals(a,h)
 m.rates=[x,y]
 const p={H:0,D:0,A:0,B:0,O1:0,O2:0,O3:0,HG:0,AG:0,HC:0,AC:0}
 let u=Math.exp(-x)
 for(let i=0;i<26;i++,u*=x/i){
 let v=Math.exp(-y)
 for(let j=0;j<26;j++,v*=y/j){
 const w=u*v
 p[i>j?'H':i===j?'D':'A']+=w
 if(i&&j)p.B+=w
 for(let k=1;k<=3;k++)if(i+j>k)p['O'+k]+=w
 if(i>=2)p.HG+=w;if(j>=2)p.AG+=w
 if(!j)p.HC+=w;if(!i)p.AC+=w
 }}
 const add=(k,label,q,cat)=>m.markets.push({k,label,p:q,cat})
 add('H',h.name+' win',p.H,'Winners');add('A',a.name+' win',p.A,'Winners');add('D','Draw',p.D,'Winners')
 add('HD',h.name+' or draw',1-p.A,'Double chance');add('AD',a.name+' or draw',1-p.H,'Double chance');add('HA','Either team wins',1-p.D,'Double chance')
 for(let k of [2,1,3]){add('O'+k,'Over '+k+'.5 goals',p['O'+k],'Goals');add('U'+k,'Under '+k+'.5 goals',1-p['O'+k],'Goals')}
 add('B','Both teams score',p.B,'BTTS');add('N','BTTS · No',1-p.B,'BTTS')
 for(const side of ['H','A']){
 const name=side==='H'?h.name:a.name
 add(side+'G',name+' over 1.5',p[side+'G'],'Team goals')
 add(side+'C',name+' clean sheet',p[side+'C'],'Clean sheets')
 }
 return m
}
function outcome(k,x,y){
 if(x==null||y==null)return
 if(/^[OU]/.test(k))return k[0]==='O'?x+y>+k[1]:x+y<=+k[1]
 return {H:x>y,D:x===y,A:x<y,HD:x>=y,AD:x<=y,HA:x!==y,B:!!(x&&y),N:!(x&&y),HG:x>1,AG:y>1,HC:y===0,AC:x===0}[k]
}

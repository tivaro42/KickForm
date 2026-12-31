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
 const [header,...lines]=csv.trim().split(/\r?\n/)
 const keys=header.replace(/^\uFEFF/,'').split(',')
 return lines.map(l=>{
 const fields=l.split(','),[,date,,h,a,x,y]=fields
 if(!/^\d+$/.test(x)||!/^\d+$/.test(y))return
 const [d,m,z]=date.split('/').map(Number),t=Date.UTC(z,m-1,d)
 if(!Number.isFinite(t))return
 const value=k=>{const v=fields[keys.indexOf(k)];return v?.trim()&&Number.isFinite(+v)?+v:null}
 return {h,a,x:+x,y:+y,t,half:['HTHG','HTAG'].map(value),corners:['HC','AC'].map(value),
 cards:['H','A'].map(k=>value(k+'Y')==null||value(k+'R')==null?null:value(k+'Y')+value(k+'R')),
 xg:['HxG','AxG'].map(value),odds:['B365H','B365A','B365D'].map(value)}
 }).filter(Boolean).sort((a,b)=>b.t-a.t)
}
const meanStat=(g,k)=>{const a=g.map(r=>r[k]).filter(Number.isFinite);return a.length?avg(a):null}
function weighted(g,k){
 const weights=g.map((_,i)=>Math.pow(.94,i))
 return g.reduce((s,r,i)=>s+r[k]*weights[i],0)/weights.reduce((x,y)=>x+y,0)
}
function table(games){
 const clubs=new Map()
 function add(name,side,x,y,r){
 const k=norm(name)
 if(!clubs.has(k))clubs.set(k,{g:[],pts:0,diff:0,gf:0})
 const t=clubs.get(k),p=x>y?3:x===y?1:0
 t.g.push({side,x,y,p,t:r.t,opp:side?r.h:r.a,half:r.half?.[side],second:r.half?.[side]!=null?x-r.half[side]:null,halfAgainst:r.half?.[1-side],corners:r.corners?.[side],cards:r.cards?.[side],xg:r.xg?.[side],xga:r.xg?.[1-side]});t.pts+=p;t.diff+=x-y;t.gf+=x
 }
 for(const r of games){add(r.h,0,r.x,r.y,r);add(r.a,1,r.y,r.x,r)}
 const all=[...clubs.values()].sort((a,b)=>b.pts-a.pts||b.diff-a.diff||b.gf-a.gf)
 return function team(name,side){
 const n=norm(name),key=names[n]||n
 const t=clubs.get(key)||clubs.get(key.replace(/(city|united|town|albion|fc|rovers|wanderers|hotspur|county|argyle|stanley|alexandra|athletic)$/,''))||clubs.get(key.replace(/^(afc|fc|sc|sv|vfb|vfl|pec|tsg|1)/,''))
 if(!t)return {name}
 const v=t.g.filter(g=>g.side===side),rate=(a,k)=>avg(a.map(g=>g[k]))
 const form=a=>a.slice(0,6).map(g=>g.p===3?'W':g.p?'D':'L').join('')
 const opponent=avg(v.map(g=>{const o=clubs.get(norm(g.opp));return (o.pts+6)/(o.g.length+5)}))
 return {name,club:key,history:t.g,opponent,wgf:weighted(v,'x'),wga:weighted(v,'y'),rank:all.indexOf(t)+1,count:all.length,n:v.length,ppg:rate(t.g,'p'),recent:rate(t.g.slice(0,6),'p'),vp:rate(v.slice(0,6),'p'),form:form(t.g),venue:form(v),gf:rate(v,'x'),ga:rate(v,'y'),cs:avg(v.map(g=>+(g.y===0))),blank:avg(v.map(g=>+(g.x===0))),base:Math.max(.5,avg(games.map(g=>side?g.y:g.x))),through:games[0]?.t}
 }
}
function forecast(m,variant=6){
 const [h,a]=m.teams
 m.markets=[]
 if(!h.n||!a.n)return m
 const strength=t=>.35*t.ppg+.25*t.recent+.25*t.vp+.15*3*(1-t.rank/t.count)
 function goals(t,o){
 const b=t.base
 const shrink=(x,n)=>(x*n+5*b)/(n+5)
 const recent=variant&1
 const rate=shrink(recent?t.wgf??t.gf:t.gf,t.n)*shrink(recent?o.wga??o.ga:o.ga,o.n)/b
 const adjust=(variant&2?.22*((t.opponent??1.35)-(o.opponent??1.35)):0)+.12*(strength(t)-strength(o))+.08*(.55-t.blank-o.cs)
 return Math.max(.15,Math.min(4,(.45*b+.55*rate)*Math.exp(.65*adjust)))
 }
 const x=goals(h,a),y=goals(a,h)
 m.rates=[x,y]
 const p={H:0,D:0,A:0,B:0,O1:0,O2:0,O3:0,HG:0,AG:0,HC:0,AC:0}
 let u=Math.exp(-x)
 for(let i=0;i<26;i++,u*=x/i){
 let v=Math.exp(-y)
 for(let j=0;j<26;j++,v*=y/j){
 const w=u*v*(variant&4?correction(i,j,x,y):1)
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
 p.O0=1-Math.exp(-x-y)*(variant&4?correction(0,0,x,y):1)
 p.O4=1-Math.exp(-x-y)*[1,x+y,(x+y)**2/2,(x+y)**3/6,(x+y)**4/24].reduce((u,v)=>u+v)
 for(const k of [0,4]){add("O"+k,"Over "+k+".5 goals",p["O"+k],"Goals");add("U"+k,"Under "+k+".5 goals",1-p["O"+k],"Goals")}
 add('B','Both teams score',p.B,'BTTS');add('N','BTTS · No',1-p.B,'BTTS')
 for(const side of ['H','A']){
 const name=side==='H'?h.name:a.name
 add(side+'G',name+' over 1.5',p[side+'G'],'Team goals')
 add(side+'C',name+' clean sheet',p[side+'C'],'Clean sheets')
 }
 m.variant=variant
 extraMarkets(m,p)
 return m
}
function outcome(k,x,y){
 if(x==null||y==null)return
 if(k==="DH"||k==="DA")return x===y?null:k==="DH"?x>y:y>x
 if(/^[OU]/.test(k))return k[0]==='O'?x+y>+k[1]:x+y<=+k[1]
 return {H:x>y,D:x===y,A:x<y,HD:x>=y,AD:x<=y,HA:x!==y,B:!!(x&&y),N:!(x&&y),HG:x>1,AG:y>1,HC:y===0,AC:x===0}[k]
}
function correction(i,j,x,y){
 const rho=-.06
 return i===0&&j===0?1-x*y*rho:i===0&&j===1?1+x*rho:i===1&&j===0?1+y*rho:i===1&&j===1?1-rho:1
}
function eachScore(x,y,fn,dc=false){
 let u=Math.exp(-x)
 for(let i=0;i<25;i++,u*=x/i){
 let v=Math.exp(-y)
 for(let j=0;j<25;j++,v*=y/j)fn(i,j,u*v*(dc?correction(i,j,x,y):1))
 }
}
function scoreChance(rates,keys,dc=false,base=[0,0]){
 let chance=0
 eachScore(...rates,(i,j,w)=>{if(keys.every(k=>outcome(k,i+base[0],j+base[1])===true))chance+=w},dc)
 return chance
}
function extraMarkets(m,p){
 const add=(k,label,prob,cat,extra={})=>m.markets.push({k,label,p:prob,cat,...extra})
 m.teams.forEach((t,i)=>add(i?'DA':'DH',t.name+' · draw no bet',(i?p.A:p.H)/(1-p.D),'Draw no bet',{voidP:p.D}))
 const games=m.teams.map((t,j)=>t.history?.filter(r=>r.side===j)||[])
 if(games.some(g=>g.length<5))return
 const halves=games.map(g=>g.filter(r=>r.half!=null&&r.halfAgainst!=null))
 if(halves.every(g=>g.length>=5)){
 m.halfRates=halves.map((g,i)=>(meanStat(g,'half')+meanStat(halves[1-i],'halfAgainst')+m.rates[i]*.45)/3)
 for(const [k,label] of Object.entries({H:m.teams[0].name+' lead',A:m.teams[1].name+' lead',D:'Draw',B:'Both score',O0:'Over 0.5',U1:'Under 1.5'}))
 add('T'+k,'HT · '+label,scoreChance(m.halfRates,[k]),'First half')
 }
 for(const [metric,code,threshold] of [['corners','C',9],['cards','Y',4]]){
 const sets=games.map(g=>g.filter(r=>r[metric]!=null))
 if(sets.some(g=>g.length<6))continue
 const rates=sets.map(g=>meanStat(g,metric))
 for(const j of [0,1,2]){
 const line=j===2?threshold:Math.floor(threshold/2)
 const rate=j===2?rates[0]+rates[1]:rates[j]
 const label=(j===2?'Match':m.teams[j].name)+' '+metric
 let under=0,w=Math.exp(-rate)
 for(let i=0;i<=line;i++,w*=rate/i)under+=w
 for(const high of [true,false])add(code+j+(high?'o':'u')+line,label+(high?' over ':' under ')+(line+.5),high?1-under:under,code==='C'?'Corners':'Cards')
 }
 }
}

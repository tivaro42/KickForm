Object.assign(state,{history:state.history||[],stars:state.stars||[],alerts:state.alerts||[],seen:state.seen||{}})
const demoMode=()=>!connected()&&(state.demo||!window.Device)
function london(date,time){
 const [d,m,y]=date.split('/').map(Number),[h,min]=time.split(':').map(Number)
 let at=Date.UTC(y,m-1,d,h,min)
 if(!Number.isFinite(at))return
 const local=+new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',hourCycle:'h23'}).format(at)
 return at-((local-h+24)%24)*3600000
}
const seasonPath=(league,yr)=>String(yr).slice(-2)+String(yr+1).slice(-2)+'/'+leagues[league][2]
async function freeSchedule(force){
 const [head,...lines]=(await cached('schedule',force?0:300000)).trim().split(/\r?\n/)
 const cols=head.split(','),games=[]
 for(const line of lines){
 const f=line.split(','),[div,date,t,h,a]=f,league=ids.find(i=>leagues[i][2]===div)
 if(!league||!t||!h||!a)continue
 const at=london(date,t)
 if(!at||iso(new Date(at))!==iso(day(offset)))continue
 const season=+date.split('/')[2]-(+date.split('/')[1]<7)
 const price={}
 for(const [k,col] of Object.entries({H:'B365H',D:'B365D',A:'B365A',O2:'B365>2.5',U2:'B365<2.5'})){
 const q=+f[cols.indexOf(col)]
 if(q>1)price[k]=q
 }
 let id=0;for(const c of [div,date,h,a].join('|'))id=(id*31+c.charCodeAt(0))>>>0
 games.push({id:-(id+100),free:true,asof:cache.get("schedule")?.at,league,season,at,date,price,source:'Bet365 via Football-Data',teams:[{name:h},{name:a}],status:'NS',goals:[]})
 }
 await Promise.all([...new Set(games.map(m=>m.league))].map(async league=>{
 const ms=games.filter(m=>m.league===league)
 try{
 const rows=parse(await cached(seasonPath(league,ms[0].season),900000)),lookup=table(rows)
 for(const m of ms){
 m.teams=m.teams.map((t,j)=>lookup(t.name,j));forecast(m);applyFinal(m,rows)
 }
 }catch{for(const m of ms)m.markets=[]}
 }))
 return games.sort((a,b)=>a.at-b.at)
}
function applyFinal(m,rows){
 const r=rows.find(r=>r.h===m.teams[0].name&&r.a===m.teams[1].name&&Math.abs(r.t-m.at)<86400000)
 if(r){m.half=r.half;m.stats=[0,1].map(j=>({'Corner Kicks':r.corners?.[j],totalCards:r.cards?.[j]}));m.goals=[r.x,r.y];m.status='FT'}
 return m
}
async function settleFree(m){
 const path=seasonPath(m.league,m.season)
 const rows=parse(await cached(path,60000))
 m.asof=cache.get(path)?.at
 return applyFinal(m,rows)
}
const watched=m=>m.teams.some(t=>state.stars.includes(t.name))||state.bets.some(b=>!b.settled&&b.legs.some(l=>l.id===m.id))
function notifyMatch(m,msg){
 if(prefs.news&&!quietNow())window.Device?.news?.(m.teams.map(t=>t.name).join(' v ')+' · '+msg)
 state.alerts.unshift({at:Date.now(),text:m.teams.map(t=>t.name).join(' v ')+' · '+msg})
 state.alerts.length=Math.min(40,state.alerts.length)
}
function checkLive(m){
 if(!watched(m)||m.demo)return
 const old=state.seen[m.id]||{}
 const reds=m.events?.filter(e=>/red card/i.test(e.detail)).map(e=>e.player).join(', ')
 if(reds&&old.reds!==reds)notifyMatch(m,'Red card · '+reds)
 const score=m.status+' '+(m.goals||[]).join('–'),lineup=m.lineups?.join(', '),inj=m.teams.map(t=>t.inj??'?').join(' / ')
 if(old.score!==score)notifyMatch(m,score)
 if(lineup&&lineup!==old.lineup)notifyMatch(m,'Lineups · '+lineup)
 if(inj!=='? / ?'&&inj!==old.inj)notifyMatch(m,'Injuries reported · '+inj)
 state.seen[m.id]={score,reds:reds||old.reds,lineup:lineup||old.lineup,inj}
 save()
}
function recordDay(){
 if(!list.length||demoMode())return
 for(const m of list){
 checkLive(m)
 if(m.status==='FT')for(const r of state.history.filter(r=>r.id===m.id))r.win=outcome(r.k,...m.goals)
 if(!upcoming(m)||!eligible(m))continue
 for(const v of m.markets.filter(v=>v.p>=.55&&['H','A','O2','U2','B'].includes(v.k))){
 if(state.history.some(r=>r.id===m.id&&r.k===v.k))continue
 state.history.push({...leg(m,v),model:'4.0-v6',source:m.source,p:v.p,price:m.price?.[v.k],logged:Date.now()})
 }
 }
 save()
}
function journal(){
 const ended=state.history.filter(t=>typeof t.win==='boolean'),priced=ended.filter(t=>t.price)
 const profit=priced.reduce((a,r)=>a+(r.win?r.price:0)-1,0)
 show('Prediction history',button('View model validation','modelReport()')+'<p>Local pre-match singles from days you loaded, captured at first qualification. Results use reported full time.</p>'+button('Check outstanding results','verifyHistory()','cta')+
 '<p>'+ended.length+' settled · '+(ended.length?pct(ended.filter(r=>r.win).length/ended.length):'—')+' hit rate</p><p>'+priced.length+' priced · '+cash(profit)+' simulated net at £1 each</p>'+calibration(ended)+
 ['H','A','B','O2','U2'].map((k,i)=>{
 const a=ended.filter(r=>r.k===k)
 return '<div class="line row">'+['Home win','Away win','BTTS','Over 2.5','Under 2.5'][i]+'<b>'+a.filter(r=>r.win).length+' / '+a.length+'</b></div>'
 }).join('')+state.history.slice().reverse().map(r=>'<article>'+esc(r.label)+' · '+pct(r.p)+' · '+(r.win==null?'Pending':r.win?'Won':'Lost')+'<p>'+match(r)+'</p><small>'+new Date(r.logged).toLocaleString()+' · Model '+esc(r.model||'3.0')+' · Price '+(r.price?odds(r.price):'—')+'</small></article>').join(''))
}
async function verifyHistory(){
 task('Results',async()=>{
 const pendingRows=state.history.filter(r=>r.win==null&&r.at<Date.now()-7200000).sort((a,b)=>(a.tried||0)-(b.tried||0))
 for(const id of [...new Set(pendingRows.map(r=>r.id))].slice(0,10)){
 const rows=pendingRows.filter(r=>r.id===id)
 rows.forEach(r=>r.tried=Date.now());save()
 const m=await snapshot({...rows[0]})
 if(m.status==='FT'){for(const r of rows)r.win=outcome(r.k,...m.goals);save()}
 }
 journal()
 })
}
function star(id,j){
 const t=get(id).teams[j].name
 if(state.stars.includes(t))state.stars=state.stars.filter(x=>x!==t)
 else state.stars.push(t)
 save();detail(id);render()
}
function favourites(){
 show('Following','<p>In-app updates on refresh for favourites and open bets. Tap a team star in match details to follow.</p><p>'+esc(state.stars.join(' · ')||'No favourites yet')+'</p>'+list.filter(watched).map(fixture).join('')+state.alerts.map(a=>'<article>'+esc(a.text)+'<br><small>'+new Date(a.at).toLocaleString()+'</small></article>').join(''))
}
function dashboard(){
 const one=picks(['H','A','O2','U2','B'])[0]
 return '<div class="tools">'+button('★ Following','favourites()')+button('Value finder','valueList()')+button('Avoid list','avoid()')+button('History','journal()')+'</div>'+
 (one?'<div class="deck"><button class="card row" onclick="detail('+one.m.id+',\''+one.v.k+'\')"><div><div class="eyebrow green">Bet of the day</div><h3>'+esc(one.v.label)+'</h3><small>'+match(one.m)+'</small></div><div class="ring" style="--p:'+pct(one.v.p)+'">'+pct(one.v.p)+'</div></button>'+'</div>':'')
}
function avoid(){
 show('Avoid list','<p>Small samples, close calls and short prices below the model’s fair odds.</p>'+ (list.filter(upcoming).map(m=>{
 const top=Math.max(...m.markets.slice(0,3).map(v=>v.p))
 const why=quality(m)<5?'Fewer than five venue matches':top<.45?'No clear favourite':m.markets.some(v=>m.price?.[v.k]<1.6&&m.price[v.k]*v.p<1)?'Short price below fair odds':''
 return why?'<b>'+why+'</b>'+fixture(m):''
 }).join('')||'No flags for these fixtures.'))
}
async function prices(m){
 if(m.demo||m.free)return
 const live=inPlay(m)
 if(live)await snapshot(m)
 if(!upcoming(m)&&!inPlay(m))throw Error('No active odds market.')
 const rows=await cached((live?'odds/live':'odds')+'?fixture='+m.id,live?15000:180000)
 const book=live?{name:'Live feed',bets:rows[0]?.odds}:rows[0]?.bookmakers?.[0]
 const odds={}
 for(const b of book?.bets||[]){
 const kind=b.name.toLowerCase()
 for(const v of b.values){
 if(v.suspended||v.blocked||v.odd<=1)continue
 const name=String(v.value).toLowerCase()
 const k=['match winner','fulltime result','full time result','1x2'].includes(kind)?({home:'H',away:'A',draw:'D','1':'H','2':'A',x:'D'})[name]:
 ['goals over/under','over/under','match goals'].includes(kind)&&String(v.handicap??name).includes('2.5')?(name.startsWith('over')?'O2':name.startsWith('under')?'U2':null):kind.includes('both teams')?({yes:'B',no:'N'})[name]:null
 if(k&&Number.isFinite(+v.odd))odds[k]=+v.odd
 }}
 if(!Object.keys(odds).length)throw Error('No supported prices for this fixture.')
 m.priceAt=Date.now();m.price=odds;m.source=book.name+' · '+(rows[0].update||'timestamp unavailable')
 for(const r of state.history.filter(r=>r.id===m.id&&!r.price&&upcoming(m)))if(odds[r.k]){r.laterPrice??=odds[r.k];r.laterPriceTime??=Date.now()}
 save()
}
function currentQuote(m){return !m.stale&&Date.now()-(m.priceAt||m.asof||0)<(inPlay(m)?60000:900000)}
function quote(m,v){
 const q=m.price?.[v.k]
 if(!q)return ''
 if(!currentQuote(m))return '<p>Price stale · Refresh to compare.</p>'
 const edge=100*(q*v.p-1)
 return '<p>'+esc(m.source)+' · '+odds(q)+'<br>Model return per £1 · '+(edge>=0?'+':'')+edge.toFixed(1)+'%</p>'
}
function valueList(){
 const pool=list.filter(upcoming)
 const rows=pool.flatMap(m=>m.markets.filter(v=>eligible(m)&&currentQuote(m)&&m.price?.[v.k]*v.p>1).map(v=>({m,v}))).sort((a,b)=>b.v.p*b.m.price[b.v.k]-a.v.p*a.m.price[a.v.k])
 show('Value finder','<p>Published prices above the model’s fair odds. Check current prices and rules. Estimates can be wrong.</p>'+(rows.map(({m,v})=>quote(m,v)+pickCard(m,v)).join('')||'No positive estimates at available prices.')+pool.filter(m=>!m.demo&&!m.free).map(m=>button('Check odds · '+match(m),'priceCheck('+m.id+')')).join(''))
}
function priceCheck(id){
 task('Market prices',async()=>{
 const m=get(id);await prices(m)
 if(inPlay(m)){
 const live=remaining(m)
 return m.source+'\n'+Object.entries(m.price).map(([k,q])=>{
 const v=m.markets.find(v=>v.k===k)
 return (v?.label||k)+' · '+q+(live&&live[k]!=null?' · model '+pct(live[k])+' · estimated return '+(100*(live[k]*q-1)).toFixed(1)+'%':'')
 }).join('\n')
 }
 show('Bookmaker snapshot',m.markets.filter(v=>m.price[v.k]).map(v=>quote(m,v)+pickCard(m,v)).join('')||'No model comparisons.')
 })
}
function remaining(m){
 if(m.stale||(!m.demo&&m.asof&&Date.now()-m.asof>120000)||m.goals.length!==2||!m.rates||!m.minute||m.minute>=90||!['1H','HT','2H'].includes(m.status)||m.goals.some(x=>x==null))return
 const rates=m.rates.map((r,i)=>{
 const xg=m.stats?.[i]?.expected_goals
 const blend=xg!=null&&Number.isFinite(+xg)?(r*60+90*Number(xg))/(60+m.minute):r
 const reds=Number(m.stats?.[i]?.['Red Cards']||0)
 return blend*(90-m.minute)/90*Math.pow(.8,reds)
 })
 const sum=rates[0]+rates[1],none=Math.exp(-sum)
 const p={rates,H:0,D:0,A:0,B:0,O2:0,none,next:rates.map(r=>(1-none)*r/sum)}
 let u=Math.exp(-rates[0])
 for(let i=0;i<24;i++,u*=rates[0]/i){
 let v=Math.exp(-rates[1])
 for(let j=0;j<24;j++,v*=rates[1]/j){
 const x=i+m.goals[0],y=j+m.goals[1]
 for(const k of ['H','D','A','B','O2'])if(outcome(k,x,y))p[k]+=u*v
 }}
 p.N=1-p.B;p.U2=1-p.O2;return p
}
function centre(m){
 if(!m.stats)return ''
 const p=remaining(m)
 const history=(state.samples?.[m.id]||[]).filter(r=>r.minute<=m.minute)
 const bars=[5,10,15].map(n=>{
 const old=history.findLast?history.findLast(t=>t.minute<=m.minute-n):history.filter(t=>t.minute<=m.minute-n).pop()
 if(!old||m.minute-old.minute>n+1||history.at(-1)?.minute!==m.minute)return '<p class="muted">'+n+' min · awaiting snapshots</p>'
 const delta=history.at(-1).values.map((v,i)=>v-old.values[i]),sum=delta[0]+delta[1]
 if(!sum||delta.some(x=>x<0))return '<p>'+n+' min · no clear signal</p>'
 return '<div class="row"><b>'+pct(delta[0]/sum)+'</b>'+n+' min<b>'+pct(delta[1]/sum)+'</b></div><div class="heat"><i style="flex:'+delta[0]+'"></i><i style="flex:'+delta[1]+'"></i></div>'
 }).join('')
 const events=(m.events||[]).filter(e=>e.type==='subst'||e.type==='Card'||e.type==='Goal')
 const shots=(m.events||[]).filter(e=>['Shot','Goal'].includes(e.type)&&Number.isFinite(e.x)&&Number.isFinite(e.y))
 return '<article><h3>Next goal</h3>'+(p?'<div class="row"><b>Home '+pct(p.next[0])+'</b><b>Away '+pct(p.next[1])+'</b></div>'+bar(1-p.none)+'Another goal '+pct(1-p.none)+' · None '+pct(p.none)+'<p>Full time · Home '+pct(p.H)+' · Draw '+pct(p.D)+' · Away '+pct(p.A)+'</p><p class="muted">Heuristic to 90 minutes using team rates and available xG. A red card reduces that side’s rate by 20%. Substitutions are context only.</p>':'No current estimate.')+'<h3>Pressure · home / away</h3>'+bars+'<small>Change in shots, shots on target and corners. Refresh regularly for comparisons.</small><h3>Match events</h3>'+events.map(e=>'<p>'+Number(e.minute)+'′ '+esc(e.team)+' · '+esc(e.player)+' · '+esc(e.detail)+'</p>').join('')+
 (shots.length?'<svg style="width:100%;height:160px;background:#133d31" viewBox="0 0 100 100"><path d="M0 0H100V100H0ZM50 0V100"/>'+shots.map(e=>'<circle fill="lime" cx="'+e.x+'" cy="'+e.y+'" r="2"/>').join('')+'</svg>':'<small>Shot locations unavailable from this feed.</small>')+'</article>'
}
function sample(m){
 if(!inPlay(m)||!m.minute)return
 const values=m.stats.map(s=>['Total Shots','Shots on Goal','Corner Kicks'].reduce((n,k)=>n+(s[k]==null?NaN:Number(s[k])),0))
 if(!values.every(Number.isFinite))return
 state.samples??={}
 const a=state.samples[m.id]??=[]
 if(Object.keys(state.samples).length>50)delete state.samples[Object.keys(state.samples).find(id=>+id!==m.id)]
 if(!a.some(x=>x.minute===m.minute))a.push({minute:m.minute,values})
 save()
}
const conversation=new Map()
function tip(id){
 show('Ask about this match','<p>'+match(get(id))+'</p><div class="report">'+esc((conversation.get(id)||[]).map(r=>r.question+'\n'+r.answer).join('\n\n'))+'</div><input id="ask" placeholder="Which market looks risky?" maxlength="400">'+button('Ask AI','askAI('+id+')','cta'))
}
function askAI(id){
 const q=$('ask').value.trim()
 if(q)task('AI tipster',async()=>{
 const el=$('answer'),messages=conversation.get(id)||[]
 const answer=await ai('Answer the football question using supplied data only. Discuss missing evidence and risk. Prefer current snapshots over past answers. Do not invent lineup effects.',{question:q,prior:messages,match:get(id)})
 conversation.set(id,[...messages,{question:q,answer}].slice(-4))
 if(el.isConnected){tip(id);$('ask').scrollIntoView({block:'nearest'})}
 })
}
function bankroll(){
 const slips=state.bets.filter(b=>!b.legs.some(l=>l.demo))
 const settled=slips.filter(b=>b.settled),months={}
 let net=0,total=0
 for(const b of settled){
 const month=b.settled.date.slice(0,7)
 net+=returned(b)-b.stake;total+=b.stake
 months[month]=(months[month]||0)+returned(b)-b.stake
 }
 const open=slips.filter(b=>!b.settled).reduce((s,b)=>s+b.stake,0)
 show('Bankroll','<article>Available balance<b class="big">'+cash((state.bank||0)+net-open+slips.filter(b=>!b.settled).reduce((a,b)=>a+received(b),0))+'</b><p>Net '+cash(net)+' · ROI '+(total?(net*100/total).toFixed(1)+'%':'—')+'</p>Settled stakes '+cash(total)+' · Open '+cash(open)+'<p>Returned '+cash(net+total)+' · Wins '+settled.filter(b=>returned(b)>b.stake).length+' · Losses '+settled.filter(b=>returned(b)<b.stake).length+'</p></article><label>Opening balance (£)<input type="number" min="0" id="bank" value="'+(state.bank||0)+'"></label>'+button('Save balance','setBank()','cta')+'<h2>Monthly net</h2>'+Object.entries(months).sort().reverse().map(([m,v])=>'<p>'+m+' · '+cash(v)+'</p>').join('')+'<small>Uses actual amounts recorded manually. Demo bets excluded.</small>'+reports())
}
function setBank(){const v=+$('bank').value;if(Number.isFinite(v)&&v>=0){state.bank=v;save();bankroll()}}
function settle(i){
 show('Record result','<label>Final payment excluding prior partials (£)<input type="number" id="paid" step=".01" min="0" placeholder="0 for a loss"></label>'+button('Record settlement','confirmPaid('+i+')','cta')+button('Reopen bet','confirmPaid('+i+',true)'))
}
function confirmPaid(i,reopen){
 const el=$('paid')
 if(reopen)delete state.bets[i].settled
 else if(el.value&&el.checkValidity())state.bets[i].settled={date:iso(day(0)),paid:+el.value}
 else return
 save();back();render()
}
function compatible(l,v){
 const same=slip.filter(s=>s.id===l.id)
 if(!same.length)return true
 if(same.some(t=>t.k===v.k||!singleKey(t.k))||!singleKey(v.k))return false
 const codes=same.map(t=>t.k).concat(v.k)
 for(let x=0;x<=7;x++)for(let y=0;y<=7;y++)if(codes.every(k=>outcome(k,x,y)))return true
 return false
}

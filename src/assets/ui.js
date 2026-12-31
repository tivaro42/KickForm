const paths=['M3 10L12 3L21 10V21H15V14H9V21H3Z','M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7','M4 19V13M11 19V4M18 19V9','M2 12H7L10 4L14 20L17 12H22','M5 3H19V21L15 18L12 21L9 18L5 21ZM8 8H16M8 12H16','M3 6H9M13 6H21M3 18H13M17 18H21M9 3V9M16 15V21','M12 4V20M4 12H20','M21 11A9 9 0 1 0 18 19M21 4V11H14']
const icon=i=>'<svg viewBox="0 0 24 24"><path d="'+paths[i]+'"/></svg>'
const tabs=['Home','Fixtures','Insights','Live','My bets'],cats=['Winners','Goals','BTTS','Scorers','Double chance','Team goals','Clean sheets','Draw no bet','First half','Corners','Cards','Shots']
let tab=0,cat=0,country=0,combo=0,legs=[],slip=[],edit=-1
const pct=p=>Math.round(p*100)+'%',fair=p=>p>0?odds(1/p):'—'
const time=m=>new Date(m.at).toTimeString().slice(0,5)
const match=m=>esc(m.teams.map(t=>t.name).join(' v '))
const get=id=>list.find(m=>m.id===id)
const eligible=m=>!m.stale&&quality(m)>=5&&!m.teams.some(t=>t.through&&Date.now()-t.through>14*86400000)
const quality=m=>Math.min(...m.teams.map(t=>t.n||0))
const button=(label,fn,c='alt')=>'<button '+(fn==='settings()'?'aria-label="Settings" ':fn==='load(true)'?'aria-label="Refresh" ':fn==='back()'?'aria-label="Close" ':'')+'class="'+c+'" onclick="'+fn+'">'+label+'</button>'
const bar=p=>'<div class="track"><div style="width:'+pct(p)+'"></div></div>'
const chips=(a,on,fn)=>'<div class="chips">'+a.map((s,i)=>button(s,fn+'('+i+')',i===on?'on':'')).join('')+'</div>'
const colors={Arsenal:'#dc233e',Barcelona:'#4444b9',Liverpool:'#cd1839',Everton:'#255ac6',Chelsea:'#1158cc','Bayern Munich':'#dd1644',Inter:'#2050c4',Porto:'#1856c8'}
function logo(t){
 const initials=esc(t.name.slice(0,2).toUpperCase())
 return t.tid?'<img loading="lazy" alt="'+initials+'" src="https://media.api-sports.io/football/teams/'+Number(t.tid)+'.png">':'<span class="logo" style="--c:'+(colors[t.name]||['#ae6322','#1b8490','#7349b7'][t.name.length%3])+'">'+initials+'</span>'
}
function show(title,html){
 const d=$('modal');d.oninput=null
 d.innerHTML='<div class="title"><h2>'+title+'</h2>'+button('✕','back()','circle')+'</div>'+html
 if(!d.open)d.showModal()
 d.scrollTop=0
}
function back(){
 if($('modal').open){$('modal').close();$('modal').innerHTML='';return true}
 if(tab){go(0);return true}return false
}
function go(n){
 if(n===2)cat=prefs.market
 tab=n;country=0;scrollTo(0,0)
 if((n===0||n===3)&&offset){offset=0;load()}else render()
}
function choose(i){cat=i;render()}
function filter(i){country=i;render()}
function selectDay(i){offset=i;load()}
function setCombo(i){combo=i;render()}
function status(m){return upcoming(m)?time(m):esc(m.status==='NS'?'Refresh':m.status)+(m.minute?' '+Number(m.minute)+'′':'')+(m.goals?.[0]!=null?' · '+m.goals.join('–'):'')}
function picks(keys){
 return list.filter(m=>upcoming(m)&&eligible(m)).flatMap(m=>m.markets.filter(v=>keys.includes(v.k)&&v.p>=.55).map(v=>({m,v}))).sort((a,b)=>b.v.p-a.v.p)
}
function buildCombo(){
 let pool=picks([['H','A'],['H','A'],['H','A'],['O2'],['B'],['H','A','O2','U2','B'],['H','A']][combo])
 const groups=[2,6].includes(combo)?[...new Set(pool.map(l=>l.m.at))].map(at=>pool.filter(l=>l.m.at===at)):[pool]
 const n=[1,6].includes(combo)?4:3
 return groups.map(group=>{
 const selected=group.filter((l,i)=>group.findIndex(x=>x.m.id===l.m.id)===i).slice(0,n)
 if(combo===5&&selected.length===3&&selected.every(l=>l.v.cat===selected[0].v.cat)){
 const other=group.find(l=>l.v.cat!==selected[0].v.cat&&!selected.slice(0,2).some(x=>x.m.id===l.m.id))
 if(other)selected[2]=other;else return []
 }
 return selected
 }).filter(g=>g.length===n).sort((a,b)=>product(b)-product(a))[0]||[]
}
const product=ls=>ls.reduce((p,l)=>p*l.v.p,1)
const combos=['Treble','Fourfold','Same time','Over 2.5','BTTS','Mixed','Same time ×4']
function hero(){
 legs=buildCombo()
 const p=product(legs)
 return chips(combos,combo,'setCombo')+(legs.length?'<div class="hero"><svg class="pitch" viewBox="0 0 180 110"><path d="M2 2H178V108H2ZM90 2V108M2 22H33V88H2M2 40H14V70H2M178 22H147V88H178"/><circle cx="90" cy="55" r="17"/></svg><div class="eyebrow green">✦ &nbsp; Featured picks</div><h2>'+["Today’s treble","Today’s fourfold","Same kickoff","Goals treble","BTTS treble","Mixed treble","Same-time four"][combo]+'</h2>'+
 legs.map(({m,v})=>'<button class="row line" style="width:100%;text-align:left" onclick="detail('+m.id+')"><div class="team">'+logo(m.teams[+(v.k==='A')])+'<div>'+esc(v.label)+'<br><small>'+time(m)+' · '+(v.k==='H'||v.k==='A'?'vs '+esc(m.teams[+(v.k==='H')].name):match(m))+'</small></div></div><span class="num">'+pct(v.p)+'</span></button>').join('')+
 '<div class="row line"><div><small>Combined chance</small><b class="big">'+pct(p)+'</b></div><div style="text-align:right"><small>Fair decimal odds</small><b class="big">'+fair(p)+'</b></div></div>'+button(icon(6)+' Save to My bets','start(legs)','cta')+'</div>':'<article>No qualifying group today. Each pick needs a 55% estimate and five venue games per team.</article>')
}
function pickCard(m,v){
 return '<button class="card" onclick="detail('+m.id+',\''+v.k+'\')"><div class="row"><small>'+time(m)+' · '+match(m)+'</small><span class="green">›</span></div><div class="row"><h3 style="margin-bottom:0">'+esc(v.label)+'</h3><b class="num">'+pct(v.p)+'</b></div>'+bar(v.p)+'<div class="row"><small>'+(quality(m)>=10?'Larger sample':eligible(m)?'Moderate sample':'Small sample')+' · '+quality(m)+'+ games</small><small style="color:'+(v.p>=.7?'#c0fa58':v.p>=.5?'#ffd582':'#ff9090')+'">Fair odds '+fair(v.p)+'</small></div></button>'
}
function fixture(m){
 return '<button class="card" onclick="detail('+m.id+')"><div class="row"><div>'+m.teams.map(t=>'<div class="team" style="margin:5px 0">'+logo(t)+esc(t.name)+' <small>'+(t.rank?'#'+t.rank:'')+'</small></div>').join('')+'</div><b class="green">'+status(m)+'</b></div>'+fresh(m)+
 (upcoming(m)&&m.rates?'<div class="row line" style="padding-bottom:0">'+[0,2,1].map((k,i)=>'<small>'+['Home','Draw','Away'][i]+' <b>'+pct(m.markets[k].p)+'</b></small>').join('')+'</div>':'')+'</button>'
}
function fixtures(){
 const cs=['All',...new Set(ids.map(i=>leagues[i][0]))]
 return chips(cs,country,'filter')+(ids.map(i=>{
 const [c,l]=leagues[i],g=list.filter(m=>m.league===i)
 return (!country||cs[country]===c)&&g.length?'<h3>'+c+' · '+l+' <small>'+g.length+'</small></h3>'+g.map(fixture).join(''):''
 }).join('')||'<p>No fixtures for this date.</p>')
}
function insights(){
 const upcomingList=list.filter(upcoming)
 const all=upcomingList.flatMap(m=>m.markets.filter(v=>v.cat===cats[cat]).map(v=>({m,v}))).sort((a,b)=>b.v.p-a.v.p)
 return chips(cats,cat,'choose')+((cat===3||cats[cat]==='Shots')?'<p>Load confirmed starters and season stats per match. Up to 7 calls. Some free plans restrict player data.</p>'+upcomingList.map(m=>button(match(m),'loadPlayers('+m.id+')')).join(''):'')+
 (all.map(({m,v})=>pickCard(m,v)).join('')||'<p>No available estimates yet.</p>')
}
function render(){
 document.body.classList.toggle('light',prefs.theme==='light'||prefs.theme==='auto'&&matchMedia('(prefers-color-scheme:light)').matches)
 $('head').innerHTML='<div class="brand"><svg viewBox="0 0 32 32"><path d="M6 4H14L12 14L22 4H31L18 16L26 28H17L11 18L9 28H1Z"/></svg> KICK<span>FORM</span></div><div class="row">'+button(connected()?'● API feed':demoMode()?'Demo data':'Free feed','settings()','tag')+button(icon(5),'settings()','circle')+'</div>'
 $('nav').innerHTML=tabs.map((s,i)=>button(icon(i)+s,'go('+i+')',tab===i?'on':'')).join('')
 const prev=[...document.querySelectorAll('main .chips')].map(el=>el.scrollLeft)
 const top='<div class="row"><div class="eyebrow muted">'+day(offset).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'})+' · '+list.length+' matches</div>'+button(icon(7),'load(true)','green')+'</div><h1>'+['Today’s picks','Fixtures','Market insights','Live now','My bets'][tab]+'</h1>'
 let body=tab===4?betList():loading?'<article>Loading matches and team form…</article>':tab===0?homePanels()+'<div class="row"><h2>Top singles</h2>'+button('All insights →','go(2)','green')+'</div>'+ (picks(['H','A','B','O2','U2']).slice(0,5).map(({m,v})=>pickCard(m,v)).join('')||'<p>No qualifying singles.</p>')+button('✦ AI daily brief','daily()')+button('How accurate are these picks?','modelReport()'):tab===1?fixtures():tab===2?button('Find value · compare prices','valueList()')+insights():list.filter(inPlay).map(fixture).join('')||(connected()?'<article>No live matches. Tap refresh for an update.</article>':'<article>Live coverage requires an API-Football key.'+button('Open settings','settings()')+'</article>')
 $('page').innerHTML=top+([1,2,3].includes(tab)?'<div class="tools">'+button("Search","findMatch()")+button("Custom acca","builder()")+button("Following","favourites()")+"</div>":"")+([1,2,4].includes(tab)?chips(Array.from({length:7},(_,i)=>i?day(i).toLocaleDateString('en-GB',{weekday:'short',day:'numeric'}):'Today'),offset,'selectDay'):'')+(notice?'<p class="muted">'+esc(notice)+'</p>':'')+body+'<footer>'+(demoMode()?'Fictional demo data · ':'Checked '+asOf+' · ')+(quota!==''?esc(quota)+' API calls left · ':'')+'18+<br>Estimates only. Combined chances assume independent matches. Fair odds exclude bookmaker margins.</footer>'
 document.querySelectorAll('main .chips').forEach((el,i)=>{el.scrollLeft=prev[i]||0;const active=el.querySelector('.on');if(active&&(active.offsetLeft<el.scrollLeft||active.offsetLeft+active.offsetWidth>el.scrollLeft+el.offsetWidth))el.scrollLeft=active.offsetLeft-24})
}
function settings(){
 show('Settings',button('Personalise & reminders','preferencePanel()')+button('Backup, export & privacy','privacy()')+button('Shared service (optional)','service()')+'<p>Saving these settings switches to direct access. Leave keys blank for free fixture and price snapshots. Add API-Football for live, player and lineup data. Optional OpenAI access powers explanations and cash-out reviews.</p><label>API-Sports key<input id="football" type="password"></label><label>OpenAI key<input id="openai" type="password"></label><small>Keys and bets are encrypted on this device. AI actions send match details and, for reviews, selections and amounts to OpenAI. Provider charges may apply. Team badges load from API-Sports. Football-Data.co.uk supplies results.</small>'+button('Save settings','applySettings()','cta')+button('Clear keys and use demo','applySettings(true)'))
 $('football').value=state.key;$('openai').value=state.ai
}
function applySettings(clear=false){
 state.host=state.access='';state.demo=clear;state.key=clear?'':$('football').value.trim();state.ai=clear?'':$('openai').value.trim()
 save();conversation.clear();list=[];cache.clear();inFlight.clear();quota='';back();load(true)
}
const form=s=>[...(s||'')].map(c=>'<em class="'+c+'">'+c+'</em>').join('')||'—'
function stats(m){
 return '<div class="grid">'+m.teams.map((t,j)=>'<section>'+logo(t)+'<h3>'+esc(t.name)+'</h3>League #'+(t.rank||'—')+'<p>Last six</p>'+form(t.form)+'<p>'+(j?'Away':'Home')+' form</p>'+form(t.venue)+'<p>Injuries '+(t.inj??'—')+'</p>'+(t.n?'Scored '+t.gf.toFixed(2)+'<p>Conceded '+t.ga.toFixed(2)+'</p>Clean sheets '+pct(t.cs)+'<p>No goals '+pct(t.blank)+'</p><small>'+t.n+' venue games</small>':'No venue data')+'</section>').join('')+'</div><p class="muted">Newest first · W win, D draw, L loss. Estimated ranks exclude deductions and special tie rules. Goals per venue game. — means unavailable. '+(m.teams[0].through?'League results through '+new Date(m.teams[0].through).toISOString().slice(0,10):'')+'</p>'
}
function addMarket(id,k){
 const m=get(id)
 if(!upcoming(m))return detail(id)
 start([{m,v:m.markets.find(v=>v.k===k)}])
}
function evidence(m,v){
 const [h,a]=m.teams
 return '<article><div class="row"><b>'+esc(v.label)+'</b><span class="num">'+pct(v.p)+'</span></div>'+bar(v.p)+'Fair odds '+fair(v.p)+
 (v.voidP!=null?'<p>Win chance conditional on no draw. Draw refund '+pct(v.voidP)+'.</p>':'')+quote(m,v)+(v.player?.photo?.startsWith('https://media.api-sports.io/')?'<img alt="Player" src="'+esc(v.player.photo)+'">':'')+'<p>'+esc(h.name)+' average '+h.gf.toFixed(2)+' goals at home. '+esc(a.name)+' concede '+a.ga.toFixed(2)+' away. Their respective venue records cover '+h.n+' and '+a.n+' games.</p>'+
 (v.player?'<p>'+v.player.goals+' goals · '+v.player.per90+' per 90 · '+v.player.minutes+' minutes · '+v.player.expectedMinutes+' projected minutes · '+(v.player.shots??'—')+' shots · '+(v.player.pen??'—')+' penalties scored</p>':'')+
 '<small>Projected goals '+m.rates.map(n=>n.toFixed(2)).join(' vs ')+'. Form and table position affect estimates. Injuries are context only. Lineup changes and small samples increase uncertainty. Card totals count yellow and red events separately. Verify settlement rules.</small>'+
 button('✦ Why this pick?', "why("+m.id+",'"+v.k+"')")+button('＋ Add selection',"addMarket("+m.id+",'"+v.k+"')",'cta')+'</article>'
}
function liveStats(m){
 if(!m.stats)return ''
 return '<article><h3>'+match(m)+'</h3><p>'+status(m)+' · '+esc(m.checked||'Demo')+'</p>'+['expected_goals','Shots on Goal','Total Shots','Shots insidebox','Ball Possession','Corner Kicks','Fouls','Yellow Cards','Red Cards','Goalkeeper Saves'].map(k=>'<div class="row line"><b>'+esc(m.stats[0][k])+'</b><small>'+(k==='expected_goals'?'Expected goals (xG)':k)+'</small><b>'+esc(m.stats[1][k])+'</b></div>').join('')+'<small>— unavailable · Stats may lag</small></article>'
}
function detail(id,k){
 if(!get(id))return
 const m=get(id),v=m.markets.find(v=>v.k===k)||[...m.markets.slice(0,3)].sort((a,b)=>b.p-a.p)[0]
 m.selectedMarket=k;show(status(m),'<div id="matchPanel" data-id="'+m.id+'"></div>'+fresh(m)+'<h3>'+match(m)+'</h3><div class="tools">'+m.teams.map((t,j)=>button((state.stars.includes(t.name)?'★ ':'☆ ')+esc(t.name),'star('+id+','+j+')')).join('')+'</div><div class="tools">'+button('Ask AI','tip('+id+')')+(!m.demo&&!m.free?button('Check prices','priceCheck('+id+')'):'')+'</div>'+(!upcoming(m)?button('Refresh match stats','refreshMatch('+id+')','cta')+(inPlay(m)?button('✦ AI next goal view','refreshMatch('+id+',true)'):'')+liveStats(m)+centre(m):v?evidence(m,v):'<p>Insufficient team history for estimates.</p>')+lineups(m)+moreStats(m)+'<details open><summary>Team comparison</summary>'+stats(m)+'</details>'+
 (upcoming(m)&&v?button('Load scorer picks · up to 7 calls','loadPlayers('+id+')')+'<h2>Markets</h2>'+m.markets.map(x=>button('<span>'+esc(x.label)+'</span><b class="green">'+pct(x.p)+' →</b>',"detail("+id+",'"+x.k+"')",'row line card')).join(''):''))
}
async function task(title,fn){
 show(title,'<div id="answer" class="report">Checking data…</div>')
 const el=$('answer')
 try{const text=await fn();if(el.isConnected)el.textContent=text}catch(e){el.textContent=e.message}
}
function why(id,k){
 const m=get(id)
 task('Why this pick?',()=>ai('Explain the selection using form, position and goals. Highlight a counterargument. Form newest first, gf and ga are venue averages.',{teams:m.teams,pick:m.markets.find(v=>v.k===k),demo:m.demo}))
}
function daily(){
 task('Daily brief',()=>ai('Summarise today’s strongest signals and risks. Identify fictional demo data.',list.filter(upcoming).map(m=>({teams:m.teams,winDraw:m.markets.slice(0,3),demo:m.demo}))))
}
function loadPlayers(id){
 const m=get(id)
 task('Scorer analysis',async()=>{
 const el=$('answer')
 await scorers(m)
 if(!el.isConnected)return
 render()
 detail(id,m.markets.filter(v=>v.player&&(cats[cat]!=='Shots'||v.cat==='Shots')).sort((a,b)=>b.p-a.p)[0]?.k)
 })
}
function refreshMatch(id,analyse=false){
 task('Match update',async()=>{
 const el=$('answer'),m=await snapshot(get(id))
 if(!el.isConnected)return
 render()
 if(!analyse){detail(id);return}
 if(!inPlay(m)||!m.stats.some(t=>Object.values(t).some(x=>x!=null)))return 'No current in-play stats available.'
 return ai('Discuss next team to score including no more goals. Suggest passing when evidence is weak. Cumulative stats do not show recent momentum.',m)
 })
}

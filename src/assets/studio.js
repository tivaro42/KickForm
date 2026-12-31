// Preferences and local-only tools
const prefs=state.preferences??={theme:'dark',fav:[],odds:'decimal',home:'Picks',market:0,interval:0,quiet:'22:00',resume:'08:00'}
function odds(n){
 if(!Number.isFinite(n)||n<1)return '—'
 if(prefs.odds!=='fraction')return n.toFixed(2)
 let best=Infinity,label=''
 for(let d=1;d<=100;d++){
 const a=Math.max(1,Math.round((n-1)*d)),delta=Math.abs(1+a/d-n)
 if(delta<best){best=delta;label=a+'/'+d}
 }
 return label
}
function tick(id,label,checked){
 return '<label class="check"><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'>'+label+'</label>'
}
function selectBox(id,label,opts,value){
 return '<label>'+label+'<select id="'+id+'">'+opts.map(([v,t])=>'<option value="'+v+'" '+(String(v)===String(value)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'
}
function preferencePanel(){
 show('Personalise',
 selectBox('theme','Appearance',[['dark','Midnight'],['light','Daylight'],['auto','Device setting']],prefs.theme)+
 selectBox('odds','Odds format',[['decimal','Decimal'],['fraction','Fractional · approximate']],prefs.odds)+
 selectBox('home','First on Home',['Picks','Following','Live','Combinations'].map(x=>[x,x]),prefs.home)+
 selectBox('defaultMarket','Preferred market',cats.map((s,i)=>[i,s]),prefs.market)+
 '<details><summary>Favourite leagues</summary>'+ids.map(i=>tick('fav'+i,leagues[i][1],prefs.fav.includes(i))).join('')+'</details>'+
 '<h3>Updates</h3>'+tick('poll','Refresh watched matches while open',prefs.poll)+
 tick('news','Android alerts during refresh',prefs.news)+
 '<small>Updates use football calls. No background polling. Quiet hours silence alerts. Set equal times for no quiet hours.</small>'+
 '<div class="grid">'+['quiet','resume'].map((k,i)=>'<label>'+(i?'Resume':'Quiet from')+'<input type="time" id="'+k+'" value="'+prefs[k]+'"></label>').join('')+'</div>'+
 '<h3>Optional reminders</h3><label>Daily stake warning (£)<input type="number" min="0" id="limit" value="'+(prefs.limit||0)+'"></label><label>Session reminder (minutes)<input type="number" min="0" id="limitTime" value="'+(prefs.interval||0)+'"></label><small>Zero turns each reminder off. Only bets entered here count.</small>'+
 button('Save preferences','setPreferences()','cta'))
}
function setPreferences(){
 Object.assign(prefs,{theme:$('theme').value,odds:$('odds').value,home:$('home').value,market:+$('defaultMarket').value,fav:ids.filter(i=>$('fav'+i).checked),poll:$('poll').checked,news:$('news').checked,quiet:$('quiet').value,resume:$('resume').value,limit:Math.max(0,+$('limit').value),interval:Math.max(0,+$('limitTime').value)})
 if(prefs.news)window.Device?.allowNews?.()
 if(state.host)api("preferences",JSON.stringify({news:prefs.news,quiet:prefs.quiet,resume:prefs.resume})).catch(()=>{$("err").textContent="Preferences saved locally. Service sync failed."})
 cat=prefs.market;save();back();render()
}
function quietNow(){
 const t=new Date().toTimeString().slice(0,5)
 return prefs.quiet<=prefs.resume?t>=prefs.quiet&&t<prefs.resume:t>=prefs.quiet||t<prefs.resume
}
function fresh(m){
 if(m.demo)return '<small>Fictional example</small>'
 const age=Math.floor((Date.now()-(m.asof||0))/60000)
 const old=m.stale||(inPlay(m)?age>=2:age>15)
 const dates=m.teams.map(t=>t.through).filter(Boolean)
 return '<div class="muted">'+(m.free?'Football-Data · No live scores':'API-Football')+' · '+(old?'⚠ Stale · ':'')+(m.asof?age+' min since fetch':'Time unavailable')+
 (quality(m)<5?' · Limited history':'')+(dates.length&&Date.now()-Math.min(...dates)>864e6?' · Results older than 10 days':'')+'</div>'
}
function findMatch(){
 show('Search','<input type="search" aria-label="Search fixtures" id="query" placeholder="Team, league or loaded player" oninput="searchResults()"><div id="results"></div>')
 searchResults();$('query').focus()
}
function searchResults(){
 const query=norm($('query').value)
 $('results').innerHTML=list.filter(m=>[...leagues[m.league],...m.teams.map(t=>t.name),...(m.players||[]).map(t=>t.name)].some(n=>norm(n).includes(query))).map(fixture).join('')||'No matches in the selected day.'
}
function heroTools(){
 return '<div class="tools">'+button('Custom acca','builder()','cta')+button('Search','findMatch()')+button('Personalise','preferencePanel()')+'</div>'
}
function homePanels(){
 const sections={Picks:dashboard,Combinations:hero,Following:()=>{
 const a=list.filter(m=>watched(m)||prefs.fav.includes(m.league))
 return a.length?'<h2>Following</h2><div class="deck">'+a.map(fixture).join('')+'</div>':''},Live:()=>list.some(inPlay)?'<h2>In play</h2><div class="deck">'+list.filter(inPlay).map(fixture).join('')+'</div>':''}
 return heroTools()+[prefs.home,...Object.keys(sections).filter(k=>k!==prefs.home)].map(k=>sections[k]()).join('')
}
const fmtNum=x=>Number.isFinite(x)?x.toFixed(2):'—'
function moreStats(m){
 const [h,a]=m.teams
 if(!h.history||!a.history)return ''
 const compare=(k,f)=>'<div class="row line"><b>'+esc(f(h))+'</b><small>'+k+'</small><b>'+esc(f(a))+'</b></div>'
 const h2h=h.history.filter(g=>norm(g.opp)===a.club)
 return '<details><summary>Form, head-to-head & rest</summary>'+[5,10,15].map(n=>compare('Last '+n+' · W/D/L',t=>{
 const g=t.history.slice(0,n)
 return [3,1,0].map(p=>g.filter(r=>r.p===p).length).join(' / ')
 })).join('')+
 compare('Days since league match',t=>Math.floor((m.at-t.history[0].t)/86400000))+
 compare('Games in past 14 days',t=>t.history.filter(g=>g.t<m.at&&m.at-g.t<14*86400000).length)+
 h2h.map(r=>'<p>'+iso(new Date(r.t))+' · '+esc(h.name)+' '+r.x+'–'+r.y+' '+esc(a.name)+'</p>').join('')+(h2h.length?'':'No prior league meeting this season.')+'</details>'+
 '<details><summary>Season averages</summary>'+[['half','First-half goals'],['second','Second-half goals'],['xg','Expected goals'],['xga','Expected against'],['cards','Cards'],['corners','Corners']].map(([k,label])=>compare(label,t=>fmtNum(meanStat(t.history,k)))).join('')+
 '<small>League games only. Missing fields are excluded. Cards count yellows and reds separately.</small></details>'
}
function fileResult(text){
 if($('fileStatus'))$('fileStatus').textContent=text
 else $('err').textContent=text
}
function privacy(){
 show('Data & privacy',button('Usage, data & responsible play','disclosures()')+'<p>Encrypted backup includes bets, credentials, preferences and history. Restore replaces local data on this installation. Uninstalling removes its device key.</p><input type="password" placeholder="Backup password · 12+ characters" id="password">'+button('Create encrypted backup','documentAction(41)')+button('Replace from backup','documentAction(42)')+'<p role="status" id="fileStatus"></p><p>CSV exports are unencrypted and exclude keys. AI actions send relevant match data or bet details to OpenAI. Local records are stored until cleared.</p>'+button('Export bet history','documentAction(40)')+button('Delete local data','erase(this)'))
}
function erase(b){
 b.textContent='Confirm permanent deletion'
 b.onclick=()=>{if(window.Device?.wipe?.())location.reload();else fileResult('Could not clear data')}
}
function documentAction(code){
 const pass=$('password')?.value||''
 if(!window.Device?.documents)return fileResult('Android file picker required')
 if(code!==40&&pass.length<12)return fileResult('Use 12 or more characters.')
 fileResult('Choose a file…')
 Device.documents(code,code===40?exportCSV():JSON.stringify(state),pass)
}
function lineups(m){
 const names=m.lineups||[],suspended=m.teams.flatMap(t=>t.suspended||[])
 const goals=(m.events||[]).filter(e=>e.type==='Goal'&&!/missed/i.test(e.detail))
 return (suspended.length?'<p>Suspended · '+esc(suspended.join(', '))+'</p>':'')+(names.length?'<details><summary>Confirmed lineups</summary>'+m.teams.map((t,j)=>'<p>'+esc(t.name)+' · '+esc(names.slice(j*11,j*11+11).join(', '))+'</p>').join('')+'</details>':'')+
 (goals.length?'<details><summary>Goal intervals · this match</summary>'+[0,15,30,45,60,75].map(n=>'<div class="row line">'+(n+1)+'–'+(n+15)+(n===75?'+':'')+'′ <b>'+goals.filter(g=>g.minute>n&&(n===75||g.minute<=n+15)).length+'</b></div>').join('')+'</details>':'')
}
function service(){
 show('Shared service','<p>For invited users with a trusted Kickform server. The operator will receive your requests, including bet details when you ask for cash-out analysis. Personal API keys stay on this phone.</p><label>HTTPS server origin<input id="host" type="url" placeholder="https://…" value="'+esc(state.host||'')+'"></label><label>Invitation token<input type="password" id="access"></label><p id="connection"></p>'+button('Connect','connectService()','cta')+button('Disconnect','connectService(true)'))
}
function connectService(disconnect){
 const host=$('host').value.trim().replace(/\/$/,''),access=$('access').value.trim()
 if(!disconnect&&(!/^https:\/\/[a-z0-9.-]+$/i.test(host)||access.length<32)){
 $('connection').textContent='Enter an HTTPS origin and a valid invitation token.';return
 }
 state.host=disconnect?'':host;state.access=disconnect?'':access;state.demo=false
 save();list=[];cache.clear();inFlight.clear();quota='';back();load(true)
}
function modelReport(){
 show('Validation','<p>Match results · 10 leagues · 5,943 fixtures. Each forecast used earlier matchdays and at least five home and away games respectively.</p>'+
 '<article><h3>2024–25 · 2,965 matches</h3>Brier score · 0.6161 → 0.6157<p>659 qualifying bets · −£42.85</p></article>'+
 '<article><h3>2025–26 · 2,978 matches</h3>Brier score · 0.6221 → 0.6217<p>629 qualifying bets · −£60.24</p></article>'+
 '<p>Lower Brier scores indicate better probability forecasts. The improvement over version 3 was small. Both seasons informed development.</p><p>Simulation uses £1 per home, away or draw pick estimated at 55% or more with a recorded Bet365 price. Other markets, live estimates and combinations are experimental. Past results do not guarantee a return.</p>')
}
function calibration(rows){
 if(!rows.length)return ''
 return '<details><summary>Your forecast accuracy</summary>'+[.55,.60,.70,.80,.90].map((p,i,a)=>{
 const g=rows.filter(r=>r.p>=p&&r.p<(a[i+1]||1.01))
 if(!g.length)return ''
 return '<div class="row line"><b>'+g.length+' picks</b>Average '+pct(avg(g.map(r=>r.p)))+' · Won '+pct(avg(g.map(r=>Number(r.win))))+'</div>'
 }).join('')+'<p>Local qualifying singles. Related markets may overlap. Small samples can mislead.</p></details>'
}
function disclosures(){
 show('About Kickform 4','<p>Free Android beta for adults aged 18+ where lawful. Match estimates are experimental. Verify current scores, offers and settlement with the bookmaker. No wagering or payments are processed.</p><p>Use the spending and session reminders under Personalise. These cannot prevent spending in another app. UK users can find support at gamcare.org.uk.</p><p>Direct mode contacts Football-Data and API-Sports. Team images come from API-Sports. Optional AI actions share relevant selections, match and financial details with OpenAI. A configured shared service receives those requests and notification preferences. The service operator controls retention.</p><p>Stored data stays on this phone until you clear it. Clearing data destroys the device key and makes its backups unreadable. Delete separately exported files yourself.</p>')
}

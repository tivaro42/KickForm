const cash=n=>'£'+n.toFixed(2)
function leg(m,v){
 return {free:m.free,league:m.league,season:m.season,id:m.id,at:m.at,teams:m.teams.map(t=>({name:t.name})),demo:m.demo,goals:m.goals,status:m.status,minute:m.minute,k:v.k,label:v.label,player:v.player?.id}
}
function result(l){
 if(l.manual)return l.manual
 if(['PST','CANC','ABD','SUSP'].includes(l.status))return 'Check rules'
 const won=outcome(l.k,...l.goals)
 if(won==null)return 'Pending'
 if(l.status==='FT')return won?'Won':'Lost'
 if(inPlay(l))return won?'Leading':'Trailing'
 return 'Pending'
}
function betList(){
 return '<div class="tools">'+button('Bankroll','bankroll()')+button('Performance','journal()')+'</div>'+button('＋ Build a bet','start([])','cta')+'<p class="muted">Select a date above to add fixtures. Offers and returns are entered manually. Verify settlement with your bookmaker.</p>'+
 (state.bets.map((b,i)=>'<article><div class="row"><h3>'+(b.legs[0].demo?'Demo · ':'')+'Bet '+(i+1)+'</h3>'+(b.settled?'Recorded '+cash(b.settled.paid):button('Edit →','start([],'+i+')','green'))+'</div>'+
 b.legs.map(l=>'<div class="line"><div class="row"><b>'+esc(l.label)+'</b><span class="green">'+result(l)+'</span></div><small>'+match(l)+' · '+status(l)+'</small></div>').join('')+
 '<p>Stake '+cash(b.stake)+' · Total return '+cash(b.total)+'</p><div class="row"><b>Offer '+cash(b.offer)+'</b><b>Net '+cash(b.offer-b.stake)+'</b></div><p>Holding break-even '+(b.offer/b.total*100).toFixed(1)+'% · Win profit '+cash(b.total-b.stake)+'</p><small>Assumes full win or loss. No voids or partial returns.</small>'+button(b.settled?'Edit settlement':'Record result','settle('+i+')')+(b.settled?'':button('Refresh scores','review('+i+',false)')+button('✦ AI cash-out review','review('+i+',true)','cta'))+'</article>').join('')||'<article>Start with a featured treble or build your own selections.</article>')
}
function start(ls,i=-1){
 edit=i;const b=state.bets[i]||{}
 slip=b.legs?JSON.parse(JSON.stringify(b.legs)):ls.map(({m,v})=>leg(m,v))
 show(i<0?'New bet':'Edit bet','<form id="form">'+[['stake','Stake'],['total','Potential return incl. stake'],['offer','Current cash-out offer']].map(([k,label])=>'<label>'+label+' (£)<input type="number" required min="'+(k==='offer'?0:.01)+'" step=".01" id="'+k+'" value="'+(b[k]??'')+'"></label>').join('')+
 '<div id="selections"></div><label>Add a match<select id="fixture" onchange="marketList()"></select></label><div id="market"></div><p id="invalid"></p><button class="cta">Save bet</button></form><p class="muted">Combine compatible team markets in the same match. Use the bookmaker’s combined return. Save before changing dates, then edit to add more. Set scorer results manually after checking the bookmaker.</p>'+
 (i>=0?button('Delete bet','removeBet(this)'):''))
 selections()
 $('form').onsubmit=e=>{
 e.preventDefault()
 const stake=+$('stake').value,total=+$('total').value,offer=+$('offer').value
 if(!slip.length||total<stake||offer>total){$('invalid').textContent='Add a selection. Return must cover the stake and offer.';return}
 state.bets[edit<0?state.bets.length:edit]={stake,total,offer,legs:slip}
 save();back();go(4)
 }
}
function removeBet(b){
 b.textContent='Confirm deletion'
 b.onclick=()=>{state.bets.splice(edit,1);save();back();render()}
}
function selections(){
 $('selections').innerHTML=slip.map((l,i)=>'<div class="row line"><span>'+esc(l.label)+'<br><small>'+match(l)+'</small></span><button type="button" class="circle" onclick="slip.splice('+i+',1);selections()">✕</button></div>'+(/^[FS]/.test(l.k)?'<select onchange="slip['+i+'].manual=this.value">'+['Pending','Won','Lost','Void'].map(x=>'<option '+(x===l.manual?'selected':'')+'>'+x+'</option>').join('')+'</select>':'')).join('')
 $('fixture').innerHTML='<option value="">Choose fixture</option>'+list.filter(m=>availableMarkets(m).some(v=>compatible(m,v))&&(!slip.length||!!m.demo===!!slip[0].demo)).map(m=>'<option value="'+m.id+'">'+match(m)+'</option>').join('')
 $('market').innerHTML=''
}
function availableMarkets(m){
 return m.markets.length?m.markets:[{k:'H',label:m.teams[0].name+' win'},{k:'A',label:m.teams[1].name+' win'},{k:'D',label:'Draw'},{k:'O2',label:'Over 2.5 goals'},{k:'U2',label:'Under 2.5 goals'},{k:'B',label:'Both teams score'}]
}
function marketList(){
 const m=get(+$('fixture').value)
 $('market').innerHTML=m?'<select onchange="if(this.value){const m=get(+$(&quot;fixture&quot;).value);slip.push(leg(m,availableMarkets(m).filter(v=>compatible(m,v))[+this.value]));selections()}"><option value="">Choose market</option>'+availableMarkets(m).filter(v=>compatible(m,v)).map((v,i)=>'<option value="'+i+'">'+esc(v.label)+'</option>').join('')+'</select>':''
}
function review(i,useAI){
 const b=state.bets[i]
 task('Bet update',async()=>{
 for(const l of b.legs){
 if(!l.demo&&!l.free&&!state.key)throw Error('Add your football key.')
 await snapshot(l)
 }
 save();render()
 if(!useAI){if($('answer'))back();return}
 if(b.legs.some(l=>['Lost','Void','Check rules'].includes(result(l)))||b.legs.every(l=>result(l)==='Won'))return 'Check settlement before comparing this offer. One or more selections may already determine the result.'
 return ai('Assess cash out versus holding in GBP. Compare net outcomes and the break-even threshold. If evidence is insufficient say so. Never treat xG as a win probability. Flag stale or missing data. Verify the offer. No new bets.',{...b,netOffer:b.offer-b.stake,netWin:b.total-b.stake,breakEven:b.offer/b.total})
 })
}
restoreDay()
function restoreDay(){
 if(iso(day(0))!==currentDay){currentDay=iso(day(0));offset=0}
 load()
}
setInterval(()=>{
 if($('modal').open)return
 if(currentDay!==iso(day(0)))restoreDay()
 else if(list.some(m=>m.status==='NS'&&!upcoming(m)&&!m.expired)){
 for(const m of list)if(!upcoming(m))m.expired=true
 render()
 }
},30000)

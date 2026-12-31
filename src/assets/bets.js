const cash=n=>'£'+n.toFixed(2)
function leg(m,v){
 return {initial:v.p,cat:v.cat,rates:m.rates,variant:m.variant,asof:m.asof,free:m.free,league:m.league,season:m.season,id:m.id,at:m.at,teams:m.teams.map(t=>({name:t.name})),demo:m.demo,goals:m.goals,half:m.half,stats:m.stats,status:m.status,minute:m.minute,k:v.k,label:v.label,player:v.player?.id}
}
function betList(){
 return '<div class="tools">'+button('Bankroll','bankroll()')+button('Performance','journal()')+'</div>'+button('＋ Build a bet','start([])','cta')+'<p class="muted">Select a date above to add fixtures. Offers and returns are entered manually. Verify settlement with your bookmaker.</p>'+
 (state.bets.map((b,i)=>'<article><div class="row"><h3>'+(b.legs[0].demo?'Demo · ':'')+esc(b.name||('Bet '+(i+1)))+'</h3>'+(b.settled?'Recorded '+cash(returned(b)):button('Edit →','start([],'+i+')','green'))+'</div>'+
 b.legs.map(l=>'<div class="line"><div class="row"><b>'+esc(l.label)+'</b><span class="green">'+result(l)+'</span></div><small>'+match(l)+' · '+status(l)+'</small></div>').join('')+
 financial(b)+(!b.settled?button('Partial cash-out','partial('+i+')'):'')+button(b.settled?'Edit settlement':'Record result','settle('+i+')')+(b.settled?'':button('Refresh scores','review('+i+',false)')+button('✦ AI cash-out review','review('+i+',true)','cta'))+'</article>').join('')||'<article>Start with a featured treble or build your own selections.</article>')
}
function start(ls,i=-1){
 edit=i;const b=state.bets[i]||{}
 slip=b.legs?JSON.parse(JSON.stringify(b.legs)):ls.map(({m,v})=>leg(m,v))
 show(i<0?'New bet':'Edit bet','<form id="form"><label>Bet name<input maxlength="60" id="betName" value="'+esc(b.name||'')+'"></label>'+[['stake','Stake'],['total','Remaining return incl. stake'],['offer','Current cash-out offer']].map(([k,label])=>'<label>'+label+' (£)<input type="number" required min="'+(k==='offer'?0:.01)+'" step=".01" id="'+k+'" value="'+(b[k]??'')+'"></label>').join('')+
 '<div id="selections"></div><label>Add a match<select id="fixture" onchange="marketList()"></select></label><div id="market"></div><p id="invalid"></p><button class="cta">Save bet</button></form><p class="muted">Combine compatible team markets in the same match. Use the bookmaker’s combined return. Save before changing dates, then edit to add more. Set player results manually after checking the bookmaker.</p>'+
 (i>=0?button('Delete bet','removeBet(this)'):''))
 selections()
 $('form').onsubmit=e=>{
 e.preventDefault()
 const stake=+$('stake').value,total=+$('total').value,offer=+$('offer').value
 if(!slip.length||(!b.partials?.length&&total<stake)||offer>total){$('invalid').textContent='Add a selection. Return must cover the stake and offer.';return}
 if(!checkLimit(stake))return
 const at=Date.now(),offers=b.offers||[]
 if(b.offer!==offer||!offers.length)offers.push({at,offer})
 state.bets[edit<0?state.bets.length:edit]={...b,created:b.created||at,name:$('betName').value.trim(),offers,stake,total,offer,legs:slip}
 save();back();go(4)
 }
}
function removeBet(b){
 b.textContent='Confirm deletion'
 b.onclick=()=>{state.bets.splice(edit,1);save();back();render()}
}
function selections(){
 $('selections').innerHTML=slip.map((l,i)=>'<div class="row line"><span>'+esc(l.label)+'<br><small>'+match(l)+'</small></span><button type="button" class="circle" onclick="slip.splice('+i+',1);selections()">✕</button></div>'+'<select onchange="slip['+i+'].manual=this.selectedIndex?this.value:null">'+['Automatic','Won','Lost','Void'].map(x=>'<option '+(x===l.manual?'selected':'')+'>'+x+'</option>').join('')+'</select>').join('')
 const probability=joint(slip)
 if(slip.length&&probability!=null&&slip.every(upcoming))$('selections').innerHTML+='<p>Joint model chance '+pct(probability)+' · Shared score for same-match picks</p>'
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
 if(!l.demo&&!l.free&&!connected())throw Error('Add your football key.')
 await snapshot(l)
 }
 save();render()
 if(!useAI){if($('answer'))back();return}
 if(b.legs.some(l=>['Lost','Void','Check rules'].includes(result(l)))||b.legs.every(l=>result(l)==='Won'))return 'Check settlement before comparing this offer. One or more selections may already determine the result.'
 return ai('Assess cash out versus holding in GBP. Compare net outcomes and the break-even threshold. If evidence is insufficient say so. Never treat xG as a win probability. Flag stale or missing data. Verify the offer. No new bets.',{...b,estimatedChance:expected(b),alreadyPaid:received(b),netOffer:b.offer+received(b)-b.stake,netWin:b.total+received(b)-b.stake,breakEven:b.offer/b.total})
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

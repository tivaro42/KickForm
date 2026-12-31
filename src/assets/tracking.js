const received=b=>(b.partials||[]).reduce((s,x)=>s+x.amount,0)
const returned=b=>received(b)+(b.settled?.paid||0)
const stamp=t=>new Date(t).toLocaleString('en-GB')
function result(l){
 if(l.manual)return l.manual
 if(['PST','CANC','ABD','SUSP','AWD','WO'].includes(l.status))return 'Check rules'
 if(l.k.startsWith('T')){
 if(l.half?.some(x=>x==null)||!l.half?.length||!['HT','2H','FT'].includes(l.status))return 'Pending'
 return outcome(l.k.slice(1),...l.half)?'Won':'Lost'
 }
 if(/^[CY]/.test(l.k)){
 if(l.status!=='FT'||!l.stats)return 'Pending'
 const fields=l.free&&l.k[0]==='Y'?['totalCards']:l.k[0]==='C'?['Corner Kicks']:['Yellow Cards','Red Cards']
 const stats=l.k[1]==='2'?l.stats:[l.stats[+l.k[1]]]
 if(stats.some(t=>fields.some(k=>t?.[k]==null)))return 'Check rules'
 const n=stats.reduce((a,t)=>a+fields.reduce((b,k)=>b+Number(t[k]),0),0)
 return (l.k[2]==='o'?n>+l.k.slice(3):n<=+l.k.slice(3))?'Won':'Lost'
 }
 if(/^[FSP]/.test(l.k))return l.status==='FT'?'Check rules':'Pending'
 const won=outcome(l.k,...l.goals)
 if(l.status==='FT')return won===null?'Void':won==null?'Pending':won?'Won':'Lost'
 if(!inPlay(l)||won==null)return 'Pending'
 if(l.k==='H'||l.k==='A')return l.goals[0]===l.goals[1]?'Drawing':won?'Leading':'Behind'
 return won?'On track':'Off track'
}
function expected(b){
 let chance=1
 const active=[]
 for(const l of b.legs){
 const verdict=result(l)
 if(verdict==='Won')continue
 if(verdict==='Lost')return 0
 if(['Void','Check rules'].includes(verdict)||!singleKey(l.k)||!l.rates)return
 active.push(l)
 }
 for(const id of new Set(active.map(l=>l.id))){
 const group=active.filter(l=>l.id===id),m=group[0]
 if(upcoming(m))chance*=joint(group)
 else{
 const p=remaining(m)
 if(!p||!m.asof||Date.now()-m.asof>120000)return
 chance*=scoreChance(p.rates,group.map(l=>l.k),false,m.goals)
 }
 }
 return chance
}
function financial(b){
 const partial=received(b),q=expected(b)
 const point=100*b.offer/b.total
 return '<p>Stake '+cash(b.stake)+' · Remaining payout '+cash(b.total)+'</p>'+
 (partial?'<p>Already returned '+cash(partial)+'</p>':'')+
 (b.settled?'<b>Final net '+cash(returned(b)-b.stake)+'</b>':
 '<div class="row"><b>Offer '+cash(b.offer)+'</b><b>Net '+cash(partial+b.offer-b.stake)+'</b></div><p>Win net '+cash(partial+b.total-b.stake)+' · Loss net '+cash(partial-b.stake)+'</p><p>Break-even '+point.toFixed(1)+'% · '+(Number.isFinite(q)?'Estimated '+pct(q)+'<br>Model return if held '+cash(q*b.total):'No reliable hold estimate')+'</p><small>Remaining payout only. Binary outcomes, no voids. Different matches assumed independent. Verify the offer before acting.</small>')+
 '<details><summary>Offer & payout history</summary>'+[...(b.offers||[]),...(b.partials||[])].sort((x,y)=>y.at-x.at).map(x=>'<p>'+stamp(x.at)+' · '+(x.offer!=null?'Offer '+cash(x.offer):'Partial '+cash(x.amount))+'</p>').join('')+'</details>'
}
function partial(i){
 show('Partial cash-out','<form id="partial">'+[['amount','Amount received'],['left','New remaining total return'],['newOffer','New remaining offer']].map(([id,label])=>'<label>'+label+' (£)<input type="number" required min="'+(id==='newOffer'?0:0.01)+'" step=".01" id="'+id+'"></label>').join('')+'<button class="cta">Record payment</button></form>')
 $('partial').onsubmit=e=>{
 e.preventDefault()
 const b=state.bets[i],amount=+$('amount').value,total=+$('left').value,offer=+$('newOffer').value
 if(offer>total||total>=b.total){fileResult('Enter a reduced payout and an offer no higher than that payout.');return}
 const at=Date.now()
 ;(b.partials??=[]).push({amount,at,previous:b.total})
 ;(b.offers??=[]).push({at,offer})
 Object.assign(b,{total,offer})
 save();back();render()
 }
}
function summaryRows(records){
 const settled=records.filter(b=>b.settled)
 const invested=settled.reduce((s,b)=>s+b.stake,0)
 let net=0,high=0,dd=0
 for(const b of settled.sort((a,b)=>a.settled.date.localeCompare(b.settled.date))){
 net+=returned(b)-b.stake;high=Math.max(high,net);dd=Math.max(dd,high-net)
 }
 return {net,dd,invested,roi:invested?(100*net/invested).toFixed(1)+'%':'—',n:settled.length}
}
function reports(){
 const rows=state.bets.filter(b=>b.settled&&!b.legs.some(l=>l.demo))
 const group=(title,field)=>{
 const groups=new Map()
 rows.forEach(b=>{const k=field(b);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(b)})
 return '<details><summary>'+title+'</summary>'+[...groups].sort((a,b)=>b[0].localeCompare(a[0])).map(([label,a])=>{
 const s=summaryRows(a)
 return '<div class="row line"><b>'+esc(label)+'</b><span>'+s.n+' · '+cash(s.net)+' · '+s.roi+'</span></div>'
 }).join('')+'</details>'
 }
 const unique=(b,f)=>{const a=new Set(b.legs.map(f));return a.size===1?[...a][0]:'Mixed'}
 return '<p>Largest settled drawdown '+cash(summaryRows(rows).dd)+'</p><small>Settled only · Count, net and ROI. Partial payments attributed to final settlement.</small>'+
 group('Daily',b=>b.settled.date)+group('Week starting Monday',b=>{const d=new Date(b.settled.date+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);return iso(d)})+
 group('Yearly',b=>b.settled.date.slice(0,4))+group('By league',b=>unique(b,l=>leagues[l.league]?.[1]||'Legacy'))+
 group('By market',b=>unique(b,l=>l.cat||l.k))+group('By bet type',b=>b.legs.length===1?'Singles':'Multiples')+button('Export CSV','documentAction(40)')
}
function exportCSV(){
 const quote=x=>'"'+String(x??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"'
 const rows=[['Record','Name','Date','Selection','Stake','Offer','Paid','Result','Probability','Price','Model']]
 for(const b of state.bets)rows.push([b.legs[0].demo?'Demo':'Bet',b.name,b.settled?.date||'',b.legs.map(l=>l.label).join(' + '),b.stake,b.offer,returned(b),b.settled?'Settled':'Open'])
 for(const r of state.history)rows.push(['Model',r.teams.map(t=>t.name).join(' v '),stamp(r.logged),r.label,'','','',r.win==null?'Pending':r.win?'Won':'Lost',r.p,r.price,r.model||'3.0'])
 return rows.map(a=>a.map(quote).join(',')).join('\r\n')
}
function checkLimit(stake){
 const used=state.bets.reduce((sum,b,i)=>i!==edit&&!b.legs[0].demo&&b.created&&iso(new Date(b.created))===iso(day(0))?sum+b.stake:sum,0)
 if(!slip[0].demo&&prefs.limit>0&&used+stake>prefs.limit&&!$('ack')?.checked){
 $('invalid').innerHTML=tick('ack','This exceeds your daily warning of '+cash(prefs.limit)+'. Record this existing bet anyway?',false)
 return false
 }
 return true
}
let polling=false,nextPoll=0,sessionStart=Date.now()
async function tickUpdates(){
 if(document.hidden||loading||polling)return
 if(prefs.interval&&Date.now()-sessionStart>prefs.interval*60000){$('err').textContent='You’ve been here for '+prefs.interval+' minutes. Consider taking a break.';sessionStart=Date.now()}
 const dialog=$('modal').open,view=dialog?get(+$('matchPanel')?.dataset.id):null
 if(!prefs.poll||!connected()||Date.now()<nextPoll||(dialog&&!view)||quota!==''&&+quota<5)return
 const candidates=view?[view]:[...state.bets.filter(b=>!b.settled).flatMap(b=>b.legs),...list.filter(m=>watched(m)||tab===3)]
 const m=candidates.filter(t=>!t.demo&&!t.free&&t.status!=='FT'&&t.at<Date.now()+3600000&&t.at>Date.now()-10800000).sort((a,b)=>(a.asof||0)-(b.asof||0))[0]
 if(!m)return
 polling=true
 nextPoll=Date.now()+((quota!==''&&+quota<25)?300000:inPlay(m)?60000:120000)
 try{
 await snapshot(m)
 for(const t of [...list,...state.bets.filter(b=>!b.settled).flatMap(b=>b.legs)])if(t.id===m.id)
 for(const k of ['status','goals','minute','half','stats','checked','asof','lineups','events'])t[k]=m[k]
 save();render()
 if(view&&$('matchPanel')?.dataset.id===String(m.id)){
 const y=$('modal').scrollTop;detail(m.id,view.selectedMarket);$('modal').scrollTop=y
 }
 }catch(e){$('err').textContent='Update delayed · '+e.message}
 finally{polling=false}
}
setInterval(tickUpdates,15000)

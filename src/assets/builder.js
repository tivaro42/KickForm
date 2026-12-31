let custom=[],pool=[],locks=new Set(),excluded=new Set(),target=0
const singleKey=k=>/^(H|A|D|B|N|HD|HA|AD|[HA][GC]|[OU][0-4])$/.test(k)
function builder(){
 const categories=cats.filter(c=>!['Scorers','Draw no bet','First half','Cards','Corners','Shots'].includes(c))
 show('Custom accumulator',
 '<div class="grid">'+selectBox('count','Selections',Array.from({length:9},(_,i)=>[i+2,i+2]),3)+
 '<label>Minimum chance %<input id="cutoff" type="number" min="1" max="99" value="55"></label></div>'+
 selectBox('kind','Market',[['Any','All full-time score markets'],...categories.map(c=>[c,c])],categories.includes(cats[prefs.market])?cats[prefs.market]:'Winners')+
 tick('same','Same kickoff only',false)+
 '<div class="grid"><label>Min decimal price<input id="lo" type="number" step=".01" min="1.01"></label><label>Max decimal price<input id="hi" type="number" step=".01" min="1.01"></label></div><small>Price filters require a bookmaker quote. Only independent fixtures with five venue appearances each qualify.</small>'+
 '<details><summary>Leagues</summary>'+ids.map(id=>tick('league'+id,leagues[id][1],!prefs.fav.length||prefs.fav.includes(id))).join('')+'</details>'+
 '<details><summary>Include or exclude teams</summary><p>Include requires the team’s fixture. In Winners it must be the selected winner.</p>'+list.filter(upcoming).map(m=>m.teams.map((t,i)=>selectBox('team'+m.id+'_'+i,t.name,[['','Any'],['yes','Include'],['no','Exclude']],'')).join('')).join('')+'</details>'+
 '<label>Example stake (£)<input id="stakePreview" type="number" min="0" step=".01" value="10"></label>'+button('Build selections','generate()','cta')+'<div id="custom"></div>')
 $('modal').oninput=()=>{if($('custom'))$('custom').innerHTML=''}
}
function generate(){
 custom=[];pool=[];locks.clear();excluded.clear()
 const fail=msg=>$('custom').textContent=msg
 const min=+$('cutoff').value/100,low=+$('lo').value,high=+$('hi').value||Infinity,required=[]
 const priced=low||Number.isFinite(high),kind=$('kind').value
 target=+$('count').value
 if(min<.01||min>.99||low>high||!['lo','hi','stakePreview'].every(k=>$(k).checkValidity()))return fail('Check the probability, prices and example stake.')
 for(const m of list.filter(upcoming)){
 const sides=m.teams.map((_,i)=>$('team'+m.id+'_'+i)?.value)
 if(sides.includes('yes'))required.push(m.id)
 if(!sides.every(s=>s!=='no')||!eligible(m)||!$('league'+m.league).checked)continue
 for(const v of m.markets){
 if(!singleKey(v.k)||v.p<min||kind!=='Any'&&kind!==v.cat)continue
 if(kind==='Winners'&&sides.some((s,j)=>s==='yes'&&v.k!==['H','A'][j]))continue
 const q=m.price?.[v.k]
 if(priced&&(!currentQuote(m)||!q||q<low||q>high))continue
 pool.push({m,v})
 }}
 pool.sort((a,b)=>b.v.p-a.v.p)
 const groups=$('same').checked?[...new Set(pool.map(l=>l.m.at))].map(t=>pool.filter(l=>l.m.at===t)):[pool]
 for(const group of groups){
 const first=group.filter((l,i)=>group.findIndex(t=>t.m.id===l.m.id)===i)
 const top=first.sort((a,b)=>Number(required.includes(b.m.id))-Number(required.includes(a.m.id))).slice(0,target)
 if(top.length===target&&required.every(id=>top.some(l=>l.m.id===id))&&(!custom.length||product(top)>product(custom)))custom=top
 }
 if(!custom.length)return fail('No qualifying combination with these filters. Try a different date or league.')
 for(const id of required)locks.add(id)
 drawCustom()
}
function drawCustom(msg=''){
 const p=product(custom),priced=custom.every(l=>currentQuote(l.m)&&l.m.price?.[l.v.k]),price=priced?custom.reduce((a,l)=>a*l.m.price[l.v.k],1):0
 const weakest=custom.reduce((a,b)=>a.v.p<b.v.p?a:b)
 $('custom').innerHTML='<h2>'+pct(p)+' combined · '+fair(p)+' fair</h2><p>'+(price?'Quoted '+odds(price)+' · potential return '+cash(price*+$('stakePreview').value):'Combined bookmaker price unavailable.')+'</p><small>Assumes independent results. Quoted prices can change.</small>'+
 custom.map(({m,v},i)=>'<article><small>'+time(m)+' · '+match(m)+'</small><h3>'+esc(v.label)+' · '+pct(v.p)+'</h3>'+(m===weakest.m?'<small>Lowest estimated chance</small>':'')+'<div class="row">'+button(locks.has(m.id)?'Unlock':'Lock','lockLeg('+i+')')+(!locks.has(m.id)?button('Replace','swapLeg('+i+')'):'')+'</div></article>').join('')+
 '<p>'+msg+'</p>'+button('Add to My bets','saveCustom()','cta')
 $('custom').scrollIntoView({block:'nearest'})
}
function lockLeg(i){
 const id=custom[i].m.id
 if(locks.has(id))locks.delete(id);else locks.add(id)
 drawCustom()
}
function swapLeg(i){
 const old=custom[i]
 if([0,1].some(j=>$('team'+old.m.id+'_'+j)?.value==='yes'))return drawCustom('Remove the inclusion filter and rebuild first.')
 const next=pool.find(l=>upcoming(l.m)&&!excluded.has(l.m.id)&&!custom.some(s=>s.m===l.m)&&(!$('same').checked||old.m.at===l.m.at))
 if(!next)return drawCustom('No unused match meets these filters.')
 excluded.add(old.m.id);custom[i]=next;drawCustom()
}
function saveCustom(){
 if(custom.some(l=>!upcoming(l.m)||get(l.m.id)!==l.m))return drawCustom('Fixtures changed. Rebuild your selections.')
 start(custom)
}
function joint(ls){
 const groups=new Map()
 for(const l of ls){
 if(!singleKey(l.k)||!l.rates)return
 if(!groups.has(l.id))groups.set(l.id,[])
 groups.get(l.id).push(l)
 }
 return [...groups.values()].reduce((p,g)=>p*scoreChance(g[0].rates,g.map(l=>l.k),!!(g[0].variant&4)),1)
}

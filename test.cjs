const {chromium}=require('playwright'),assert=require('assert')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:390,height:844}})
p.setDefaultTimeout(2500)
const errors=[]
p.on('pageerror',e=>{errors.push(e);console.error(e)})
await p.route('http://localhost/**',r=>r.fulfill({path:__dirname+'/src/assets/'+r.request().url().split('/').pop()}))
await p.goto('http://localhost/index.html')
const shot=async path=>{await p.waitForTimeout(510);return p.screenshot({path:path+'.png'})}
await shot('Home')
await p.click('.hero .cta')
for(const [id,v] of [['stake','10'],['total','55'],['offer','20']])await p.fill('#'+id,v)
await p.click('form .cta')
await p.waitForSelector('article .cta')
await shot('Bets')
await p.click('text=Build a bet')
await p.selectOption('#fixture',{index:1})
await p.selectOption('#market select',{index:1})
for(const [id,v] of [['stake','5'],['total','12'],['offer','4']])await p.fill('#'+id,v)
await p.click('form .cta')
assert.equal(await p.locator('article .cta').count(),2)
await p.click('nav button:nth-child(2)')
await shot('Fixtures')
await p.locator('.card').first().click()
await shot('Analysis')
await p.click('text=Load scorer picks')
await p.waitForSelector('text=/.*anytime/')
await p.click('.title button')
await p.click('nav button:nth-child(3)')
await p.click('text=Scorers')
assert((await p.innerText('main')).includes('first scorer'))
await p.click('nav button:nth-child(4)')
await p.click('.card')
await p.click('text=Refresh match stats')
await p.waitForSelector('text=Expected goals')
await shot('Live')
await p.click('.title button')
for(const width of [320,430]){await p.setViewportSize({width,height:760});for(let n=0;n<5;n++){await p.evaluate(n=>go(n),n);assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))}}
await p.evaluate(async csv=>{
 window.Device={save(json){window.saved=json;return true},fetch(id,path,key){
 const f={league:{id:39,season:2025},teams:{home:{id:10,name:'Arsenal'},away:{id:20,name:'Nottingham Forest'}},fixture:{id:15,status:{short:'NS'},timestamp:Date.now()/1000+7200}}
 const response=path.startsWith('injuries')?[]:path.startsWith('fixtures/lineups')?[10,20].map(id=>({team:{id},startXI:Array.from({length:11},(_,i)=>({player:{id:i+id}}))})):path.startsWith('players')?[{player:{id:10,name:'Test striker'},statistics:[{team:{id:10},league:{id:39},games:{minutes:1000,appearences:14},goals:{total:6}}]}]:[f]
 receive(id,JSON.stringify({raw:path==='2526/E0'?csv:JSON.stringify(path==='ai'?{choices:[{message:{content:'Test explanation'}}]}:{response})}))
 }}
 state.key='mock';state.ai='mock';tab=1;await load()
 await scorers(list[0]);detail(15,'S10')
},require('fs').readFileSync(process.env.HISTORY||'/tmp/hist.csv','utf8'))
await p.waitForSelector('text=Test striker · anytime')
await p.click('text=Why this pick?')
await p.waitForSelector('text=Test explanation')
await p.evaluate(async hist=>{
 back()
 const m=list[0]
 slip=[leg(m,m.markets.find(v=>v.k==='H'))]
 if(compatible(m,{k:'A'})||!compatible(m,{k:'O2'}))throw Error('builder')
 m.status='2H';m.minute=65;m.goals=[1,0];m.stats=[{},{}]
 const live=remaining(m)
 if(Math.abs(live.H+live.A+live.D-1)>1e-6)throw Error('live')
 state.key=''
 const today=day(0).toLocaleDateString('en-GB')
 cache.set('schedule',{at:Date.now(),data:'Div,Date,Time,HomeTeam,AwayTeam,B365H\nE0,'+today+',21:00,Arsenal,Everton,2.2'})
 cache.set(seasonPath(39,day(0).getFullYear()-(day(0).getMonth()<6)),{at:Date.now(),data:hist})
 await load()
 if(!list[0]?.free||list[0].price.H!==2.2||!list[0].rates)throw Error('public schedule')
 state.bets.push({legs:[leg(list[0],list[0].markets[0])],stake:10,total:30,settled:{date:'2026-12-29',paid:30}})
 bankroll()
 if(!$('modal').innerText.includes('£20.00'))throw Error('bankroll')
},require('fs').readFileSync(process.env.HISTORY||'/tmp/hist.csv','utf8'))
assert.equal(errors.length,0)
console.log('passed')
}finally{await b.close()}
})()

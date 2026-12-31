const pets = [
  ['moti',L.shop1,L.shop2,L.shop3],
  ['fini',L.shop4,L.shop5,L.shop6],
  ['ponchik',L.shop7,L.shop8,L.shop9]
].map(([id,name,kind,hello])=>({id,name,kind,hello,owned:new Map()}))
let active = pets[0]
let previewAll=false
const stories={
  moti:{
    favorite:0,place:L.shop10,photos:[L.shop11,L.shop12],
    pats:[L.shop13,L.shop14,L.shop15],
    lines:[
      L.shop16,
      L.shop17,
      L.shop18,
      L.shop19,
      L.shop20,
      L.shop21,
      L.shop22
    ]
  },
  fini:{
    favorite:2,place:L.shop23,photos:[L.shop24,L.shop25],
    pats:[L.shop26,L.shop27,L.shop28],
    lines:[
      L.shop29,
      L.shop30,
      L.shop31,
      L.shop32,
      L.shop33,
      L.shop34,
      L.shop35
    ]
  },
  ponchik:{
    favorite:5,place:L.shop36,photos:[L.shop37,L.shop38],
    pats:[L.shop39,L.shop40,L.shop41],
    lines:[
      L.shop42,
      L.shop43,
      L.shop44,
      L.shop45,
      L.shop46,
      L.shop47,
      L.shop48
    ]
  }
}
const gifts = [
  [L.shop49,15,L.shop50,L.shop51,L.shop52],
  [L.shop53,25,L.shop54,L.shop55,L.shop56],
  [L.shop57,35,L.shop58,L.shop59,L.shop60],
  [L.shop61,45,L.shop62,L.shop63,L.shop64],
  [L.shop65,60,L.shop66,L.shop67,L.shop68],
  [L.shop69,75,L.shop70,L.shop71,L.shop72],
  [L.plant,40,L.plant1,L.plant2,L.plant3],
  [L.clockGift,55,L.clock1,L.clock2,L.clock3]
].map(([name,cost,...lines],id)=>{
  const price=globalThis.journalApp?.prices[id] ?? cost
  return {name,price,points:price/5,lines,id}
})

function petData(){
  return {active:pets.indexOf(active),friends:pets.map(p=>({
    counts:gifts.map(g=>p.owned.get(g)||0),shown:p.shown?.id??null,secret:!!p.secret
  }))}
}
function restorePets(data){
  active=pets[data.active]
  data.friends.forEach(({counts,shown,secret},i)=>{
    const pet=pets[i]
    pet.owned.clear()
    counts.forEach((n,j)=>{if(n) pet.owned.set(gifts[j],n)})
    pet.shown=gifts[shown]
    pet.secret=secret
  })
}
if(globalThis.journalApp) restorePets(globalThis.journalApp.data.pets)

function coinsLeft(earned){
  for(const pet of pets) for(const [gift,count] of pet.owned) earned-=gift.price*count
  return Math.max(0,earned)
}
function give(pet,gift,earned){
  if(coinsLeft(earned)<gift.price) return false
  pet.owned.set(gift,(pet.owned.get(gift)||0)+1)
  pet.shown=gift
  return true
}
const levels=[L.shop73,L.shop74,L.shop75,L.feelings21,L.shop76,L.shop77,L.shop78]
const targets=[20,30,45,60,80,100,125]
function pointsFor(pet,gift){
  return gift.points+(stories[pet.id].favorite===gift.id?3:0)
}
function friendship(pet){
  let value=0,level=0
  for(const [gift,count] of pet.owned) value+=pointsFor(pet,gift)*count
  while(level<levels.length-1 && value>=targets[level]){
    value-=targets[level]
    level++
  }
  const max=targets[level]
  return {level,value:Math.min(value,max),max}
}
if(typeof module!=='undefined') module.exports={pets,gifts,give,coinsLeft,friendship,pointsFor,stories,petData,restorePets}

function portrait(pet,state){
  return `<img class="petpic" src="art/${pet.id}-${['happy','sad','sleep'].indexOf(state)}.png" alt="">`
}
function album(index){
  const story=stories[active.id]
  const row=pets.indexOf(active)
  const unlocked=previewAll?6:friendship(active).level
  const photo=[2,5].indexOf(index)
  const card=[1,3,4].indexOf(index)
  const title=photo>=0?story.photos[photo]:index===6?story.place:index===0?L.shop73:`${L.shop79} ${[L.shop1,L.shop4,L.shop80][row]}`
  modal(L.shop81,`<div class="stack scrapbook">
    <div class="chapters">${levels.map((name,i)=>`<button aria-label="${i+1}. ${name}" ${i>unlocked?'disabled':''} aria-pressed="${i===index}" title="${name}">${i+1}</button>`).join('')}</div>
    <div class="keepsake">
      ${photo>=0?`<img class="photo" src="art/memories-${row}-${photo}.png" alt="${title}">`:
      card>=0?`<div class="card-art" style="background-position:${card*50}% ${row*50}%"></div>`:
      `<div class="postcard" style="background-image:url(art/${index===6?'worlds-'+row+'-0':'room'}.png)">
        ${index===6?'':portrait(active,'happy')}
      </div>`}
      <div class="letter"><small>${levels[index]} · ${photo>=0?L.shop82:index===6?L.shop83:`${L.shop84} ${index+1} ${L.shop85}`}</small>
        <h3>${title}</h3><p>${story.lines[index]}</p><b>${active.name} ${icon('heart')}</b>
      </div>
    </div>
    ${index===6?`<button id="scene" class="primary">${active.secret?L.shop86:L.shop87}</button>`:
      index<unlocked?`<button id="next-story" class="primary">${L.shop88}</button>`:`<p>${L.shop89}${levels[index+1]}».</p>`}
  </div>`)
  document.querySelectorAll('.chapters button').forEach((b,i)=>b.onclick=()=>album(i))
  if($('#next-story')) $('#next-story').onclick=()=>album(index+1)
  if($('#scene')) $('#scene').onclick=()=>{
    active.secret=!active.secret
    save()
    dialog.close()
    render()
    $('#album').focus({preventScroll:true})
  }
}
function giftImage(g,cls=''){
  if(g.id<6)return `<img class="${cls}" src="art/gifts-${g.id}.png" alt="${g.name}">`
  return `<span class="decor ${cls}" role="img" aria-label="${g.name}">${g.id===6?'🪴':'🕰️'}</span>`
}
function renderShop(state,status,daily){
  const shown=active.shown
  const {level,value,max}=friendship(active)
  const full=value===max
  const story=stories[active.id]
  const available=previewAll?6:level
  const secret=available===6 && active.secret
  const greeting=level>=3 ? [
    L.shop90,
    L.shop91,
    L.shop92
  ][pets.indexOf(active)] : active.hello
  const repeat=[
    L.shop93,
    L.shop94,
    L.shop95,
    L.shop96,
    L.shop97,
    L.shop98,L.plantAgain,L.clockAgain
  ]
  const line=shown ? (active.owned.get(shown)%2 ? shown.lines[pets.indexOf(active)] : repeat[shown.id]) : greeting
  $('#content').innerHTML=`
    <div class="room" ${secret?`style="background-image:url(art/worlds-${pets.indexOf(active)}-0.png)"`:''}>
      <span class="season" title="${L.season}">${['❄️','🌸','🌻','🍂'][Math.floor(((today.getMonth()+1)%12)/3)]}</span>
      <button class="friend" aria-label="${L.shop99} ${active.name}">${portrait(active,state)}${shown?giftImage(shown,'toy'):''}</button>
      <div class="speech"><b>${active.name} ${icon('heart')}</b><span role="status">${line}</span></div>
      <button id="pat">${icon('heart')} ${L.shop100}</button>
      <button id="today" title="${L.shop101}">${active.name} ${status} ${L.shop102} ${completed(daily)} ${L.shop103} ${daily.length} ${icon('right')}</button>
    </div>
    <div class="bond">
      <div><small>${L.shop104} ${level+1} ${L.shop85}</small><strong>${levels[level]}</strong></div>
      <div class="meter">
        <div><span>${icon('heart')} ${value} / ${max}</span><small>${full?L.shop105:levels[level+1]?`${L.shop106} ${levels[level+1]}`:L.shop107}</small></div>
        <progress aria-label="${L.shop108}" value="${value}" max="${max}"></progress>
      </div>
      <div class="links"><button id="levels">${L.shop109} ${icon('right')}</button>
      <button id="album">${L.shop110} ${available+1}/7 ${icon('right')}</button></div>
    </div>
    <div class="shophead"><h2>${L.shop111}</h2><button id="collection">${L.shop112} ${active.owned.size} ${icon('right')}</button></div>
    <div class="shelf">${gifts.map(g=>{
      const short=stats.balance<g.price
      const favorite=story.favorite===g.id
      return `<article class="${favorite?'favorite':''}">${giftImage(g)}<div><h3>${g.name}</h3>
        <span class="points">${icon('heart')} ${full?L.shop113:`+${pointsFor(active,g)} ${L.shop114}`}</span>
        ${favorite?`<span class="bonus" title="${L.shop115}">${L.shop116}</span>`:''}
        <button id="gift${g.id}" aria-label="${g.name}${L.shop117} ${g.price} ${L.shop118}" ${short?'disabled':''}>
        ${L.shop119} ${icon('coin')} ${g.price}</button></div></article>`
    }).join('')}</div>
    <div class="demo"><span>${L.shop120}</span>
      ${desktop?'':`<button id="peek">${previewAll?L.shop121:L.shop122}</button>`}</div>`
  if(!desktop) $('#peek').onclick=()=>{
    previewAll=!previewAll
    render()
    if(previewAll) album(6)
  }
  $('#album').onclick=()=>album(available)
  $('#pat').onclick=$('.friend').onclick=()=>{
    active.pats=(active.pats||0)+1
    $('.speech span').textContent=story.pats[(active.pats-1)%story.pats.length]
    $('.friend .petpic').src=`art/${active.id}-0.png`
    if(state!=='happy'){
      const pic=$('.friend .petpic')
      clearTimeout(active.restore)
      active.restore=setTimeout(()=>pic.src=`art/${active.id}-${state==='sad'?1:2}.png`,2500)
    }
  }
  $('#levels').onclick=()=>modal(L.shop123,`<div class="stack">
    <p>${L.shop124}${gifts[story.favorite].name}${L.shop125}</p>
    ${levels.map((name,i)=>`<div class="rank ${level===i?'current':''}"><b>${i+1}. ${name}</b>
      <span>${i<level?targets[i]:i===level?value:0} / ${targets[i]} ${icon('heart')}</span></div>`).join('')}
    <p>${L.shop126}</p></div>`)
  $('#collection').onclick=()=>{
    modal(L.shop127,`<div class="stack"><p>${active.owned.size?L.shop128:L.shop129}</p>
      ${[...active.owned].map(([gift,count])=>`<button class="option" id="show${gift.id}">${giftImage(gift,'mini')}${gift.name} × ${count}<small>${gift===shown?L.shop130:L.shop131}</small></button>`).join('')}</div>`)
    for(const gift of active.owned.keys()) $('#show'+gift.id).onclick=()=>{
      active.shown=gift===shown?null:gift
      save()
      dialog.close()
      render()
      $('#collection').focus({preventScroll:true})
    }
  }
  for(const gift of gifts) $('#gift'+gift.id).onclick=()=>{
    if(!give(active,gift,balance(tasks))) return
    save()
    render()
    const next=friendship(active)
    if(next.level!==level) album(next.level)
    else if(next.value===next.max && !full) notify(L.shop132)
    $('.announcement').textContent=`${$('.speech').innerText}. ${levels[next.level]}: ${next.value} ${L.shop103} ${next.max}`
    $('#gift'+gift.id).focus({preventScroll:true})
    if($('.room').getBoundingClientRect().top<0) $('.room').scrollIntoView({block:'start'})
  }
}

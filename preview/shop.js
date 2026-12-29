const pets = [
  ['moti','Моти','Котёнок','Мур-р! Я оставил местечко у окна. Сядешь рядом?'],
  ['fini','Фини','Фенёк','Слышу знакомые шаги! Я бы узнал их даже во сне.'],
  ['ponchik','Пончик','Ёжик','Пых-пых! Я тут как раз заварил чай на двоих.']
].map(([id,name,kind,hello])=>({id,name,kind,hello,owned:new Map()}))
let active = pets[0]
let previewAll=false
const stories={
  moti:{
    favorite:0,place:'Лунная крыша',photos:['Сердце из нитки','Одна песня на двоих'],
    pats:['Мур-р-р… И за ушком, пожалуйста!','Ой, ты нашёл кнопку мурчания!','Ещё чуточку… Я уже почти сплю.'],
    lines:[
      'Мои наушники когда-то были мне велики. Я спал в одной чашечке, как в корзинке.',
      'Первую открытку я подписал лапкой. Видишь крошечную точку? Это я чихнул от щекотки!',
      'Помнишь, как мы распутывали клубок? Я держал нитку лапой, а у тебя получилось сердечко. Я его так и оставил.',
      'Когда я боюсь грозы, я считаю капли на стекле. А сегодня мы сидели рядом, и я совсем забыл считать.',
      'У меня есть тайная мелодия. Я придумал её из звука твоих шагов и стука дождя. Хочешь, промурлычу?',
      'В ту ночь на крыше мы слушали одну песню на двоих. Она давно кончилась, а мы всё сидели и смотрели на огоньки.',
      'Я принёс вторую подушку на свою крышу. Теперь у нас есть место, где можно просто молчать вместе.'
    ]
  },
  fini:{
    favorite:2,place:'Закат в оазисе',photos:['Замок на двоих','Звездопад над дюнами'],
    pats:['Ушки щекотно! А вот здесь в самый раз.','Слышишь? Это мой хвост стучит от радости!','Можно я положу мордочку тебе на ладонь?'],
    lines:[
      'Когда я был крошкой, мне казалось, что если очень быстро махать ушами, можно взлететь.',
      'Посылаю тебе солнечный лучик. Я поймал его утром, когда песок ещё был прохладным.',
      'Наш замок простоял до первого ветра. Зато флажок я успел спасти! Теперь он живёт у меня под подушкой.',
      'Я узнаю друзей по шагам. Твои звучат как сухой песок, который тихонько сыплется с лап.',
      'Я рисовал карту пустыни и заметил, что все мои тропинки ведут к тебе. Пришлось нарисовать там домик.',
      'Помнишь две кружки под звёздами? Знаешь, что я загадал? Чтобы у нас было побольше таких вечеров.',
      'За самой высокой дюной есть маленький оазис. Я всё ждал, с кем разделить этот закат. Пойдём!'
    ]
  },
  ponchik:{
    favorite:5,place:'Поляна светлячков',photos:['Ягодная прогулка','Чай при свете грибов'],
    pats:['Пых-пых… Я пригладил иголочки для тебя!','Спасибо! Листик на макушке ещё на месте?','Так уютно, что даже носик перестал дрожать.'],
    lines:[
      'Листик на моей макушке — от старого клёна у дома. В дождь он служит мне зонтиком.',
      'Я засушил для тебя первый листочек осени. Если поднести его к уху, можно услышать шорох леса.',
      'Мы собирали малину для пирога, а домой принесли полкорзинки. Честно, я проверял каждую ягодку на сладость!',
      'Раньше я всегда сворачивался в клубок от громких звуков. Теперь, когда ты рядом, я сперва выглядываю.',
      'Я вылепил две чашечки из глины. Одна вышла чуть кривой. Оставлю её себе — в неё помещается больше мёда!',
      'В тот вечер мы так долго болтали за чаем, что светлячки уснули прямо на скатерти. Помнишь?',
      'Я выложил дорожку из светящихся грибов до нашей поляны. Приходи в любое время, чайник уже на плите.'
    ]
  }
}
const gifts = [
  ['Клубочек',15,'Мур! Подержи кончик, я обмотаю весь дом!','А если закопать клубок, ниточка покажет, где мой клад!','Ой, зацепился за иголку. Кажется, я вяжу шарфик!'],
  ['Утёнок',25,'Он сказал «кря». Я ответил «мяу». Мы подружились!','Кря! Ой, в моих ушах это прозвучало дважды!','У него лапки ещё короче моих! Будем топать вместе.'],
  ['Звёздочка',35,'Помну её лапками… Всё, подушка готова!','Одна звезда с неба спустилась прямо мне в лапы!','Такая же колючая на вид, как я. А внутри мягкая!'],
  ['Книга сказок',45,'Почитай мне про кота в сапогах. Я буду мурчать за кота!','Читай хоть шёпотом, я весь внимание. И немножко уши!','А в этой сказке есть лес? Покажу тебе мою тропинку!'],
  ['Мягкий плед',60,'Тут что-то шевелится… А, это мой хвост!','Наконец-то плед, под который помещаются оба уха!','Свернусь в клубочек. Получится пончик с начинкой!'],
  ['Ночник-грибок',75,'Мур-р… Смотри, какая у меня на стене огромная тень!','Как маленькое солнце в пустыне. И совсем не печёт!','Теперь у моей норки есть маяк. Я всегда найду дорогу домой!']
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
const levels=['Знакомство','Симпатия','Приятели','Друзья','Близкие друзья','Неразлучные друзья','Лучшие друзья']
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
  const title=photo>=0?story.photos[photo]:index===6?story.place:index===0?'Знакомство':`Открытка от ${['Моти','Фини','Пончика'][row]}`
  modal('Наш альбом',`<div class="stack scrapbook">
    <div class="chapters">${levels.map((name,i)=>`<button aria-label="${i+1}. ${name}" ${i>unlocked?'disabled':''} aria-pressed="${i===index}" title="${name}">${i+1}</button>`).join('')}</div>
    <div class="keepsake">
      ${photo>=0?`<img class="photo" src="art/memories-${row}-${photo}.png" alt="${title}">`:
      card>=0?`<div class="card-art" style="background-position:${card*50}% ${row*50}%"></div>`:
      `<div class="postcard" style="background-image:url(art/${index===6?'worlds-'+row+'-0':'room'}.png)">
        ${index===6?'':portrait(active,'happy')}
      </div>`}
      <div class="letter"><small>${levels[index]} · ${photo>=0?'Фото на память':index===6?'Секретный фон':`История ${index+1} из 7`}</small>
        <h3>${title}</h3><p>${story.lines[index]}</p><b>${active.name} ${icon('heart')}</b>
      </div>
    </div>
    ${index===6?`<button id="scene" class="primary">${active.secret?'Вернуть комнату':'Выбрать этот фон'}</button>`:
      index<unlocked?'<button id="next-story" class="primary">Следующая история</button>':`<p>Следующая история откроется на уровне «${levels[index+1]}».</p>`}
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
function renderShop(state,status,daily){
  const shown=active.shown
  const {level,value,max}=friendship(active)
  const full=value===max
  const story=stories[active.id]
  const available=previewAll?6:level
  const secret=available===6 && active.secret
  const greeting=level>=3 ? [
    'Узнаю твои шаги и уже мурчу. Как хорошо, что ты здесь!',
    'Расскажу тебе секрет… Иногда я слушаю, как растут цветы!',
    'С тобой можно и не сворачиваться в клубочек. Давай обнимемся!'
  ][pets.indexOf(active)] : active.hello
  const repeat=[
    'Теперь у меня целая корзинка клубков! Какой покатим первым?',
    'Кря-кря! Собираю целый утиный хор.',
    'Ещё звёздочка! Скоро у нас будет своё созвездие.',
    'Ещё одна сказка! Прочитаем её сегодня перед сном?',
    'Теперь можно построить домик из пледов. Залезай!',
    'Ещё один огонёк! Давай сделаем светящуюся тропинку.'
  ]
  const line=shown ? (active.owned.get(shown)%2 ? shown.lines[pets.indexOf(active)] : repeat[shown.id]) : greeting
  $('#content').innerHTML=`
    <div class="room" ${secret?`style="background-image:url(art/worlds-${pets.indexOf(active)}-0.png)"`:''}>
      <button class="friend" aria-label="Погладить: ${active.name}">${portrait(active,state)}${shown?`<img class="toy" src="art/gifts-${shown.id}.png" alt="${shown.name}">`:''}</button>
      <div class="speech"><b>${active.name} ${icon('heart')}</b><span role="status">${line}</span></div>
      <button id="pat">${icon('heart')} Погладить</button>
      <button id="today" title="Питомец радуется, когда выполнена хотя бы половина задач. К задачам на сегодня">${active.name} ${status} · Задачи: ${completed(daily)} из ${daily.length} ${icon('right')}</button>
    </div>
    <div class="bond">
      <div><small>Дружба · Уровень ${level+1} из 7</small><strong>${levels[level]}</strong></div>
      <div class="meter">
        <div><span>${icon('heart')} ${value} / ${max}</span><small>${full?'Шкала заполнена':levels[level+1]?`Дальше: ${levels[level+1]}`:'Последний уровень'}</small></div>
        <progress aria-label="Очки дружбы" value="${value}" max="${max}"></progress>
      </div>
      <div class="links"><button id="levels">Все уровни ${icon('right')}</button>
      <button id="album">Наш альбом · ${available+1}/7 ${icon('right')}</button></div>
    </div>
    <div class="shophead"><h2>Лавка подарков</h2><button id="collection">Мои подарки · ${active.owned.size} ${icon('right')}</button></div>
    <div class="shelf">${gifts.map(g=>{
      const short=stats.balance<g.price
      const favorite=story.favorite===g.id
      return `<article class="${favorite?'favorite':''}"><img src="art/gifts-${g.id}.png" alt=""><div><h3>${g.name}</h3>
        <span class="points">${icon('heart')} ${full?'Максимум':`+${pointsFor(active,g)} к дружбе`}</span>
        ${favorite?'<span class="bonus" title="Бонус уже включён в очки дружбы">Любимое</span>':''}
        <button id="gift${g.id}" aria-label="${g.name}: подарить за ${g.price} монет" ${short?'disabled':''}>
        Подарить ${icon('coin')} ${g.price}</button></div></article>`
    }).join('')}</div>
    <div class="demo"><span>Любимый подарок даёт ещё 3 очка. Бонус уже учтён.</span>
      ${desktop?'':`<button id="peek">${previewAll?'Превью: скрыть будущие награды':'Превью: открыть все награды'}</button>`}</div>`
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
  $('#levels').onclick=()=>modal('Уровни дружбы',`<div class="stack">
    <p>5 монет дают 1 очко дружбы. Любимый подарок «${gifts[story.favorite].name}» даёт ещё 3 очка. Остаток переходит на следующий уровень.</p>
    ${levels.map((name,i)=>`<div class="rank ${level===i?'current':''}"><b>${i+1}. ${name}</b>
      <span>${i<level?targets[i]:i===level?value:0} / ${targets[i]} ${icon('heart')}</span></div>`).join('')}
    <p>Когда последняя шкала заполнена, можно продолжать дарить подарки ради реакции питомца.</p></div>`)
  $('#collection').onclick=()=>{
    modal('Мои подарки',`<div class="stack"><p>${active.owned.size?'Выбери, что поставить рядом с питомцем. Монеты и очки дружбы не изменятся.':'Здесь появятся подарки для питомца. Подари первый в лавке!'}</p>
      ${[...active.owned].map(([gift,count])=>`<button class="option" id="show${gift.id}"><img width="42" src="art/gifts-${gift.id}.png" alt="">${gift.name} × ${count}<small>${gift===shown?'Убрать':'Поставить'}</small></button>`).join('')}</div>`)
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
    else if(next.value===next.max && !full) notify('Вы заполнили все шкалы дружбы!')
    $('.announcement').textContent=`${$('.speech').innerText}. ${levels[next.level]}: ${next.value} из ${next.max}`
    $('#gift'+gift.id).focus({preventScroll:true})
    if($('.room').getBoundingClientRect().top<0) $('.room').scrollIntoView({block:'start'})
  }
}

function flatFace(i){
  const fill=['#ffcf89','#ffe29b','#ffbfd1','#afe4d0','#e2d9f6','#cdc6fa','#b7d7fa','#c6d2fb','#ffc6a5','#ffaead','#c3e6ee','#edc4e8'][i]
  const eye=['','M11 19q3-6 6 0','','M10 17q4 5 7 0','M14 17v2','M10 18h7','M10 19q4 3 7 0','M14 17v3','M10 16l7 3h-6','M10 14l7 4m-3 0v2','M14 16v4','M14 18v2'][i]
  const brow=i===5?'M10 14h6':[6,7,10,11].includes(i)?'M10 14q4 0 6-3':''
  const left=i===0?'<path fill="#734953" stroke="none" d="M14 11l1.8 4 4.2.5-3 3 .6 4.2-3.6-2-4 2 .8-4.2-3-3 4.4-.5Z"/>':i===2?
    '<path fill="#bf486e" stroke="none" d="M14 22C2 14 12 10 14 15C17 10 26 14 14 22Z"/>':`<path d="${eye} ${brow}"/>`
  const mouth=['M15 25h14q-7 13-14 0Z','M16 25q6 9 12 0','M18 25q4 6 8 0','M18 25q4 4 8 0','M18 26h8','M19 27a3 4 0 1 0 6 0a3 4 0 1 0-6 0','M18 29q4-5 8 0','M17 28l3-2 3 2 3-2 2 2','M18 27l8-2','M16 29q6-8 12 0','M18 28a4 5 0 1 0 8 0a4 5 0 1 0-8 0','M18 27q2-3 4 0q2-3 4 0'][i]
  return `<svg class="face" viewBox="0 0 44 44" aria-hidden="true" fill="none" stroke="#573e55" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="22" cy="22" r="20" fill="${fill}" stroke="none"/>
    <g fill="#f58997" opacity=".65" stroke="none"><ellipse cx="10" cy="24" rx="4" ry="2.3"/><ellipse cx="34" cy="24" rx="4" ry="2.3"/></g>
    ${left}<g transform="translate(44 0) scale(-1 1)">${left}</g><path d="${mouth}" fill="${[0,5,10].includes(i)?'#805064':'none'}"/>
    ${i===11||i===7?`<path fill="#78b8ef" stroke="none" transform="translate(${i===11?32:38} ${i===11?21:6})" d="M0 0Q-7 10 0 10Q7 10 0 0"/>`:''}</svg>`
}
const feelings=['Восторг','Радость','Нежность','Спокойствие','Нейтрально','Усталость','Грусть','Тревога','Раздражение','Злость','Страх','Обида'].map((name,i)=>[flatFace(i),name])
const quality=['Плохо','Так себе','Обычно','Хорошо','Отлично']
let period=0,locked=false
const pinMatches=(()=>{
  let pin=''
  return (value,set=false)=>{if(set)pin=value;return value===pin}
})()
const reasons=['Работа','Отношения','Семья','Друзья','Учёба','Хобби','Спорт','Прогулка','Здоровье','Сон','Отдых','Погода']
const diary=new Map()
const diaryKey=d=>key('day',d)
const presetCount=reasons.length
let pinEnabled=false
function diaryData(){
  const days={}
  for(const [id,{date,...values}] of diary) days[id]=values
  return {days,reasons:reasons.slice(presetCount)}
}
function restoreDiary(data){
  diary.clear()
  reasons.length=presetCount
  locked=data===null
  if(locked){pinEnabled=true;return}
  reasons.push(...data.reasons)
  for(const [id,values] of Object.entries(data.days)){
    const [y,m,d]=id.split('-').map(Number)
    diary.set(id,{...values,date:new Date(y,m,d,12)})
  }
}
function saveDiary(){
  if(desktop && !locked) send('diary',{entries:diaryData()})
}
function receiveDiary(data){
  restoreDiary(data)
  if(dialog.open)dialog.close()
  $('#fields').replaceChildren()
  render()
}
function diaryError(message){
  if(dialog.open) $('#error').textContent=message
  else notify(message)
}
function seedDiary(){
  const examples=[
    [1,3,'Прогулка','Отдых','После дождя вышло солнце. Прошла домой через парк и впервые за неделю никуда не спешила.'],
    [5,7,'Работа','Сон','Перед встречей долго не могла уснуть. Вечером решила отложить телефон пораньше.'],
    [2,1,'Отношения','Хобби','Вместе приготовили ужин и достали старые фотографии.'],
    [0,1,'Друзья','Спорт','Наконец-то научилась держать равновесие на коньках!'],
    [3,2,'Семья','Отдых','Утром пили чай и болтали на кухне.']
  ]
  examples.forEach(([a,b,x,y,note],i)=>{
    const date=plusDays(today,-i-1)
    diary.set(diaryKey(date),{date,emotions:[a,b],causes:[x,y],note,energy:[7,3,6,9,8][i],hours:[8,5.5,7,8.5,9][i],quality:[4,2,3,5,4][i]})
  })
}
function selectDay(d){
  if(d>today)return
  period=0
  dates.feelings=d
  render()
}
function pinForm(){
  const setup=!locked
  modal(setup?'Закрыть дневник':'Открыть дневник',`<form>
    <p>${desktop?(setup?'Запомни код. Он понадобится и после перезапуска. Восстановить код нельзя. Дневник привязан к твоему профилю Windows.':'Введи четыре цифры, чтобы увидеть записи и статистику.'):'В превью это блокировка экрана без шифрования. Используй тестовый код. Обновление страницы удалит код и записи.'}</p>
    <label>${setup?'Придумай PIN-код':'PIN-код'}<input id="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" required maxlength="4" autocomplete="off" placeholder="4 цифры"></label>
    ${setup?'<label>Повтори код<input id="confirmPin" type="password" inputmode="numeric" maxlength="4" required autocomplete="off"></label>':''}
    <button class="primary">${setup?'Закрыть дневник':'Открыть'}</button></form>`)
  $('#pin').focus()
  onSave(()=>{
    const code=$('#pin').value
    if(setup?code!==$('#confirmPin').value:!desktop&&!pinMatches(code)){
      $('#error').textContent=setup?'Коды не совпадают':'Неверный код'
      return
    }
    if(desktop){
      $('#pin').value=''
      if(setup)$('#confirmPin').value=''
      return setup?send('lock',{pin:code,entries:diaryData()}):send('unlock',{pin:code})
    }
    if(setup)pinMatches(code,true)
    locked=setup
    dialog.close()
    $('#fields').replaceChildren()
    render()
  })
}
function showSummary(){
  const days=Array.from({length:period},(_,i)=>plusDays(today,i-period+1))
  const entries=days.map(d=>diary.get(diaryKey(d))).filter(Boolean)
  function average(field){
    const values=entries.map(e=>e[field]).filter(Number.isFinite)
    return values.length?(values.reduce((a,b)=>a+b)/values.length).toLocaleString('ru-RU',{maximumFractionDigits:1}):'—'
  }
  const ranked=feelings.map(([face,name],i)=>{
    const related=entries.filter(e=>e.emotions.includes(i))
    const counts=new Map()
    for(const e of related)for(const r of e.causes)counts.set(r,(counts.get(r)||0)+1)
    const tags=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([r,n])=>`${escapeText(r)} · ${n}`).join('　')
    return {face,name,tags,n:related.length}
  }).filter(r=>r.n).sort((a,b)=>b.n-a.n)
  $('#diaryBody').innerHTML=`<section class="sheet overview">
    <div class="row"><h2>${shortDate(days[0])} — ${shortDate(today)}</h2>
      <div class="range">${[7,30].map(n=>`<button aria-pressed="${period===n}">${n} дней</button>`).join('')}</div>
    </div>
    <div class="metrics">${[['Дни с записями',entries.length+' / '+period],['Энергия',average('energy')+' / 10'],['Сон',average('hours')+' ч'],['Качество сна',average('quality')+' / 5']].map(([label,v])=>`<div>${label}<strong>${v}</strong></div>`).join('')}</div>
    <h3>Настроение и энергия по дням</h3>
    <div class="timeline">${days.map(d=>{
      const e=diary.get(diaryKey(d))
      const face=feelings[e?.emotions[0]]
      const description=`${shortDate(d)} · ${face?.[1]||'Нет отметки настроения'} · Энергия: ${e?.energy??'—'}`
      return `<button aria-label="${description}" title="${description}">${face?.[0]??'<span>—</span>'}<i style="height:${(e?.energy||0)*6}px"></i>${d.getDate()}</button>`
    }).join('')}</div>
    <p class="hint">Смайлик показывает первую эмоцию, столбик — энергию. Нажми на день, чтобы открыть запись.</p>
    <h3>Частые эмоции и причины, отмеченные вместе с ними</h3>
    ${ranked.map(r=>`<div class="trend">${r.face}<strong>${r.name}</strong><progress value="${r.n}" max="${entries.length}"></progress><b>${r.n}</b><span>${r.tags||'Без причин'}</span></div>`).join('')||'<p class="hint">За этот период нет отмеченных эмоций.</p>'}
    <p class="hint">Учитываются все выбранные эмоции. Средние значения рассчитаны только по заполненным полям.</p>
  </section>`
  document.querySelectorAll('.range button').forEach((b,i)=>b.onclick=()=>{period=i?30:7;showSummary()})
  document.querySelectorAll('.timeline button').forEach((b,i)=>b.onclick=()=>selectDay(days[i]))
}
function renderDiary(date){
  $('#dates').hidden=locked||!!period
  if(locked){
    $('#content').innerHTML=`<section class="sheet sealed">${icon('padlock')}<h2>Дневник закрыт</h2><p>Записи, календарь и статистика скрыты.</p><button id="unlock" class="primary">Ввести PIN-код</button></section>`
    $('#unlock').onclick=pinForm
    return
  }
  const toolbar=`<div class="diary-tools"><div><button id="writeDay" aria-pressed="${!period}">Дневник</button><button id="summary" aria-pressed="${!!period}">${icon('bars')} Статистика</button></div><button id="lock">${icon('padlock')} Закрыть дневник</button></div>`
  $('#content').innerHTML=toolbar+'<div id="diaryBody"></div>'
  $('#writeDay').onclick=()=>{period=0;render()}
  $('#summary').onclick=()=>{period=7;render()}
  $('#lock').onclick=()=>{
    if(desktop)return pinEnabled?send('lock',{entries:diaryData()}):pinForm()
    if(pinMatches('')) pinForm()
    else {locked=true;render()}
  }
  if(period)return showSummary()
  const id=diaryKey(date)
  const entry=diary.get(id)??{date,emotions:[],causes:[],note:''}
  const month=date.getMonth(),year=date.getFullYear()
  const first=new Date(year,month,1,12)
  const days=new Date(year,month+1,0).getDate()
  $('#next').disabled=date>=today
  $('#diaryBody').innerHTML=`
    <section class="sheet">
      <h2>Как ты себя чувствуешь?</h2>
      <p class="hint">Можно выбрать несколько эмоций. Первая появится в календаре.</p>
      <div class="emotions">${feelings.map(([face,name],i)=>`<button data-emotion="${i}" aria-pressed="${entry.emotions.includes(i)}"><span aria-hidden="true">${face}</span>${name}</button>`).join('')}</div>
      <h3>Что повлияло на настроение?</h3>
      <div class="causes">${reasons.map(r=>`<button aria-pressed="${entry.causes.includes(r)}">${escapeText(r)}</button>`).join('')}<button id="customCause">+ Своя причина</button></div>
      <h3><label for="thoughts">Запись в дневнике</label></h3>
      <textarea id="thoughts" rows="4" placeholder="Что запомнилось за день? О чём хочется рассказать?">${escapeText(entry.note)}</textarea>
      <h3><label for="thanks">Что хорошего произошло сегодня?</label></h3>
      <textarea id="thanks" rows="2" placeholder="Даже маленькая радость заслуживает места в дневнике">${escapeText(entry.thanks||'')}</textarea>
      <div class="row"><small id="recorded" role="status"></small><button id="erase" class="danger">Удалить запись</button></div>
    </section>
    <div class="diary-side">
      <div id="support"></div>
      <section class="sheet wellbeing">
        <div class="row"><h2>Энергия</h2><b id="score"></b></div>
        <div class="scale">${Array.from({length:10},(_,i)=>`<button aria-label="Энергия: ${i+1} из 10" aria-pressed="${entry.energy===i+1}">${i+1}</button>`).join('')}</div>
        <div class="row"><h2><label for="hours">Сон</label></h2><label><input id="hours" type="number" step="0.5" min="0" max="24" placeholder="—" value="${entry.hours??''}"> ч</label></div>
        <div class="quality">${quality.map((q,i)=>`<button aria-label="Сон: ${q}" title="${q}" aria-pressed="${entry.quality===i+1}">${icon('star')}</button>`).join('')}<span></span></div>
      </section>
      <section class="sheet">
        <div class="row"><button id="backMonth" aria-label="Предыдущий месяц">${icon('left')}</button>
        <h2>${upper(label(date,{month:'long',year:'numeric'}))}</h2>
        <button id="forwardMonth" aria-label="Следующий месяц" ${month===today.getMonth()&&year===today.getFullYear()?'disabled':''}>${icon('right')}</button></div>
        <div class="calendar"></div>
        <button id="now">К сегодняшнему дню</button>
      </section>
      <section class="sheet"><h2>Мои записи</h2>
        <input id="findEntry" type="search" aria-label="Поиск по записям" placeholder="Поиск по тексту, эмоции, причине">
        <div id="results"></div>
      </section>
      <p class="hint">${desktop?'Дневник хранится в твоём профиле Windows.':'Превью · Записи исчезнут при обновлении страницы.'}</p>
    </div>`
  const calendar=()=>{
    $('.calendar').innerHTML=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>`<b>${d}</b>`).join('')+
      Array.from({length:days},(_,i)=>{
        const d=plusDays(first,i)
        const item=diary.get(diaryKey(d))
        const face=feelings[item?.emotions[0]]
        return `<button aria-label="${shortDate(d)}${face?', '+face[1]:item?', запись':''}" ${i?'':`style="grid-column:${(first.getDay()+6)%7+1}"`} ${d>today?'disabled':''} aria-pressed="${i+1===date.getDate()}">${face?`<span>${face[0]}</span>`:i+1}${item?`<small>${face?i+1:'•'}</small>`:''}</button>`
      }).join('')
    document.querySelectorAll('.calendar button').forEach((b,i)=>b.onclick=()=>selectDay(plusDays(first,i)))
  }
  const results=()=>{
    const query=$('#findEntry').value.trim().toLowerCase()
    const matches=[...diary.values()].sort((a,b)=>b.date-a.date).filter(e=>
      [e.note,e.thanks,...e.causes,...e.emotions.map(i=>feelings[i][1])].join(' ').toLowerCase().includes(query))
    $('#results').innerHTML=matches.map(e=>`<button><span>${feelings[e.emotions[0]]?.[0]??icon('smile')}</span><div><b>${shortDate(e.date)}</b><small>${escapeText(e.note.trim()||e.thanks?.trim()||e.causes.join(', ')||e.emotions.map(i=>feelings[i][1]).join(', ')||'Сон и энергия')}</small></div></button>`).join('')||'<p class="hint">Записей не найдено</p>'
    document.querySelectorAll('#results button').forEach((b,i)=>b.onclick=()=>selectDay(matches[i].date))
    $('#erase').hidden=!diary.has(id)
    $('#recorded').textContent=desktop?'Автосохранение включено':diary.has(id)?'✓ Сохранено в превью':'Изменения сохраняются в превью'
  }
  function update(){
    if(entry.note.trim()||entry.thanks?.trim()||entry.causes.length||entry.emotions.length||entry.energy||entry.quality||entry.hours!=null) diary.set(id,entry)
    else diary.delete(id)
    saveDiary()
    calendar()
    results()
  }
  function support(){
    const lines=['Вот это да! Расскажешь, что тебя так вдохновило?','Как приятно радоваться вместе с тобой!','Хочу запомнить эту минутку тепла.','Давай немного посидим в тишине.','Обычные дни тоже важны. Я рядом.','Можно сделать паузу. Я побуду рядом.','Мне жаль, что тебе грустно. Давай посидим вместе.','Если хочется, давай медленно выдохнем вместе.','Можно отойти на минутку и перевести дух.','Злиться можно. Я послушаю, если захочешь рассказать.','Я с тобой. Хочешь рассказать, что напугало?','Похоже, это задело тебя. Я готов слушать.']
    const index=entry.emotions.find(i=>i>=5)??entry.emotions[0]
    const hello={moti:'Мур-р…',fini:'Ушки на макушке!',ponchik:'Пых-пых…'}[active.id]
    $('#support').innerHTML=`${portrait(active,index==null||index>=5?'sleep':'happy')}<div><b>${active.name} ${icon('heart')}</b><p role="status">${index==null?hello+' Как прошёл день?':lines[index]}</p></div>`
  }
  function scores(){
    $('#score').textContent=entry.energy?`${entry.energy} / 10`:'— / 10'
    document.querySelectorAll('.scale button').forEach((b,i)=>{
      b.classList.toggle('lit',i<entry.energy)
      b.setAttribute('aria-pressed',String(i+1===entry.energy))
    })
    document.querySelectorAll('.quality button').forEach((b,i)=>{
      b.classList.toggle('lit',i<entry.quality)
      b.setAttribute('aria-pressed',String(i+1===entry.quality))
    })
    $('.quality span').textContent=quality[entry.quality-1]||'Качество сна'
  }
  for(const [selector,field] of [['.scale','energy'],['.quality','quality']]){
    document.querySelectorAll(selector+' button').forEach((b,i)=>b.onclick=()=>{
      entry[field]=entry[field]===i+1?null:i+1
      scores()
      update()
    })
  }
  $('#hours').oninput=e=>{
    if(!e.target.validity.valid)return
    entry.hours=e.target.value===''?null:e.target.valueAsNumber
    update()
  }
  $('#hours').onchange=e=>{
    if(!e.target.validity.valid){e.target.value=entry.hours??'';notify('Укажи от 0 до 24 часов с шагом в полчаса')}
  }
  $('#customCause').onclick=()=>{
    modal('Своя причина',`<form><label>Название<input id="reason" maxlength="32" required placeholder="Например, музыка"></label><button class="primary">Добавить</button></form>`)
    onSave(()=>{
      const name=$('#reason').value.trim()
      if(!name||reasons.some(r=>r.toLowerCase()===name.toLowerCase())){
        $('#error').textContent=name?'Такая причина уже есть':'Введи название'
        return
      }
      reasons.push(name)
      entry.causes.push(name)
      diary.set(id,entry)
      saveDiary()
      dialog.close()
      render()
    })
  }
  for(const b of document.querySelectorAll('.emotions button,.causes button[aria-pressed]')) b.onclick=()=>{
    const emotion=b.hasAttribute('data-emotion')
    const list=emotion?entry.emotions:entry.causes
    const val=emotion?Number(b.dataset.emotion):b.textContent
    if(list.includes(val)) list.splice(list.indexOf(val),1)
    else list.push(val)
    b.setAttribute('aria-pressed',String(list.includes(val)))
    if(emotion)support()
    update()
  }
  $('#thoughts').oninput=e=>{entry.note=e.target.value;update()}
  $('#thanks').oninput=e=>{entry.thanks=e.target.value;update()}
  $('#findEntry').oninput=results
  $('#backMonth').onclick=()=>selectDay(new Date(year,month-1,1,12))
  $('#forwardMonth').onclick=()=>selectDay(new Date(year,month+1,1,12))
  $('#now').onclick=()=>selectDay(today)
  $('#erase').onclick=()=>{
    modal('Удалить запись?',`<div class="stack"><p>Запись за ${shortDate(date)}, эмоции и причины будут удалены.</p><div class="actions"><button id="cancel">Отмена</button><button id="deleteEntry" class="primary">Удалить</button></div></div>`)
    $('#cancel').onclick=()=>dialog.close()
    $('#deleteEntry').onclick=()=>{diary.delete(id);saveDiary();dialog.close();render()}
  }
  support()
  scores()
  calendar()
  results()
}

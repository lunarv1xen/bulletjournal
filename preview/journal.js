const $ = selector => document.querySelector(selector)
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${name}"/></svg>`
document.querySelectorAll('button svg').forEach(svg => {
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
})
const escapeText = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const today = new Date()
today.setHours(12,0,0,0)
function plusDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate()+n)
  return d
}
const monday = date => plusDays(date, -(date.getDay()+6)%7)
function key(period, date) {
  const d = period === 'week' ? monday(date) : date
  return `${d.getFullYear()}-${d.getMonth()}-${period === 'month' ? 1 : d.getDate()}`
}
const label = (date, format) => date.toLocaleDateString(L.locale,format)
const shortDate = date => label(date,{day:'numeric', month:'long'})
const upper = s => s[0].toUpperCase()+s.slice(1)
const priorities = [L.journal1, L.journal2, L.journal3]
let tasks = desktop?.data.tasks ?? []
function seed(period, items) {
  if(desktop) return
  for (const [name,priority,done=false] of items) tasks.push({name,priority,done,period,date:key(period,today)})
}
seed('day',[
  [L.journal4,2],[L.journal5,1],[L.journal6,0],
  [L.journal7,1,true],[L.journal8,0,true],[L.journal9,2,true]
])
seed('week',[
  [L.journal10,2],[L.journal11,0],[L.journal12,1,true],[L.journal13,0,true]
])
seed('month',[
  [L.journal14,2],[L.journal15,1],[L.journal16,0],[L.journal17,2,true],[L.journal18,1,true]
])
const titles = {day:L.nav3,week:L.nav4,month:L.nav5,habit:L.nav6,pet:L.nav8}
titles.feelings=L.nav7
titles.medals=L.medalTitle
let page = !desktop && ['#habit','#pet','#feelings','#week','#medals'].includes(location.hash) ? location.hash.slice(1) : 'day'
const dates = {day:today, week:today, month:today, habit:today,feelings:today}
if(desktop){
  restoreDiary(desktop.entries)
  delete desktop.entries
}else seedDiary()
const list = (period,date) => tasks.filter(t => t.period===period && t.date===key(period,date))
const dialog = $('dialog')
$('#search-all').onclick=searchAll
window.onafterprint=()=>$('#printout').replaceChildren()
document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.key.toLowerCase()==='k'&&!dialog.open){e.preventDefault();searchAll()}
})
let stats
function send(cmd, fields={}){
  window.ipc.postMessage(JSON.stringify({cmd,...fields}))
}
function save(){
  if(!desktop) return previewMedals()
  const data = {tasks, habits:habits.map(h=>({...h,days:[...h.days]})), theme:background, track, pets:petData(),ratings:Object.fromEntries(weeklyRatings)}
  send('save',{data,today:key('day',today)})
}
function receiveStats(next,force=false){
  if(!force && stats?.balance===next.balance && stats.mood===next.mood) return
  stats = next
  const {balance,mood} = stats
  $('#wallet b').textContent = balance
  $('#wallet').setAttribute('aria-label',L.journalBalance.replace('{balance}',balance))
  renderPet(mood)
}
function media(name,file){
  return new Promise((resolve,reject)=>{
    const request = indexedDB.open('bullet-journal',1)
    request.onerror = ()=>reject(request.error)
    request.onupgradeneeded = ()=>request.result.createObjectStore('files')
    request.onsuccess = ()=>{
      const db = request.result
      const tx = db.transaction('files',file?'readwrite':'readonly')
      const store = tx.objectStore('files')
      const result = file ? store.put(file,name) : store.get(name)
      tx.oncomplete = ()=>resolve(result.result)
      tx.onabort = ()=>reject(tx.error)
      db.close()
    }
  })
}
function modal(title,html) {
  $('#modal-title').textContent = title
  $('#fields').innerHTML = html
  $('#error').textContent = ''
  if (!dialog.open) dialog.showModal()
}
function onSave(save){
  const form = $('form')
  const button = form.querySelector('.primary')
  button.type = 'button'
  button.onclick = () => {
    if(form.reportValidity()) save(form)
  }
  form.onkeydown = e => {
    if(e.key==='Enter' && e.target.tagName==='INPUT' && !e.isComposing){
      e.preventDefault()
      button.click()
    }
  }
}
$('#close-modal').onclick = () => dialog.close()
dialog.onclick = e => {
  if(!desktop?.recovering && e.target === dialog && !dialog.matches(':hover')) dialog.close()
}
let toastId
function notify(text) {
  clearTimeout(toastId)
  $('#toast').textContent = text
  toastId = setTimeout(()=> $('#toast').textContent = '',2300)
}
const priorityTag = p => `<span class="priority p${p}" title="${priorities[p]} ${L.journal21}">${icon('flag')}${priorities[p]}</span>`
const amount = n => `<span class="amount">+${n}${icon('coin')}</span>`
let weeklyRatings = new Map(Object.entries(desktop?.data.ratings??{}))
function renderWeeklyRating(){
  const week = key('week',dates.week)
  $('#content').insertAdjacentHTML('beforeend',`<section class="week-rating">
    <h3>${L.journal22}</h3>
    <div class="quality" role="group" aria-label="${L.journal22}">
      ${[1,2,3,4,5].map(n=>`<button aria-label="${n} ${L.journal23}" title="${n} ${L.journal23}">${icon('star')}</button>`).join('')}
      <span role="status"></span>
    </div>
  </section>`)
  const stars = document.querySelectorAll('.week-rating button')
  function display(){
    const score = weeklyRatings.get(week)
    stars.forEach((star,i)=>{
      star.classList.toggle('lit',i<score)
      star.setAttribute('aria-pressed',String(i+1===score))
    })
    $('.week-rating .quality span').textContent = score ? `${score} ${L.journal23}` : L.journal24
  }
  stars.forEach((star,i)=>star.onclick=()=>{
    if(weeklyRatings.get(week)===i+1) weeklyRatings.delete(week)
    else weeklyRatings.set(week,i+1)
    save()
    display()
  })
  display()
}
function renderList(items) {
  const count = completed(items)
  const heading = {day:L.journal25,week:L.journal26,month:L.journal27}[page]
  $('#content').innerHTML = `
    <div class="row head">
      <h2>${heading}<span class="count">${count} / ${items.length}</span></h2>
      <button class="primary" id="add" aria-label="${L.journal28}">${icon('plus')}${L.journal28}</button>
    </div>
    <div class="progress"><i style="width:${100*count/(items.length||1)}%"></i></div>
    ${items.map(t=>`<div class="task ${t.done?'done':''}">
      <button class="toggle" role="checkbox" aria-label="${escapeText(t.name)}" aria-checked="${t.done}">${t.done?icon('check'):''}</button>
      <button class="task-name" title="${L.journal29}">${escapeText(t.name)}</button>
      ${priorityTag(t.priority)}${amount(reward(t))}
      <button class="more" aria-label="${L.journal30} ${escapeText(t.name)}">${icon('more')}</button>
    </div>`).join('') || `<p class="empty">${L.journal31}</p>`}`
  if(page==='week') renderWeeklyRating()
  reorder(document.querySelectorAll('.task'),items)
  $('#add').onclick = () => taskForm()
  document.querySelectorAll('.task').forEach((row,i)=>{
    const task = items[i]
    row.querySelector('.toggle').onclick = e => {
      const before=stats.balance
      task.done = !task.done
      save()
      render()
      const paid=reward(task)-(stats.balance-before)
      notify(task.done && paid>0 ? L.debtPaid.replace('{paid}',paid).replace('{received}',stats.balance-before)
        :`${task.done ? '+' : '−'}${reward(task)} ${L.shop118}`)
      if (e.detail === 0) document.querySelectorAll('.toggle')[i].focus()
    }
    row.querySelector('.task-name').onclick = row.querySelector('.more').onclick = () => taskForm(task)
  })
}
function taskForm(task) {
  modal(task?L.journal29:L.journal32,`<form>
    <label>${L.feelings117}<input name="title" placeholder="${L.journal33}" maxlength="150" value="${escapeText(task?.name||'')}" required pattern=".*\\S.*"></label>
    <fieldset><legend>${L.journal34}</legend><div class="choices">${priorities.map((_,p)=>`
      <label><input type="radio" name="priority" value="${p}" ${task?.priority===p?'checked':''} required>${priorityTag(p)}</label>`).join('')}</div>
    </fieldset>
    <div class="note" id="worth"></div>
    ${!task&&page==='day'?`<label>${L.repeatTask}<select id="repeat">
      <option value="0">${L.once}</option><option value="1">${L.eachDay}</option><option value="7">${L.eachWeek}</option><option value="30">${L.eachMonth}</option></select></label>
      <label id="copies-label" hidden>${L.repeatCount}<input type="number" min="1" max="365" value="4" required><small>${L.repeatHint}</small></label>`:''}
    ${task&&!task.done&&page==='day'?`<button type="button" class="option" id="tomorrow">${L.tomorrow}</button>`:''}
    <div class="actions">${task?`<button type="button" class="danger">${L.feelings126}</button>`:''}<button class="primary">${task?L.journal35:L.journal28}</button></div>
  </form>`)
  const form = $('form')
  form.elements.title.focus()
  if($('#tomorrow'))$('#tomorrow').onclick=()=>{
    const next=plusDays(dates.day,1)
    task.date=key('day',next)
    dates.day=next
    save()
    dialog.close()
    render()
  }
  form.onchange = () => {
    if($('#repeat'))$('#copies-label input').disabled=$('#copies-label').hidden=$('#repeat').value==='0'
    const p = form.elements.priority.value
    $('#worth').innerHTML = p ? `${L.journal36} ${amount(rewards[page][p])}` : L.journal37
  }
  form.onchange()
  onSave(() => {
    const name = form.elements.title.value.trim()
    const priority = Number(form.elements.priority.value)
    if(task) Object.assign(task,{name,priority})
    else {
      const step=Number($('#repeat')?.value)
      const days=[dates[page]]
      if(step)days.push(...repeatDates(dates.day,step,$('#copies-label input').valueAsNumber))
      tasks.unshift(...days.map(d=>({name,priority,period:page,date:key(page,d),done:false})))
    }
    save()
    dialog.close()
    render()
  })
  if(task) $('.danger').onclick = () => {
    modal(L.journal38,`<div class="stack"><p>${escapeText(task.name)}${task.done?`<br>${L.journal39} ${reward(task)} ${L.journal40}`:''}</p><div class="actions"><button id="cancel">${L.feelings125}</button><button class="primary" id="remove">${L.feelings126}</button></div></div>`)
    $('#cancel').onclick = () => dialog.close()
    $('#remove').onclick = () => {
      removeItem(tasks,task)
      save()
      dialog.close()
      render()
    }
  }
}
function render() {
  document.querySelectorAll('nav button').forEach(b=>{
    if(b.dataset.page===page) b.setAttribute('aria-current','page')
    else b.removeAttribute('aria-current')
  })
  $('h1 span').textContent = titles[page]
  $('#timer').hidden = page!=='day'
  $('#timer').dataset.pet = active.id
  $('#content').classList.toggle('habit-view', page==='habit')
  $('#content').classList.toggle('diary',page==='feelings')
  $('#dates').hidden = page==='pet'||page==='medals'
  $('#content').classList.toggle('medal-view',page==='medals')
  $('#next').disabled=false
  const date = dates[page] || today
  const start = monday(date)
  $('#date').textContent = page==='day'||page==='feelings' ? upper(label(date,{weekday:'long',day:'numeric',month:'long',...(date.getFullYear()!==today.getFullYear()?{year:'numeric'}:{})}))
    : page==='month' ? upper(label(date,{month:'long',year:'numeric'}))
    : `${shortDate(start)} — ${shortDate(plusDays(start,6))}, ${plusDays(start,6).getFullYear()}`
  receiveStats({balance:coinsLeft(balance(tasks)+medalCoins()),mood:mood(list('day',today))},true)
  if(page==='medals')return renderMedals()
  if (page==='habit') renderHabits(start)
  else if(page==='feelings') renderDiary(date)
  else if (page!=='pet') renderList(list(page,date))
}
function renderPet(state) {
  const daily = list('day',today)
  const cat = portrait(active,state)
  const message = {happy:L.journal41,sad:L.journal42,sleep:L.journal43}[state]
  const status = {happy:L.journal44,sad:L.journal45,sleep:L.journal46}[state]
  $('#companion').innerHTML = `${cat}<strong>${active.name} ${icon('heart')}</strong>${message}`
  $('#companion').setAttribute('aria-label',`${active.name} ${status}${L.journal47}`)
  $('#content').classList.toggle('shop',page==='pet')
  if(page==='pet'){
    renderShop(state,status,daily)
    $('#today').onclick = () => {dates.day=today; go('day')}
  }
}
function go(next) {
  page = next
  render()
  window.scrollTo(0,0)
}
for(const b of document.querySelectorAll('[data-page]')){
  b.onclick = ()=>go(b.dataset.page)
  if (b.closest('nav')){
    b.title = titles[b.dataset.page]
    b.setAttribute('aria-label',b.title)
  }
}
function shift(n){
  if(page==='feelings')return selectDay(plusDays(dates.feelings,n))
  const d = dates[page]
  dates[page] = page==='month' ? new Date(d.getFullYear(), d.getMonth()+n,1,12) : plusDays(d,page==='day'?n:7*n)
  render()
}
$('#prev').onclick = ()=>shift(-1)
$('#next').onclick = ()=>shift(1)
$('#date').onclick = ()=>{dates[page]=today;render()}
$('#wallet').onclick = ()=>modal(L.nav13,`<div class="stack">
    <strong>${L.journal48} ${stats.balance} ${L.shop118}</strong>
    <table><thead><tr><th>${L.journal49}</th><th>${L.journal50}</th><th>${L.journal51}</th><th>${L.journal52}</th></tr></thead>
    <tbody>${priorities.map((p,i)=>`<tr><th>${p}</th><td>${rewards.day[i]}</td><td>${rewards.week[i]}</td><td>${rewards.month[i]}</td></tr>`).join('')}</tbody></table>
    <p>${L.medalIncome}: +${medalCoins()}</p><p>${L.journal53}</p></div>`)
const pictures = [L.journal54,L.journal55,L.journal56,L.journal57,L.journal58,L.journal59]
let habits = desktop ? desktop.data.habits.map(h=>({...h,days:new Set(h.days)})) : [L.journal60,L.journal61,L.journal62,L.feelings25,L.journal63,L.journal64].map((name,i)=>{
  const days = new Set()
  for(let n=-13;n<=0;n++){
    if((n+i*2)%5 && (n-i)%4) days.add(key('day',plusDays(today,n)))
  }
  return {name,days,picture:i}
})
function habitForm(habit){
  modal(habit?L.journal65:L.journal66,`<form>
    <label>${L.feelings117}<input name="habit" maxlength="60" required pattern=".*\\S.*" value="${escapeText(habit?.name || '')}" placeholder="${L.journal67}"></label>
    <fieldset><legend>${L.journal68}</legend><div class="picture-options">
      ${pictures.map((name,i)=>`<label class="art${i}" title="${name}">
        <input type="radio" name="picture" aria-label="${name}" value="${i}" ${i===(habit?.picture ?? 0)?'checked':''}>
        <span class="habit-art"></span></label>`).join('')}
    </div></fieldset>
    <div class="actions">${habit?`<button type="button" class="danger">${L.feelings126}</button>`:''}<button class="primary">${habit?L.journal35:L.journal69}</button></div>
  </form>`)
  $('form input').focus()
  onSave(form=>{
    const fields = {name:form.elements.habit.value.trim(),picture:Number(form.elements.picture.value)}
    if(habit) Object.assign(habit,fields)
    else habits.unshift({...fields,days:new Set()})
    save()
    dialog.close()
    $('#find-habit').value = ''
    render()
    $('.habit-card button')?.focus({preventScroll:true})
  })
  if(habit) $('.danger').onclick=()=>{
    modal(L.journal70,`<div class="stack"><p>«${escapeText(habit.name)}${L.journal71}</p>
      <div class="actions"><button id="cancel">${L.feelings125}</button><button class="primary" id="remove">${L.feelings126}</button></div></div>`)
    $('#cancel').onclick=()=>dialog.close()
    $('#remove').onclick=()=>{
      removeItem(habits,habit)
      save()
      dialog.close()
      render()
    }
  }
}
function renderHabits(start){
  const week = Array.from({length:7},(_,i)=>plusDays(start,i))
  const dates = week.map(d=>key('day',d))
  const todayKey = key('day',today)
  const query = $('#find-habit')?.value || ''
  $('#content').innerHTML = `
    <div class="row habit-tools">
      <label class="find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg>
        <input id="find-habit" type="search" aria-label="${L.journal72}" placeholder="${L.journal72}"></label>
      <button class="primary" id="add" aria-label="${L.journal69}">${icon('plus')}${L.journal69}</button>
    </div>
    <div class="habit-grid">${habits.map((h,row)=>`
      <article class="habit-card art${h.picture}" aria-labelledby="name-${row}">
        <div class="illustration"><span class="habit-art"></span></div>
        <div class="row"><h2 id="name-${row}"><button class="edit-habit" title="${L.journal65}">${escapeText(h.name)}</button></h2><span class="count" aria-live="polite"></span></div>
        <small class="streak"></small><div class="days">${week.map((d,i)=>`
          <button data-day="${i}" ${dates[i]===todayKey?'aria-current="date"':''}
            aria-label="${escapeText(h.name)}, ${shortDate(d)}" title="${shortDate(d)}">
            ${upper(label(d,{weekday:'short'}))}<span>${icon('check')}<b>${d.getDate()}</b></span>
          </button>`).join('')}</div>
      </article>`).join('')}</div>
    <p class="empty" role="status" hidden>${habits.length?L.journal73:L.journal74}</p>`
  const cards = [...document.querySelectorAll('.habit-card')]
  cards.forEach((card,row)=>{
    card.querySelector('.edit-habit').onclick=()=>habitForm(habits[row])
    const marked = habits[row].days
    const buttons = card.querySelectorAll('[data-day]')
    function update(){
      card.querySelector('.streak').textContent=`${L.streak}: ${streak(marked,today)}`
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(marked.has(dates[i]))))
      card.querySelector('.count').textContent = `${dates.filter(d=>marked.has(d)).length} / 7`
    }
    buttons.forEach((button,i)=>{
      button.onclick = ()=>{
        if(!marked.delete(dates[i])) marked.add(dates[i])
        save()
        update()
      }
    })
    update()
  })
  const search = $('#find-habit')
  search.value = query
  search.oninput = ()=>{
    const term = search.value.trim().toLowerCase()
    cards.forEach((card,i)=>card.hidden = !habits[i].name.toLowerCase().includes(term))
    $('.habit-view .empty').hidden = cards.some(card=>!card.hidden)
  }
  search.oninput()
  $('#add').onclick = ()=>habitForm()
}
const themes = [
  [L.journal75,'#f4f1fc','#ceb7f5'], [L.journal76,'#fceaf3','#f8bfd9'], [L.journal77,'#ffe7e6','#ffa29f'],
  [L.journal78,'#e4f3ff','#a5d6fc'], [L.journal79,'#f2e3fa','#d59ce8']
]
let background = 0
let picture
function applyTheme(index){
  background = index
  document.body.style.setProperty('--page',themes[index]?.[1]||themes[0][1])
  document.body.classList.toggle('wallpaper',index===-1)
  document.body.style.backgroundImage = index===-1 ? `url("${picture}")` : 'none'
}
function chooseTheme(index){
  applyTheme(index)
  save()
  dialog.close()
}
function themesModal(){
  modal(L.nav14,`<div class="stack"><strong>${L.journal80}</strong><div class="choices">${themes.map(([name,,color],i)=>`<button class="swatch" style="background:${color}" title="${name}" aria-label="${name}" aria-pressed="${background===i}">${background===i ? icon('check'):''}</button>`).join('')}</div>
    <button id="photo" class="file">${icon('plus')}${L.journal81}</button>
    <input type="file" id="image" hidden accept="image/png,image/jpeg,image/webp">
    ${picture?`<button class="option" id="reuse">${L.journal82}</button>`:''}
    <p>${L.journal83}</p></div>`)
  document.querySelectorAll('.swatch').forEach((b,i)=>b.onclick=()=>chooseTheme(i))
  if(picture) $('#reuse').onclick = ()=>chooseTheme(-1)
  $('#photo').onclick = ()=>$('#image').click()
  $('#image').onchange = async e=>{
    const file = e.target.files[0]
    if(!file) return
    const img = new Image()
    img.src = URL.createObjectURL(file)
    try {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error()
      await img.decode()
    } catch {
      URL.revokeObjectURL(img.src)
      $('#error').textContent = L.journal84
      return
    }
    if(desktop) {
      try { await media('picture',file) }
      catch {
        URL.revokeObjectURL(img.src)
        $('#error').textContent = L.journal85
        return
      }
    }
    if(picture) URL.revokeObjectURL(picture)
    picture = img.src
    chooseTheme(-1)
  }
}
$('#theme').onclick = themesModal
if(desktop){
  background = desktop.data.theme
  if(background>=0) applyTheme(background)
  media('picture').then(file=>{
    if(file && !picture) picture = URL.createObjectURL(file)
    if(background===-1 && picture) applyTheme(-1)
  }).catch(()=>notify(L.journal86))
  send('today',{today:key('day',today)})
  function checkDate(){
    const now = new Date()
    if(key('day',today)===key('day',now) || dialog.open) return
    today.setFullYear(now.getFullYear(),now.getMonth(),now.getDate())
    render()
    send('today',{today:key('day',today)})
  }
  setInterval(checkDate,30000)
  window.addEventListener('focus',checkDate)
  dialog.addEventListener('close',checkDate)
}
const pomodoro = Object.assign(new Pomodoro(), desktop?.timer)
if(!desktop)previewMedals(true)
render()

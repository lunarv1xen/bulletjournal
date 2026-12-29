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
const label = (date, format) => date.toLocaleDateString('ru-RU',format)
const shortDate = date => label(date,{day:'numeric', month:'long'})
const upper = s => s[0].toUpperCase()+s.slice(1)
const priorities = ['Низкий', 'Средний', 'Высокий']
const tasks = desktop?.data.tasks ?? []
function seed(period, items) {
  if(desktop) return
  for (const [name,priority,done=false] of items) tasks.push({name,priority,done,period,date:key(period,today)})
}
seed('day',[
  ['Подготовить презентацию',2],['Заняться английским',1],['Прочитать 20 страниц',0],
  ['Сделать утреннюю зарядку',1,true],['Составить список покупок',0,true],['Разобрать почту',2,true]
])
seed('week',[
  ['Закончить эскизы для портфолио',2],['Встретиться с друзьями',0],['Сходить на йогу',1,true],['Записаться к стоматологу',0,true]
])
seed('month',[
  ['Пройти курс по иллюстрации',2],['Спланировать поездку',1],['Дочитать книгу',0],['Обновить портфолио',2,true],['Составить бюджет',1,true]
])
const titles = {day:'Мой день',week:'Планы на неделю',month:'Планы на месяц',habit:'Трекер привычек',pet:'Тамагочи'}
titles.feelings='Трекер настроения'
let page = !desktop && ['#habit','#pet','#feelings','#week'].includes(location.hash) ? location.hash.slice(1) : 'day'
const dates = {day:today, week:today, month:today, habit:today,feelings:today}
if(desktop){
  restoreDiary(desktop.entries)
  delete desktop.entries
}else seedDiary()
const list = (period,date) => tasks.filter(t => t.period===period && t.date===key(period,date))
const dialog = $('dialog')
let stats
function send(cmd, fields={}){
  window.ipc.postMessage(JSON.stringify({cmd,...fields}))
}
function save(){
  if(!desktop) return
  const data = {tasks, habits:habits.map(h=>({...h,days:[...h.days]})), theme:background, track, pets:petData(),ratings:Object.fromEntries(weeklyRatings)}
  send('save',{data,today:key('day',today)})
}
function receiveStats(next,force=false){
  if(!force && stats?.balance===next.balance && stats.mood===next.mood) return
  stats = next
  const {balance,mood} = stats
  $('#wallet b').textContent = balance
  $('#wallet').setAttribute('aria-label',`Баланс: ${balance} монет. Правила наград`)
  renderPet(mood)
}
// Store only the media selected in the system file picker, in the local WebView profile.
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
// The embedded preview allows local edits but blocks form submissions.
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
  if(e.target === dialog && !dialog.matches(':hover')) dialog.close()
}
let toastId
function notify(text) {
  clearTimeout(toastId)
  $('#toast').textContent = text
  toastId = setTimeout(()=> $('#toast').textContent = '',2300)
}
const priorityTag = p => `<span class="priority p${p}" title="${priorities[p]} приоритет">${icon('flag')}${priorities[p]}</span>`
const amount = n => `<span class="amount">+${n}${icon('coin')}</span>`
const weeklyRatings = new Map(Object.entries(desktop?.data.ratings??{}))
function renderWeeklyRating(){
  const week = key('week',dates.week)
  $('#content').insertAdjacentHTML('beforeend',`<section class="week-rating">
    <h3>Продуктивность недели</h3>
    <div class="quality" role="group" aria-label="Продуктивность недели">
      ${[1,2,3,4,5].map(n=>`<button aria-label="${n} из 5" title="${n} из 5">${icon('star')}</button>`).join('')}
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
    $('.week-rating .quality span').textContent = score ? `${score} из 5` : 'Без оценки'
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
  const heading = {day:'Задачи на день',week:'Задачи на неделю',month:'Задачи на месяц'}[page]
  $('#content').innerHTML = `
    <div class="row head">
      <h2>${heading}<span class="count">${count} / ${items.length}</span></h2>
      <button class="primary" id="add" aria-label="Добавить задачу">${icon('plus')}Добавить задачу</button>
    </div>
    <div class="progress"><i style="width:${100*count/(items.length||1)}%"></i></div>
    ${items.map(t=>`<div class="task ${t.done?'done':''}">
      <button class="toggle" role="checkbox" aria-label="${escapeText(t.name)}" aria-checked="${t.done}">${t.done?icon('check'):''}</button>
      <button class="task-name" title="Изменить задачу">${escapeText(t.name)}</button>
      ${priorityTag(t.priority)}${amount(reward(t))}
      <button class="more" aria-label="Действия: ${escapeText(t.name)}">${icon('more')}</button>
    </div>`).join('') || '<p class="empty">Здесь пока нет задач</p>'}`
  if(page==='week') renderWeeklyRating()
  $('#add').onclick = () => taskForm()
  document.querySelectorAll('.task').forEach((row,i)=>{
    const task = items[i]
    row.querySelector('.toggle').onclick = e => {
      task.done = !task.done
      save()
      notify(`${task.done ? '+' : '−'}${reward(task)} монет`)
      render()
      if (e.detail === 0) document.querySelectorAll('.toggle')[i].focus()
    }
    row.querySelector('.task-name').onclick = row.querySelector('.more').onclick = () => taskForm(task)
  })
}
function taskForm(task) {
  modal(task?'Изменить задачу':'Новая задача',`<form>
    <label>Название<input name="title" placeholder="Что нужно сделать?" maxlength="150" value="${escapeText(task?.name||'')}" required pattern=".*\\S.*"></label>
    <fieldset><legend>Приоритет *</legend><div class="choices">${priorities.map((_,p)=>`
      <label><input type="radio" name="priority" value="${p}" ${task?.priority===p?'checked':''} required>${priorityTag(p)}</label>`).join('')}</div>
    </fieldset>
    <div class="note" id="worth"></div>
    <div class="actions">${task?'<button type="button" class="danger">Удалить</button>':''}<button class="primary">${task?'Сохранить':'Добавить задачу'}</button></div>
  </form>`)
  const form = $('form')
  form.elements.title.focus()
  form.onchange = () => {
    const p = form.elements.priority.value
    $('#worth').innerHTML = p ? `Награда за выполнение: ${amount(rewards[page][p])}` : 'Выберите приоритет для расчёта награды'
  }
  form.onchange()
  onSave(() => {
    const name = form.elements.title.value.trim()
    const priority = Number(form.elements.priority.value)
    if(task) Object.assign(task,{name,priority})
    else tasks.unshift({name,priority,period:page,date:key(page,dates[page]),done:false})
    save()
    dialog.close()
    render()
  })
  if(task) $('.danger').onclick = () => {
    modal('Удалить задачу?',`<div class="stack"><p>${escapeText(task.name)}${task.done?`<br>Баланс уменьшится на ${reward(task)} монет.`:''}</p><div class="actions"><button id="cancel">Отмена</button><button class="primary" id="remove">Удалить</button></div></div>`)
    $('#cancel').onclick = () => dialog.close()
    $('#remove').onclick = () => {
      tasks.splice(tasks.indexOf(task),1)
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
  $('#dates').hidden = page==='pet'
  $('#next').disabled=false
  const date = dates[page] || today
  const start = monday(date)
  $('#date').textContent = page==='day'||page==='feelings' ? upper(label(date,{weekday:'long',day:'numeric',month:'long',...(date.getFullYear()!==today.getFullYear()?{year:'numeric'}:{})}))
    : page==='month' ? upper(label(date,{month:'long',year:'numeric'}))
    : `${shortDate(start)} — ${shortDate(plusDays(start,6))}, ${plusDays(start,6).getFullYear()}`
  receiveStats({balance:coinsLeft(balance(tasks)),mood:mood(list('day',today))},true)
  if (page==='habit') renderHabits(start)
  else if(page==='feelings') renderDiary(date)
  else if (page!=='pet') renderList(list(page,date))
}
function renderPet(state) {
  const daily = list('day',today)
  const cat = portrait(active,state)
  const message = {happy:'У нас всё получается!',sad:'Давай начнём с малого',sleep:'Сегодня отдыхаем'}[state]
  const status = {happy:'радуется',sad:'грустит',sleep:'отдыхает'}[state]
  $('#companion').innerHTML = `${cat}<strong>${active.name} ${icon('heart')}</strong>${message}`
  $('#companion').setAttribute('aria-label',`${active.name} ${status}. Открыть Тамагочи`)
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
$('#wallet').onclick = ()=>modal('Баланс и награды',`<div class="stack">
    <strong>На счету: ${stats.balance} монет</strong>
    <table><thead><tr><th>Приоритет</th><th>День</th><th>Неделя</th><th>Месяц</th></tr></thead>
    <tbody>${priorities.map((p,i)=>`<tr><th>${p}</th><td>${rewards.day[i]}</td><td>${rewards.week[i]}</td><td>${rewards.month[i]}</td></tr>`).join('')}</tbody></table>
    <p>За выполненные задачи начисляются монеты. У всех питомцев общий баланс. Если отменить или удалить выполненную задачу, её награда вычтется. Подарки останутся, а недостающие монеты покроют следующие награды.</p></div>`)
const pictures = ['Гантели','Стакан воды','Книги','Кеды','Спящий Моти','Палитра']
const habits = desktop ? desktop.data.habits.map(h=>({...h,days:new Set(h.days)})) : ['Утренняя зарядка','Пить воду','Читать 20 минут','Прогулка','Лечь до 23:00','Рисовать'].map((name,i)=>{
  const days = new Set()
  for(let n=-13;n<=0;n++){
    if((n+i*2)%5 && (n-i)%4) days.add(key('day',plusDays(today,n)))
  }
  return {name,days,picture:i}
})
function habitForm(habit){
  modal(habit?'Изменить привычку':'Новая привычка',`<form>
    <label>Название<input name="habit" maxlength="60" required pattern=".*\\S.*" value="${escapeText(habit?.name || '')}" placeholder="Например, заниматься йогой"></label>
    <fieldset><legend>Рисунок и цвет карточки</legend><div class="picture-options">
      ${pictures.map((name,i)=>`<label class="art${i}" title="${name}">
        <input type="radio" name="picture" aria-label="${name}" value="${i}" ${i===(habit?.picture ?? 0)?'checked':''}>
        <span class="habit-art"></span></label>`).join('')}
    </div></fieldset>
    <div class="actions">${habit?'<button type="button" class="danger">Удалить</button>':''}<button class="primary">${habit?'Сохранить':'Добавить привычку'}</button></div>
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
    modal('Удалить привычку?',`<div class="stack"><p>«${escapeText(habit.name)}» и все её отметки будут удалены.</p>
      <div class="actions"><button id="cancel">Отмена</button><button class="primary" id="remove">Удалить</button></div></div>`)
    $('#cancel').onclick=()=>dialog.close()
    $('#remove').onclick=()=>{
      habits.splice(habits.indexOf(habit),1)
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
        <input id="find-habit" type="search" aria-label="Найти привычку" placeholder="Найти привычку"></label>
      <button class="primary" id="add" aria-label="Добавить привычку">${icon('plus')}Добавить привычку</button>
    </div>
    <div class="habit-grid">${habits.map((h,row)=>`
      <article class="habit-card art${h.picture}" aria-labelledby="name-${row}">
        <div class="illustration"><span class="habit-art"></span></div>
        <div class="row"><h2 id="name-${row}"><button class="edit-habit" title="Изменить привычку">${escapeText(h.name)}</button></h2><span class="count" aria-live="polite"></span></div>
        <div class="days">${week.map((d,i)=>`
          <button data-day="${i}" ${dates[i]===todayKey?'aria-current="date"':''}
            aria-label="${escapeText(h.name)}, ${shortDate(d)}" title="${shortDate(d)}">
            ${upper(label(d,{weekday:'short'}))}<span>${icon('check')}<b>${d.getDate()}</b></span>
          </button>`).join('')}</div>
      </article>`).join('')}</div>
    <p class="empty" role="status" hidden>${habits.length?'Такой привычки пока нет. Измените запрос или добавьте её.':'Добавьте первую привычку и выберите для неё рисунок.'}</p>`
  const cards = [...document.querySelectorAll('.habit-card')]
  cards.forEach((card,row)=>{
    card.querySelector('.edit-habit').onclick=()=>habitForm(habits[row])
    const marked = habits[row].days
    const buttons = card.querySelectorAll('[data-day]')
    function update(){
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
  ['Лаванда','#f4f1fc','#ceb7f5'], ['Розовый','#fceaf3','#f8bfd9'], ['Красный','#ffe7e6','#ffa29f'],
  ['Голубой','#e4f3ff','#a5d6fc'], ['Сирень','#f2e3fa','#d59ce8']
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
  modal('Оформление',`<div class="stack"><strong>Фон приложения</strong><div class="choices">${themes.map(([name,,color],i)=>`<button class="swatch" style="background:${color}" title="${name}" aria-label="${name}" aria-pressed="${background===i}">${background===i ? icon('check'):''}</button>`).join('')}</div>
    <button id="photo" class="file">${icon('plus')}Загрузить свой фон</button>
    <input type="file" id="image" hidden accept="image/png,image/jpeg,image/webp">
    ${picture?'<button class="option" id="reuse">Мой загруженный фон</button>':''}
    <p>PNG, JPG или WebP. Изображение остаётся на компьютере.</p></div>`)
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
      $('#error').textContent = 'Не удалось прочитать изображение. Выберите PNG, JPG или WebP.'
      return
    }
    if(desktop) {
      try { await media('picture',file) }
      catch {
        URL.revokeObjectURL(img.src)
        $('#error').textContent = 'Не удалось сохранить фон. Проверьте свободное место.'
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
  }).catch(()=>notify('Не удалось загрузить сохранённый фон'))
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
render()

function due(item,now,last,later){
  if(later?.time===item.time && now-later.at<=1800000)return item.enabled && now>=later.at
  const [hours,minutes]=item.time.split(':').map(Number)
  const late=(now.getHours()-hours)*60+now.getMinutes()-minutes
  const date=now.toDateString()
  return item.enabled && last!==date && last!==date+' '+item.time && late>=0 && late<=30
    && (!item.day || item.day===now.getDate())
    && (!item.days || item.days.includes(now.getDay()||7))
}

function needed(action,{tasks,next,rated,habits,entry}){
  switch(action){
    case 'plan': return !tasks.length
    case 'finish': return tasks.some(t=>!t.done)
    case 'habit': return habits.includes(false)
    case 'review': return rated ? !next.length && 'nextWeek' : next.length ? 'rateWeek' : 'review'
    case 'mood': {
      const written=!!(entry?.note?.trim()||entry?.thanks?.trim())
      return entry?.emotions?.length ? !written && 'writeNote' : written ? 'markMood' : 'mood'
    }
  }
}

if(typeof module!=='undefined') module.exports={due,needed}
else {
  const rules=[
    ['day','plan','dayPlan','08:00'],
    ['day','finish','dayFinish','18:00'],
    ['week','review','review','19:00',{days:[7]}],
    ['week','finish','weekFinish','17:00',{days:null}],
    ['month','plan','monthPlan','09:00',{day:1}],
    ['month','finish','monthFinish','18:00',{day:25}],
    ['habit','habit','habitReminder','20:00'],
    ['feelings','mood','mood','21:00']
  ]
  const weekdays=Array.from({length:7},(_,i)=>upper(label(new Date(2024,0,i+1),{weekday:'short'})))
  let schedule=JSON.parse(localStorage.getItem('reminders')||'{}')
  const sent=JSON.parse(localStorage.getItem('remindersSent')||'{}')
  const delayed=JSON.parse(localStorage.getItem('delayed')||'{}')
  const activeSchedule=()=>rules.some(([,,id])=>schedule[id]?.enabled)
  const option=(value,name,selected)=>`<option value="${value}" ${selected===value?'selected':''}>${name}</option>`
  function extraFields(id,item){
    if(item.day)return `<label>${L.monthDay}<select class="month-day">${Array.from({length:28},(_,i)=>option(i+1,i+1,item.day)).join('')}</select></label>`
    if(id==='review')return `<label>${L.weekDay}<select class="review-day">${weekdays.map((n,i)=>option(i+1,n,item.days[0])).join('')}</select></label>`
    if(id!=='weekFinish')return ''
    return `<label>${L.frequency}<select id="frequency">${[7,3,2].map(n=>option(n,n===7?L.daily:L.perWeek.replace('{n}',n),item.days?.length||7)).join('')}</select></label>
      <div id="weekdays">${weekdays.map((name,i)=>`<label><input type="checkbox" value="${i+1}" ${item.days?.includes(i+1)?'checked':''}><span>${name}</span></label>`).join('')}</div>`
  }
  function row([,,id,time,defaults]){
    const item={time,...defaults,...schedule[id]}
    return `<div class="reminder" id="r-${id}">
      <label><input type="checkbox" class="enabled" ${item.enabled?'checked':''}>${L[id]}</label>
      <fieldset><input type="time" aria-label="${L[id]}" required value="${escapeText(item.time)}">${extraFields(id,item)}</fieldset>
    </div>`
  }
  window.reminderSettings=()=>{
    const sections=[...new Set(rules.map(([section])=>section))]
    modal(L.reminders,`<form id="reminders">
      <label class="option"><input type="checkbox" id="enable-all">${L.allReminders}</label>
      <label id="common-clock">${L.commonTime}<input type="time" id="common-time"></label>
      <label class="option"><input type="checkbox" id="reminder-sound" ${schedule.silent?'':'checked'}>${L.reminderSound}</label>
      <p>${L.localClock} · ${Intl.DateTimeFormat().resolvedOptions().timeZone}<br>${desktop?L.trayHint:L.previewHint}</p>
      ${sections.map(section=>`<fieldset class="reminder-group"><legend>${titles[section]}</legend>${rules.filter(r=>r[0]===section).map(row).join('')}</fieldset>`).join('')}
      <div class="reminder-save"><span role="alert"></span><button class="primary">${L.journal35}</button></div>
    </form>`)
    const form=$('#reminders'),all=$('#enable-all'),freq=$('#frequency')
    const toggles=[...form.querySelectorAll('.enabled')]
    const selected=()=>[...form.querySelectorAll('#weekdays input:checked')].map(el=>Number(el.value))
    function sync(){
      all.checked=toggles.every(t=>t.checked)
      all.indeterminate=!all.checked && toggles.some(t=>t.checked)
      $('#common-clock').hidden=!all.checked
      for(const t of toggles)t.closest('.reminder').querySelector('fieldset').disabled=!t.checked
      $('#weekdays').hidden=freq.value==='7'
      const invalid=!freq.matches(':disabled') && freq.value!=='7' && selected().length!==Number(freq.value)
      $('.reminder-save span').textContent=invalid?L.pickDays.replace('{n}',freq.value):''
      $('.reminder-save button').disabled=invalid
    }
    all.onchange=()=>toggles.forEach(t=>t.checked=all.checked)
    $('#common-time').onchange=e=>{
      if(e.target.value)for(const input of form.querySelectorAll('.reminder input[type=time]'))input.value=e.target.value
    }
    form.oninput=e=>{
      if(e.target.matches('.reminder input[type=time]'))$('#common-time').value=''
    }
    form.onchange=sync
    sync()
    onSave(()=>{
      const next={silent:!$('#reminder-sound').checked}
      for(const [,,id,time] of rules){
        const el=$('#r-'+id)
        const item=next[id]={enabled:el.querySelector('.enabled').checked,time:el.querySelector('[type=time]').value||time}
        if(el.querySelector('.month-day')) item.day=Number(el.querySelector('.month-day').value)
        if(id==='review')item.days=[Number($('.review-day').value)]
        if(id==='weekFinish')item.days=freq.value==='7'||selected().length!==Number(freq.value)?null:selected()
      }
      if(desktop && locked && next.mood.enabled && !schedule.mood?.enabled){
        $('.reminder-save span').textContent=L.unlockHint
        return
      }
      for(const id of Object.keys(next)){
        if(sent[id]===new Date().toDateString() && schedule[id]?.time)sent[id]+=' '+schedule[id].time
      }
      try{
        localStorage.setItem('remindersSent',JSON.stringify(sent))
        localStorage.setItem('reminders',JSON.stringify(next))
      }catch{ $('.reminder-save span').textContent=L.invalid;return }
      schedule=next
      for(const id of Object.keys(delayed))if(!next[id]?.enabled||next[id].time!==delayed[id].time)delete delayed[id]
      localStorage.setItem('delayed',JSON.stringify(delayed))
      dialog.close()
      if(desktop)send('background',{enabled:activeSchedule(),changed:true,mood:next.mood.enabled})
      checkReminders()
    })
  }
  let batch=0,pending
  window.reminderResult=(id,accepted,mood=true)=>{
    if(!pending || id!==batch)return
    const {stamps,messages}=pending
    pending=null
    if(!accepted)return
    if(!mood)delete stamps.mood
    Object.assign(sent,stamps)
    if(messages.length)notify(messages.join(' · '))
    for(const key of Object.keys(stamps))delete delayed[key]
    if(typeof document!=='undefined'&&Object.keys(stamps).length){
      const box=$('#snooze')
      box.hidden=false
      box.textContent=Object.keys(stamps).map(key=>L[key]).join(' · ')+' — '+L.snooze+' '
      for(const n of [5,10,30,0]){
        const button=document.createElement('button')
        button.textContent=n?`${n} ${L.minutesShort}`:'×'
        if(!n)button.setAttribute('aria-label',L.nav19)
        button.onclick=()=>{
          box.hidden=true
          if(!n)return
          for(const [key,stamp] of Object.entries(stamps))delayed[key]={time:stamp.slice(-5),at:Date.now()+60000*n}
          try{localStorage.setItem('delayed',JSON.stringify(delayed))}catch{notify(L.changes)}
        }
        box.append(button)
      }
    }
    try{localStorage.setItem('remindersSent',JSON.stringify(sent));localStorage.setItem('delayed',JSON.stringify(delayed))}
    catch{notify(L.changes)}
  }
  function checkReminders(){
    if(pending && Date.now()-pending.start<30000)return
    const now=new Date(),date=key('day',now),messages=[],stamps={}
    let locked_date=null
    for(const [section,action,id] of rules){
      if(!schedule[id] || !due(schedule[id],now,sent[id],delayed[id]))continue
      const result=needed(action,{
        tasks:list(section,now),next:list('week',plusDays(now,7)),
        rated:weeklyRatings.has(key('week',now)),
        habits:habits.map(h=>h.days.has(date)),entry:diary.get(date)
      })
      if(!result)continue
      stamps[id]=now.toDateString()+' '+schedule[id].time
      if(action==='mood' && locked && desktop){
        locked_date=date
      }else messages.push(L[result===true?id:result])
    }
    if(!messages.length&&!locked_date)return
    pending={stamps,messages,start:Date.now()}
    batch++
    if(desktop)send('remind',{batch,messages,locked_date,silent:!!schedule.silent})
    else window.reminderResult(batch,true)
  }
  window.checkReminders=checkReminders
  window.resumeReminders=()=>send('background',{enabled:activeSchedule(),changed:false,mood:!!schedule.mood?.enabled})
  if(desktop){if(!desktop.recovering)window.resumeReminders()}
  else setInterval(checkReminders,15000)
  if(!desktop?.recovering)checkReminders()
}

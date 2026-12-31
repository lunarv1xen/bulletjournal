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
const feelings=[L.feelings1,L.feelings2,L.feelings3,L.feelings4,L.feelings5,L.feelings6,L.feelings7,L.feelings8,L.feelings9,L.feelings10,L.feelings11,L.feelings12].map((name,i)=>[flatFace(i),name])
const quality=[L.feelings13,L.feelings14,L.feelings15,L.feelings16,L.feelings17]
let period=0,locked=false
const pinMatches=(()=>{
  let pin=''
  return (value,set=false)=>{if(set)pin=value;return value===pin}
})()
const reasonNames=new Map(Array.from({length:12},(_,i)=>{
  const key=`feelings${18+i}`
  return [base[key],L[key]]
}))
const reasonName=id=>reasonNames.get(id)??id
const reasons=[...reasonNames.keys()]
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
let revision=0,saveStatus='',editedDay
function diaryStatus(id){
  if(saveStatus===L.diarySaved && id!==editedDay)return L.feelings96
  return saveStatus||L.feelings96
}
function diarySaved(edit,ok){
  if(edit!==revision)return
  saveStatus=ok==null?L.diarySaving:ok?L.diarySaved:L.diaryFailed
  const status=$('#recorded')
  if(status)status.textContent=diaryStatus(status.dataset.day)
}
function saveDiary(id){
  if(!desktop)previewMedals()
  if(!desktop || locked)return
  editedDay=id
  diarySaved(++revision)
  send('diary',{revision,id,entry:diary.get(id)??null,reasons:reasons.slice(presetCount)})
}
function receiveDiary(data){
  if(data===null)$('#medal-notice')?.remove()
  offerUndo()
  $('#printout').replaceChildren()
  saveStatus=''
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
    [1,3,base.feelings25,base.feelings28,L.feelings30],
    [5,7,base.feelings18,base.feelings27,L.feelings31],
    [2,1,base.feelings19,base.feelings23,L.feelings32],
    [0,1,base.feelings21,base.feelings24,L.feelings33],
    [3,2,base.feelings20,base.feelings28,L.feelings34]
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
  modal(setup?L.feelings35:L.feelings36,`<form>
    <p>${desktop?(setup?L.feelings37:L.feelings38):L.feelings39}</p>
    <label>${setup?L.feelings40:L.feelings41}<input id="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" required maxlength="4" autocomplete="off" placeholder="${L.feelings42}"></label>
    ${setup?`<label>${L.feelings43}<input id="confirmPin" type="password" inputmode="numeric" maxlength="4" required autocomplete="off"></label>`:''}
    <button class="primary">${setup?L.feelings35:L.feelings44}</button></form>`)
  $('#pin').focus()
  onSave(()=>{
    const code=$('#pin').value
    if(setup?code!==$('#confirmPin').value:!desktop&&!pinMatches(code)){
      $('#error').textContent=setup?L.feelings45:L.feelings46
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
    return values.length?(values.reduce((a,b)=>a+b)/values.length).toLocaleString(L.locale,{maximumFractionDigits:1}):'—'
  }
  const grouped=new Map()
  for(const t of tasks)if(t.period==='day'){
    if(!grouped.has(t.date))grouped.set(t.date,[])
    grouped.get(t.date).push(t)
  }
  const ranked=feelings.map(([face,name],i)=>{
    const related=entries.filter(e=>e.emotions.includes(i))
    const counts=new Map()
    for(const e of related)for(const r of e.causes)counts.set(r,(counts.get(r)||0)+1)
    const tags=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([r,n])=>`${escapeText(reasonName(r))} · ${n}`).join('　')
    const sleep=related.map(e=>e.hours).filter(Number.isFinite)
    const plans=related.flatMap(e=>grouped.get(diaryKey(e.date))||[])
    const info=[sleep.length?`${(sleep.reduce((a,b)=>a+b)/sleep.length).toLocaleString(L.locale,{maximumFractionDigits:1})}${L.feelings50}`:'—',`${completed(plans)}/${plans.length}`].join(' · ')
    return {face,name,tags,info,n:related.length}
  }).filter(r=>r.n).sort((a,b)=>b.n-a.n)
  $('#diaryBody').innerHTML=`<section class="sheet overview">
    <div class="row"><h2>${shortDate(days[0])} — ${shortDate(today)}</h2>
      <div class="range">${[7,30].map(n=>`<button aria-pressed="${period===n}">${n} ${L.feelings47}</button>`).join('')}</div>
    </div>
    <div class="metrics">${[[L.feelings48,entries.length+' / '+period],[L.feelings49,average('energy')+' / 10'],[L.feelings27,average('hours')+L.feelings50],[L.feelings51,average('quality')+' / 5']].map(([label,v])=>`<div>${label}<strong>${v}</strong></div>`).join('')}</div>
    <h3>${L.feelings52}</h3>
    <div class="timeline">${days.map(d=>{
      const e=diary.get(diaryKey(d))
      const face=feelings[e?.emotions[0]]
      const description=`${shortDate(d)} · ${face?.[1]||L.feelings53} ${L.feelings54} ${e?.energy??'—'}`
      return `<button aria-label="${description}" title="${description}">${face?.[0]??'<span>—</span>'}<i style="height:${(e?.energy||0)*6}px"></i>${d.getDate()}</button>`
    }).join('')}</div>
    <p class="hint">${L.feelings55}</p>
    <h3>${L.feelings56}</h3>
    ${ranked.map(r=>`<div class="trend">${r.face}<strong>${r.name}</strong><progress value="${r.n}" max="${entries.length}"></progress><b>${r.n}</b><span>${r.tags||L.feelings57}</span></div>`).join('')||`<p class="hint">${L.feelings58}</p>`}
    <p class="hint">${L.feelings59}</p>
    <h3>${L.insights}</h3>
    ${ranked.map(r=>`<p>${r.name} · ${r.info}</p>`).join('')}
    <h3>${L.totals}</h3>
    ${[monday(today),new Date(today.getFullYear(),today.getMonth(),1,12)].map((start,i)=>{
      const ids=new Set()
      for(let d=start;d<=today;d=plusDays(d,1))ids.add(diaryKey(d))
      const plans=tasks.filter(t=>ids.has(t.date)&&(t.period==='day'||t.period===(i?'month':'week')))
      return `<p><b>${shortDate(start)} — ${shortDate(today)}</b><br>${L.doneTotal}: ${completed(plans)}/${plans.length} · ${L.habitTotal}: ${habits.reduce((n,h)=>n+[...ids].filter(k=>h.days.has(k)).length,0)} · ${L.diaryTotal}: ${[...ids].filter(k=>diary.has(k)).length}</p>`
    }).join('')}
    <button id="open-medals" class="option">${L.awards}: ${medalGoals[0].map((n,i)=>`${medalRanks[0]>i?'✓':'○'} ${n}`).join(' · ')} ${icon('right')}</button>
  </section>`
  $('#open-medals').onclick=()=>go('medals')
  document.querySelectorAll('.range button').forEach((b,i)=>b.onclick=()=>{period=i?30:7;showSummary()})
  document.querySelectorAll('.timeline button').forEach((b,i)=>b.onclick=()=>selectDay(days[i]))
}
function renderDiary(date){
  $('#dates').hidden=locked||!!period
  if(locked){
    $('#content').innerHTML=`<section class="sheet sealed">${icon('padlock')}<h2>${L.feelings60}</h2><p>${L.feelings61}</p><button id="unlock" class="primary">${L.feelings62}</button></section>`
    $('#unlock').onclick=pinForm
    return
  }
  const toolbar=`<div class="diary-tools"><div><button id="writeDay" aria-pressed="${!period}">${L.feelings63}</button><button id="summary" aria-pressed="${!!period}">${icon('bars')} ${L.feelings64}</button></div><button id="lock">${icon('padlock')} ${L.feelings35}</button></div>`
  $('#content').innerHTML=toolbar+'<div id="diaryBody"></div>'
  $('.diary-tools').insertAdjacentHTML('beforeend',`<button id="year">${L.year}</button><button id="pdf">${L.pdf}</button>`)
  $('#year').onclick=()=>yearly()
  $('#pdf').onclick=printDiary
  $('#writeDay').onclick=()=>{period=0;render()}
  $('#summary').onclick=()=>{period=7;render()}
  $('#lock').onclick=()=>{
    if(desktop)return pinEnabled?send('lock',{entries:diaryData()}):pinForm()
    if(pinMatches('')) pinForm()
    else {locked=true;render()}
  }
  if(period)return showSummary()
  const id=diaryKey(date)
  const entry=diary.get(id)??{date:new Date(date),emotions:[],causes:[],note:''}
  const month=date.getMonth(),year=date.getFullYear()
  const first=new Date(year,month,1,12)
  const days=new Date(year,month+1,0).getDate()
  $('#next').disabled=date>=today
  $('#diaryBody').innerHTML=`
    <section class="sheet">
      <h2>${L.feelings65}</h2>
      <p class="hint">${L.feelings66}</p>
      <div class="emotions">${feelings.map(([face,name],i)=>`<button data-emotion="${i}" aria-pressed="${entry.emotions.includes(i)}"><span aria-hidden="true">${face}</span>${name}</button>`).join('')}</div>
      <h3>${L.feelings67}</h3>
      <div class="causes">${reasons.map((r,i)=>`<button data-reason="${i}" aria-pressed="${entry.causes.includes(r)}">${escapeText(reasonName(r))}</button>`).join('')}<button id="customCause">${L.feelings68}</button></div>
      <h3><label for="thoughts">${L.feelings69}</label></h3>
      <textarea id="thoughts" rows="4" placeholder="${L.feelings70}">${escapeText(entry.note)}</textarea>
      <h3><label for="thanks">${L.feelings71}</label></h3>
      <textarea id="thanks" rows="2" placeholder="${L.feelings72}">${escapeText(entry.thanks||'')}</textarea>
      <div class="row"><small id="recorded" data-day="${id}" role="status"></small><button id="erase" class="danger">${L.feelings73}</button></div>
    </section>
    <div class="diary-side">
      <div id="support"></div>
      <section class="sheet wellbeing">
        <div class="row"><h2>${L.feelings49}</h2><b id="score"></b></div>
        <div class="scale">${Array.from({length:10},(_,i)=>`<button aria-label="${L.feelings74} ${i+1} ${L.feelings75}" aria-pressed="${entry.energy===i+1}">${i+1}</button>`).join('')}</div>
        <div class="row"><h2><label for="hours">${L.feelings27}</label></h2><label><input id="hours" type="number" step="0.5" min="0" max="24" placeholder="—" value="${entry.hours??''}"> ${L.feelings76}</label></div>
        <div class="quality">${quality.map((q,i)=>`<button aria-label="${L.feelings77} ${q}" title="${q}" aria-pressed="${entry.quality===i+1}">${icon('star')}</button>`).join('')}<span></span></div>
      </section>
      <section class="sheet">
        <div class="row"><button id="backMonth" aria-label="${L.feelings78}">${icon('left')}</button>
        <h2>${upper(label(date,{month:'long',year:'numeric'}))}</h2>
        <button id="forwardMonth" aria-label="${L.feelings79}" ${month===today.getMonth()&&year===today.getFullYear()?'disabled':''}>${icon('right')}</button></div>
        <div class="calendar"></div>
        <button id="now">${L.feelings80}</button>
      </section>
      <section class="sheet"><h2>${L.feelings81}</h2>
        <input id="findEntry" type="search" aria-label="${L.feelings82}" placeholder="${L.feelings83}">
        <div id="results"></div>
      </section>
      <p class="hint">${desktop?L.feelings84:L.feelings85}</p>
    </div>`
  const calendar=()=>{
    $('.calendar').innerHTML=[L.feelings86,L.feelings87,L.feelings88,L.feelings89,L.feelings90,L.feelings91,L.feelings92].map(d=>`<b>${d}</b>`).join('')+
      Array.from({length:days},(_,i)=>{
        const d=plusDays(first,i)
        const item=diary.get(diaryKey(d))
        const face=feelings[item?.emotions[0]]
        return `<button aria-label="${shortDate(d)}${face?', '+face[1]:item?L.feelings93:''}" ${i?'':`style="grid-column:${(first.getDay()+6)%7+1}"`} ${d>today?'disabled':''} aria-pressed="${i+1===date.getDate()}">${face?`<span>${face[0]}</span>`:i+1}${item?`<small>${face?i+1:'•'}</small>`:''}</button>`
      }).join('')
    document.querySelectorAll('.calendar button').forEach((b,i)=>b.onclick=()=>selectDay(plusDays(first,i)))
  }
  let limit=30,refresh,ordered
  const results=()=>{
    clearTimeout(refresh)
    const query=$('#findEntry').value.trim().toLowerCase()
    ordered??=[...diary.values()].sort((a,b)=>b.date-a.date)
    const matches=query?ordered.filter(e=>entryText(e).toLowerCase().includes(query)):ordered
    const scroll=$('#results').scrollTop
    const stamp=d=>d.getFullYear()===today.getFullYear()?shortDate(d):label(d,{day:'numeric',month:'long',year:'numeric'})
    $('#results').innerHTML=matches.slice(0,limit).map(e=>`<button><span>${feelings[e.emotions[0]]?.[0]??icon('smile')}</span><div><b>${stamp(e.date)}</b><small>${escapeText(e.note.trim()||e.thanks?.trim()||e.causes.map(reasonName).join(', ')||e.emotions.map(i=>feelings[i][1]).join(', ')||L.feelings94)}</small></div></button>`).join('')||`<p class="hint">${L.feelings95}</p>`
    document.querySelectorAll('#results button').forEach((b,i)=>b.onclick=()=>selectDay(matches[i].date))
    if(matches.length>limit){
      $('#results').insertAdjacentHTML('beforeend',`<button id="moreEntries">${L.moreEntries}</button>`)
      $('#moreEntries').onclick=()=>{limit+=30;results()}
    }
    $('#results').scrollTop=scroll
    $('#erase').hidden=!diary.has(id)
    $('#recorded').textContent=desktop?diaryStatus(id):diary.has(id)?L.feelings97:L.feelings98
  }
  const search=$('#findEntry')
  function update(typing=false){
    const existed=diary.has(id)
    if(entry.note.trim()||entry.thanks?.trim()||entry.causes.length||entry.emotions.length||entry.energy||entry.quality||entry.hours!=null) diary.set(id,entry)
    else diary.delete(id)
    if(existed!==diary.has(id))ordered=null
    saveDiary(id)
    if(typing && existed===diary.has(id)){
      clearTimeout(refresh)
      refresh=setTimeout(()=>{if(search.isConnected)results()},250)
      return
    }
    calendar()
    results()
  }
  function support(){
    const lines=[L.feelings99,L.feelings100,L.feelings101,L.feelings102,L.feelings103,L.feelings104,L.feelings105,L.feelings106,L.feelings107,L.feelings108,L.feelings109,L.feelings110]
    const index=entry.emotions.find(i=>i>=5)??entry.emotions[0]
    const hello=stories[active.id].support??{moti:L.feelings111,fini:L.feelings112,ponchik:L.feelings113}[active.id]
    $('#support').innerHTML=`${portrait(active,index==null||index>=5?'sleep':'happy')}<div><b>${active.name} ${icon('heart')}</b><p role="status">${index==null?hello+L.feelings114:lines[index]}</p></div>`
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
    $('.quality span').textContent=quality[entry.quality-1]||L.feelings51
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
    if(!e.target.validity.valid){e.target.value=entry.hours??'';notify(L.feelings115)}
  }
  $('#customCause').onclick=()=>{
    modal(L.feelings116,`<form><label>${L.feelings117}<input id="reason" maxlength="32" required placeholder="${L.feelings118}"></label><button class="primary">${L.feelings119}</button></form>`)
    onSave(()=>{
      const name=$('#reason').value.trim()
      if(!name||reasons.some(r=>[r,reasonName(r)].some(v=>v.toLowerCase()===name.toLowerCase()))){
        $('#error').textContent=name?L.feelings120:L.feelings121
        return
      }
      reasons.push(name)
      entry.causes.push(name)
      diary.set(id,entry)
      saveDiary(id)
      dialog.close()
      render()
    })
  }
  for(const b of document.querySelectorAll('.emotions button,.causes button[aria-pressed]')) b.onclick=()=>{
    const emotion=b.hasAttribute('data-emotion')
    const list=emotion?entry.emotions:entry.causes
    const val=emotion?Number(b.dataset.emotion):reasons[b.dataset.reason]
    if(list.includes(val)) list.splice(list.indexOf(val),1)
    else list.push(val)
    b.setAttribute('aria-pressed',String(list.includes(val)))
    if(emotion)support()
    update()
  }
  $('#thoughts').oninput=e=>{entry.note=e.target.value;update(true)}
  $('#thanks').oninput=e=>{entry.thanks=e.target.value;update(true)}
  search.oninput=()=>{limit=30;$('#results').scrollTop=0;results()}
  $('#backMonth').onclick=()=>selectDay(new Date(year,month-1,1,12))
  $('#forwardMonth').onclick=()=>selectDay(new Date(year,month+1,1,12))
  $('#now').onclick=()=>selectDay(today)
  $('#erase').onclick=()=>{
    modal(L.feelings122,`<div class="stack"><p>${L.feelingsDelete.replace('{date}',shortDate(date))}</p><div class="actions"><button id="cancel">${L.feelings125}</button><button id="deleteEntry" class="primary">${L.feelings126}</button></div></div>`)
    $('#cancel').onclick=()=>dialog.close()
    $('#deleteEntry').onclick=()=>{
      const old=diary.get(id)
      diary.delete(id)
      offerUndo(()=>{if(!diary.has(id)){diary.set(id,old);saveDiary(id)}})
      saveDiary(id);dialog.close();render()
    }
  }
  support()
  scores()
  calendar()
  results()
}

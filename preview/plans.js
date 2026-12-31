function repeatDates(start,step,count){
  return Array.from({length:count},(_,i)=>{
    const y=start.getFullYear(),m=start.getMonth(),d=start.getDate()
    return step===30?new Date(y,m+i+1,Math.min(d,new Date(y,m+i+2,0).getDate()),12):new Date(y,m,d+step*(i+1),12)
  })
}
function streak(days,now){
  const d=new Date(now)
  const marked=()=>days.has(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`)
  if(!marked())d.setDate(d.getDate()-1)
  let n=0
  while(marked()){n++;d.setDate(d.getDate()-1)}
  return n
}
if(typeof module!=='undefined')module.exports={repeatDates,streak}

let undoTimer
function offerUndo(action){
  clearTimeout(undoTimer)
  const button=$('#undo')
  button.hidden=!action
  button.onclick=action?()=>{offerUndo();action();render()}:null
  if(action)undoTimer=setTimeout(()=>offerUndo(),15000)
}
function removeItem(list,item){
  const i=list.indexOf(item)
  list.splice(i,1)
  offerUndo(()=>{list.splice(i,0,item);save()})
}
function reorder(rows,items){
  let from
  function move(i,j){
    if(!items[i]||!items[j]||i===j)return
    const pos=tasks.indexOf(items[j])
    tasks.splice(tasks.indexOf(items[i]),1)
    tasks.splice(pos,0,items[i])
    save()
    render()
    document.querySelectorAll('.task-name')[j].focus()
  }
  rows.forEach((row,i)=>{
    row.draggable=true
    row.title=L.moveTask
    row.ondragstart=e=>{from=i;e.dataTransfer.setData('text/plain',String(i))}
    row.ondragend=()=>from=undefined
    row.ondragover=e=>e.preventDefault()
    row.ondrop=e=>{e.preventDefault();move(from,i)}
    row.onkeydown=e=>{
      if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault()
        move(i,i+(e.key==='ArrowUp'?-1:1))
      }
    }
  })
}
function searchAll(){
  modal(L.searchAll,`<div class="stack"><label>${L.searchHint}<input type="search" id="query"></label>
    ${locked?`<p>${L.searchLocked}</p>`:''}<div id="hits" class="stack"></div></div>`)
  const input=$('#query')
  input.focus()
  input.oninput=()=>{
    const q=input.value.trim().toLowerCase(),hits=$('#hits')
    hits.replaceChildren()
    if(!q)return
    function add(section,text,d,open){
      if(!text.toLowerCase().includes(q))return
      const b=document.createElement('button')
      b.className='option'
      b.textContent=[titles[section],d?.toLocaleDateString(L.locale),text.slice(0,100)].filter(Boolean).join(' · ')
      b.onclick=()=>{dialog.close();if(d)dates[section]=d;go(section);open?.()}
      hits.append(b)
    }
    for(const t of tasks)add(t.period,t.name,new Date(...t.date.split('-').map(Number),12),()=>taskForm(t))
    for(const h of habits)add('habit',h.name,null,()=>habitForm(h))
    if(!locked)for(const e of diary.values())add('feelings',entryText(e),e.date,()=>selectDay(e.date))
    if(!hits.childElementCount)hits.textContent=L.feelings95
  }
}
function entryText(e){
  return [e.note,e.thanks,...e.causes.map(reasonName),...e.emotions.map(i=>feelings[i][1])].join(' ').trim()
}
function yearly(year=today.getFullYear()){
  modal(L.year,`<div class="row"><button id="lastYear">← ${year-1}</button><strong>${year}</strong>
    <button id="nextYear" ${year>=today.getFullYear()?'disabled':''}>${year+1} →</button></div><div id="months"></div>`)
  $('#lastYear').onclick=()=>yearly(year-1)
  $('#nextYear').onclick=()=>yearly(year+1)
  for(let m=0;m<12;m++){
    const month=document.createElement('div')
    month.className='month'
    month.innerHTML=`<strong>${upper(label(new Date(year,m,1),{month:'long'}))}</strong>`
    for(let i=1;i<=new Date(year,m+1,0).getDate();i++){
      const d=new Date(year,m,i,12),face=feelings[diary.get(diaryKey(d))?.emotions[0]]
      const b=document.createElement('button')
      b.innerHTML=face?.[0]||i
      b.disabled=d>today
      b.title=shortDate(d)+' · '+(face?.[1]||L.feelings53)
      b.setAttribute('aria-label',b.title)
      b.onclick=()=>{dialog.close();selectDay(d)}
      if(i===1)b.style.gridColumnStart=d.getDay()||7
      month.append(b)
    }
    $('#months').append(month)
  }
}
function printDiary(){
  modal(L.pdf,`<div class="stack"><p>${L.pdfHint}</p><button class="primary" id="print">${L.pdf}</button></div>`)
  $('#print').onclick=()=>{
    dialog.close()
    const out=$('#printout')
    out.textContent=[...diary.values()].sort((a,b)=>a.date-b.date).map(e=>[
      e.date.toLocaleDateString(L.locale),e.emotions.map(i=>feelings[i][1]).join(', '),e.causes.map(reasonName).join(', '),
      e.note,e.thanks,e.energy&&`${L.feelings49}: ${e.energy}`,e.hours!=null&&`${L.feelings27}: ${e.hours}`,e.quality&&`${L.feelings51}: ${e.quality}`
    ].filter(Boolean).join('\n')).join('\n\n')
    if(desktop)send('print')
    else window.print()
  }
}

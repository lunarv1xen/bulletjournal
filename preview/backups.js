function showBackups(){
  modal(L.backups,`<p id="copies" role="status">${L.loadingBackups}</p>`)
  send('backups')
}
function receiveBackups(copies){
  if(!dialog.open || !$('#copies'))return
  const dates=copies?.map(copy=>new Date(copy.created).toLocaleString(L.locale,{dateStyle:'long',timeStyle:'short'}))
  const hint=!copies?L.backupsFailed:!copies.length?L.noBackups:desktop.recovering?L.recover:locked?L.unlockRestore:L.backupInfo
  modal(L.backups,`<div id="copies" class="stack"><p role="status">${hint}</p>
    ${copies?.map((copy,i)=>`<button class="option" id="copy${i}" ${locked?'disabled':''}>
      <span>${copy.safety?`${L.beforeRestore}<br>`:''}${dates[i]}</span>${icon('right')}</button>`).join('')||''}
    ${desktop.recovering?'':`<button id="full" class="option">${L.fullBackup} ${icon('right')}</button>
    <button id="back-settings">${L.nav10}</button>`}</div>`)
  if(!desktop.recovering){
    $('#back-settings').onclick=()=>$('#settings').click()
    $('#full').onclick=()=>{
      modal(L.fullBackup,`<div class="stack"><p>${L.fullHint}</p><button id="create-full" class="primary">${L.fullStart}</button></div>`)
      $('#create-full').onclick=()=>send('fullBackup')
    }
  }
  copies?.forEach(({name},i)=>{
    $(`#copy${i}`).onclick=()=>{
      modal(L.restoreTitle,`<div class="stack"><p>${L.restoreInfo.replace('{date}',dates[i])}</p>
        <p>${desktop.recovering?L.recover:L.restoreSafety}</p><label hidden id="backup-pin">${L.backupPin}
        <input type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off"></label>
        <div class="actions"><button id="cancel">${L.feelings125}</button>
        <button id="restore" class="primary">${L.restore}</button></div></div>`)
      $('#cancel').focus()
      $('#cancel').onclick=showBackups
      $('#restore').onclick=()=>{
        const input=$('#backup-pin input')
        if(input?.required&&!input.reportValidity())return
        $('#restore').disabled=true
        $('#cancel').disabled=true
        send('restore',{name,pin:input?.value||''})
        if(input)input.value=''
      }
    }
  })
}
function restoreFailed(needPin=false){
  if(!dialog.open||!$('#restore'))return notify(L.restoreFailed)
  $('#restore').disabled=false
  $('#cancel').disabled=false
  $('#error').textContent=needPin?'':L.restoreFailed
  if(needPin){
    $('#backup-pin').hidden=false
    $('#backup-pin input').required=true
    $('#backup-pin input').focus()
  }
}
function restored({data,timer,entries,medals}){
  medalRanks=medals
  $('#medal-notice')?.remove()
  if(desktop.recovering){
    desktop.recovering=false
    $('#close-modal').hidden=false
    dialog.oncancel=null
    resumeReminders()
  }
  desktop.data=data
  tasks=data.tasks
  habits=data.habits.map(h=>({...h,days:new Set(h.days)}))
  weeklyRatings=new Map(Object.entries(data.ratings))
  restorePets(data.pets)
  applyTheme(data.theme)
  track=data.track==='file'&&!filename?'none':data.track
  showTrack()
  receiveTimer({timer,running:false})
  settingsDraft=null
  receiveDiary(entries)
  notify(L.restored)
}
if(typeof document!=='undefined'&&desktop){
  if(desktop.recovering){
    $('#close-modal').hidden=true
    dialog.oncancel=e=>e.preventDefault()
    showBackups()
  }
  let activity=Date.now()
  for(const name of ['keydown','pointerdown','wheel','input'])document.addEventListener(name,()=>activity=Date.now(),{passive:true})
  setInterval(()=>{
    if(pinEnabled&&!locked&&Date.now()-activity>=300000)send('autoLock')
  },5000)
}
function changePin(){
  modal(L.changePin,`<form>${[L.oldPin,L.feelings40,L.feelings43].map((name,i)=>`<label>${name}<input name="code${i}" type="password" maxlength="4" inputmode="numeric" pattern="[0-9]{4}" required autocomplete="off"></label>`).join('')}
    <p>${L.autoLock}</p><button class="primary">${L.changePin}</button></form>`)
  onSave(form=>{
    const [old,next,confirm]=[...form.querySelectorAll('input')].map(i=>i.value)
    if(next!==confirm){$('#error').textContent=L.feelings45;return}
    form.reset()
    send('changePin',{old,new:next})
  })
}

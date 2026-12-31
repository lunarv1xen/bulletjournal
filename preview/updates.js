let updateState='checking'
function showUpdates(){
  const status={checking:L.checkingUpdate,current:L.upToDate,failed:L.checkFailed}[updateState]
  const ready=!status
  modal(`${L.updates} · ${desktop.version}`,`<div id="update-panel" class="stack">
    <strong role="status">${status||L.updateReady.replace('{version}',updateState)}</strong>
    <p>${ready?L.installInfo:L.updateInfo}</p>
    <button id="apply-update" class="primary" ${updateState==='checking'?'disabled':''}>${ready?L.installUpdate:L.checkUpdate}</button>
    ${ready?`<button id="later">${L.updateLater}</button>`:''}</div>`)
  $('#apply-update').onclick=()=>send(ready?'installUpdate':'checkUpdate')
  if(ready)$('#later').onclick=()=>dialog.close()
}
function updateStatus(state){
  updateState=state
  if(dialog.open && $('#update-panel'))showUpdates()
  else if(/^\d+\.\d+\.\d+$/.test(state)){
    const notice=$('#update-notice')
    notice.hidden=false
    notice.firstElementChild.textContent=L.updateReady.replace('{version}',state)
    notice.firstElementChild.onclick=()=>{notice.hidden=true;showUpdates()}
    notice.lastElementChild.onclick=()=>notice.hidden=true
  }
}
if(desktop){
  if($('#content').childElementCount && typeof checkReminders==='function' && typeof updateTimer==='function' && (!desktop.recovering||$('#copies')))send('ready')
  send('checkUpdate')
}

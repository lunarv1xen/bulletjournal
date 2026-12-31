const pomodoro = Object.assign(new Pomodoro(), desktop?.timer)
const phaseNames = {focus:L.timer1,short:L.timer2,long:L.timer3}
let interval
let track = desktop?.data.track ?? 'none'
const audio = new Audio()
audio.loop = true
audio.volume = 0.45
let filename = ''
let synth

function playPads(){
  const ctx = new AudioContext()
  synth = ctx
  const chords = [[57,64,71,72],[53,60,67,76],[50,60,65,69],[55,62,69,71]]
  const sound = ctx.createBuffer(1,ctx.sampleRate*24,ctx.sampleRate)
  const samples = sound.getChannelData(0)
  chords.forEach((notes,i)=>{
    notes.forEach((note,j)=>{
      const pitch = 440 * 2**((note-69)/12)
      const start = Math.round((i*6+j*.4)*ctx.sampleRate)
      for(let n=0;n<ctx.sampleRate*8;n++){
        const t = n/ctx.sampleRate
        samples[(start+n)%samples.length] += .034*Math.sin(2*Math.PI*pitch*t)*Math.sin(Math.PI*t/8)**2
      }
    })
  })
  const source = ctx.createBufferSource()
  source.buffer = sound
  source.loop = true
  source.connect(ctx.destination)
  source.start()
}
function syncAudio(){
  if(track!=='file' || !pomodoro.running) audio.pause()
  if(synth && (track!=='pads' || !pomodoro.running)){
    synth.close()
    synth = null
  }
  if(!pomodoro.running) return
  if(track==='pads' && !synth) playPads()
  if(track==='file') audio.play().catch(err=>{
    if(err.name!=='AbortError') notify(L.timer4)
  })
}
function showTrack() {
  $('#music span').textContent = {none:L.nav18,pads:L.timer5,file:filename}[track]
  $('#music').title = $('#music span').textContent
  $('#music').setAttribute('aria-label',`${L.timer6} ${$('#music').title}`)
}
function setFile(file) {
  if(filename) URL.revokeObjectURL(audio.src)
  filename = file.name
  audio.src = URL.createObjectURL(file)
}
function chooseTrack(value) {
  track = value
  showTrack()
  save()
  dialog.close()
  syncAudio()
}
$('#music').onclick = ()=>{
  modal(L.nav17,`<div class="stack">
    <button class="option" data-track="none">${L.timer7}</button>
    <button class="option" data-track="pads">${L.timer5} <small>${L.timer8}</small></button>
    ${filename ? `<button class="option" data-track="file">${escapeText(filename)}</button>`:''}
    <button id="load" class="file">${icon('plus')}${L.timer9}</button>
    <input type="file" id="audio" hidden accept="audio/*">
    <p>${L.timer10}</p>
    </div>`)
  for(const b of document.querySelectorAll('[data-track]')){
    b.setAttribute('aria-pressed',String(track===b.dataset.track))
    b.onclick = ()=>chooseTrack(b.dataset.track)
  }
  $('#load').onclick = ()=>$('#audio').click()
  $('#audio').onchange = async e=>{
    const file = e.target.files[0]
    if(!file) return
    if(!file.type.startsWith('audio/') || !audio.canPlayType(file.type)){
      $('#error').textContent = L.timer11
      return
    }
    const probe=new Audio()
    const url=URL.createObjectURL(file)
    try{
      await new Promise((resolve,reject)=>{
        probe.oncanplay=resolve
        probe.onerror=reject
        probe.src=url
        probe.load()
      })
    }catch{
      if(e.target.isConnected)$('#error').textContent=L.timer11
      return
    }finally{
      probe.removeAttribute('src')
      probe.load()
      URL.revokeObjectURL(url)
    }
    if(!dialog.open || !e.target.isConnected || file!==e.target.files[0])return
    if(desktop) {
      try { await media('audio',file) }
      catch {
        $('#error').textContent = L.timer12
        return
      }
    }
    setFile(file)
    if(dialog.open && e.target.isConnected)chooseTrack('file')
    else {showTrack();syncAudio()}
  }
}
function drawClock(){
  const seconds = Math.ceil(pomodoro.remaining/1000)
  const time = [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  $('#clock').textContent = time
  document.title = pomodoro.running ? `${time} · ${phaseNames[pomodoro.phase]} · Bullet Journal` : desktop?'Bullet Journal':L.nav1
}
function tick(){
  if(desktop){
    pomodoro.remaining = Math.max(0,pomodoro.deadline-performance.now())
    drawClock()
    return
  }
  const before = pomodoro.phase
  pomodoro.tick(Date.now())
  if(before===pomodoro.phase && pomodoro.running) return drawClock()
  updateTimer()
  notify(pomodoro.running ? `${phaseNames[pomodoro.phase]} · ${Math.ceil(pomodoro.remaining/60000)} ${L.timer13}` : L.timer14)
}
function receiveTimer({timer,running}){
  const previous = pomodoro.phase
  Object.assign(pomodoro,timer,{deadline:running?performance.now()+timer.remaining:null})
  updateTimer()
  if(previous!==timer.phase) notify(running ? phaseNames[timer.phase] : L.timer14)
}
function updateTimer(){
  clearInterval(interval)
  const {running,paused,phase,completed} = pomodoro
  const focus = phase==='focus'
  const title = focus ? L.timerRound.replace('{round}',completed+1) : phaseNames[phase]
  const dots = [0,1,2,3].map(i=>`<i class="${i<completed?'filled':i===completed && focus?'current':''}"></i>`).join('')
  $('#phase').innerHTML = `${icon(focus?'watch':'cup')}${title}
    ${paused?`<span>${L.timer16}</span>`:`<span aria-hidden="true">${dots}</span>`}`
  $('#start').innerHTML = running ? `${icon('pause')}${L.timer16}` : `${icon('play')}${paused?L.timer17:L.nav16}`
  $('#finish').hidden = !paused
  if(paused) $('#finish').innerHTML = focus ? `${icon('stop')}${L.timer18}` : `${icon('skip')}${L.timer19}`
  drawClock()
  if(running) interval = setInterval(tick,250)
  syncAudio()
}
$('#start').onclick = ()=>{
  if(desktop) return send('toggle')
  pomodoro.toggle(Date.now())
  updateTimer()
}
$('#finish').onclick = ()=>{
  if(desktop){
    send('finish')
    $('#start').focus({preventScroll:true})
    return
  }
  pomodoro.finishPaused(Date.now())
  updateTimer()
  $('#start').focus({preventScroll:true})
}
if(desktop){
  if(track!=='file') showTrack()
  media('audio').then(file=>{
    if(file && !filename) setFile(file)
    if(track==='file'){
      if(!filename) track='none'
      showTrack()
      syncAudio()
    }
  }).catch(()=>notify(L.timer20))
}
updateTimer()
let settingsDraft
$('#settings').onclick = ()=>{
  modal(L.nav9,`<div class="stack"><button id="colors" class="option">${L.nav14} ${icon('palette')}</button>
    <button id="open-reminders" class="option">${L.reminders} ${icon('right')}</button>
    ${desktop?`<button id="backups" class="option">${L.backups} ${icon('right')}</button>`:''}
    ${desktop&&pinEnabled?`<button id="change-pin" class="option" ${locked?'disabled':''}>${L.changePin} ${icon('right')}</button><p>${locked?L.unlockRestore:L.autoLock}</p>`:''}
    ${desktop?`<button id="updates" class="option">${L.updates} <small>v${desktop.version}</small></button>`:''}
    <form>
      <fieldset><legend><strong>${L.timer21}</strong></legend>
        <div class="friends">${pets.map(p=>`<label>
          <input type="radio" name="pet" value="${p.id}" ${active===p?'checked':''}>
          ${portrait(p,'happy')}${p.name}<small>${p.kind}</small>
        </label>`).join('')}</div>
      </fieldset>
      <p>${L.timer22}</p>
      <strong>Pomodoro</strong>
      <p>${L.timer23}</p>
      <label class="row">${L.timer24}<input class="duration" type="number" min="6" max="99" required value="${pomodoro.longMinutes}"></label>
      <p>${L.timer25}</p>
      <button class="primary">${L.journal35}</button>
    </form><p>${desktop?L.timer26:L.timer27}</p></div>`)
  if(settingsDraft){
    $('.duration').value=settingsDraft.minutes
    $(`input[name=pet][value="${settingsDraft.pet}"]`).checked=true
    settingsDraft=null
  }
  const open=next=>()=>{
    settingsDraft={minutes:$('.duration').value,pet:$('input[name=pet]:checked').value}
    next()
  }
  $('#colors').onclick = open(themesModal)
  $('#open-reminders').onclick = open(window.reminderSettings)
  if(desktop){
    $('#backups').onclick=open(showBackups)
    if($('#change-pin'))$('#change-pin').onclick=open(changePin)
    $('#updates').onclick=open(showUpdates)
  }
  onSave(()=>{
    active = pets.find(p=>p.id===$('input[name=pet]:checked').value)
    save()
    pomodoro.longMinutes = $('.duration').valueAsNumber
    if(desktop) send('duration',{minutes:pomodoro.longMinutes})
    dialog.close()
    render()
  })
}

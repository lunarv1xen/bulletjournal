const pomodoro = Object.assign(new Pomodoro(), desktop?.timer)
const phaseNames = {focus:'Фокус',short:'Перерыв',long:'Долгий перерыв'}
let interval
let track = desktop?.data.track ?? 'none'
const audio = new Audio()
audio.loop = true
audio.volume = 0.45
let filename = ''
let synth

// A quiet, looping chord progression for the offline preview.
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
    if(err.name!=='AbortError') notify('Не удалось воспроизвести файл. Попробуйте MP3.')
  })
}
function showTrack() {
  $('#music span').textContent = {none:'Выбрать музыку',pads:'Тихий закат',file:filename}[track]
  $('#music').title = $('#music span').textContent
  $('#music').setAttribute('aria-label',`Музыка для таймера: ${$('#music').title}`)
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
  modal('Музыка для таймера',`<div class="stack">
    <button class="option" data-track="none">Без музыки</button>
    <button class="option" data-track="pads">Тихий закат <small>Эмбиент</small></button>
    ${filename ? `<button class="option" data-track="file">${escapeText(filename)}</button>`:''}
    <button id="load" class="file">${icon('plus')}Выбрать файл с компьютера</button>
    <input type="file" id="audio" hidden accept="audio/*">
    <p>Музыка играет только во время отсчёта. Выбранный файл остаётся на компьютере.</p>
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
      $('#error').textContent = 'Формат не поддерживается. Попробуйте MP3.'
      return
    }
    if(desktop) {
      try { await media('audio',file) }
      catch {
        $('#error').textContent = 'Не удалось сохранить музыку. Проверьте свободное место.'
        return
      }
    }
    setFile(file)
    chooseTrack('file')
  }
}
function drawClock(){
  const seconds = Math.ceil(pomodoro.remaining/1000)
  const time = [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  $('#clock').textContent = time
  document.title = pomodoro.running ? `${time} · ${phaseNames[pomodoro.phase]} · Bullet Journal` : desktop?'Bullet Journal':'Bullet Journal • Превью'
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
  notify(pomodoro.running ? `${phaseNames[pomodoro.phase]} · ${Math.ceil(pomodoro.remaining/60000)} мин` : 'Перерыв окончен')
}
function receiveTimer({timer,running}){
  const previous = pomodoro.phase
  Object.assign(pomodoro,timer,{deadline:running?performance.now()+timer.remaining:null})
  updateTimer()
  if(previous!==timer.phase) notify(running ? phaseNames[timer.phase] : 'Перерыв окончен')
}
function updateTimer(){
  clearInterval(interval)
  const {running,paused,phase,completed} = pomodoro
  const focus = phase==='focus'
  const title = focus ? `Фокус ${completed+1} из 4` : phaseNames[phase]
  const dots = [0,1,2,3].map(i=>`<i class="${i<completed?'filled':i===completed && focus?'current':''}"></i>`).join('')
  $('#phase').innerHTML = `${icon(focus?'watch':'cup')}${title}
    ${paused?'<span>Пауза</span>':`<span aria-hidden="true">${dots}</span>`}`
  $('#start').innerHTML = running ? `${icon('pause')}Пауза` : `${icon('play')}${paused?'Продолжить':'Начать'}`
  $('#finish').hidden = !paused
  if(paused) $('#finish').innerHTML = focus ? `${icon('stop')}Остановить` : `${icon('skip')}Пропустить перерыв`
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
  }).catch(()=>notify('Не удалось загрузить сохранённую музыку'))
}
updateTimer()
$('#settings').onclick = ()=>{
  modal('Настройки',`<div class="stack"><button id="colors" class="option">Оформление ${icon('palette')}</button>
    <form>
      <fieldset><legend><strong>Мой питомец</strong></legend>
        <div class="friends">${pets.map(p=>`<label>
          <input type="radio" name="pet" value="${p.id}" ${active===p?'checked':''}>
          ${portrait(p,'happy')}${p.name}<small>${p.kind}</small>
        </label>`).join('')}</div>
      </fieldset>
      <p>Питомца можно сменить в любой момент. У каждого останутся свои подарки и уровень дружбы.</p>
      <strong>Pomodoro</strong>
      <p>После 25 минут фокуса автоматически начинается перерыв на 5 минут. После каждого четвёртого полного фокуса — долгий перерыв.</p>
      <label class="row">Долгий перерыв, мин<input class="duration" type="number" min="6" max="99" required value="${pomodoro.longMinutes}"></label>
      <p>Новая длительность действует со следующего долгого перерыва.</p>
      <button class="primary">Сохранить</button>
    </form><p>${desktop?'Данные сохраняются автоматически на этом компьютере.':'Демонстрационный режим. После обновления страницы вернутся исходные примеры.'}</p></div>`)
  $('#colors').onclick = themesModal
  onSave(()=>{
    active = pets.find(p=>p.id===$('input[name=pet]:checked').value)
    save()
    pomodoro.longMinutes = $('.duration').valueAsNumber
    if(desktop) send('duration',{minutes:pomodoro.longMinutes})
    dialog.close()
    render()
  })
}

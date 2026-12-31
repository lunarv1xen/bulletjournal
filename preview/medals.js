const medalGoals=desktop?.goals??[[7,30,100,365],[5,25,100,500],[7,30,100,365],[1,4,25,100],[1,5,15,40],[1,4,12,52]]
const medalBonuses=desktop?.bonuses??[10,15,30,50]
const medalNames=[L.medalDiary,L.medalTasks,L.medalHabits,L.medalFocus,L.medalPets,L.medalWeeks]
const medalLabels=[L.medalDays,L.medalDone,L.medalChecks,L.medalRounds,L.medalGifts,L.medalRatings]
let medalRanks=desktop?.medals??medalGoals.map(()=>0)
const sumMedals=list=>list.reduce((a,b)=>a+b,0)
const medalCoins=()=>sumMedals(medalRanks.map(rank=>sumMedals(medalBonuses.slice(0,rank))))
const badge=i=>`<span aria-hidden="true" class="medal-art" style="background-position:${i%3*50}% ${i<3?0:100}%"></span>`
function medalCounts(){
  return [diary.size,completed(tasks),sumMedals(habits.map(h=>h.days.size)),pomodoro.focusTotal,
    sumMedals(pets.flatMap(p=>[...p.owned.values()])),weeklyRatings.size]
}
function previewMedals(initial=false){
  const counts=medalCounts()
  const next=medalGoals.map((goals,i)=>Math.max(medalRanks[i],goals.filter(n=>counts[i]>=n).length))
  if(initial)medalRanks=next
  else if(sumMedals(next)>sumMedals(medalRanks))receiveMedals(next)
}
function receiveMedals(next){
  const previous=medalCoins()
  const gained=sumMedals(next)-sumMedals(medalRanks)
  const i=next.findIndex((rank,j)=>rank>medalRanks[j])
  medalRanks=next
  receiveStats({balance:coinsLeft(balance(tasks)+medalCoins()),mood:stats.mood})
  if(page==='medals')renderMedals()
  if(gained<=0||(i===0&&locked))return
  $('#medal-notice')?.remove()
  const notice=document.createElement('div')
  notice.id='medal-notice'
  notice.setAttribute('role','status')
  notice.innerHTML=`${badge(i)}<div><small>${gained===1?L.medalNew:L.medalMany}</small><strong>${gained===1?medalNames[i]:`${L.medalEarned}: ${gained}`}</strong></div>${amount(medalCoins()-previous)}`
  document.body.append(notice)
  setTimeout(()=>notice.remove(),5000)
}
function renderMedals(){
  const counts=medalCounts()
  $('#content').innerHTML=`<section class="sheet medal-summary"><strong>${L.medalEarned}: ${sumMedals(medalRanks)} / 24</strong>
    ${amount(medalCoins())}<p>${L.medalHint}</p></section>
    <div class="medal-grid">${medalGoals.map((goals,i)=>{
      const rank=medalRanks[i],done=rank===goals.length,goal=goals[rank]??goals.at(-1)
      const value=done?goal:Math.min(counts[i],goal)
      return `<article class="sheet"><div class="medal-head">${badge(i)}<div><h2>${medalNames[i]}</h2>${medalLabels[i]}</div></div>
        ${locked&&i===0?`<button id="medal-unlock" class="option">${icon('padlock')}${L.medalUnlock}</button>`:
        `<div class="medal-score"><b>${done?L.medalComplete:`${value} / ${goal}`}</b>${done?'✓':amount(medalBonuses[rank])}</div>
        <progress aria-label="${medalLabels[i]}" max="${goal}" value="${value}"></progress>
        <div class="medal-steps">${goals.map((n,j)=>`<span class="${rank>j?'earned':''}">${rank>j?'✓ ':''}${n}</span>`).join('')}</div>`}
      </article>`
    }).join('')}</div>`
  if($('#medal-unlock'))$('#medal-unlock').onclick=()=>go('feelings')
}

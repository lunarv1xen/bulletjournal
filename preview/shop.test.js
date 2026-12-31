const assert = require('node:assert/strict')
global.L = require('../lang/ru-ru.json')
const { pets, gifts, give, coinsLeft, friendship, pointsFor, stories, petData, restorePets } = require('./shop')

assert.equal(pets.length,8)
assert.equal(new Set(gifts.flatMap(g=>g.lines)).size,64)
const [moti,fini,ponchik]=pets
const lamp=gifts[5]
assert.deepEqual(gifts.map(g=>g.points),[3,5,7,9,12,15,8,11])
const [yarn]=gifts
assert.equal(give(fini,yarn,10),false)
assert.equal(fini.owned.size,0)
assert.ok(give(fini,lamp,150))
assert.deepEqual(friendship(fini),{level:0,value:15,max:20})
assert.ok(give(fini,lamp,150))
assert.deepEqual(friendship(fini),{level:1,value:10,max:30})
assert.equal(fini.owned.get(lamp),2)
assert.equal(coinsLeft(150),0)
assert.equal(give(fini,lamp,150),false)
assert.equal(give(ponchik,yarn,150),false)
assert.deepEqual(friendship(ponchik),{level:0,value:0,max:20})
for(let i=0;i<32;i++) assert.ok(give(moti,lamp,3000))
assert.deepEqual(friendship(moti),{level:6,value:125,max:125})
assert.equal(coinsLeft(3000),450)
for(const [i,pet] of pets.entries()){
  assert.equal(stories[pet.id].lines.length,7)
  assert.equal(gifts.filter(g=>pointsFor(pet,g)>g.points).length,1)
  const favorite=gifts[[0,2,5,4,6,1,3,7][i]]
  assert.equal(pointsFor(pet,favorite),favorite.points+3)
}
assert.ok(give(ponchik,lamp,3000))
assert.deepEqual(friendship(ponchik),{level:0,value:18,max:20})
assert.ok(give(ponchik,lamp,3000))
assert.deepEqual(friendship(ponchik),{level:1,value:16,max:30})
const saved=petData()
saved.active=2
saved.friends[0].secret=true
saved.friends[1].shown=null
restorePets(JSON.parse(JSON.stringify(saved)))
assert.deepEqual(petData(),saved)
assert.equal(coinsLeft(3000),300)
assert.equal(ponchik.shown,lamp)

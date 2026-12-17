const test=require('node:test')
const assert=require('node:assert/strict')
const ManaCost=require('../src/mana-cost')
const profiles=require('../src/lookup.json')

test('all practice spells retain their numeric totals and use a color available in the deck',()=>{
 for(const d of Decks.samples){
  const sources=d.main.filter(c=>c.kind==='land').map(ManaCost.source)
  for(const c of [...d.main,...d.side]){
   const cost=ManaCost.notation(c)
   if(c.kind==='land'){
    assert.equal(cost,'')
    assert.ok(ManaCost.source(c))
   }else{
    assert.match(cost,/^(?:\{\d+\})?\{[WUBRG]\}$/)
    assert.equal((Number(cost.match(/\d+/)?.[0])||0)+1,c.cost,c.name)
    assert.ok(sources.includes(ManaCost.explain(c).split(' ').at(-1)),c.name)
   }
  }
 }
 assert.equal(ManaCost.notation(Decks.profile('Briar Scout')),'{G}')
 assert.equal(ManaCost.notation(Decks.profile('Sparkfox')),'{R}')
 assert.equal(ManaCost.notation(Decks.profile('Emberclaw')),'{1}{R}')
 assert.equal(ManaCost.notation(Decks.profile('Crownstag')),'{2}{G}')
 assert.equal(ManaCost.source(Decks.profile('Ember Vale')),'red or green')
})

test('printed cost is distinct from the practice value, including variable, split and repeated symbols',()=>{
 const spell=name=>({name,kind:'other',cost:2})
 assert.equal(ManaCost.explain(spell('Asinine Antics')),'2 generic + 2 blue')
 assert.equal(ManaCost.notation(spell('Ajani’s Anguish')),'{X}{R}')
 assert.equal(ManaCost.notation(spell('Cease // Desist')),'{1}{B/G} // {4}{G/W}{G/W}')
 assert.equal(ManaCost.explain(spell('Mox Jasper')),'0 generic')
 assert.equal(ManaCost.notation(spell('Llanowar Elves')),'{G}')
 assert.equal(ManaCost.source(Decks.profile('Wastes')),'colorless')
 assert.equal(ManaCost.source(Decks.profile('Snow-Covered Plains')),'white')
 assert.match(ManaCost.symbols('{C}'),/1 colorless/)
 assert.match(ManaCost.symbols('{1}'),/1 generic/)
 assert.match(ManaCost.symbols('{2/U}'),/2 generic or 1 blue/)
})

test('every supported printed symbol renders, unknown cards do not invent color requirements',()=>{
 for(const [name,[kind,cost,,,,printed]] of Object.entries(profiles)){
  if(kind==='land'||!printed)continue
  const c={name,kind,cost}
  const symbols=ManaCost.notation(c)
  assert.ok(symbols.startsWith(printed),name)
  assert.equal((ManaCost.inline(c).match(/class="mc-pip /g)||[]).length,symbols.split('{').length-1,name)
 }
 const unknown={name:'<img onerror=alert(1)>',kind:'other',cost:3}
 assert.equal(ManaCost.notation(unknown),'{3}')
 assert.doesNotMatch(ManaCost.details(unknown),/img onerror/)
 assert.equal(ManaCost.notation({...unknown,cost:'<svg>'}),'')
 assert.equal(ManaCost.notation({...unknown,kind:'land'}),'')
})

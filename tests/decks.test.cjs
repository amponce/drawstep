const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/decks.js');
const {samples, parse, validate, count, expand, profile, kinds, export: list} = globalThis.Decks;

test('samples have valid counts, profiles and round-trip through either export', () => {
  assert.equal(samples.length, 3);
  for (const deck of samples) {
    assert.deepEqual(validate(deck), []);
    assert.equal(count(deck.main), 60);
    assert.equal(count(deck.side), 15);
    for (const row of [...deck.main, ...deck.side]) {
      assert.ok(kinds.includes(row.kind));
      assert.ok(Number.isInteger(row.art) && row.art >= 0 && row.art <= 15);
      assert.ok(row.kind !== 'threat' || row.toughness > 0);
      assert.deepEqual({...profile(row.name), qty: row.qty}, row);
    }
    for (const annotate of [true, false]) {
      assert.deepEqual(parse(list(deck, annotate), deck.name), {...deck, errors: []});
    }
    const cards = expand(deck.main);
    assert.equal(cards.length, 60);
    assert.equal(cards[0].qty, 1);
    cards[0].name = 'Changed';
    assert.notEqual(cards[1].name, 'Changed');
    assert.notEqual(deck.main[0].name, 'Changed');
  }
});

test('Arena printings merge, while suffixes, split names and punctuation parse', () => {
  const d = parse(`About
Name Playtest
Deck
20 Forest (ONE) 274
36 Forest (BLB) 270 *F*
4 Xander’s Gate // Secret Tower (ABC) 123a

Sideboard
2 Plane, Awakened (ABC) 88`.replaceAll('\n', '\r\n'));
  assert.deepEqual(validate(d), []);
  assert.equal(d.main[0].qty, 56);
  assert.equal(d.main[1].name, 'Xander’s Gate // Secret Tower');
  assert.equal(d.side[0].name, 'Plane, Awakened');
  assert.equal(d.main[1].estimated, true);
  assert.equal(d.main[1].kind, 'land');
});

test('MTGO, sections, sideboard prefixes and plain quantities', () => {
  const d = parse('Mainboard (60)\n// section\nLands (60)\n60x Island\n\n2x Wavebinder');
  assert.deepEqual(validate(d), []);
  assert.equal(d.side[0].qty, 2);
  const other = parse('60	Island\nSB: 2 [XYZ:321] Wavebinder\n1xXel\nSB: 1 x Bog Raven');
  assert.equal(count(other.main), 61);
  assert.equal(count(other.side), 3);
  assert.equal(other.main[1].name, 'Xel');
  assert.equal(other.side[0].name, 'Wavebinder');
  assert.equal(other.side[1].name, 'Bog Raven');
  assert.deepEqual(validate(other), []);
  assert.deepEqual(validate(parse('60 Forest\n\n1 Wavebinder\nSideboard:\n15 Island')), []);
});

test('Standard size and combined copy limits include reprints and case variants', () => {
  assert.match(validate(parse('59 Plains'))[0], /60/);
  assert.match(validate(parse('60 Island\nSideboard\n16 Mountain'))[0], /15/);
  assert.match(validate(parse('56 Swamp\n4 Blue Moon\n\n1 BLUE MOON'))[0], /four/);
  assert.match(validate(parse('56 Swamp\n4 Red’s Turn\n1 Red\'s Turn'))[0], /four/);
  assert.deepEqual(validate(parse('100 Snow-Covered Plains\nSideboard\n15 Forest')), []);
  assert.deepEqual(validate(parse('60 Forest\n4x __proto__\n2 toString')), []);
});

test('annotations set profiles including sideboard copies; estimated flags survive export', () => {
  const d = parse(`52 Mountain
2 Unknown | threat 2 3/2 @5
2 Old Vale | land @1
2 Hot Fire | burn 1
1 Wild Spell | other 3
1 Custom
Sideboard
2 Unknown
1 Red | draw 2
2 Blue | removal 1`);
  assert.deepEqual(validate(d), []);
  assert.deepEqual(d.main[1], {name:'Unknown',qty:2,kind:'threat',power:3,toughness:2,cost:2,art:5});
  assert.deepEqual(d.side[0], d.main[1]);
  assert.equal(d.main.at(-1).estimated, true);
  assert.deepEqual(parse(list(d, true)), d);
});

test('malformed card lines and annotations report line numbers', () => {
  for (const bad of ['Bad line','0 Forest','-1 Forest','3 | burn 1','4 Name | xyz',
    '1 Name | draw','1 Name | threat 2','1 Name | threat 1 1/0',
    '3 Name | land 3','2 Name | burn 2 @16','2 Name | burn 2 | draw 1']) {
    assert.match(validate(parse('60 Forest\n' + bad))[0], /Line 2/, bad);
  }
});

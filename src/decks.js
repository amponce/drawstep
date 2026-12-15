/* Local practice profiles. Count checks do not verify set legality or card-specific rules. */
(function (root) {
  'use strict';

  const kinds = ['land', 'threat', 'burn', 'removal', 'draw', 'other'];
  const basic = /^(?:snow-covered )?(?:plains|island|swamp|mountain|forest|wastes)$/i;
  const key = name => name.trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'").toLowerCase();
  const count = rows => rows.reduce((sum, row) => sum + row.qty, 0);
  const expand = rows => rows.flatMap(row => Array.from({length: row.qty}, () => ({...row, qty: 1})));
  const card = (name, kind, cost, art, power = 0, toughness = 0, qty = 1) =>
    ({name, kind, cost, power, toughness, art, qty});

  function sample(name, main, side) {
    const rows = list => list.map(([qty, title, kind, cost, art, power, toughness]) =>
      card(title, kind, cost, art, power, toughness, qty));
    return {name, main: rows(main), side: rows(side)};
  }
  const samples = [
    sample('Emberwild Aggro', [
      [10, 'Mountain', 'land', 0, 0],
      [9, 'Forest', 'land', 0, 1],
      [4, 'Ember Vale', 'land', 0, 2],
      [4, 'Briar Scout', 'threat', 1, 3, 1, 2],
      [4, 'Sparkfox', 'threat', 1, 4, 2, 1],
      [4, 'Emberclaw', 'threat', 2, 4, 3, 2],
      [4, 'Fernblade', 'threat', 2, 3, 2, 3],
      [4, 'Crownstag', 'threat', 3, 5, 4, 3],
      [3, 'Ashwing', 'threat', 4, 7, 5, 4],
      [4, 'Cinder Burst', 'burn', 1, 6],
      [4, 'Scorch Trail', 'burn', 2, 6],
      [3, 'Briar Snare', 'removal', 2, 12],
      [3, 'Verdant Rush', 'draw', 2, 12],
    ], [
      [4, 'Flash Scorch', 'removal', 1, 6],
      [4, 'Branchsong', 'draw', 2, 12],
      [3, 'Sunhorn', 'threat', 4, 5, 4, 6],
      [4, 'Coal Shower', 'burn', 2, 6],
    ]),
    sample('Tideglass Control', [
      [26, 'Island', 'land', 0, 8],
      [4, 'Mist Sentry', 'threat', 2, 10, 1, 4],
      [4, 'Reef Scholar', 'threat', 3, 10, 3, 3],
      [4, 'Wavebinder', 'threat', 4, 10, 4, 5],
      [2, 'Frostwing', 'threat', 6, 7, 7, 7],
      [4, 'Wavebreak', 'removal', 1, 8],
      [4, 'Thunder Rift', 'removal', 2, 13],
      [4, 'Disperse Mist', 'removal', 3, 14],
      [4, 'Tide Reading', 'draw', 2, 8],
      [4, 'Cloud Script', 'draw', 3, 10],
    ], [
      [4, 'Skyflare', 'burn', 2, 13],
      [4, 'Reef Guard', 'threat', 1, 10, 1, 3],
      [4, 'Icewake', 'removal', 2, 8],
      [3, 'Spire Drake', 'threat', 5, 7, 6, 5],
    ]),
    sample('Duskmire Midrange', [
      [24, 'Swamp', 'land', 0, 9],
      [4, 'Bog Raven', 'threat', 1, 15, 1, 2],
      [4, 'Nightbeak', 'threat', 2, 15, 2, 2],
      [4, 'Hollow Guard', 'threat', 2, 11, 2, 3],
      [4, 'Fen Warden', 'threat', 3, 11, 3, 4],
      [4, 'Veil Knight', 'threat', 4, 11, 5, 4],
      [4, 'Mire Tyrant', 'threat', 5, 11, 6, 6],
      [4, 'Voidfall', 'removal', 1, 14],
      [4, 'Dark Eddy', 'removal', 2, 14],
      [4, 'Raven Pact', 'draw', 2, 15],
    ], [
      [4, 'Dawnreaver', 'threat', 3, 11, 4, 3],
      [4, 'Fog of Ash', 'removal', 2, 14],
      [4, 'Featherlash', 'burn', 2, 15],
      [3, 'Read the Bog', 'draw', 3, 9],
    ]),
  ];
  const known = new Map(samples.flatMap(deck =>
    [...deck.main, ...deck.side].map(row => [key(row.name), {...row, qty: 1}])));

  // Unknown names are always marked for review, including guessed nonbasic lands.
  function profile(name) {
    const id = key(name);
    if (known.has(id)) return {...known.get(id), name};
    if (basic.test(id)) {
      const art = {plains: 2, island: 8, mountain: 0, forest: 1, swamp: 9, wastes: 9};
      return card(name, 'land', 0, art[id.replace(/^snow-covered /, '')]);
    }
    let row;
    if (/\b(?:land|island|swamp|plains|forest|mountain|haven|river|springs|temple|reefs?|verge|coast|citadel|courtyard|catacombs|sanctum|shores|grove|cavern|fortress|crossroads|passage|fountain|wastes|foundry|pathway|wilds|village|delta|tomb|beach|hollow|glade|canal|cliffs|gardens?|shrine|vents|crypt|ruins|pools?|falls|lake|ridge|outpost|cemetery|gate|town|township|marsh|valley|woodland|palace|lounge|theater|sewers|vale|surveil land)\b|(?:lands|gate|triome|pathway)$/i.test(id)) {
      row = card(name, 'land', 0, 2);
    } else if (/\b(?:shock|strike|bolt|burn|blast|burst|rage|fire|flame|fireball|scorch|lightning)\b/.test(id)) {
      row = card(name, 'burn', 2, 6);
    } else if (/\b(?:cut|push|go for|destroy|smite|eliminate|doom|wrath|verdict|negate|counter|banish|exile|murder|disfigure|dispel|vanish|annihilate|duress|sunfall|binding|denial|nowhere|sweep|disdain|demise|farewell|pierce)\b/.test(id)) {
      row = card(name, 'removal', 2, 14);
    } else if (/\b(?:study|draw|vision|wisdom|insight|research|divination|consider|opt|deluge|discovery|chart|memory|ponder|preordain|consult)\b/.test(id)) {
      row = card(name, 'draw', 2, 10);
    } else if (/\b(?:dragon|giant|titan|demon|kraken|tyrant|elemental|eldrazi|behemoth)\b/.test(id)) {
      row = card(name, 'threat', 5, 7, 5, 5);
    } else if (/\b(?:elf|elves|scout|goblin|soldier|fox|cat|mouse|squirrel|rat|pup)\b/.test(id)) {
      row = card(name, 'threat', 1, /elf|elves|scout/.test(id) ? 3 : 4, 1, 1);
    } else {
      row = card(name, 'threat', 2, /mage|wizard/.test(id) ? 10 : 11, 2, 2);
    }
    return {...row, estimated: true};
  }

  function annotate(name, text) {
    if (text == null) return profile(name);
    const match = text.trim().toLowerCase().match(/^([a-z]+)(?:\s+(\d{1,2}))?(?:\s+(\d{1,2})\s*\/\s*(\d{1,2}))?(?:\s+@(\d{1,2}))?$/);
    if (!match) return null;
    const [, kind, cost, power, toughness, art] = match;
    if (!kinds.includes(kind) || (kind !== 'land' && cost == null) ||
        (kind === 'land' && Number(cost || 0) !== 0) ||
        (kind === 'threat') !== (power != null) || Number(toughness) === 0 || Number(art) > 15) return null;
    const guess = profile(name);
    const fallbackArt = {land: 2, threat: 11, burn: 6, removal: 14, draw: 10, other: 12};
    const index = art == null ? (guess.kind === kind ? guess.art : fallbackArt[kind]) : Number(art);
    return card(name, kind, Number(cost || 0), index, Number(power || 0), Number(toughness || 0));
  }

  const mainHeading = /^(?:deck|main(?:\s*(?:board|deck))?)\s*:?\s*(?:\(?\d+\)?)?\s*:?$/i;
  const sideHeading = /^(?:side\s*board|sb)\s*:?\s*(?:\(?\d+\)?)?\s*:?$/i;
  const groupHeading = /^(?:(?:basic |nonbasic )?lands?|creatures?|artifacts?|instants?|sorceries|planeswalkers?|enchantments?|(?:noncreature |other )?spells?|battles?)\s*:?\s*(?:\(?\d+\)?)?\s*:?$/i;
  function parse(text, name = 'Imported deck') {
    const deck = {name, main: [], side: [], errors: []};
    const lines = String(text).split(/\r\n?|\n/).map(line => line.trim());
    const explicitSide = lines.some(line => sideHeading.test(line) || /^SB\s*:/i.test(line));
    let section = 'main', gap = false, mainCount = 0;
    const maps = {main: new Map(), side: new Map()};
    const overrides = new Map();
    for (const [i, line] of lines.entries()) {
      const fail = message => deck.errors.push('Line ' + (i + 1) + ' — ' + message);
      if (!line) {
        if (!explicitSide && section === 'main' && mainCount >= 60) gap = true;
        continue;
      }
      if (/^(?:#|\/\/|;)/.test(line)) continue;
      if (mainHeading.test(line) || sideHeading.test(line) || /^companion:?$/i.test(line)) {
        section = mainHeading.test(line) ? 'main' : 'side';
        gap = false;
        continue;
      }
      if (groupHeading.test(line) || /^(?:about|name .+|format[: ].+)$/i.test(line)) {
        gap = false;
        continue;
      }
      if (gap) section = 'side';
      gap = false;
      const zone = /^sb\s*:/i.test(line) ? 'side' : section;
      const entry = line.replace(/^(?:SB|MD)\s*:\s*/i, '').replace(/\s+#.*$/, '')
        .match(/^(\d+)(?:[x×]\s*|\s+[x×]\s+|\s+)(.+)$/i);
      if (!entry || +entry[1] < 1 || +entry[1] > 10000) {
        fail('Use a quantity followed by a card name.');
        continue;
      }
      const parts = entry[2].split('|');
      const title = parts[0].trim().replace(/\s+\*(?:F|E|FOIL)\*$/i, '')
        .replace(/\s+\([A-Z\d_-]+\)(?:\s+[A-Z]*\d+[\w★†-]*)?$/i, '')
        .replace(/^\[[A-Z\d:_-]+\]\s*/i, '').trim();
      if (!title || parts.length > 2) {
        fail('Check the card name and annotation.');
        continue;
      }
      const id = key(title);
      const row = annotate(title, parts[1]);
      if (!row) {
        fail('Use e.g. | land, | threat 2 3/2, or | draw 2.');
        continue;
      }
      if (parts.length === 2) overrides.set(id, row);
      if (zone === 'main') mainCount += +entry[1];
      maps[zone].set(id, {name: title, qty: (maps[zone].get(id)?.qty || 0) + +entry[1]});
    }
    for (const zone of ['main', 'side']) {
      for (const [id, {name, qty}] of maps[zone]) {
        deck[zone].push({...(overrides.get(id) || profile(name)), qty});
      }
    }
    return deck;
  }

  function validate(deck) {
    const errors = [...(deck.errors || [])];
    const totals = new Map();
    if (count(deck.main) < 60) errors.push('Main deck needs at least 60 cards.');
    if (count(deck.side) > 15) errors.push('Sideboard can have at most 15 cards.');
    for (const row of [...deck.main, ...deck.side]) {
      if (!Number.isSafeInteger(row.qty) || row.qty < 1 || row.qty > 10000) {
        errors.push('Invalid quantity for ' + row.name + '.');
      }
      const id = key(row.name);
      const qty = (totals.get(id) || 0) + row.qty;
      if (!basic.test(id) && qty > 4 && !(totals.get(id) > 4)) {
        errors.push('Over four copies of ' + row.name + ' across main and sideboard.');
      }
      totals.set(id, qty);
    }
    return errors;
  }

  function exportList(deck, annotated = false) {
    const rows = cards => cards.map(c => {
      let line = c.qty + ' ' + c.name;
      if (annotated && !c.estimated) {
        line += ' | ' + c.kind;
        if (c.kind !== 'land') line += ' ' + c.cost;
        if (c.kind === 'threat') line += ' ' + c.power + '/' + c.toughness;
        line += ' @' + c.art;
      }
      return line;
    }).join('\n');
    return 'Deck\n' + rows(deck.main) + (deck.side.length ? '\n\nSideboard\n' + rows(deck.side) : '');
  }

  root.Decks = {samples, profile, parse, validate, count, expand, kinds, export: exportList};
})(typeof window === 'undefined' ? globalThis : window);

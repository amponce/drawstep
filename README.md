# Drawstep 2.0

[Play](https://drawstep-umber.vercel.app/) · [Learn](https://drawstep-umber.vercel.app/#learn) · [Train](https://drawstep-umber.vercel.app/#train) · [Compete](https://drawstep-umber.vercel.app/#compete) · [Analyze](https://drawstep-umber.vercel.app/#analyze)

Drawstep is an independent tournament practice tool. Play a solo drill, try a different line from a recorded turn, or invite someone to play a head-to-head exercise.

## What to try

- **Play** starts with a sample hand. Import an Arena or plain text list in My decks, then practice the London mulligan, land drops, sequencing or timed matches. Select the active mode again or use **Exit drill** for the mode chooser. **Play hand** takes your current hand into a playtest. The clock includes sideboarding and ends at zero without extra turns.
- **Learn** includes ten interactive lessons. Try an answer, read the explanation and retry. **Train** rotates a daily challenge from twelve tactical puzzles. First attempts count toward skill accuracy. Select the XP badge for your streak and totals. Each lesson awards 10 XP and each puzzle awards 25 XP once on first solve.
- **Compete** has private links, a rated queue and pass-and-play. Both players choose from three practice decks, start with three lands and four spells, and alternate turns. Select attackers and assign blockers manually. In Tournament night, enter 4–16 local players and report match results to generate Swiss pairings and standings.
- **Analyze** has a sample replay plus recorded solo games. Rewind to a decision and choose **Try another line** to compare outcomes with the same draws. **Share this step** makes a link containing the full solo game and an optional comment. Anyone with that link can see the deck, opening hand and draw order. Private session notes are excluded.
- **Settings** controls the level of playtest coaching, animation, sound effects and battlefield palettes. Additional palettes unlock after one, three and five completed solo sessions. Sound is initially off. Living landscape and Animated card art can be turned off independently. Device preferences for reduced motion take priority.

## Build and run

Use Node.js 24 with built-in SQLite. No package installation is required.

```sh
npm run build
npm test
npm start
```

Open [localhost:8080](http://localhost:8080/) in two separate browser profiles to try multiplayer. For offline practice, open the self-contained `dist/index.html` directly. Local files support pass-and-play. A separate browser profile or site has its own storage.

Run the optional browser checks with Python 3, Playwright and Chromium. Set `CHROMIUM_PATH` to choose an existing Chromium executable. The last test requires the running local server. Screenshots go to `test-results/`.

```sh
python3 tests/test_ui.py
python3 tests/test_log.py
python3 tests/test_interaction.py
python3 tests/test_v2.py
python3 tests/test_living_art.py
python3 tests/test_modes.py
python3 tests/test_multiplayer.py
```

## Trust and data

- Solo replays, deck lists, lesson progress, coaching, pass-and-play games and local tournaments live in browser storage. The coach uses deterministic rules and recorded positions. It makes suggestions, not predictions of win probability.
- Online duels send a browser-generated random session identifier, nickname, sample deck choice and actions to the Node service. The service stores the identifier as a hash. A browser profile represents a single guest identity. Clearing site data loses access to that profile and its practice rating. There is no password recovery or verified player identity.
- The server deals the cards, validates actions against the current version, and returns only the requesting seat's hand. A game ends on lethal damage, an empty draw, concession, ten minutes of inactivity by the player due to act, or a draw at the turn limit. Ranked results use Elo with a starting rating of 1200 and K of 24. Friendly duels leave ratings unchanged.
- Idle private invitations expire after one hour. Completed matches expire after a day. Inactive profiles without matches are removed after 90 days. Cleanup runs while the service is awake. Backups may persist separately.

## Deployment

Build and publish only `dist/` on the static host. The multiplayer service runs on one machine with a mounted SQLite volume. The frontend polls the service for changes. For a different deployment, update the allowed origin in `fly.toml` and the service and site origins in `src/online.js`. Offline links in `src/arena.js` and `src/share.js` point to the live site. Local development defaults to a database named `drawstep.sqlite`. Use `DB_PATH=:memory:` for isolated testing. A static deployment alone cannot host multiplayer rooms.

## Practice model

The example decks are fictional. Imported profiles draw from a December 2026 snapshot of [Scryfall](https://scryfall.com/) data. Review assigned costs, stats and effects before playing. Check [current Standard rules and legality](https://magic.wizards.com/en/formats/standard) before entering an event.

The solo drill resolves attacks simultaneously and assigns blocks automatically. Head-to-head duels use alternating turns and one blocker per attacker. Both simplify mana, abilities and timing. Local events use simplified tiebreakers. The exercises cannot adjudicate tournament games.

Drawstep is an unofficial fan project with no affiliation with or endorsement by Wizards of the Coast. Magic: The Gathering and its card names belong to their respective owners. The original generated illustrations use the prompts in `src/artprompts.js`.

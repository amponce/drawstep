# Drawstep

[Open the live trainer](https://drawstep-umber.vercel.app)

Drawstep is an independent Magic: The Gathering practice tool for Standard players. Try the opening hand, then choose **My decks → Import deck** to practice with your own Arena or plain text list.

- **Mulligan drill** lets you choose what to bottom, check land-drop probabilities and review the next three draws.
- **Playtest** lets you compare attacks and blocks against scripted aggro, midrange and control opponents. Inspect a card before acting, follow the turn log or fast-forward opponent moves.
- **Timed match** tracks a best-of-three match with sideboarding, a configurable round clock and a history for notes.

## Build and run

Use Node.js 22 or 24. The app and its build script have no package dependencies.

```sh
npm run build
npm test
```

Open `dist/index.html` in a browser. This single file contains the application, artwork and offline card data. For static hosting, publish the `dist` directory.

The optional browser checks use Python 3 with Playwright and Chromium. Run them after building. Set `CHROMIUM_PATH` if using an existing Chromium executable. Screenshots go in `test-results/`.

```sh
python3 tests/test_ui.py
python3 tests/test_log.py
python3 tests/test_interaction.py
```

## Practice model

The sample decks are fictional. Imported cards use a December 2026 snapshot of [Scryfall](https://scryfall.com/) data. Review the assigned costs, stats and effects before playing. The trainer simplifies colored mana, abilities, timing and combat. It resolves attacks simultaneously, assigns blocks automatically and ends timed play at zero without extra turns. Check [current Standard rules and legality](https://magic.wizards.com/en/formats/standard) before entering a tournament.

Decks, notes and sessions stay in browser storage for the current site. Local files and the hosted version have separate storage.

Drawstep is an unofficial fan project and is not affiliated with or endorsed by Wizards of the Coast. Magic: The Gathering and its card names belong to their respective owners. The illustrations are original generated artwork. The prompts are in `src/artprompts.js`.

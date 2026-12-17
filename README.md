# Drawstep 2.0

[Play](https://drawstep-umber.vercel.app/) · [Learn](https://drawstep-umber.vercel.app/#learn) · [Train](https://drawstep-umber.vercel.app/#train) · [Compete](https://drawstep-umber.vercel.app/#compete) · [Analyze](https://drawstep-umber.vercel.app/#analyze)

Drawstep is an independent tournament practice tool. Play a solo drill, try a different line from a recorded turn, or invite someone to play a head-to-head exercise.

## Player profiles

All game modes support guest play. To take progress to another device, choose **Sign in → Create account**. Choose a username and a password of at least 15 characters. Save the one-time recovery code in a password manager. The service does not collect an email address. Without the password or recovery code, the account cannot be recovered.

- The signup checkbox moves this browser's guest exercise record and any available guest rating into the new profile. Leave it unchecked for a fresh start. Signing into an existing account defaults to leaving guest progress alone. **Import guest progress** merges lessons and puzzles later without changing the account rating.
- Open your portrait to edit the public display name and avatar, review your streak, sync now, change your password, sign out or delete the account. Opponents see the display name. The avatar is for your profile.
- XP is calculated once per solved exercise. Progress combines distinct completions, dated streaks and earliest recorded attempts. Older, untimed first answers are retained. Signed-in devices sync after grading, on reconnect, on focus and periodically while the page is visible. Allow the sync to finish before changing devices. The offline HTML copy supports guest play only.
- While signed in, your custom decks, sideboards, card profiles, and latest 120 saved sessions sync automatically, including recorded replays and practice notes. **My decks** and **Analyze** show the sync status. Select **Sync now** in your profile to refresh immediately. Games in progress, pass-and-play games, tournament sheets and device preferences remain local.
- Earlier versions kept a single library in each browser. Only copy those saves if they belong to you. Choose **Copy browser saves** in your profile or check the separate copy option at sign-in. This includes private notes. The original guest copies stay in the browser, visible to other people who use guest mode on that device.
- If you edit the same deck offline on two devices, a conflicting revision is kept as a second deck. Open **Other saved note version** on a session to read conflicting notes. Check that sync is complete before clearing browser data. Pending edits stay in browser storage under the current account until confirmed.
- A synced library holds up to 4 MiB, with up to 256 KiB per item, 250 main cards per deck, 400 recorded actions per game and 3,000 characters per note. If a save exceeds a limit, the affected item stays on the device and the sync status explains why.

## Reading mana costs

Spell costs appear at the top right. In the [casting lesson](https://drawstep-umber.vercel.app/#cast), Emberclaw costs `{1}{R}`. Pay one red and one mana of any type. A diamond means specifically colorless. Land symbols at the bottom show possible sources. Open a card for the breakdown or open Help for a symbol guide.

The original decks use practice costs. Matched imports show printed symbols from the offline lookup. `src/mana-data.json` adds possible land outputs and split costs from the same Scryfall snapshot. Conditional land abilities can restrict actual production. Unknown cards use their generic practice cost. Playtests, replays and duels still pay the numeric profile total without checking colors, variable costs or split modes.

## Visual coaching

[Open the walkthrough](https://drawstep-umber.vercel.app/#walkthrough) for the same turn played two ways. **Your play** shows the recorded choice. **Coach line** highlights the recommended cards and draws the cast, attack and block paths. Use the numbered steps, **Previous**, **Next** or automatic playback. In a recorded duel, hypothetical attacks show a defensive scenario, not a prediction of the opponent’s choices. All visualization is postgame. No branch writes to the original match.

- **Analyze → Match review → Watch coach** opens a supported board decision. **Match momentum** plots life totals, not win probability. Use the slider or arrow keys to inspect individual points. Solo games include the opening and recorded turn outcomes. Duels show only the visible pre-decision samples available for your seat.
- **Learn → Ability guide** explains the illustrated keyword emblems. Haste and defender are supported in solo drills. Flying, reach and trample have dashed, reference-only emblems and do not change combat. The keyword snapshot uses the same card data as the importer. Conditional and temporary abilities may differ.
- Mana trails show which lands paid for a cast. Colors follow the art, and spending stays generic. Creature motion, attack and block glows, and illustrated finishers for lethal damage respect animation preferences. Concessions, timeouts and empty draws do not trigger the lethal sequence.

## What to try

- **Play** starts with a sample hand. Import an Arena or plain text list in My decks, then practice the London mulligan, land drops, sequencing or timed matches. Select the active mode again or use **Exit drill** for the mode chooser. **Play hand** takes your current hand into a playtest. The clock includes sideboarding and ends at zero without extra turns.
- **Learn** includes ten interactive lessons. Try an answer, read the explanation and retry. **Train** rotates a daily challenge from twelve tactical puzzles. First attempts count toward skill accuracy. Select the XP badge for your streak and totals. Each lesson awards 10 XP and each puzzle awards 25 XP once on first solve.
- **Compete** has private links, a rated queue and pass-and-play. Both players choose from three practice decks, start with three lands and four spells, and alternate turns. Select attackers and assign blockers manually. Played lands and the last resolved spell stay visible. The attack paths show intended targets. Select Last combat for a breakdown, or Replay to watch the last exchange without repeating the move. In Tournament night, enter 4–16 local players and report match results to generate Swiss pairings and standings.
- **Analyze** has a sample replay plus recorded solo games. Rewind to a decision and choose **Try another line** to compare outcomes with the same draws. **Share this step** makes a link containing the full solo game and an optional comment. Anyone with that link can see the deck, opening hand and draw order. Private session notes are excluded.
- **Settings** controls the level of playtest coaching, animation, sound effects and battlefield palettes. Additional palettes unlock after one, three and five completed solo sessions. Sound is initially off. Living landscape and Animated card art can be turned off independently. Device preferences for reduced motion take priority.

## Match review

Choose **Match review** after a game or in [Analyze](https://drawstep-umber.vercel.app/#analyze). **Sample review** works without any history. Select a flagged turn in the timeline to inspect the decision. The report ranks concrete mistakes separately from tradeoffs, explains the alternative and recommends practice based on impact and repetition.

- Solo reviews cover resolved turns in every recorded game, including earlier games of a timed match. **Try this line** branches from the action in question. Alternative outcomes are measured over a single turn, not added together. The coaches compare opening choices with fresh redraws and flag a drop in early defense after sideboarding against Aggro. Older recordings may lack some of this information.
- New private and rated games capture each seat’s hand and public board only at that seat’s decisions. The server sends each seat only its own review after the game ends. Open the result to review it or return to Analyze later. Local pass-and-play offers separate seat reviews on the shared result screen. Duels that started before recording was added cannot be reconstructed.
- The coaches use bounded searches and simplified rules. A clean report does not rule out a stronger line. A recommendation is a practice exercise, not an estimate of your tournament win rate.

## Reading cards

Open [Cast a creature](https://drawstep-umber.vercel.app/#cast) to compare mana cost, power and toughness. Select a card or Details to inspect it, then Choose to submit it as an answer. The [haste lesson](https://drawstep-umber.vercel.app/#haste) highlights temporary haste with a clock. Switch between This turn and After cleanup to see the ability expire.

## Simulated coaches

[Open the coach panel](https://drawstep-umber.vercel.app/#coaches) or select **Coach panel** in Train, an opening hand, a solo playtest or a replay. Pick a decision before revealing the votes. The optional reasoning field stays in the current review. Coach picks do not change XP, your game or your rating.

Three local strategies favor damage, defense and resources. They are simulations with no human endorsement. Opening-hand coaches compare the visible hand against 256 seeded redraws from the same deck and choose bottom cards separately. A vote favors keeping if its score meets that coach’s average redraw score. The number of higher-scoring redraws is a separate descriptive statistic. Costs use generic mana.

For board decisions the panel evaluates one turn, including the scripted response, from visible cards. It considers up to four spells, limits the number of cast sequences and samples large attacks. New draws count toward hand size but their identities are hidden. The **Test** buttons in replays play out an alternative with the original draws. Coaches are unavailable during head-to-head games.

## Build and run

Use Node.js 24 with built-in SQLite. No package installation is required.

```sh
npm run build
npm test
npm start
```

Open [localhost:8080](http://localhost:8080/) in two separate browser profiles to try multiplayer. For offline practice, open the self-contained `dist/index.html` directly. Local files support pass-and-play. A separate browser profile or site has its own storage.

Run the optional browser checks with Python 3, Playwright and Chromium. Set `CHROMIUM_PATH` to choose an existing Chromium executable. The final four tests require the local server. Use a disposable database for the tests. Screenshots go to `test-results/`.

```sh
python3 tests/test_ui.py
python3 tests/test_log.py
python3 tests/test_interaction.py
python3 tests/test_v2.py
python3 tests/test_living_art.py
python3 tests/test_modes.py
python3 tests/test_coaches.py
python3 tests/test_match_review.py
python3 tests/test_visual_upgrade.py
python3 tests/test_mana_cost.py
python3 tests/test_accounts.py
python3 tests/test_combat_fx.py
python3 tests/test_life_motion.py
python3 tests/test_turn_order.py
python3 tests/test_multiplayer.py
python3 tests/test_library.py
```

## Trust and data

- Guest exercise progress, guest solo replays and guest deck lists live in browser storage. Signed-in library data is private to the account and removed from the live database when the account is deleted. Shared replay links are independent copies. The coach uses deterministic rules and recorded positions. It makes suggestions, not predictions of win probability.
- Guest online play uses a random browser identifier, which the service hashes. Clearing browser storage loses access to an unclaimed guest rating. Online duels also send the nickname, practice deck choice and actions to the server.
- Registered accounts use salted scrypt password verifiers, hashed high-entropy recovery codes, and server-side sessions. A 30-day HttpOnly cookie identifies the session. Password changes and resets revoke other sessions. A reset consumes the recovery code and issues a replacement. The service keeps the profile, exercise results, streak dates, rated record and active room. Training results are self-reported. The duel service calculates ratings independently.
- Use **Delete account** with your password to remove the profile, credentials, sessions, synced progress and rating. Finish any active game first. Anonymized results may remain visible to a prior opponent while that match is retained.
- The server deals the cards, validates actions against the current version, and returns only the requesting seat's hand. A game ends on lethal damage, an empty draw, concession, ten minutes of inactivity by the player due to act, or a draw at the turn limit. Ranked results use Elo with a starting rating of 1200 and K of 24. Friendly duels leave ratings unchanged.
- Idle private invitations expire after one hour. Completed matches expire after a day. Inactive guest profiles without matches are removed after 90 days. Registered profiles are excluded from guest cleanup. Cleanup runs while the service is awake. Backups may persist separately.

## Deployment

Deploy the compiled `dist/index.html` as `index.html` together with `vercel.json` at the deployment root. The `/account` rewrite forwards account and signed-in duel requests to the Fly service under the frontend's origin. Keep cookies, request bodies, and response bodies out of logs. Include the correct site and service addresses in `vercel.json`, `fly.toml` and `src/online.js`. The multiplayer service runs on one machine with a mounted SQLite volume. The frontend polls the service for changes. Offline links in `src/arena.js` and `src/share.js` point to the live site. Local development defaults to a database named `drawstep.sqlite`. Use `DB_PATH=:memory:` for isolated testing. A static deployment alone cannot host multiplayer rooms.

## Reading combat

**Your attack** shows your unblocked damage. **Next turn** estimates the reply, including any announced direct damage. A lethal warning updates as you choose attackers or assign duel blockers. The counters show each hit, and skipping or disabling motion immediately shows the resolved totals. Use **Last combat** for individual blocks and hits. The result and **Match review** explain why the game ended.

## Practice model

The example decks are fictional. Imported profiles draw from a December 2026 snapshot of [Scryfall](https://scryfall.com/) data. Review assigned costs, stats and effects before playing. Check [current Standard rules and legality](https://magic.wizards.com/en/formats/standard) before entering an event.

In solo drills, your attack resolves first. Lethal damage ends the game immediately. If the opponent survives, their attack resolves against your remaining blockers, followed by their scripted action. Solo blocks are automatic, strongest first. Archived version 1 replays retain simultaneous combat and the original results. New version 2 replays use alternating attacks. Head-to-head duels use alternating turns and one blocker per attacker. Both simplify mana, abilities and timing. Local events use simplified tiebreakers. The exercises cannot adjudicate tournament games.

Drawstep is an unofficial fan project with no affiliation with or endorsement by Wizards of the Coast. Magic: The Gathering and its card names belong to their respective owners. The original generated illustrations use the prompts in `src/artprompts.js`.

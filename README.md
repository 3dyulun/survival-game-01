[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/3dyulun/survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/3dyulun/survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# 🏝️ Castaway Isle

A complete original 2D survival game that plays offline in a desktop browser
from static files — no build step, no network requests, all art drawn in code
and all sounds synthesized with WebAudio.

[Play it in the make.fun bounty — best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200)

## The game

Washed up on a small procedurally generated island with nothing but a straw
hat, you gather wood, stone, berries and fiber, build a campfire before dark,
cook what you catch, and keep the wolves out of the firelight. Hunger drains
all day; starving hurts. At night the wolves come out of the dark — firelight
and torchlight hold them back, your tool drives them off, and a fallen wolf
leaves meat for the fire. Sleep in your lean-to shelter to heal and wake at
dawn. How many days can you survive?

- **Day / night cycle** with dawn, dusk, moonlight and firelight that cuts
  through the dark
- **Gathering** — palms, rocks, berry bushes and fiber grass, each with its
  own yield
- **Crafting** — campfire, torch and lean-to shelter, each with real costs
- **Cooking** — roast berries and meat at the campfire; cooked food restores
  far more hunger
- **Threats** — wolves that stalk, circle firelight and bite; starvation when
  hunger runs out
- **HUD** — health and hunger bars, day clock, inventory slots, crafting menu
  and a message log
- **Sound** — every effect synthesized live (gathering, crafting, growls,
  fire crackle, dawn chorus), with a mute toggle

## Controls

| Input | Does |
| --- | --- |
| WASD / arrows | Walk |
| E (hold) or click a node | Gather |
| Click elsewhere | Swing your tool (attack wolves) |
| 1 / 2 / 3 | Build campfire / torch / shelter |
| 4 / 5 / 6 | Eat berry / roasted berry / cooked meat |
| C | Cook raw food at a lit campfire |
| F | Feed the campfire with wood |
| R | Sleep in your shelter until dawn |
| M | Mute |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# out/ holds game/, screenshots/ and dossier.json
```

## Files

- `game/index.html` — the page and its DOM HUD
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — seeded random numbers (one seed, one island)
- `game/src/world.js` — island generation, terrain, the day/night clock
- `game/src/player.js` — movement, gathering, eating, swinging
- `game/src/creatures.js` — wolves: stalking, firelight, biting, drops
- `game/src/craft.js` — recipes, campfires, cooking, sleeping
- `game/src/render.js` — all art drawn in code, plus night lighting
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/audio.js` — WebAudio synthesized sounds
- `game/src/shots.js` — the scripted screenshot scenes
- `game/src/main.js` — boot, game loop and HUD wiring
- `main.ts` — the entry program (Node 22, stdlib only)
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit

## License

MIT — see [LICENSE](LICENSE).

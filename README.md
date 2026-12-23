# RokueQuest (web)

**[Play it in your browser](https://cagribilginer.github.io/rokuequest/)**, on a computer or a phone.

![The hero, the wizard and his star](docs/wizard.webp)

Find the rune in a dark hall. Your lantern warms up as you get closer. You carry no weapon: dash, dodge, and let your enemies hit each other.

You choose your way on a map of six floors, up to the wizard's door. After every hall you pick one of three powers. Some pairs fuse into a third power. It is a new take on [RokueQuest](https://github.com/cagribilginer/RokueQuest-A-Roguelike-Adventure-with-Java), a JavaFX game made by a team of seven at university. Plain JavaScript and Canvas, no engine and no dependencies.

The game speaks Turkish and English.

## Halls

| Hall | What it does |
| --- | --- |
| Earth | Small and calm |
| Air | Wind pushes towards pits. A dash flies over, an ogre that charges into one is gone |
| Water | The tide rises. Water slows everybody and puts out bombs and fire |
| Fire | Vents glow, then burn whoever stands on them |

The rune hides in a crate, a chest, a skull, a flask or a pillar. An empty pillar costs no light.

A crowded hall gives two powers instead of one. A healing spring gives two lives, but no power.

## The wizard

Behind the last door waits a fight in three acts: fire, water, and a floor that falls into the sky. In each act he hides a rune. It breaks his shield, and then his own star can be sent back to him with a dash.

## Enemies

| Enemy | Attack | How to use it |
| --- | --- | --- |
| Knight | Winds up, then lunges | Its sword cuts whoever stands in the way |
| Archer | Aims along a line | Step aside and let the arrow hit a friend |
| Biting chest | Pretends to be a chest, shivers now and then | |
| Imp | A fast lunge | |
| Bomber (from hall 2) | Throws a bomb, the circle shows its blast | Dash into the bomb to kick it back |
| Ogre (from hall 3) | Runs along the red lane | Tramples its friends, a wall stuns it |
| Shaman (from hall 4) | A slow spell that follows you | Lead it into another enemy |

## Run

```
npm start
```

Then open http://127.0.0.1:8137. There is nothing to install or build; `npm start` only needs Python for its small file server.

## Test

```
npm test
```

The tests build thousands of halls and maps, check every hall, enemy and power, and let bots play. A bot sees only the lantern, never the place of the rune. The clumsy bot overlooks dangers and searches by "warmer, colder"; it guards the difficulty.

## Controls

Move: WASD or arrows. Search: hold E. Dash: Space. Pause: Esc. Sound: M. On a phone the controls appear on the screen and the game is always played sideways, even when the rotation of the screen is locked. For a full screen on an iPhone, open it in Safari and add it to the home screen. Android has a button for it in the menu.

## Code

| File | Job |
| --- | --- |
| `src/hall.js` | Builds a hall from a seed |
| `src/world.js` | Rules: hero, enemies, arrows, light, rune. No drawing, no sound |
| `src/boss.js`, `src/drawboss.js` | The wizard: his rules and his picture |
| `src/text.js` | The same words in English: `?lang=en`, or `lang="en"` on the page |
| `tools/portfolio.mjs` | Copies the game into another site, in English |
| `src/path.js` | The halls and the map |
| `src/powers.js` | Powers, fusions and the cards on offer |
| `src/draw.js`, `src/light.js`, `src/art.js` | Drawing, light and shadows, sprites |
| `src/sound.js`, `src/input.js` | Sound, keyboard and touch |
| `src/main.js` | Screens and the game loop |

Asset sources are listed in [CREDITS.md](CREDITS.md).

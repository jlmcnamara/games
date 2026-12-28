# The Black Cord controls and rules

## Controls

Four buttons and a way to walk. Moves opens a picture of every move.

| Action | Player 1 | Player 2 | Gamepad | Touch |
| --- | --- | --- | --- | --- |
| Move | A, D | Left, Right | Stick or D-pad | Left and right arrows |
| Jump | W | Up | Up | Up arrow |
| Crouch | S | Down | Down | Down arrow |
| **Strike** | F or Space | J | A or X | Strike (the big button) |
| **Grab** | G | K | B or Y | Grab |
| **Guard** | H | L | LB or LT | Guard |
| **Moves** | E | P | RB | Moves |
| Pause | Esc | Esc | Start | Pause sign |
| Skip replay | Enter | Enter | Start | Skip |

- In Solo Duel both halves of the keyboard and either gamepad control the player.
- **Strike** chains by itself: jab, cross, kick. Keep it down to charge the fighter's own special blow, which lets go by itself. In the air it is a flying kick. With a weapon in hand it uses the weapon, and the button changes to say so.
- **Grab** picks one of the nine close moves for you. It works through all of them, answers an attack with the forehead flick, and beats a guard.
- **Guard** stops everything except Grab, Throw and the five close moves that seize a man, at every height. Raised just in time it parries, and it sends karaage back.
- Strike and Grab step in up to 130 units when the other man is just out of reach, and an early press is remembered for .36 seconds.
- Strike never skips a replay, so hammering it is safe. The result screen ignores buttons for its first .9 seconds.

## The Moves panel

Fifteen pictures. Red are the nine close moves, blue the other six.

| | | | | |
| --- | --- | --- | --- | --- |
| Hair pull | Noogie | Forehead flick | Punch | Kick |
| Indian burn | Wedgie | Wet willy | Sweep | Throw |
| Dead arm | Charley horse | Pink belly | Dodge | Charge |

- **Keyboard and gamepad:** press Moves, aim with the direction buttons, press Strike. Grab, Moves or Esc closes it. Guard closes it and guards at once. It opens on the last move used, so Moves then Strike repeats it. The first version's way works too: hold Moves, aim, let go.
- **Touch:** tap Moves, tap a picture. The cross closes it.
- **Solo Duel:** the fight waits while the panel is open.
- **Local Versus:** each man has a panel of his own on his own side, and the fight goes on. A guard held before opening it stays up while he chooses.
- **He does exactly that move.** He runs in, waits for an opening and tries again if he is stopped, for up to 3 seconds (`choiceTime` in `combat.js`). Another button, or a step back, calls it off. The move he is about to do is named under his health bar.
- **The weapon stays in his hand.** Only Strike uses it up.
- Dead arm, charley horse, pink belly and forehead flick cannot pass a guard. He waits for it to drop.
- A Kick or Punch picked in mid-air is the flying kick. Dodge from the panel goes backwards.

## Quick ways to the same moves

| Move | Player 1 | Player 2 | Gamepad | Touch |
| --- | --- | --- | --- | --- |
| Low punch | S + F | Down + J | Down + A | Down arrow + Strike |
| Sweep | S + G | Down + K | Down + B | Down arrow + Grab |
| Dodge, either way | R, or H + tap A or D | U, or L + tap Left or Right | LB + tap a side | Guard + tap a side arrow |
| Throw | T | I | Moves | Moves |
| Charge, hold and let go | Y, or hold F | O, or hold J | RT, or hold A | Hold Strike |
| Flying kick | W, then F | Up, then J | Up, then A | Up arrow, then Strike |

All of these also work with a weapon in hand, except that holding Strike uses the weapon. With karaage in hand the flying kick is on Grab, because Strike throws in the air as well.

## From the first version to this one

| First version | Now |
| --- | --- |
| Light: jab, then cross | Strike, or Punch in the panel |
| Heavy: kick | Third Strike of a combo, or Kick in the panel |
| Crouch, low light, sweep, ducking under jabs | Crouch, with Strike or Grab |
| Flying kick | Jump, then Strike |
| Dodge, Throw, Charge | Their old keys, the quick ways above and the panel |
| Nine close moves by name | The panel. Grab still picks one by itself |
| Block and parry | Guard |

Everything is in `input.js` (keys and buttons), `picker.js` (the panel and its pictures) and in `combat.js`: `Duel.plan` is what a press turns into, `Duel.follow` carries out a picked move.

## Weapons

They rise out of the mud on their own, beside the man they are meant for. Walking into one takes it. Left alone for a second, it slides to him. There is nothing to open or pick, and each man holds one at a time. Beef comes first, then the two take turns.

| | Wagyu Beef Roundhouse | Karaage Throwing Stars |
| --- | --- | --- |
| Uses | 2 blows. A swing at the air is free | 6 throws. Keep Strike down to go on throwing |
| Damage | 20 each, and it knocks him off his feet | 6 each |
| Reach | 322 units, 426 with the step | The whole pit |
| Guard | Stops it, at a high cost to the guard bar | Stops it. A parry returns it |

Values are in `weapons` in `techniques.js`. Pickup distance and timing are in `pickup` in `combat.js`.

## Difficulty

`levels` in `ai.js`. Local Versus uses `versusRules` in `combat.js`, which are the same for both men.

| | Easy | Normal (default) | Hard |
| --- | --- | --- | --- |
| Seconds between the opponent's decisions | .52 | .40 | .29 |
| Answers an attack | 12% | 24% | 40% |
| Player's damage, opponent's damage | x1.2, x.6 | x1.05, x.8 | x1, x.92 |
| Player's first weapon, then every | 1.2 s, 2.4 s | 1.4 s, 2.4 s | 2 s, 3.4 s |
| Opponent's first weapon | never | 13 s | 8 s |

The page saves only the two sound switches, never the difficulty. Everybody starts on this Normal, also with settings saved by an older version.

`node casual.mjs` measures this. Its player sees the fight .3 seconds late, decides about twice a second, presses attack buttons at random and guards now and then. `node casual.mjs --before <folder>` runs the same player on an older copy of the source. It is a yardstick for comparing versions, not a promise about a person.

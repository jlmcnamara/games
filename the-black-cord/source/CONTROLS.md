# The Black Cord controls and rules

## Controls

Three buttons and a way to walk. There is no move menu.

| Action | Player 1 | Player 2 | Gamepad | Touch |
| --- | --- | --- | --- | --- |
| Move | A, D | Left, Right | Stick or D-pad | Left and right arrows |
| Jump | W | Up | Up | Up arrow |
| **Strike** | F or Space | J | A or X | Strike (the big button) |
| **Grab** | G | K | B or Y | Grab |
| **Guard** | H | L | Any shoulder or trigger | Guard |
| Pause | Esc | Esc | Start | Pause sign |
| Skip replay | Enter | Enter | Start | Skip |

- In Solo Duel both halves of the keyboard and either gamepad control the player.
- **Strike** chains by itself: jab, cross, kick. Keep it down to charge the fighter's own special blow, which lets go by itself. In the air it is a flying kick. With a weapon in hand it uses the weapon, and the button changes to say so.
- **Grab** picks one of the nine close moves. It works through all of them, answers an attack with the forehead flick, and beats a guard.
- **Guard** stops everything except Grab, at every height. Raised just in time it parries, and it sends karaage back.
- Strike and Grab step in up to 130 units when the other man is just out of reach, and an early press is remembered for .36 seconds.
- Strike never skips a replay, so hammering it is safe. The result screen ignores buttons for its first .9 seconds.

Everything is in `input.js` (keys and buttons) and `Duel.plan` in `combat.js` (what a press turns into).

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

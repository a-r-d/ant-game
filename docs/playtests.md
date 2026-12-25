# How to test The Twig

[Colony experiments](simulation.md) · [Competitive rules](prototype.md) · [Full game design](design.md) · [Rust test patterns](rust.md#test-patterns)

The [standalone experiments](simulation.md) cover individual economies and competition for patches. Full matches, visual quality and human enjoyment remain untested. Keep three separate questions in view.

## Watch first

Open a visible browser window on a colony already at work. Let a new viewer watch with the controls hidden and no assignment. Offer a fixed view, slow automatic camera and manual follow. Don't ask the viewer to wait out a timer.

- **Attention.** Which moment, if any, makes them lean in, follow a worker or stay after they know they can leave? Ask what they would want left running on a second screen. Record when motion, repetition or interruptions become tiring.
- **Understanding.** Show a real change of trail with no overlay. Ask where the workers were going, what changed and what the viewer expects next. A person can enjoy watching without understanding the economy.
- **Continuity.** Leave Automatic running for two hours with the HUD hidden. Include a depleted plant, a blocked path and a colony milestone. Watch for false loops, lost subjects, stalled activity, intrusive prompts, thermal load and memory growth. Test a fixed camera separately. No click should be necessary to continue.

## Step in once

Replay a saved fork in the trail. Let someone favor the other plant, watch the result and hand control back. Verify the preferred route changes, the camera stays with a selected carrier, existing trips finish, and the colony handles the next depletion without help. Ask what they changed and whether they wanted to try another choice. Compare with a hands-off run from the same state.

## Competitive checks

The paper estimates below use game time, an unobstructed route and no losses unless stated otherwise. The original score targets are controls for this separate test.

## Does the economy have room for a game?

**Opening.** Thirty adults consume 6 food per minute. At 30 seconds the colony has spent 3 on upkeep and 17 on the first five Balanced brood items. That leaves 4 of the starting 24 food just as the first leaves arrive. The first adult can emerge at 1:06. If new players lose ants before noticing a late return, improve the route preview and opening prompt before adding free resources.

**Why expand?** The most food the home shrub could provide in 18 minutes is 60 initial fragments plus 180 regrown. Add 24 starting food and the total is 264. The cheapest 90 additional adults cost 270 before any upkeep. Staying home cannot earn population victory. Once the initial leaves run out, the shrub can support 50 adults at maintenance or help a smaller colony rebuild.

**Why fight or build?** A worker with a one-minute round trip brings back at most one fragment per minute. Multiply the number of workers by 60 divided by trip seconds, then apply the route limit. The table assumes a depleted shrub producing 10 per minute alongside the chosen tree route. At 120 adults, upkeep is 24 per minute.

| Sustained harvest | Workers needed for both routes | Food/min | Surplus/min at 120 adults |
| --- | ---: | ---: | ---: |
| Shrub only | 5 | 10 | −14 |
| Shrub and half of a busy neutral twig | 26 | 31 | 7 |
| Shrub and ordinary ford | 42 | 32 | 8 |
| Shrub and cleared ford | 45 | 42 | 18 |
| Shrub and exclusive twig | 47 | 52 | 28 |

The garden can handle 60 per minute. A monopoly on the twig pays for about three more Balanced adults per minute than a cleared ford at this size. A fight that costs six extra soldiers takes roughly two minutes of that advantage to repay in headcount, and longer if the crossing stays closed.

**Can the slower player catch up?** Suppose a colony reaches 80 adults at minute seven with 45 workers, a finished highway and steady deliveries. At the target population's upkeep, the ford and shrub leave 18 food a minute. Five Balanced adults cost 17. At five new brood commitments per minute, allow eight minutes to commit 40 more, one minute to mature and 90 seconds to hold. That gives a finish around 17:30. The margin is narrow. Verify the starting position is attainable and that bursts of spending, queueing and losses don't make this route a trap.

**Earliest population win.** One commitment every six seconds starting at 0:06 puts the 90th at 9:00. Add a minute for maturation and 90 seconds for the hold. An unbroken nursery cannot win before 11:30. A faster result indicates a counting or timing error. Queen victories can happen earlier.

**Can a raid matter?** A force leaving home when the countdown begins has 40 seconds of travel and 30 seconds of breach time, leaving 20 seconds for combat. Soldiers returning from the twig add 15 seconds to the trip. As a check, 16 attackers against 8 defenders become 14 against 4 after five seconds, then 13 against 0 after ten. Without reinforcements the queen falls 80 seconds after departure. Starting with six soldiers prevents an immediate breach.

## Where the rules could fail

| Suspected problem | Evidence to look for | First change to try if confirmed |
| --- | --- | --- |
| Clearing the ford is automatic | Every strong opening starts construction even when planning to hold the twig. Eight builders cost little once routes are saturated. | Make the decision compete for scarce labor earlier, or test a slower construction time. |
| The first fight decides everything | The loser cannot contest the lead even after quickly switching to the ford. | Reduce combat losses or shorten the unfinished detour. |
| The leader can ignore the endgame | A full 60-food reserve covers 150 seconds of upkeep at 120 adults before new commitments. A late blockade alone may be ineffective. | Test a longer public warning or a smaller reserve before adding another objective. |
| The Soldiers policy always wins | Early attackers can keep the crossing and breach a defended nest without sacrificing growth. | Raise the cost or maturation time of soldiers. |
| Workers become scenery | Most workers wait at home for several minutes while the optimal order stays unchanged. | Test additional productive route capacity or a useful competing job. Avoid adding busywork. |
| The player wins by frantic clicking | Repeated withdrawals avoid exchanges indefinitely or orders flip faster than units can travel. | Preserve combat progress across short retreats or make disengagement take time. |

Change one variable at a time. Keep the old match orders so the same situation can be replayed after a change.

## Checks before a human playtest

| Situation to reproduce | Required outcome |
| --- | --- |
| Two workers request the last fragment, then the first is recalled | A fragment can be claimed, carried and credited only once. Cancellation releases a claim. Regrowth makes the plant usable again. |
| Stop a busy trail, block the twig during a return and swap routes twice | Every worker finishes, flees, waits for a stated reason or takes a valid new job. No lost identity, phantom cargo or permanent queue. |
| Suspend a half-finished highway and recall all builders | Work stops, the route stays slow and resuming preserves progress. The completed upgrade benefits only the intended approach. |
| No food, late deliveries, full storage and four surviving workers | No negative food or hidden production. Surviving workers can harvest again. Paused brood resumes. Overflow is accounted for. |
| Two nests with matching local positions, one under attack | No defenders in the other nest respond to an enemy absent from their own entrance. Orders at one nest cannot spend the other's food. |
| Identical forces at the twig, then unequal forces at an entrance | Simultaneous losses, correct survivors, immediate change in passage rights and the expected breach timer. A timely recall can save the queen. |
| Dip to 119 adults or miss upkeep at 89 seconds | Countdown resets with a visible reason. Regaining eligibility starts from zero. |
| Both queens fall, both holds finish, or dusk coincides with a breach | Apply the published priority and tie rules regardless of which colony is updated first. No further changes after the result. |
| Pause, queue orders, hide the tab, resume, restart and swap sides | No elapsed game time while paused, stale orders, clock jumps or state carried between matches. |
| Replay the same timed orders in native Rust and browser Wasm, then vary speed and camera position | At common ticks, births, deliveries, casualties, win reason and final game time agree. Mirrored input with mirrored first crossing access produces a mirrored result. |

For a stuck ant, inspect its current order, destination, claim, last successful movement and reason for waiting in the live scene. Check the colony's delivery totals too. Correct totals alone don't prove that what the player sees makes sense.

## Performance and visual checks

Use the [architecture budgets and reference devices](architecture.md#performance-budgets-and-evidence). Record hardware, browser, build, resolution and speed with every result. The match check below adds decisions, combat and economic activity to the visual checks in the [1,000-worker scene](graphics-milestone.md#acceptance-run). Keep separate results for the two workloads.

- Use a repeatable 60-second scene with approximately 400 adults across both sides, near the maximum this nursery could produce by dusk. Include traffic, a clash and a follow-camera trip. Test normal and double speed after warm-up.
- Record median and 95th percentile frame times, simulation cost, rendering cost and memory across rematches. Aim for a 95th percentile frame time near 16.7 ms at normal speed. Check a second, lower-powered device before choosing quality settings.
- Inspect the same action overhead and at ant height. Verify that leaf direction, colony identity and a blocked route remain understandable with overlays off. Check that a selected worker keeps her identity through a crowd and that losing her ends follow mode gracefully.

## First competitive playtest

1. Run three separate openings against the same rival. Contest the twig in one match, clear the ford early in another, and prioritize soldiers for a raid in the third. Repeat each from the other side. Also try marking only the shrub and issuing no further orders to verify that the rival can finish a match without help.
2. Give five first-time players only the in-game prompt. Observe the first harvest, the first disruption and whether they notice the approaching win. Avoid coaching. Offer a rematch from the opposite bank.
3. Record the opening, side, first delivery, first conflict, route changes, highway completion, adult counts every minute, time spent hungry, combat losses, winner, time and reason. Note where an order failed to do what the player expected.
4. Ask “What made the other colony dangerous?”, “When did you change your plan?” and “What would you try next time?” Ask them to point to the relevant place on the map.

Record comprehension, enjoyment and balance separately. Can four of five get leaves home and explain the first disruption unaided? How many ask for a rematch before being offered one, and what would they try next? Can at least two openings win against the same opponent, and can both victory paths occur in ordinary play? Five sessions can expose confusion. They cannot establish competitive balance. Apply these findings to the match only. Someone who prefers to return to watching is a successful user of the game.

If the trail is hard to read, improve the motion and feedback first. If players understand it but make the same choice every time, change the tradeoffs before building out the underground world.

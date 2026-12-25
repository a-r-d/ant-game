# Can the colony hold your attention without a player?

[Project goals](design.md) · [Original match rules](prototype.md) · [Graphics milestone](graphics-milestone.md) · [Playtests](playtests.md)

*First exploratory runs · December 2026*

The [headless Rust simulation](headless.md) now connects these two experiments. This page preserves the earlier results and assumptions.

**The most promising scene was a change of trail.** One patch of foliage ran low. New workers started taking the short path to another plant. The old carriers were still walking home when the first new leaves arrived. For a minute the garden got a rush of deliveries, then the old trail went quiet. No combat, weather event or player command caused it.

That's the first change I'd like to see rendered. A single crossing can look spectacular, but a fork lets you see a colony change its mind.

## What ran

A standalone Rust experiment outside the game repository tested two questions separately. The first model tracks **one colony** with timed trips, food, brood and labor. The second tests **two colonies** claiming foliage from shared patches under heavy demand. It isolates how a trail gets selected. It does not run two full economies against each other.

These are deterministic comparisons under invented game rules. They cannot establish what real ants do, whether a match is balanced or whether a human will enjoy watching. The counts below describe the cases tested, not estimated probabilities.

### A morning at the fork

In the single-colony model, compare an unlimited tree with three patches. Each patch starts with 120 fragments and regrows 14 per minute up to that limit. Workers use one main patch until its unclaimed leaves run out, then choose the fullest. The three patches collectively replace 42 fragments per minute, matching the main route's capacity. The home shrub is always available. Observe the second hour of a two-hour run to get past the founding rush.

| Main harvest | Food reserved before starting brood | Deliveries including shrub | Destination changes | Adults lost to shortage |
| --- | ---: | ---: | ---: | ---: |
| One unlimited tree, 60 s trips | 10 s of upkeep | 3,120 | 0 | 0 |
| Three patches, all 60 s | 10 s | 3,120 | 14 | 0 |
| Three patches, 45 / 60 / 75 s | 10 s | 3,131 | 14 | 12 |
| Same unequal trips | 60 s | 3,130 | 14 | 0 |

The first two runs delivered exactly the same amount. Only one had a reason for the trail to move. The third delivered slightly more over the hour yet lost adults because food arrived in bursts. A larger reserve absorbed those gaps. This suggests a useful job for automatic management and a reason for a player to build a shortcut.

Here is the actual changeover in the fourth run. Counts are completed trips in each minute. The destinations correspond to different round-trip times. The home shrub supplied another ten fragments in each minute.

| Minute ending | 75 s patch | 45 s patch | Fragments waiting at garden |
| --- | ---: | ---: | ---: |
| 65 | 42 | 0 | 0 |
| 66 | 42 | 2 | 2 |
| 67 | 19 | 42 | 13 |
| 68 | 0 | 42 | 5 |
| 69 | 0 | 42 | 0 |

In a rendered scene, keep the last carriers on the old path. Let the viewer choose one of them. Once she reaches home, she can join her sisters on the new trail.

### What if the twig closes?

The test stopped new departures across the twig while allowing existing trips to finish. Try six start times from minute 12 through 22, two minutes apart, and four durations from three through six minutes. Each policy sees the same 24 disruptions. Count losses from closure through five minutes after reopening. The colony keeps growing past match victory for this experiment.

| Response | Reserve | Cases with deaths | Total deaths across 24 cases |
| --- | ---: | ---: | ---: |
| Wait for the twig, keep using the shrub | 10 s | 24 | 471 |
| Immediately divert to the ford | 10 s | 24 | 137 |
| Immediately divert to the ford | 60 s | 6 | 13 |
| Divert and start clearing the ford on closure | 60 s | 0 | 0 |

A colony should be able to handle an ordinary obstruction. Try automatic rerouting and a reserve first. Keep clearing as a decision to investigate. In these late closures, spare labor makes building extremely cheap. Test an early closure when those same eight builders would otherwise be carrying leaves. The model also gives the colony instant knowledge of a closure and lets every existing carrier get home. Both assumptions favor recovery.

### Where do the extra workers go?

On the uncontested twig, 47 of 117 adults were unassigned workers at minute ten. During the second hour with one unlimited tree, **77% of worker time was unassigned**. This model only gives workers hauling and road work. Garden and brood care happen automatically without labor. The finding exposes a hole in those rules. It does not mean every resting ant needs a chore.

A second experiment stopped adding permanent workers at 70, enough to staff the longest route with some slack. Simply stopping growth left the garden processing 1,044 of 2,872 deliveries in the second hour and rejecting 1,828. That is a lot of movement with no purpose.

For comparison, spending surplus on reproductive brood at eight food per nursery place let the garden process 3,131 fragments with no overflow. Roughly a third of worker time remained free. Both runs used the unequal routes, 120-fragment patches and 60 seconds of reserve. The reproductive model removes each mature offspring immediately and gives it no future upkeep. It is an intentionally simple way to test a use for surplus. **It does not test a mating flight, a victory condition or an appropriate colony size.**

Next compare demand-aware dispatch, garden labor, nursery care and periodic reproduction. A quiet interval between harvests could be beautiful. Sending workers out to throw away leaves is a poor substitute.

### Two colonies can make a trail flicker

In the separate competition test, each nest attempts 42 claims per minute across three shared patches. When its current patch is empty, a colony can switch only if another has enough unclaimed fragments. Otherwise it waits and may harvest regrowth on its current patch. Both colonies use the same rule. First choice alternates.

Vary patch capacity (90, 120, 180), regrowth per plant (14, 20, 24 per minute) and whether the colonies start together. For each threshold, pool the second hour from the same 18 two-colony cases. A change counts when a colony changes its dispatch target. A claim reserves a fragment. This test omits travel, delivery, hunger and combat.

| Minimum stock to switch | Target changes across both colonies and all cases | Total claims | Largest gap between the two harvests in a case |
| --- | ---: | ---: | ---: |
| 1 | 36,840 | 62,640 | 0 |
| 15 | 1,639 | 62,648 | 31 |
| 30 | 832 | 62,664 | 77 |
| 60 | 373 | 62,682 | 1,200 |

Chasing the first regrown fragment yielded frantic switching. At 30 fragments, the number of switches fell about 98% with essentially unchanged overall harvest. At 60, one case split 2,400 to 1,200 despite identical policies. The totals hide both instability and unfairness. The colonies have no scouting delay or cost to reroute here. Test a range of thresholds and a scent that fades over time before choosing a rule.

## What about the competitive critique?

Keep [The Twig](prototype.md) as a control. A lone colony on its own twig completed the population hold at 11:48. On the ford, clearing at 0:00, 1:30 or 5:00 gave 14:06, 14:36 or 15:18. The uncleared ford never reached the goal by dusk. These are solo timings under the approximations below. They support investigating whether clearing is compulsory. They are not wins against a rival.

A few other concerns follow directly from the draft. A 15-second return beats a 40-second raid warning by 25 seconds. Averaged over full sequences, Soldiers costs 4 food per birth against 3.4 for Balanced, about 18% more for the same nursery time. Rounding up means one defender and four defenders each inflict one casualty in a single exchange.

**Still untested** are the opening soldier rush, reinforcement timing, a one-soldier lead, rival policy failures and the comparative fun of victory types. Before adopting any fix, replay both sides with mirrored openings, vary one rule and log losses, opportunities to respond and recoveries. Try supply-line interception with a protected fallback. Compare population with costly reproduction as a match objective. Keep combat optional in the observation tests.

## Original plan for the next simulation milestone

1. **One continuous colony.** Couple finite plants, delayed discovery, individual claims, care work and replenishable stores. Run for two hours without a player. Track useful deliveries, overflow, resting workers, route lifetimes and shortages. Investigate long stretches of unchanging traffic and rapid oscillation.
2. **One decision.** Fork the same saved state into automatic play and a single player preference for another patch. Keep weather and growth inputs the same. Hand control back mid-trip. Check that cargo, workers and unfinished construction survive. Identify a visible consequence and when it fades.
3. **Two complete economies.** Connect the shared patch experiment to the food model. Swap sides, stagger discovery, block a trail and try one extra soldier. Compare coexistence, recovery, dominance and collapse. Keep trace examples of a thriving forest, a quiet one and a failure.
4. **Show the evidence.** Save a short trace of a trail switching, a delayed return and a recovery. Use one for the [first live graphics scene](graphics-milestone.md). Have a viewer explain what changed with the HUD hidden. Use a simple route plot to diagnose confusing traffic if helpful. A separate 2D game is unnecessary.

## Scope and reproducibility

The standalone model uses one-second steps, 24 workers, six soldiers, 24 food and Balanced brood. It uses the [draft travel times, food costs, upkeep, nursery and shortage rules](prototype.md#rules-for-the-baseline-match). The home shrub opens immediately. The remote route opens at 45 seconds and gets first choice of a free worker. A worker reserves the leaf when dispatched. Each route can start at most one trip per second, subject to its longer-run limit. The garden processes one fragment per second, including newly delivered leaves. Each loss follows ten accumulated seconds of unpaid upkeep. Road builders take ten seconds to reach the site, contribute 480 worker-seconds and walk home.

The full sweep used six route baselines, 384 closure cases, 21 canopy cases, 30 investment cases and 72 paired patch cases, plus mirrored checks. These are parameter combinations, some with the same inputs. The model checks food, cargo, brood and adult accounting every second. It has no 3D positions, local avoidance, battle logic, parasites, aging or player data. The source and raw tables are kept outside the game code.

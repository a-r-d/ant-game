# Competitive prototype · The Twig

[Project goals](design.md) · [Colony experiments](simulation.md) · [Architecture](architecture.md) · [First graphics milestone](graphics-milestone.md) · [Balance checks and playtests](playtests.md)

**Baseline for comparison.** This document preserves the first competitive rules so we can tell what changes in a new experiment. The paused opening, manual orders, 18-minute clock and end screen apply only to this match. Automatic viewing starts without a click and continues across colony milestones. Simulate colony life first. Decide which competitive rules to keep after that.

**Question to answer:** When another colony interrupts the line of leaves coming home, is it fun to decide whether to fight, build a way around or attack somewhere else?

One person plays one computer rival on the same small 3D map. The opening should take seconds to understand. A match lasts at most 18 minutes of game time. Everything here is a proposed starting rule for a prototype. Playtest results take precedence over the numbers.

## What the player sees

Open directly over two nests beside a creek. The camera settles on yours. Workers are ready at the entrance. A short prompt reads “Mark the nearby shrub to feed your garden.” Start paused. The first harvest order starts the clock. The opponent gets no head start.

1. **First minute.** Click the shrub. A column streams out. At 30 seconds, the first fragment comes back, drops into the garden and starts to become food. Select its carrier and follow her next trip. The nursery already shows when the first new adult will emerge.
2. **Minutes 1 to 4.** The shrub visibly thins. A rich tree across the creek offers two approaches. See both trip times before choosing. Watch the rival's soldiers head for the twig.
3. **Minutes 4 to 10.** Contest the shortcut, clear a highway to your ford or threaten the rival nest. Read the result in returning leaves, losses and brood production. A change in strategy takes time because everyone has to walk.
4. **Closing minutes.** A public countdown identifies a colony about to win. Can a raid reach it in time? If you are ahead, do you recall the soldiers holding the twig?

These are expected decisions, not scripted events. Both sides can pursue the tree immediately. At the result screen, show the cause of victory, population over time, deliveries and losses, with **Rematch** and **Swap sides**.

## The map

Use one hand-built, mirrored patch of Belizean forest floor. The nests sit on the near bank. A fallen twig leads to the tree on the far bank. Each side also has a longer approach over shallow stones. Give the rival a different silhouette marker and trail pattern as well as a different color.

```mermaid
flowchart TD
    Tree["Shared tree"]
    WestFord["West ford"] --- Tree
    Twig["Contested twig"] --- Tree
    EastFord["East ford"] --- Tree
    WestNest["West nest"] --- WestFord
    WestNest --- Twig
    EastNest["East nest"] --- Twig
    EastNest --- EastFord
    WestShrub["West shrub"] --- WestNest
    EastShrub["East shrub"] --- EastNest
    WestNest ---|Raiding path along the bank| EastNest
```

- **Home shrub.** Each side has its own sheltered source. A flush of leaves funds the opening. Slow regrowth always supports a small recovery force.
- **Shared tree.** The canopy has enough leaves for the entire match. Competition is over the efficient crossing. Each colony has one active tree route, via the twig or its own ford. Both can keep harvesting their home shrub.
- **Twig.** A single narrow passage shared by both sides. The soldiers at its mouth decide who can pass. With no guards, workers from both colonies can use it.
- **Ford.** Longer but reliable. The approach on your bank can be cleared into a highway. The far bank has separated harvesting areas, so a guard on the twig cannot shut down the ford.
- **Bank path.** Soldiers can always reach the opposing entrance without owning the twig. Only soldiers use this path. Combat takes place at the twig and entrances. No interception on connecting paths in this version.

Use visible, curved routes on real 3D terrain. Restrict orders to these connections for now. Both players see the whole map. A glance should explain why one line of leaves is shorter, slower or suddenly empty.

## Orders and feedback

| Input | Effect | Feedback before or after committing |
| --- | --- | --- |
| Click a plant, then **Harvest** | Start a home trail or choose a tree approach. Click the alternative crossing to reroute. | Highlight both paths, current guards, trip time and likely deliveries per minute. |
| Select a trail, choose **Normal**, **Priority** or **Stop** | Request workers with weights 1, 2 or 0. | Show committed workers, returns in the last minute and any limit on new departures. |
| Click your ford, then **Clear highway** | Assign up to eight workers. Suspend or resume at any time. | Show builders, progress, lost hauling capacity and estimated time saved per trip. |
| Click the twig or enemy nest, then **Guard** or **Raid** | Send half or all available soldiers to that target. One away order at a time. | Preview travel time and how many soldiers will be left at home. |
| Click your nest | Recall soldiers or change brood policy to Workers, Balanced or Soldiers. | Show returning defenders, food, upkeep, queued brood and hatch times. |
| Click an ant, then **Follow** | Track the same ant until released. | Show colony, task, destination, load and why she is waiting or fleeing. |
| Drag terrain, wheel to zoom, right-drag to orbit | Move from overhead view down to a carrier's height. | Home key returns to the nest. Escape cancels a pending order or leaves follow mode. |
| Space, 1, 2 | Pause or resume, normal speed, double speed. | While paused, inspect and edit orders. Nothing moves or matures until time resumes. |

Keep the colony strip small. Show living adults by type, food reserve and trend, leaves arriving per minute, brood policy, time to dusk and both victory indicators. A trail or nest opens the detail behind a number. Surface persistent threats at their location with a jump-to button. Never steal the camera from a player following an ant.

After the opening, a manual pause stays paused until the player resumes. Pause when the tab is hidden. A new match clears all old orders, selections, timers and queued work.

## Rules for the baseline match

### Workers, routes and construction

Each side starts with **24 workers, 6 soldiers, 1 queen and 24 food**. A worker cuts and carries one fragment per trip. The queen and indoor processes live in a nest panel. No underground movement is needed yet.

| Source or route | Round trip with no queue | Supply or delivery limit |
| --- | ---: | --- |
| Home shrub | 30 s | 60 initial fragments, regrows 10/min up to 60 |
| Tree via twig | 60 s | 42 fragments/min across both colonies combined |
| Tree via ford | 100 s | 22 fragments/min for that side |
| Tree via cleared ford | 75 s | 32 fragments/min for that side |

Times include cutting and unloading. The limits are sustained rates. Space departures and reserve crossing capacity to avoid crowds of workers waiting inside one another. At a neutral twig alternate available slots between waiting sides, giving unused slots to the other. Alternate the first slot between mirrored tests.

- Split workers between active trails in proportion to their weights after accounting for builders. Rebalance as workers return. Redistribute when a trail is saturated or a plant has no unclaimed leaves. Reserve one fragment per trip. Release abandoned claims. Unassigned workers wait visibly at home.
- Traffic reinforces the visible scent. Old scent fades after a reroute. Explicit orders take priority. Changing an order affects future trips immediately. Loaded ants finish safely, empty ants turn back at the next junction. No teleporting or duplicate cargo.
- An enemy guard closes the twig to your workers, including during a fight. Halt new departures there. Workers caught at the crossing drop their cargo and flee. Workers still on the far bank return via their ford. Reassign free workers to the shrub if active. Show **Twig blocked · Use ford**. Resume the requested route when safe unless the player changed it.
- Clearing the ford costs 480 worker-seconds on site. Send the next eight available workers, always leaving at least four for harvest. Eight workers take 60 seconds plus travel. Use a site 10 seconds from home. Suspension sends builders home and preserves progress. Only a finished highway improves speed and capacity. Show litter being hauled away and a wider path emerging. The highway lasts for the match.

### Garden, brood and shortages

| Rule | Starting value |
| --- | --- |
| Garden | Accept only delivered fragments. Process one per second into one food. Wait if the food reserve is full. |
| Reserves | Up to 60 food and 20 waiting fragments. Pause dispatch when both are full. Show overflow and discard any excess on arrival. |
| Adult upkeep | 0.2 food per worker or soldier per minute, charged continuously. The queen has no separate upkeep. |
| Nursery | Ten places, initially empty. Starting at 0:06, start at most one brood item every 6 seconds if fed and a place is open. It matures 60 seconds later. Free completed places before starting new brood on the same step. |
| Cost at commitment | 3 food per worker, 5 per soldier. The purchase must leave at least 10 seconds of adult upkeep in reserve. No refund or change of caste. |
| Brood policy | **Workers** produces workers only. **Balanced** (default) produces four workers then one soldier. **Soldiers** alternates a soldier and a worker. |
| Shortage | Missed upkeep pauses new commitments and the maturation clock. Every 10 accumulated seconds of unpaid upkeep costs one adult, soldiers first. Spare the last four workers. |

Keep fractional food internally. Feed adults before starting brood. Never go into debt. When upkeep is covered again, resume immediately. Preserve progress toward the next loss across brief gaps in a shortage. The sheltered shrub and four surviving workers make recovery possible. If there are no orders, tell the player how to restart harvesting. If a worker dies, release her claims, record any lost cargo and end camera follow with a brief explanation.

Keep a separate position in each brood policy's sequence. Changing a policy applies only to future commitments. A failed commitment waits for the next six-second opportunity and does not advance the sequence. New workers enter the normal labor pool. New soldiers obey the current defense order.

### Soldiers and the queen

- Soldiers guard home by default. Half rounds down for the away force. Recalculate the requested split as soldiers emerge or die. Replace casualties from home if the order calls for it. Soldiers outside the nest must return through it to change fronts.
- The twig is 15 seconds from either nest. A raid takes 40 seconds to reach the other nest. Telegraph it at departure. A retreat reverses travel from the current position. A raider already at the enemy nest takes the full 40 seconds to get back.
- When opposing soldiers meet at a combat site, resolve a simultaneous exchange every five seconds of contact. Each side loses one soldier per four opposing soldiers, rounding up, capped by its own force. Use the counts before losses. Show the clash, casualties and current advantage. Withdrawals end contact when soldiers leave the site.
- Workers retreat from combat at the twig. In this slice their losses come from shortages. The sheltered home trail stays open during a raid. Soldiers can kill a queen only at her entrance.
- **Breach.** Eight or more enemy soldiers at an undefended entrance build one second of breach progress per second. At 30 seconds the queen dies. Any defender or a smaller attacking force stops progress. Recover one second per second while the condition is false, down to zero. Show the meter to both sides. Six starting soldiers cannot win a rush on their own.

### Ending the match

Resolve both colonies' movement, deliveries, fighting, upkeep, births and losses for the same simulation step before evaluating results. Count only living adult workers and soldiers, wherever they are.

1. **Queen defeat takes precedence.** A surviving queen wins if her rival dies. If both die in the same step, draw.
2. **Population.** Hold at least 120 adults with upkeep paid for 90 uninterrupted seconds. Falling below either requirement resets the countdown. Show the requirement, the countdown and the cause of any reset. If both finish together, compare living adults, then draw if equal.
3. **Dusk.** At 18 minutes, after checking the above, the larger surviving adult population wins. Equal populations draw. Freeze the world and allow inspection or a restart.

The shorter match and smaller populations make iteration practical. Keep population victory for the control run. Compare it with the cost and vulnerability of reproduction before settling on an objective.

## Computer opponent

Give the rival the same visible information, routes, costs and commands as the player. No free leaves, instant redeployment or knowledge of unissued orders. Start with a predictable opponent so a rematch teaches something.

Open on the shrub with Balanced brood. At 45 seconds, request the tree via the twig, give it priority and send half the soldiers to guard it. Reconsider every five seconds of game time, using the first applicable response in each group.

| Area | Response |
| --- | --- |
| Food | Keep the shrub active. If the twig is blocked for 15 seconds, use the ford. After 30 seconds on the ford, start clearing if there are at least 16 workers and 12 food. Suspend below 6 food. Try the twig again if it stays clear for 30 seconds. |
| Brood | Choose Workers below 16 workers. Otherwise choose Soldiers during an incoming raid or while outnumbered at the twig. Use Balanced at other times. |
| Defense | Recall on an approaching raid. Stay home until the attackers withdraw or die. |
| Attack | If safe at home, raid with all soldiers when the rival has started its countdown or has fewer than eight soldiers at the entrance, provided the expected survivors can breach. Withdraw if the attack can no longer breach and has no reinforcements on the way. |
| Crossing | Otherwise guard with half if using the twig. If that would immediately lose to the visible guard, take the ford and keep soldiers home. |

For the initial attack estimate, compare the attacking count against all visible defenders at home or able to return within 40 seconds. Apply the same exchange rule as combat. Require eight survivors. Reevaluate after arrivals and casualties. Keep a viable raid active through the breach. Do not cancel an order just because its opening trigger disappeared.

Defense overrides attack, which overrides crossing orders. Limit voluntary switches of front to once every 30 seconds. A threat to the nest always interrupts. Log the reason for each change. This opponent should punish an undefended economy, recover after losing the twig and occasionally be fooled. Test more aggressive and more cautious policies before adding difficulty settings.

## Build in playable increments

Run [the colony experiments](simulation.md) before building the match. Test two competing policies headlessly before investing in battle graphics. Keep the [1,000-worker crossing](graphics-milestone.md) as a benchmark. For interactive play, reuse the model of a self-managing colony, the worker art, route sampler, camera and renderer.

Follow the [architecture plan](architecture.md) and [Rust engineering guide](rust.md). Run the same simulation library natively for headless tests and as WebAssembly in a dedicated Web Worker. A separate Rust client uses wgpu to render snapshots through WebGPU. Native and Wasm replays must agree on deliveries, births, losses and the outcome for the same orders.

| Step | What to build | Move on when |
| --- | --- | --- |
| 1. One leaf | Open on an automatically managed nest. Connect selection and follow to live jobs and removable leaf sections. | Follow an identifiable worker out, see her cut a piece, follow it back and credit that fragment exactly once. Repeat from overhead. |
| 2. One decision | Let the player favor a second plant, then hand control back. Test automatic and directed foraging under the same shortage. | A player can see a change in the traffic, follow it to the garden and return to watching. No cargo disappears. |
| 3. Two colonies | Mirror the map, add guard and raid commands, combat, shared crossing, victory rules and restart. Use controllable orders for both sides during testing. | Reproduce both victories, a draw and a successful defense from each side. Verify the same match at both speeds. |
| 4. Competitive match | Test rival policies, highway construction, warnings, the first-order prompt, rematch, side swap and results. | A new player can finish a match without developer controls or verbal coaching. |
| 5. Decide what to keep | Test the busiest scene, tune losses and route costs, then run the [playtest plan](playtests.md). | Players can recognize a disruption, explain a loss and win through different plans. Record what failed before expanding scope. |

### Technical constraints for those steps

- **Desktop browser, WebGPU, local play.** Start with mouse and keyboard. Provide a clear unsupported-device message. No account or game server. Restarting a match is enough for this slice.
- **One clock.** Advance the simulation in fixed steps independent of rendering. Smooth movement between steps. Record timed orders and starting conditions for replay. Never let camera position, pausing or a slow frame change the winner.
- **Visible causes.** Give each ant a stable identity. Make job, route, claim, last progress, reason for waiting and current order inspectable from step one. Track deliveries, food spent, births and losses per colony. Reset these with the match.
- **Reliable paths.** Use the small route network for decisions and local lanes for motion. Keep opposing traffic moving at narrow points. Make a blocked route an explicit state with a way out. Reserve a task once and release it on cancellation, loss or restart. Keep nest state scoped to its own colony.
- **Measure early.** Batch repeated geometry, reduce detail at distance and preserve the selected ant. Measure a crowded crossing in step one and again in the complete match. Keep combat, cargo and production identical at every zoom level.

### Deliberately later

Keep the competitive map small. Leave freehand trails, hidden terrain, excavating tunnels, elaborate structures, procedural maps, additional colonies, multiplayer and persistent saves in the [full design](design.md). Compare alternate economies, interception and reproduction cheaply in the simulation before deciding which to render.

If the match works, the next experiment should follow the biggest source of frustration. Try a second entrance if long trips dominate. Try a garden cutaway if players cannot understand the economy. Try reproductive victory if the leader can sit safely on a stockpile. Add one change at a time.

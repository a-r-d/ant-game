# A leafcutter trail in Belize

*Project goals and game design · December 2026*

The idea came from watching leafcutter ants in Belize. From a few steps back, you see a procession of green fragments winding through the leaf litter. Crouch down and you can spend ten minutes watching one ant wrestle a piece of leaf over a twig.

That's the camera move we want to get right. Pull back far enough and the same twig is a bridge two colonies depend on.

[Watch two leaves meet over the creek](living-world.md#passing-on-the-twig). The longer trip started 79 seconds earlier. By the time the workers reach the twig they need to make room for each other. Let a player follow either leaf all the way into storage.

**Make a piece of Belizean jungle so beautiful and alive that people leave it running for the pleasure of seeing what happens next.** This is an open-source project for fun. Someone who uses it only as a screensaver is getting a complete experience.

## What matters most

1. **Wonder at every distance.** Make one damp stretch of forest floor extraordinary. From above, shadows drift over a procession of green. Beneath a leaf, light comes through the veins and a worker's feet find purchase on wet bark. Give the banks, water, undergrowth and nest as much care as the ants.
2. **A colony with a life of its own.** Scouts discover a plant, traffic builds, a patch thins, the trail forks and the old path slowly empties. These changes should have causes a curious viewer can follow. Leave room for quiet stretches, rest and recovery.
3. **A rewarding reason to step in.** The colony can survive ordinary problems on its own. A person can see a better opportunity, redirect labor or take a risk. A good order changes the future of a trail long enough to watch the difference.
4. **A specific place and animal.** Stay with leafcutters, their gardens and the landscape of Belize. Spend the next art budget on the changing edge of a partly cut leaf before adding another playable species. Keep art sources, experiments and rules open for others to explore.

When these aims compete, protect the first two. A fight over a crossing can be fascinating. A raid every two minutes that forces the viewer to keep looking at the HUD would spoil the reason to be here.

## Watching and taking over

**Playable today.** [Watch the creek](https://a-r-d.github.io/ant-game/?tour) with the controls hidden. Press K to follow a cutter to the edge of a leaf, then watch her lift the piece and head home. Press H, then T to favor a plant for a minute and see which workers turn up there. The [three flight races](browser.md#race-to-the-canopy) use the same economy with a finish line. Territorial combat, construction and new colonies founded after a flight are still design ideas.

**Automatic** is the proposed default. Open on a living colony, with no paused tutorial or required first click. Every colony can forage, adjust brood production, reroute and defend itself. Let a viewer hide the interface, go full screen, leave the camera fixed or ask it to follow events. Keep sound optional. This is a browser experience that can be left on a visible display.

**Take control** at any point. The player might give a single instruction to favor a shady route, then follow a carrier for five minutes. Leave unrelated work on automatic. Mark a player's standing orders distinctly, explain a temporary retreat and let the player release the order. The colony should never silently undo it on the next planning tick.

**Hand back control** without moving the camera, respawning ants, replacing the nest or losing half-finished work. A worker carrying a real fragment should finish the same trip across the handoff. Following an ant is observation and never takes control of her colony.

Keep the camera independent of colony management. Let it linger through a complete action, occasionally pull back to reveal the consequence, then settle again. A manual camera move immediately stops automatic framing. Give the viewer a deliberate way to resume. A quiet fixed view is as valid as a moving one.

In an open-ended world, a successful flight can found a neighboring colony. A lost nest can leave a clearing for someone else. If the whole world goes quiet, let a new founding begin in the same landscape. Test these succession ideas before choosing one. Automatic viewing must never get stuck behind a victory dialog or require a restart.

**Competitive matches** offer a separate goal for the same colony systems. Keep the pleasure of observing everyday work that inspired us in *SimAnt* and the expansion decisions we enjoyed in *Civilization*. The [original match rules](prototype.md) are a baseline for testing that side of the game. The [first experiments](simulation.md) explore which systems also hold up without a player.

## A decision at the creek

You've spent five minutes clearing a highway to a tree that could feed your colony for the next twenty. Four hundred workers use it. A rival reaches the far end of the crossing. Outbound ants are still pouring past your feet, but gaps are opening in the line of leaves coming home.

You have time to follow a returning worker. She reaches the crossing, pauses at the crowd, then drops her fragment and runs. Pull back. The enemy has committed most of its soldiers to the creek and left its own highway exposed.

You could reinforce the crossing, move the harvest to a slower ford, or raid the rival's supply line. You could also do nothing at the creek and spend your reserves raising the last young queens you need to win. Each choice should change what you see on the ground within a minute.

**The player should be able to spot an economic crisis just by looking at the traffic.**

## An optional competitive match

Start with a queen, a small fungus garden and about 30 adult ants. Try a 30 to 60 minute match at normal speed, with three to seven rival colonies on a generated map. Pause to inspect or give orders. Speed up to watch a plan unfold. Treat the population and timing below as hypotheses.

| Time | What changes | A decision worth making |
| --- | --- | --- |
| 0 to 5 min | The first trail forms. Losing one of 30 ants hurts. | Exploit a nearby shrub or scout for a better site while food is plentiful? |
| 5 to 15 min | At roughly 200 ants, nearby leaves run thin. New chambers and longer trails compete for labor. | Dig a nearer entrance or improve the existing highway? |
| 15 to 30 min | At roughly 1,500 ants, several colonies depend on the same trees. | Hold a crossing, cut a rival's traffic or withdraw before the losses mount? |
| 30 to 60 min | Thousands of ants move through several entrances. Rivals can threaten more than one front. | Keep growing, break a rival nest or divert food into a mating flight? |

These are examples of how a successful colony might develop. The world keeps running on the same rules throughout. No scripted jump grants the next population or starts a war.

## Possible ways to win a match

| Victory | First rule to try | How opponents can stop it |
| --- | --- | --- |
| Domination | Keep your queen alive and eliminate every rival queen. | Recall soldiers, fortify entrances or attack the aggressor's exposed supply lines. |
| Population | Sustain 10,000 living workers and soldiers for five uninterrupted minutes. | Starve the garden or inflict enough losses to reset the public countdown. |
| Reproduction | Raise a generation of young queens and complete a mating flight. | Disrupt the harvest during rearing or attack the launch site before takeoff. |

A reproductive victory should be expensive enough to change the balance of power. Reserve nursery space for future queens, feed them out of the same surplus that raises workers and soldiers, then gather them at a visible launch site. Announce the attempt early enough for a distant rival to intervene. Losing the launch should cost time and brood. The parent colony can recover if its queen survives.

A dead founding queen eliminates that colony from a match. Food shortages first slow growth, then cost adults. Give the player time to retreat and recover. A population milestone or a flight in Automatic mode is something to watch. Only a competitive match has a final score.

## Directing a colony

Pheromones are the command interface. Give orders to places and routes. Ants select jobs, find paths, respond to danger and get home on their own. An order should show how many ants have answered it, what they left behind and what is stopping further progress.

| Gesture or order | Colony response |
| --- | --- |
| Select a plant and mark it for harvest | Workers establish a route, cut fragments and carry them home. |
| Draw a trail or drag it through a waypoint | Bias traffic toward a crossing, shortcut or safer path. Preview the detour. |
| Strengthen a trail | More available workers choose it. Show which other jobs lose labor. |
| Erase a trail | Stop new departures. Let ants already carrying leaves finish or retreat safely. |
| Send scouts | Explore unknown terrain and report plants, chokepoints and rivals. |
| Mark a line or area for defense | Soldiers gather and patrol there until recalled. |
| Mark a raid target | Soldiers assemble, travel and attack. Give the player a way to withdraw. |
| Mark an obstacle, road or chamber | Workers leave other jobs, travel to the site and perform visible work. |
| Select an ant | Follow her without taking control. Show her job, destination, load and reason for waiting. |

A busy route reinforces its scent. An abandoned route fades. A deliberate withdrawal must override old scent so the colony doesn't keep walking into a lost fight. Ordinary navigation and minor obstructions need no clicks. A player who spends a minute watching an ant shouldn't come back to a list of missed chores.

## A living economy

Leaves feed the garden. Fungus feeds the colony. The delay between cutting a leaf and getting a new worker is the reason to plan ahead.

1. Scouts locate plants. Cutters remove visible pieces and haulers carry them back. Plants differ in yield, access and regrowth.
2. Gardeners turn delivered leaves into fungus. A clogged entrance or a full garden can waste a good harvest.
3. Existing ants eat first. Reserves buy time after a raid. Nurses use the surplus to raise brood through egg, larva and pupa to adulthood.
4. New workers increase capacity. New soldiers protect it. Both add mouths to feed. Reproductive brood consumes resources that could have gone into either.
5. The colony excavates, builds and pushes farther out. As routes lengthen, it takes more workers to bring home the same amount of leaf.

### Labor today, population tomorrow

Adjust **work priorities** to move existing workers between jobs as they finish their current tasks. Adjust **brood policy** to influence what the next generation becomes. A gardener can help haul. She cannot turn into a large soldier when an attack starts.

In a colony of 1,000 adults, the player might see the following breakdown. It reports what the ants are doing without asking the player to maintain seven quotas.

| Job | Ants |
| --- | ---: |
| Harvesting | 350 |
| Transport | 200 |
| Cultivating fungus | 100 |
| Brood care | 100 |
| Construction | 75 |
| Scouting | 25 |
| Defense | 150 |
| **Total** | **1,000** |

Show the player the limiting factor. If leaves pile up while brood goes hungry, selecting the garden should explain whether it needs more room, gardeners or time. If all available soldiers are already fighting, placing another defense order should show the shortfall.

## Building a place worth defending

Construction costs worker time and, where useful, material carried to the site. Preview the route or chamber, labor commitment and expected benefit before the player commits. Let players suspend work when a raid makes the cost too high. A half-cleared path should look half-cleared.

| Above ground | What it changes |
| --- | --- |
| Cleared highway | Faster trips and room for more traffic. A valuable target for interception. |
| Bridge of twigs and plant fragments | Opens a shortcut across water. Enemies can use it too. |
| Nest entrance | Shortens the trip from a harvest to the garden and creates another way in for raiders. |
| Earthworks | Funnel traffic toward a defensible approach, potentially slowing your own workers. |
| Outpost | Gives patrols a forward gathering point. It still depends on the nest for supply. |

Tilt down through the soil to reveal a 3D cutaway of the same colony. Mark a chamber and watch excavators carry soil to the surface. The aboveground world keeps running.

| Below ground | What it changes |
| --- | --- |
| Fungus garden | Capacity to turn leaf fragments into food |
| Nursery | Brood that can mature at once |
| Storage chamber | Reserves that can carry the colony through a shortage |
| Queen chamber | Protection for the colony's reproductive center |
| Waste chamber | Separation of spent material from the garden to reduce disease |
| Tunnels | Travel time, congestion and access between entrances and chambers |

Biology inspires the constraints. Compress time and take creative liberties with engineering where they make for better decisions. A structure earns its place when it changes the movement of ants or resources.

## Territory and warfare

**You hold the ground you can keep using.** Trails show where a colony goes. Guards show what it can defend. The frontier moves when a set of routes becomes too dangerous or too expensive to supply.

A raid can succeed without killing a queen. Frighten haulers off a trail, force the rival to escort them, or keep food from reaching a nursery. Soldiers committed to the front have to walk home if the nest is attacked. Signal an approaching assault and the time it will take help to arrive. Make retreat useful before an entire force is lost.

Keep the cause of a defeat legible. Show where workers are turning back, where soldiers are being lost, and how long the garden can survive on reserves. A player should be able to tell the story of a lost match from a few changes in traffic.

## A forest that changes the plan

| Event | What happens on its own | The player's opportunity |
| --- | --- | --- |
| Fallen branch | Workers detour. A branch over water may open a crossing. | Clear the obstruction, improve the detour or exploit the new bridge. |
| Heavy rain | Low routes and shallow chambers flood. Ants seek higher ground. | Shift traffic and relocate vulnerable brood. |
| Spider web | Losses make a route less attractive. | Abandon a rich plant or commit defenders to clear the threat. |
| Anteater | Nearby ants scatter and shelter. | Evacuate an exposed entrance and regroup elsewhere. |
| Fresh leaf fall | Scouts discover a temporary windfall. | Divert workers before rivals take it. |
| Fungus infection | An affected garden loses output. | Isolate it, prioritize cleaning or draw on reserves. |
| Drought | Plants replenish more slowly. | Reduce expansion or fight for a reliable source. |
| Rival colony splits | Another nest begins foraging nearby. | Contest its first routes or use the distraction elsewhere. |

Events should create opportunities as often as emergencies. A branch that ruins your road might make a bridge for your neighbor.

## Seeing the world at two scales

From above, make the shape, direction and health of each trail readable through motion, carried leaves, worn ground and distinct colony markings. Keep overlays optional. At ground level, show feet finding purchase, mismatched leaf shapes, antennae testing the way and laden workers squeezing past outbound ants. Let the player hide the interface and listen to the forest.

In the browser, the busiest crossing matters more than an empty scenic view. Measure the cost of simulation and drawing separately as colonies grow. Simplify distant movement and detail while preserving actual deliveries, losses and the identity of the ant being followed.

## What to prove first

1. **Run the colony without graphics.** Study [food, labor, trail changes and recovery](simulation.md) over hours of game time. Look for a history worth showing, even without enemies.
2. **Prove the art direction.** Make [a thousand leafcutters crossing a twig](graphics-milestone.md) worth watching. Use repeatable traffic to measure the renderer, then show a real route change from the colony model.
3. **Give the viewer one choice.** Let a player favor a second patch, follow the result and hand the colony back. Compare with leaving the same world alone.
4. **Add a rival.** See whether a second colony competing for leaves makes observation and intervention richer. Test [the competitive rules](prototype.md) separately.

Simulation can expose a dead end or a trail that flickers between targets. Only people watching the finished scene can tell us whether it feels alive.

## A living world

In [ordinary free play](living-world.md), scarcity sends scouts beyond Heliconia. The seed determines the location and size of three finite stands they can discover. The nursery can grow a connected second room. The free game and the reference scenarios share the same simulation clock.

1. **Scouting and decisions.** Each colony waits for its own scout to return. Piper and Inga appear in turn if food runs short. Beyond Inga the colony takes the lower-cost of two possible routes to Cacao. In [limited searches](living-world.md#an-empty-search), an empty scouting trip beyond Heliconia sends the next expedition farther. In [the Piper fork](living-world.md#the-piper-fork), a rival can strip the first stand before a single local delivery. Only a scout who reached the stand and came home can redirect the search.
2. **Terrain and trails.** The renderer extends a common trunk into seeded terrain as scouts set out. Next, extend the fork beyond Inga into a growing network. Keep older routes stable while new ones open. Test a seasonal obstruction that forces a detour without losing workers already traveling.
3. **Nest growth.** The nursery, pantry and [second garden](living-world.md#a-second-fungus-garden) compete for the same two diggers. A full nursery can justify a side passage with three more beds. Each occupied bed shows one egg, larva or pupa and records its care. Gardeners take [numbered cuttings](living-world.md#one-cutting-two-gardens) from the store and stay assigned until they return from the comb. The second room increases the rate of pickup and gives spare workers a longer route. One nurse now walks to each occupied bed and stays until emergence. Walking, waiting for food and the trip back all cost worker time. Next, measure congestion in the aisles and give the first emerging workers a route out. A full heap now triggers a [waste bay](living-world.md#when-the-heap-fills) after repeated pressure. The same two diggers must make room before a worker can carry a scrap there. The extra space helps with a rush. The steady rate of composting still sets a limit. Ventilation remains a future project.

The [entrance](living-world.md#a-crowd-at-the-entrance) is the first place to test local freedom of movement. Let an empty worker climb a shoulder to slip past a loaded pair. Keep a genuine bottleneck visible to the player. The present pass changes footing on the way in and out. Future tests should include a narrowed approach that forces a choice between waiting, climbing and taking another entrance.

Keep the first crossing, its camera links and the three races reproducible as the surrounding world grows. Confirm each step under autonomous play before adding tours of it.

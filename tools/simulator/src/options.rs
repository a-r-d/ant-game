use ant_sim::{Order, Patch, Settings, Side};
use std::path::PathBuf;

pub const USAGE: &str = "Run two autonomous leafcutter colonies in accelerated game time.
  cargo run --release -p simulator -- [options]
  --tour DIR                        Compare six preset runs in one report (use alone)
  --hours N | --minutes N           Duration (default 6 hours)
  --seed N                          Reproducible world (default 2027)
  --out DIR                         Create a new CSV + HTML report directory
  --trips                           Also save individual departures (with --out)
  --mirror                          Exchange banks and tie priority
  --growth N                        Shared regrowth percent (0..500)
  --scout-detours                   Match the browser scout policy
  --frontier                        Allow scouts to push on to the Heliconia stand
  --wilds                           Extend the frontier with seeded finite stands (includes --interior)
  --visits                          Send individual nurses to brood beds (includes --wilds)
                                    Add --trips and --out to record visits.csv every second
  --cultivation                     Carry stored leaves to fungus beds (includes --visits)
                                    Add --trips and --out to record cultivation.csv every second
  --sanitation                      Carry scraps to the compost pile (includes --cultivation)
                                    Add --trips and --out to record sanitation.csv every second
  --canopy                          Search for Cacao beyond Inga (includes --sanitation)
  --waste-bay                       Expand a crowded compost pile and split return traffic (includes --canopy)
  --interior                        Follow haulers through real storage slots (includes --range)
  --range                           Start with finite Guava and Vine, no home shrub (includes --frontier)
  --no-dig                          Suspend all excavation in both frontier colonies
  --store-first                     Give frontier storage priority over new brood beds
  --garden-first                    Start a second garden early and prioritize it
  --no-annex                        Keep just one garden without pausing other work
  --close-soil                      Close the soil path to Heliconia in both nests
  --yield-after N                   Seek a detour after N lost cuts (0 disables)
  --threshold N                     Minimum alternate stock (1..1000)
  --reserve N                       Food reserve in seconds (0..600)
  --extra-soldier SIDE              Add one founding guard
  --block PATCH:START:LENGTH        Close a patch for LENGTH minutes
  --prefer SIDE:PATCH:START:LENGTH  Favor a patch, then hand back to automatic
Sides: west, east. Patches: guava, cecropia, vine, heliconia (with --frontier),
piper and inga (with --wilds), cacao (with --canopy).
START is in whole minutes. Heliconia and all plants in --range or later modes
require a returned scout report before you can favor them.
Interventions can repeat on different patches (block) or different sides (prefer).";

pub struct Options {
    pub settings: Settings,
    pub minutes: u64,
    pub out: Option<PathBuf>,
    pub trips: bool,
    pub scout_detours: bool,
    pub frontier: bool,
    pub range: bool,
    pub interior: bool,
    pub wilds: bool,
    pub visits: bool,
    pub cultivation: bool,
    pub sanitation: bool,
    pub canopy: bool,
    pub waste_bay: bool,
    pub no_dig: bool,
    pub store_first: bool,
    pub garden_first: bool,
    pub no_annex: bool,
    pub close_soil: bool,
    pub commands: Vec<(u64, Order)>,
}

fn side(s: &str) -> Result<Side, String> {
    match s {
        "west" => Ok(Side::West),
        "east" => Ok(Side::East),
        _ => Err(format!("unknown colony {s}")),
    }
}
fn patch(s: &str) -> Result<Patch, String> {
    match s {
        "guava" => Ok(Patch::Guava),
        "cecropia" => Ok(Patch::Cecropia),
        "vine" => Ok(Patch::Vine),
        "heliconia" => Ok(Patch::Heliconia),
        "piper" => Ok(Patch::Piper),
        "inga" => Ok(Patch::Inga),
        "cacao" => Ok(Patch::Cacao),
        _ => Err(format!("unknown patch {s}")),
    }
}
fn number(s: &str, min: u64, max: u64) -> Result<u64, String> {
    s.parse::<u64>()
        .ok()
        .filter(|v| (min..=max).contains(v))
        .ok_or_else(|| format!("expected {min}..{max}, got '{s}'"))
}
const MAX_MINUTES: u64 = 60 * 24 * 30;
impl Options {
    pub fn parse(mut args: impl Iterator<Item = String>) -> Result<Self, String> {
        let mut settings = Settings::default();
        let (mut duration, mut out, mut trips) = (None, None, false);
        let mut commands = Vec::new();
        let mut scout_detours = false;
        let mut frontier = false;
        let mut range = false;
        let mut interior = false;
        let mut wilds = false;
        let mut visits = false;
        let mut cultivation = false;
        let mut sanitation = false;
        let mut canopy = false;
        let mut waste_bay = false;
        let mut no_dig = false;
        let mut store_first = false;
        let mut garden_first = false;
        let mut no_annex = false;
        let mut close_soil = false;
        while let Some(flag) = args.next() {
            match flag.as_str() {
                "--mirror" => {
                    settings.mirror = true;
                    continue;
                }
                "--scout-detours" => {
                    scout_detours = true;
                    continue;
                }
                "--frontier" => {
                    frontier = true;
                    continue;
                }
                "--range" | "--interior" | "--wilds" | "--visits" | "--cultivation"
                | "--sanitation" | "--canopy" | "--waste-bay" => {
                    waste_bay |= flag == "--waste-bay";
                    canopy |= waste_bay || flag == "--canopy";
                    sanitation |= canopy || flag == "--sanitation";
                    cultivation |= sanitation || flag == "--cultivation";
                    visits |= cultivation || flag == "--visits";
                    wilds |= visits || flag == "--wilds";
                    interior |= flag != "--range";
                    range = true;
                    frontier = true;
                    continue;
                }
                "--no-dig" => {
                    no_dig = true;
                    continue;
                }
                "--store-first" => {
                    store_first = true;
                    continue;
                }
                "--garden-first" => {
                    garden_first = true;
                    continue;
                }
                "--no-annex" => {
                    no_annex = true;
                    continue;
                }
                "--close-soil" => {
                    close_soil = true;
                    continue;
                }
                "--trips" => {
                    trips = true;
                    continue;
                }
                _ => {}
            }
            let v = args
                .next()
                .ok_or_else(|| format!("missing argument for {flag}"))?;
            match flag.as_str() {
                "--minutes" | "--hours" => {
                    if duration.is_some() {
                        return Err("specify one duration".into());
                    }
                    let scale = if flag == "--hours" { 60 } else { 1 };
                    duration = Some(number(&v, 1, MAX_MINUTES / scale)? * scale);
                }
                "--seed" => settings.seed = number(&v, 0, u64::MAX)?,
                "--growth" => settings.regrowth_percent = number(&v, 0, 500)? as u32,
                "--yield-after" => settings.yield_after = number(&v, 0, u32::MAX.into())? as u32,
                "--threshold" => settings.switch_stock = number(&v, 1, 1000)? as u32,
                "--reserve" => settings.reserve_seconds = number(&v, 0, 600)? as u32,
                "--extra-soldier" => settings.extra_soldier = Some(side(&v)?),
                "--out" if !v.is_empty() => out = Some(v.into()),
                "--block" | "--prefer" => {
                    let parts = v.split(':').collect::<Vec<_>>();
                    let (start, length, begin, end) = match (flag.as_str(), parts.as_slice()) {
                        ("--block", [p, at, len]) => (
                            *at,
                            *len,
                            Order::Block(patch(p)?, true),
                            Order::Block(patch(p)?, false),
                        ),
                        ("--prefer", [s, p, at, len]) => (
                            *at,
                            *len,
                            Order::Prefer(side(s)?, Some(patch(p)?)),
                            Order::Prefer(side(s)?, None),
                        ),
                        _ => return Err(format!("bad {flag} specification: {v}")),
                    };
                    if commands.iter().any(|&(_, o)| o == end) {
                        return Err(format!("duplicate intervention: {v}"));
                    }
                    let minute = number(start, 0, MAX_MINUTES - 1)?;
                    let length = number(length, 1, MAX_MINUTES - minute)?;
                    commands.extend([(minute * 60, begin), ((minute + length) * 60, end)]);
                }
                _ => return Err(format!("unrecognized option {flag}")),
            }
        }
        let minutes = duration.unwrap_or(360);
        if trips && out.is_none() {
            return Err("--trips requires --out".into());
        }
        if no_dig && !frontier {
            return Err("--no-dig requires --frontier".into());
        }
        if store_first && !frontier {
            return Err("--store-first requires --frontier".into());
        }
        if garden_first && !frontier {
            return Err("--garden-first requires --frontier".into());
        }
        if no_annex && !frontier {
            return Err("--no-annex requires --frontier".into());
        }
        if garden_first && no_annex {
            return Err("--garden-first conflicts with --no-annex".into());
        }
        if close_soil && !frontier {
            return Err("--close-soil requires --frontier".into());
        }
        if !frontier
            && commands.iter().any(|&(_, o)| {
                matches!(
                    o,
                    Order::Block(Patch::Heliconia, _) | Order::Prefer(_, Some(Patch::Heliconia))
                )
            })
        {
            return Err("heliconia requires --frontier".into());
        }
        if !canopy
            && commands.iter().any(|&(_, o)| {
                matches!(
                    o,
                    Order::Block(Patch::Cacao, _) | Order::Prefer(_, Some(Patch::Cacao))
                )
            })
        {
            return Err("cacao requires --canopy".into());
        }
        if !wilds && commands.iter().any(|&(_, o)| matches!(o, Order::Block(p,_) | Order::Prefer(_,Some(p)) if Patch::GENERATED.contains(&p))) {
            return Err("piper and inga require --wilds".into());
        }
        commands.sort_by_key(|&(time, _)| time);
        if commands
            .last()
            .is_some_and(|&(time, _)| time > minutes * 60)
        {
            return Err("intervention extends beyond the experiment".into());
        }
        Ok(Self {
            settings,
            minutes,
            out,
            trips,
            scout_detours,
            frontier,
            range,
            interior,
            wilds,
            visits,
            cultivation,
            sanitation,
            canopy,
            waste_bay,
            no_dig,
            store_first,
            garden_first,
            no_annex,
            close_soil,
            commands,
        })
    }
}

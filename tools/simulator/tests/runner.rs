#![allow(clippy::expect_used)]
use std::{fs, io, process::Command};

fn simulator() -> Command {
    Command::new(env!("CARGO_BIN_EXE_simulator"))
}

#[test]
fn malformed_interventions_are_errors() -> io::Result<()> {
    for args in [
        "--trips",
        "--no-dig",
        "--store-first",
        "--close-soil",
        "--garden-first",
        "--no-annex",
        "--frontier --garden-first --no-annex",
        "--minutes 0",
        "--hours 1 --minutes 15",
        "--prefer east:vine:358:4",
        "--block guava:1:2 --block guava:4:2",
        "--seed -1",
        "--growth 900",
        "--block creek:0:1",
        "--block heliconia:0:1",
        "--frontier --prefer west:heliconia:1:1",
        "--range --prefer west:guava:0:1",
        "--range --prefer east:cecropia:1:1",
        "--interior --block piper:0:1",
        "--frontier --prefer west:inga:3:1",
        "--wilds --prefer west:piper:2:1",
        "--sanitation --block cacao:0:1",
        "--canopy --prefer west:cacao:1:1",
        "--reserve 601",
    ] {
        let output = simulator().args(args.split_whitespace()).output()?;
        assert!(!output.status.success(), "{args}");
        assert!(!output.stderr.is_empty());
    }
    Ok(())
}

#[test]
fn report_is_reproducible_and_cannot_overwrite_an_earlier_run() -> io::Result<()> {
    let root = std::env::temp_dir().join(format!(
        "ant-game-report-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .expect("system clock")
            .as_nanos()
    ));
    let run = |sub: &str| {
        simulator()
            .args(["--minutes", "5", "--trips", "--block", "vine:2:2", "--out"])
            .arg(root.join(sub))
            .output()
    };
    for sub in ["first", "second"] {
        let result = run(sub)?;
        assert!(result.status.success(), "{sub} report failed: {result:?}");
    }
    assert!(!run("first")?.status.success());
    for name in [
        "settings.txt",
        "index.html",
        "trips.csv",
        "events.csv",
        "colonies.csv",
        "plants.csv",
    ] {
        let a = fs::read_to_string(root.join("first").join(name))?;
        assert_eq!(a, fs::read_to_string(root.join("second").join(name))?);
        if name.ends_with(".csv") {
            let columns = a.lines().next().expect("CSV header").split(',').count();
            assert!(a.lines().all(|line| line.split(',').count() == columns));
            assert!(a.lines().count() > 1);
        }
        match name {
            "colonies.csv" => assert_eq!(a.lines().count(), 13),
            "plants.csv" => assert_eq!(a.lines().count(), 19),
            "events.csv" => assert!(
                a.contains("120,,blocked,Vine,true") && a.contains("240,,blocked,Vine,false")
            ),
            "index.html" => assert!(!a.contains("__") && a.contains("Vine closed at 2m")),
            _ => {}
        }
    }
    let output = simulator()
        .args([
            "--frontier",
            "--scout-detours",
            "--minutes",
            "10",
            "--trips",
            "--prefer",
            "west:heliconia:3:1",
            "--out",
        ])
        .arg(root.join("frontier"))
        .output()?;
    assert!(output.status.success());
    let read = |file: &str| fs::read_to_string(root.join("frontier").join(file));
    let colonies = read("colonies.csv")?;
    let original = fs::read_to_string(root.join("first/colonies.csv"))?;
    let header = original.lines().next().expect("header");
    assert!(colonies.starts_with(&format!(
        "{header},heliconia,nursery_capacity,diggers,excavated,digging_allowed,store_capacity,store_diggers,store_work,store_first,root_departed,root_sighted,root_reported,root_recruited,root_delivered,soil_closed,garden_work,garden_diggers,garden_first,garden_needed,annex_processed,garden_progress\n"
    )));
    assert!(colonies.lines().all(|line| line.split(',').count() == 52));
    assert!(
        colonies
            .lines()
            .nth(3)
            .expect("West at 60s")
            .split(',')
            .skip(32)
            .take(14)
            .eq("6,2,24,1,20,0,0,0,0,0,0,0,0,0".split(','))
    );
    assert!(
        colonies
            .lines()
            .rev()
            .take(2)
            .all(|line| line.split(',').nth(31) != Some("0"))
    );
    assert_eq!(read("plants.csv")?.lines().count(), 1 + 11 * 4);
    assert!(read("events.csv")?.contains("180,West,prefer,,Heliconia"));
    assert!(read("trips.csv")?.contains("West,23,Heliconia,1,78,130"));
    assert!(
        simulator()
            .args(["--frontier", "--no-dig", "--minutes", "10", "--out"])
            .arg(root.join("fixed"))
            .output()?
            .status
            .success()
    );
    let fixed = fs::read_to_string(root.join("fixed/colonies.csv"))?;
    assert!(fixed.lines().skip(1).all(|line| {
        line.split(',')
            .skip(32)
            .take(14)
            .eq("6,0,0,0,20,0,0,0,0,0,0,0,0,0".split(','))
    }));
    assert!(
        simulator()
            .args([
                "--frontier",
                "--scout-detours",
                "--store-first",
                "--minutes",
                "5",
                "--out"
            ])
            .arg(root.join("priority"))
            .output()?
            .status
            .success()
    );
    let priority = fs::read_to_string(root.join("priority/colonies.csv"))?;
    assert!(
        priority
            .lines()
            .nth(11)
            .expect("West at 300s")
            .split(',')
            .skip(32)
            .take(14)
            .eq("7,0,112,1,20,2,158,1,0,0,0,0,0,0".split(','))
    );
    assert!(
        simulator()
            .args([
                "--frontier",
                "--scout-detours",
                "--close-soil",
                "--trips",
                "--minutes",
                "15",
                "--out"
            ])
            .arg(root.join("detour"))
            .output()?
            .status
            .success()
    );
    let detour = fs::read_to_string(root.join("detour/colonies.csv"))?;
    assert_eq!(detour.lines().count(), 1 + 16 * 2);
    for (line, times) in detour
        .lines()
        .skip(31)
        .zip(["78,106,134,633", "80,108,136,450"])
    {
        let cells = line.split(',').collect::<Vec<_>>();
        assert_eq!(cells[40..44].join(","), times);
        assert_eq!(cells[44], cells[31]);
        assert_ne!(cells[44], "0");
        assert_eq!(cells[45], "1");
    }
    let trips = fs::read_to_string(root.join("detour/trips.csv"))?;
    assert!(trips.contains("West,23,Heliconia,1,78,134"));
    assert!(trips.contains("West,50,Heliconia,0,633,745"));
    for (flag, enabled) in [("--garden-first", true), ("--no-annex", false)] {
        let out = root.join(flag);
        assert!(
            simulator()
                .args([
                    "--frontier",
                    "--scout-detours",
                    flag,
                    "--minutes",
                    "15",
                    "--out"
                ])
                .arg(&out)
                .output()?
                .status
                .success()
        );
        let records = fs::read_to_string(out.join("colonies.csv"))?;
        for row in records.lines().rev().take(2) {
            let cells = row.split(',').collect::<Vec<_>>();
            assert_eq!(cells[46], if enabled { "240" } else { "0" });
            assert_eq!(cells[47], "0");
            assert_eq!(
                &cells[48..50],
                if enabled { &["1", "1"] } else { &["0", "0"] }
            );
            assert_eq!(cells[50] != "0", enabled);
            assert!(cells[51].parse::<u32>().expect("partial garden labor") < 8);
        }
    }
    for (mode, columns) in [("--range", 52), ("--interior", 55)] {
        let dir = root.join(mode);
        assert!(
            simulator()
                .args([
                    mode,
                    "--scout-detours",
                    "--minutes",
                    "6",
                    "--trips",
                    "--out"
                ])
                .arg(&dir)
                .output()?
                .status
                .success()
        );
        let records = fs::read_to_string(dir.join("colonies.csv"))?;
        assert!(
            records
                .lines()
                .all(|line| line.split(',').count() == columns)
        );
        let departures = fs::read_to_string(dir.join("trips.csv"))?;
        assert!(!departures.contains(",Home,"));
        assert!(departures.contains("West,2,Guava,0,25,71"));
        let trace = dir.join("transit.csv");
        if mode == "--range" {
            assert!(!trace.exists());
            continue;
        }
        let log = fs::read_to_string(trace)?;
        let first = log
            .lines()
            .filter(|line| line.contains(",West,2,Guava,25,71,"))
            .collect::<Vec<_>>();
        assert_eq!(
            first,
            [
                "71,West,2,Guava,25,71,0,-1",
                "74,West,2,Guava,25,71,2,0",
                "76,West,2,Guava,25,71,3,0"
            ]
        );
        assert!(log.contains("75,West,3,Guava,26,72,1,-1"));
        assert!(log.contains("299,West,23,Cecropia,232,294,3,20"));
    }
    let wilds = root.join("wilds");
    assert!(
        simulator()
            .args([
                "--wilds",
                "--scout-detours",
                "--minutes",
                "25",
                "--trips",
                "--out"
            ])
            .arg(&wilds)
            .output()?
            .status
            .success()
    );
    let read = |file: &str| fs::read_to_string(wilds.join(file));
    assert!(
        read("colonies.csv")?
            .lines()
            .all(|line| line.split(',').count() == 60)
    );
    let plants = read("plants.csv")?;
    assert_eq!(plants.lines().count(), 1 + 26 * 6);
    assert!(plants.contains("0,Piper,0,0,0,false,0,0,0"));
    assert!(plants.contains("25,Inga,0,137,0,false,72,65,"));
    assert_eq!(
        read("sites.csv")?,
        "patch,key,x,z,capacity,travel\nPiper,650687855,13,68,116,120\nInga,681469278,23,83,137,140\n"
    );
    assert!(read("transit.csv")?.contains("974,West,24,Inga,829,969,3,0"));
    assert!(!root.join("--interior/sites.csv").exists());
    assert!(!wilds.join("visits.csv").exists());
    let visits = root.join("visits");
    assert!(
        simulator()
            .args([
                "--visits",
                "--scout-detours",
                "--minutes",
                "2",
                "--trips",
                "--out"
            ])
            .arg(&visits)
            .output()?
            .status
            .success()
    );
    let log = fs::read_to_string(visits.join("visits.csv"))?;
    assert!(log.starts_with("second,side,slot,kind,care,ant,phase,since,credited\n"));
    assert!(log.contains("6,West,0,1,0,0,0,0,0\n"));
    assert!(log.contains("7,West,0,1,0,2,1,7,0\n"));
    assert!(log.contains("9,West,0,1,1,2,2,9,1\n"));
    assert!(log.contains("86,West,0,0,0,2,3,86,1\n"));
    assert!(log.contains("87,West,0,0,0,2,3,86,0\n"));
    assert!(!visits.join("cultivation.csv").exists());
    let garden = root.join("cultivation");
    assert!(
        simulator()
            .args([
                "--cultivation",
                "--scout-detours",
                "--minutes",
                "9",
                "--trips",
                "--out"
            ])
            .arg(&garden)
            .output()?
            .status
            .success()
    );
    assert!(garden.join("visits.csv").exists());
    let log = fs::read_to_string(garden.join("cultivation.csv"))?;
    assert!(log.starts_with("second,side,ant,cutting,slot,bed,since\n77,West,19,1,0,0,77\n"));
    assert_eq!(log.matches(",West,19,1,0,0,77\n").count(), 8);
    assert_eq!(log.matches(",West,6,104,20,1,476\n").count(), 12);
    assert!(!garden.join("sanitation.csv").exists());
    let waste = root.join("sanitation");
    let result = simulator()
        .args([
            "--sanitation",
            "--scout-detours",
            "--minutes",
            "4",
            "--trips",
            "--out",
        ])
        .arg(&waste)
        .output()?;
    assert!(result.status.success(), "{result:?}");
    let stdout = String::from_utf8_lossy(&result.stdout);
    for side in ["West", "East"] {
        assert!(stdout.contains(&format!("{side} sanitation · 1 generated")));
    }
    let log = fs::read_to_string(waste.join("sanitation.csv"))?;
    assert_eq!(log.lines().count(), 1 + 2 * 241);
    assert!(log.lines().all(|row| row.split(',').count() == 22));
    assert!(log.contains("154,West,1,1,0,0,0,0,25,1,154,1,0,0,0,0,0,0,0,0,0,0\n"));
    assert!(log.contains("162,West,1,0,1,0,0,205,25,1,154,0,0,0,1,0,0,0,0,0,0,0\n"));
    let summary = fs::read_to_string(waste.join("colonies.csv"))?;
    assert!(summary.lines().all(|row| row.split(',').count() == 67));
    assert!(!fs::read_to_string(waste.join("plants.csv"))?.contains("Cacao"));
    let canopy = root.join("canopy");
    let result = simulator()
        .args(["--canopy", "--scout-detours", "--minutes", "34", "--out"])
        .arg(&canopy)
        .output()?;
    assert!(result.status.success(), "{result:?}");
    let summary = fs::read_to_string(canopy.join("colonies.csv"))?;
    assert!(summary.lines().all(|row| row.split(',').count() == 68));
    assert!(summary.lines().last().expect("east").ends_with(",84"));
    let plants = fs::read_to_string(canopy.join("plants.csv"))?;
    assert_eq!(plants.lines().count(), 1 + 35 * 7);
    assert!(plants.contains("31,Cacao,0,152,0,false,68,84,121"));
    let sites = fs::read_to_string(canopy.join("sites.csv"))?;
    assert!(sites.ends_with("Cacao,3044999028,8,99,152,172\n"));
    let bay = root.join("waste-bay");
    let result = simulator()
        .args([
            "--waste-bay",
            "--growth",
            "500",
            "--scout-detours",
            "--minutes",
            "40",
            "--trips",
            "--out",
        ])
        .arg(&bay)
        .output()?;
    assert!(result.status.success(), "{result:?}");
    let detail = fs::read_to_string(bay.join("sanitation.csv"))?;
    let trips = fs::read_to_string(bay.join("trips.csv"))?;
    assert!(trips.starts_with("side,ant,route,scout,depart,arrive,outer\n"));
    assert!(trips.contains("West,17,Heliconia,0,506,610,0\n"));
    assert!(trips.contains("West,35,Cecropia,0,548,610,1\n"));
    assert_eq!(
        fs::read_to_string(bay.join("sites.csv"))?,
        "patch,key,x,z,capacity,travel,length\n"
    );
    assert!(detail.lines().all(|row| row.split(',').count() == 45));
    assert!(
        detail
            .lines()
            .any(|row| row.starts_with("2218,West,") && row.ends_with(",2,2,8,2,23,24"))
    );
    assert!(
        detail
            .lines()
            .any(|row| row.starts_with("2345,West,") && row.ends_with(",9,2,240,12,0,0,0"))
    );
    let summary = fs::read_to_string(bay.join("colonies.csv"))?;
    assert!(summary.lines().all(|row| row.split(',').count() == 72));
    fs::remove_dir_all(root)
}

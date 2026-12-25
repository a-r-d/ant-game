#![allow(clippy::expect_used)]
use std::{fs, io, process::Command};

fn simulator() -> Command {
    Command::new(env!("CARGO_BIN_EXE_simulator"))
}

#[test]
fn malformed_interventions_are_errors() -> io::Result<()> {
    for args in [
        "--trips",
        "--minutes 0",
        "--hours 1 --minutes 15",
        "--prefer east:vine:358:4",
        "--block guava:1:2 --block guava:4:2",
        "--seed -1",
        "--growth 900",
        "--block creek:0:1",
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
    assert!(run("first")?.status.success());
    assert!(run("second")?.status.success());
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
    fs::remove_dir_all(root)
}

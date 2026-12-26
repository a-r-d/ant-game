//! A side chamber below the first garden. Digging follows actual assignments.
//! Individual gardeners enter through the left tunnel. Older scenarios
//! retain the illustrative handoff at the foot of the comb.
use super::*;
use ant_protocol::GARDEN_WORK;

const ONE: V = V(1., 1., 1.);
const TUNNEL: [V; 6] = [
    V(-2.36, 0., -2.45),
    V(-2.36, 0., 0.23),
    V(-2.26, 0., 0.79),
    V(-1.92, 0., 1.13),
    V(-1.33, 0., 1.23),
    V(-0.82, 0., 1.23),
];

fn show(batches: &mut [Vec<Matrix>; MESHES], mut ant: Matrix) {
    let pos = V::from(&ant[3]);
    let up = V::from(&ant[1]).unit();
    ant[0][3] *= 0.18 + 0.82 * ease((pos.2 + 2.75) * 0.78);
    batches[WORKER].push(ant);
    batches[SPRITES].push(model(
        pos + up * 0.014,
        V::from(&ant[2]),
        up,
        V(0.30, 1., 0.46),
        0.,
        1.,
    ));
}

pub(in crate::scene) fn draw(
    batches: &mut [Vec<Matrix>; MESHES],
    data: &[u32],
    side: u32,
    now: f32,
) {
    let base = 3 + side as usize * NEST;
    let waste = sanitation(data, side);
    let indoor = indoor_workers(&data[base..])
        .saturating_sub(data[port(side)])
        .saturating_sub(waste.crew + u32::from(waste.ant != 0))
        .saturating_sub(cultivation(data, side).len() as u32);
    let at = SECOND_BED + side as usize * SECOND_BED_STRIDE;
    let work = data[at].min(GARDEN_WORK);
    let face = excavation::Face::garden(work, data[at + 1].min(indoor));
    let mut vault = model(V::default(), Z, Y, ONE, 0., 1.);
    vault[3][3] = face.bank;
    batches[VAULT].push(vault);
    if work < GARDEN_WORK {
        for i in 0..face.crew {
            let ant = face.draw(i, now.fract(), &mut batches[CLOD]);
            show(batches, ant);
        }
        return;
    }

    // Scale the comb away from its front lip. Keep the point where the
    // gardener presses each flake into the substrate at the same height.
    let fed = data[at + 4].min(48);
    let scale = (0.093 + 0.907 * fed as f32 / 48.).cbrt();
    let center = V(0.55, 0., 0.18 - 0.94 * scale);
    bed(&mut batches[MYCELIUM], center, scale);
    if data[CULTIVATION] != 0 {
        cultivation::draw(batches, data, side, now, true, scale);
        return;
    }
    let clock = now + side as f32 * 3.7;
    if fed > 0 && indoor >= 2 {
        for ant in feeding::transfer(batches, clock, &TUNNEL, 0.66) {
            show(batches, ant);
        }
    }
    // A smaller worker inspects the rim even between deliveries.
    if (batches[WORKER].len() as u32) < indoor {
        let pos = center + V(1.07 * scale + 0.32, 0., 0.52 * scale + 0.07);
        show(
            batches,
            tend(pos, V(-0.86, 0., -0.51).unit(), 0.71, clock, 1.),
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snapshot(work: u32, crew: u32, fed: u32, indoor: u32) -> [Vec<Matrix>; MESHES] {
        let mut data = [0; HEADER];
        data[4] = indoor + 9;
        data[5] = 5;
        data[6] = 4;
        data[SECOND_BED] = work;
        data[SECOND_BED + 1] = crew;
        data[SECOND_BED + 4] = fed;
        let mut batches = std::array::from_fn(|_| Vec::new());
        draw(&mut batches, &data, 0, 3905.);
        batches
    }

    #[test]
    fn the_last_worker_second_opens_the_garden_and_feeding_anchors_the_lip() {
        let closed = snapshot(GARDEN_WORK - 1, 1, 0, 20);
        assert_eq!(closed[WORKER].len(), 1);
        assert!(closed[MYCELIUM].is_empty());
        let mut previous = 0.;
        for fed in [0, 1, 6, 24, 48, 5000] {
            let open = snapshot(GARDEN_WORK, 0, fed, 20);
            assert!(open[CLOD].is_empty());
            assert_eq!(open[VAULT][0][3][3], 0.);
            let comb = &open[MYCELIUM][0];
            let size = comb[2][2];
            assert!((comb[3][2] + 0.94 * size - 0.18).abs() < 0.00001);
            assert!(size >= previous && size <= 1.);
            previous = size;
        }
        assert_eq!(previous, 1.);
    }

    #[test]
    fn no_outdoor_crew_or_unstaffed_handoffs_in_the_annex() {
        for n in 0..=3 {
            let open = snapshot(GARDEN_WORK, 0, 12, n);
            assert!(open[WORKER].len() <= n as usize);
            assert_eq!(open[WORKER].len(), open[SPRITES].len());
            assert_eq!(open[TIP].is_empty(), n < 2);
            let digging = snapshot(125, 2, 0, n);
            assert_eq!(digging[WORKER].len(), n.min(2) as usize);
        }
    }
}

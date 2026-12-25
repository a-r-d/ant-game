use std::ops::{Add, Mul, Sub};

#[derive(Clone, Copy, Default, Debug)]
pub struct V(pub f32, pub f32, pub f32);
impl Add for V {
    type Output = Self;
    fn add(self, v: Self) -> Self {
        V(self.0 + v.0, self.1 + v.1, self.2 + v.2)
    }
}
impl Sub for V {
    type Output = Self;
    fn sub(self, v: Self) -> Self {
        V(self.0 - v.0, self.1 - v.1, self.2 - v.2)
    }
}
impl Mul<f32> for V {
    type Output = Self;
    fn mul(self, n: f32) -> Self {
        V(self.0 * n, self.1 * n, self.2 * n)
    }
}
impl V {
    pub fn dot(self, v: Self) -> f32 {
        self.0 * v.0 + self.1 * v.1 + self.2 * v.2
    }
    pub fn cross(self, v: Self) -> Self {
        V(
            self.1 * v.2 - self.2 * v.1,
            self.2 * v.0 - self.0 * v.2,
            self.0 * v.1 - self.1 * v.0,
        )
    }
    pub fn unit(self) -> Self {
        self * (1. / self.dot(self).sqrt().max(0.00001))
    }
    pub fn lerp(self, v: Self, f: f32) -> Self {
        self + (v - self) * f
    }
    pub fn col(self, w: f32) -> [f32; 4] {
        [self.0, self.1, self.2, w]
    }
    pub fn from(s: &[f32]) -> Self {
        V(s[0], s[1], s[2])
    }
}
pub const Y: V = V(0., 1., 0.);
pub const Z: V = V(0., 0., 1.);
pub type Matrix = [[f32; 4]; 4];
pub fn model(pos: V, forward: V, up: V, scale: V, phase: f32, tone: f32) -> Matrix {
    let x = up.cross(forward).unit();
    let z = x.cross(up).unit();
    [
        (x * scale.0).col(tone),
        (up * scale.1).col(0.),
        (z * scale.2).col(0.),
        pos.col(phase),
    ]
}
pub fn noise(k: u32) -> f32 {
    let mut x = k.wrapping_mul(0x9e3779b9);
    x = (x ^ (x >> 16)).wrapping_mul(0x85ebca6b);
    (x ^ (x >> 13)) as f32 / u32::MAX as f32
}

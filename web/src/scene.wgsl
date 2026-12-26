// The four camera columns are eye, right, up and forward. Their w values
// hold focal scale, aspect, game time and focus distance respectively.
// The aspect is signed. Negative values light the underground section.
@group(0) @binding(0) var<uniform> camera: mat4x4f;
@group(0) @binding(1) var<storage, read> poses: array<mat4x4f>;
@group(1) @binding(0) var diffuse: texture_2d<f32>;
@group(1) @binding(1) var linearSampler: sampler;
@group(1) @binding(2) var shadowMap: texture_depth_2d;
@group(1) @binding(3) var shadowSampler: sampler_comparison;
@group(1) @binding(4) var barkNormal: texture_2d<f32>;
@group(1) @binding(5) var loamMap: texture_2d<f32>;
@group(1) @binding(6) var loamSampler: sampler;

struct Vertex {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
    @location(2) color: vec3f,
    @location(3) uv: vec2f,
    @location(4) joint: f32,
    @location(5) right: vec4f,
    @location(6) up: vec4f,
    @location(7) forward: vec4f,
    @location(8) origin: vec4f,
}

struct Surface {
    @builtin(position) clip: vec4f,
    @location(0) world: vec3f,
    @location(1) normal: vec3f,
    @location(2) tint: vec3f,
    @location(3) uv: vec2f,
    @location(4) @interpolate(flat) material: i32,
    @location(5) depth: f32,
    @location(6) rest: vec3f,
}

// Every vertex is rigid to one joint. The last joint is the leaf grip.
// Wrap interpolation within Walk or LoadedWalk, including the last frame.
fn animated(v: Vertex) -> mat4x4f {
    let frame = v.origin.w;
    let base = select(0u, 24u, frame >= 24.0);
    let i = u32(frame) % 24u;
    let j = u32(v.joint);
    // The braced pose blends Walk[0] into LoadedWalk[0].
    let brace = frame >= 64.0;
    let first = select(base + i, 0u, brace);
    let last = select(base + (i + 1u) % 24u, 24u, brace);
    let a = poses[first * 28u + j];
    let b = poses[last * 28u + j];
    let t = select(fract(frame), min(frame - 64.0, 1.0), brace);
    return a * (1.0 - t) + b * t;
}

fn basis(v: Vertex) -> mat3x3f {
    return mat3x3f(v.right.xyz, v.up.xyz, v.forward.xyz);
}

// Rectangles in the original 1280 x 640 atlas. Reconstruct the blade
// coordinates for dew despite the four tightly cropped load textures.
fn cargoRest(v: Vertex, st: vec2f) -> vec3f {
    let slot = i32(round(v.color.x));
    var crop = vec4f(288,455,227,136);
    if (slot == 1) { crop = vec4f(376,42,194,167); }
    if (slot == 2) { crop = vec4f(657,390,208,190); }
    if (slot == 3) { crop = vec4f(760,66,201,144); }
    let tc = (crop.xy + crop.zw * st) / vec2f(1280,640);
    return vec3f(0.15*sin(5.6*tc.x) + 0.12*tc.x + 5.0*(tc.y-0.5), 0.0, 8.5*tc.x);
}

// The nth crescent occupies [(n-1)/10,n/10]. Hold both tips in place
// and open toward the curled load as it rises from the parent blade.
fn peel(v: Vertex) -> vec4f {
    if (v.joint != 27.0 || v.origin.w >= 0.0 || v.forward.w < 1.0) { return vec4f(0.0); }
    let code = round(v.color / vec3f(1,4,2));
    let span = v.color - code * vec3f(1,4,2);
    let part = (0.1 * (v.forward.w - 1.0) - 0.9 * code.y / 7.0) * (1.0 - v.up.w);
    return part * vec4f(span, code.z/256.0);
}

// Pull a band of the lower edge between the cutting surfaces.
fn crease(v: Vertex) -> f32 {
    let grip = select(1.0, v.up.w, v.origin.w < 0.0);
    return grip * (1.0 - smoothstep(0.095, 0.24, v.position.y));
}

fn pinched(v: Vertex) -> vec3f {
    if (v.joint != 27.0) { return v.position; }
    // Indoor scraps shrink about the bite before skeletal animation.
    let scale = select(1.0, -v.right.w, v.right.w < 0.0);
    return (v.position - vec3f(v.position.x, 0.032, 0.026) * crease(v)) * scale;
}

// Rotate about the bite corner before applying the animated grip.
fn balance(v: Vertex, p: vec3f) -> vec3f {
    let s = v.up.w;
    let c = v.forward.w;
    return vec3f(p.xy * c + vec2f(-p.y, p.x) * s, p.z);
}

// Two opposing mandibles hinge just behind the teeth. Pass zero for
// normals so that only the rotation is applied.
fn snip(v: Vertex, p: vec3f, point: f32) -> vec3f {
    let side = select(1.0, -1.0, v.joint == 3.0);
    let angle = -side * v.up.w;
    let hinge = vec2f(side * 0.065, 0.353) * point;
    let d = p.xz - hinge;
    let xz = hinge + d * cos(angle) + vec2f(d.y, -d.x) * sin(angle);
    return vec3f(xz.x, p.y, xz.y);
}

// Pitch the entire head assembly around the neck. Normals use point=0.
fn pitchHead(v: Vertex, p: vec3f, point: f32) -> vec3f {
    if (v.origin.w < 64.0 || v.joint < 2.0 || v.joint > 8.0) { return p; }
    var head = p;
    // Sweep both links of each antenna clear of the turning blade.
    if (v.joint >= 4.0 && v.joint != 6.0) {
        let side = select(1.0, -1.0, v.joint < 6.0);
        // Indoor attendants fold back to neutral before walking.
        var sweepWeight = 1.0 - abs(v.origin.w - 65.0);
        if (camera[1].w < 0.0) {
            sweepWeight = 0.5 * sin(3.14159265 * clamp(v.origin.w - 64.0, 0.0, 1.0));
        }
        let yaw = side * 1.02 * sweepWeight;
        let socket = vec2f(side * 0.054 - 0.00326, 0.348) * point;
        let arm = p.xz - socket;
        let xz = socket + arm * cos(yaw) + vec2f(arm.y, -arm.x) * sin(yaw);
        // Lift over the foreleg as the antenna swings outward.
        let pivot = vec2f(socket.x, 0.22172 * point);
        let lift = 0.30 * yaw;
        let span = vec2f(xz.x, p.y) - pivot;
        head = vec3f(pivot + span * cos(lift) + vec2f(-span.y, span.x) * sin(lift), xz.y);
    }
    let neck = vec2f(0.202, 0.149) * point;
    let d = head.yz - neck;
    let angle = v.forward.w;
    return vec3f(head.x, neck + d * cos(angle) + vec2f(-d.y, d.x) * sin(angle));
}

// See locomotion::plant_feet. Six femur/tibia/tarsus chains from joint
// 9. Fade the terrain offset from the foot to the knee in both passes.
fn footLift(v: Vertex) -> vec3f {
    if (v.joint < 10.0 || v.joint >= 27.0 || v.up.w < 1.0) { return vec3f(0.0); }
    let j = u32(v.joint) - 9u;
    if (j % 3u == 0u) { return vec3f(0.0); }
    let leg = j / 3u;
    let pair = leg / 2u;
    let fade = 1.0 - smoothstep(0.021, 0.245, v.position.y);
    let heel = clamp(1.0 + v.uv.y, 0.0, 1.0);
    let words = vec2f(v.up.w, v.forward.w);
    // A minim reaches along the leaf normal, even on a vertical blade.
    if (v.right.w == 0.73) {
        let q = (u32(words[leg%2u]) >> (8u*pair)) & 255u;
        let dy = (f32(q) - 128.0) / 1024.0;
        return normalize(v.up.xyz) * (dy - 0.4 * min(dy, 0.0) * heel) * fade;
    }
    // Same two finite instance words and support arc as scene.vert.
    let codes = bitcast<vec2u>(words) - vec2u(bitcast<u32>(1.0f));
    let q = f32((codes[leg%2u] >> (7u*pair)) & 127u) - 64.0;
    let low = clamp(q, -32.0, 32.0);
    var dy = (low + 3.2 * (q - low)) / 1024.0;
    dy += heel * (0.006 + 0.021 * abs(v.right.y) + 0.59 * max(-dy, 0.0));
    let reach = codes >> vec2u(21u);
    let drift = (vec2f(reach & vec2u(63u)) - 32.0) / 256.0;
    let yaw = (f32((reach.x >> 6u) | ((reach.y >> 6u) << 3u)) - 32.0) / 256.0;
    let p = fract(v.origin.w / 24.0 + 0.5 * f32(pair + leg%2u));
    let t = max(0.0, 2.0*p - 1.0);
    let stroke = 0.25 - p + t*t*(3.0 - 2.0*t);
    let bend = 4.0*t*(1.0-t);
    let air = bend*bend;
    let delta = stroke * (drift + yaw*vec2f(v.position.z,-v.position.x)) +
                air * vec2f(0.057,0.049) * v.position.xz;
    let lift = select(0.011,-0.006,v.origin.w>=24.0) * air;
    return (basis(v)*vec3f(delta.x,lift,delta.y) + vec3f(0.0,dy,0.0)) * fade;
}

fn sunPlane(p: vec3f) -> vec2f {
    return p.xz + vec2f(0.52, -0.68) * p.y;
}

// Follow the focal point out to the far trees in whole shadow texels.
fn shadowPlane(p: vec3f) -> vec2f {
    let center = camera[0].xz + camera[3].xz * camera[3].w;
    return sunPlane(p) - floor(center * 51.2 + vec2f(0.5)) / 51.2;
}

// Bend the standing leaves from the stalk. Both passes sample the same gust
// from the simulation clock, so leaf shadows stop when the colony pauses.
fn bend(origin: vec3f) -> f32 {
    let phase = camera[2].w * 0.72 - dot(origin.xz, vec2f(0.37, 0.19));
    return 0.0031 * sin(phase) + 0.0011 * sin(phase * 2.7 + origin.z);
}

// harvest.py packs (root X, -root Z) in the spare bank UVs above the
// root flare. Share the gust with a slight delay across the crown.
fn crownSlope(v: Vertex) -> vec2f {
    let root = select(vec3f(v.uv.x, 0.0, -v.uv.y),vec3f(12.4,0.0,55.7),v.uv.y>5.5);
    return vec2f(6.0, 2.5) * bend(mix(root, v.position, 0.18));
}

// The full leaf has one support (-8) and four removable sections.
// XYZ is the attached sheet and W its exposed, drying cuticle.
fn insertPosition(v: Vertex) -> vec4f {
    let growth = vec4f(v.right.w, v.up.w, v.forward.w, v.origin.w);
    if (growth.x >= 0.0) {
        if (v.joint == -8.0) { return vec4f(v.position, 0.0); }
        return vec4f(mix(v.color, v.position, growth[i32(-v.joint) - 9]), 0.0);
    }
    let rows = -growth - 1.0;
    let count = floor(rows / 256.0);
    if (v.joint != -8.0) {
        let ratio = count[i32(-v.joint) - 9] * 0.1;
        let edge = smoothstep(0.45, 0.86, abs(v.position.x - v.color.x));
        return vec4f(mix(v.color, v.position, ratio), edge * (1.0 - ratio));
    }
    if (v.color.z < 0.0) { return vec4f(v.position, 0.0); }
    // Match both seams through the lift. The scallops around them advance
    // to the spine, leaving a narrow spent midrib at the end.
    let left = v.position.x < v.color.x;
    let t = select(smoothstep(0.396, 0.52, v.uv.x), smoothstep(0.439, 0.60, v.uv.x), left);
    let sides = mix(count.xy, count.zw, t);
    let held = (rows - count * 256.0) / 255.0;
    let supports = mix(held.xy, held.zw, t);
    let support = select(supports.x, supports.y, left);
    let loss = 1.0 - select(sides.x, sides.y, left) * 0.1;
    let nick = max(0.0, sin(83.0*v.uv.x + select(0.0,2.0,left))-0.46);
    let width = mix(0.019 + 0.15*nick*nick, 1.0 - loss * v.color.z, support);
    return vec4f(mix(v.color.xy, v.position.xy, width), v.position.z, 1.0 - width);
}

fn canopy(v: Vertex) -> vec4f {
    let base = vec3f(v.uv.x, -v.joint - 13.0, v.uv.y);
    var stock = select(v.up.w, select(v.forward.w, v.origin.w, base.z >= 32.0), base.z >= 22.0 && base.z<=50.0);
    if (stock<0.0) { stock=floor(-stock/256.0)*0.001; }
    let farTree = base.z > 50.0;
    let limited = select(v.forward.w, v.up.w, farTree) >= 2.0;
    if (limited) {
        if (farTree || (base.z >= 22.0 && base.z < 32.0)) { stock -= 2.0; }
        let slots = select(select(20.0, select(35.0, 11.0, base.z >= 32.0), base.z >= 22.0), 8.0, farTree);
        let rank = floor(v.color.r * 0.5);
        let fullness = smoothstep(max(0.0, rank-1.0), min(slots, rank+2.0), slots * stock);
        let edge = floor(v.color.b * 0.5) * (1.0 - fullness);
        return vec4f(mix(base, v.position, fullness), edge);
    }
    let threshold = fract(dot(base, vec3f(13.41, 17.7, 4.8)));
    let fullness = 0.12 + 0.88 * smoothstep(threshold - 0.31, threshold + 0.05, stock);
    return vec4f(mix(base, v.position, fullness), 0.0);
}

fn canopyWind(p: vec3f, z: f32) -> vec2f {
    var root = select(vec2f(-5.7, 18.53), select(vec2f(2.8, 27.7), vec2f(19.1, 37.75), z >= 32.0), z >= 22.0);
    if (z>50.0) { root=vec2f(12.4,55.7); }
    let origin = mix(root, p.xz, 0.18);
    return vec2f(6.0, 2.5) * bend(vec3f(origin.x, 0.0, origin.y));
}

// Hinge both fans to the thorax. The same transform with point=0
// rotates normals without translating them.
fn foldWing(v: Vertex, p: vec3f, point: f32) -> vec3f {
    let side = sign(v.position.x);
    let angle = v.up.w * side;
    let hinge = vec2f(0.045 * side, 0.15) * point;
    let d = p.xy - hinge;
    return vec3f(hinge + d * cos(angle) + vec2f(-d.y,d.x) * sin(angle), p.z);
}
// Fold the membrane behind the shoulder after the stroke.
fn midgeWing(v: Vertex, p: vec3f, point: f32) -> vec3f {
    let side = sign(v.position.x);
    let hinge = point * vec3f(0.075 * side, 0.37, 0.09);
    let d = p - hinge;
    let beat = side * v.up.w;
    let sweep = side * v.forward.w;
    let xy = d.xy * cos(beat) + vec2f(-d.y, d.x) * sin(beat);
    let xz = vec2f(xy.x, d.z) * cos(sweep) + vec2f(d.z, -xy.x) * sin(sweep);
    return vec3f(xz.x, xy.y, xz.y) + hinge;
}

fn probeBark(v: Vertex) -> vec3f {
    if (v.uv.y == -3.0) {
        let t = camera[2].w;
        let side = sign(v.position.x);
        return v.uv.x * vec3f(0.055*sin(t*4.9+side),0.046*sin(t*3.8-1.8*side),0.0);
    }
    let side = select(-1.0,1.0,v.uv.y == -1.0);
    return v.uv.x * vec3f(0.0, max(0.0,side*v.forward.w), side*v.up.w);
}
fn flutter(v: Vertex) -> vec3f {
    let gust = bend(v.origin.xyz + 0.46 * v.position);
    if (v.uv.y >= 14.0) { return vec3f(4.0,17.0,4.0) * gust * v.uv.x * v.uv.x; }
    let edge = abs(2.0 * v.uv.y - 1.0);
    // Paler, drier blades curl toward the sun. Keep the rib on the soil.
    let curl = smoothstep(0.75, 1.27, v.right.w) * edge * edge;
    return vec3f(0.0, 7.0*(gust+0.0018)*v.uv.x*edge + 0.087*curl, 0.0);
}

fn wing(v: Vertex) -> vec3f {
    let angle = v.up.w * sign(v.position.x);
    let hinge = vec2f(0.035 * sign(v.position.x), 0.242);
    let d = v.position.xy - hinge;
    let xy = hinge + d * cos(angle) + vec2f(-d.y, d.x) * sin(angle);
    return vec3f(xy, v.position.z);
}

// Match queenPose in scene.vert in the shadow and color passes.
fn queenPose(v: Vertex, p: vec3f, point: f32) -> vec3f {
    if (v.joint == -120.0) { return p; }
    let t = camera[2].w + v.origin.w;
    let gaster = v.joint == -121.0;
    var moved = p;
    if (v.joint <= -123.0) {
        let side = select(1.0, -1.0, v.joint == -123.0);
        let socket = vec3f(side * 0.113, 0.54, 1.042) * point;
        let arm = p - socket;
        let yaw = 0.115 * sin(2.7 * t + side) + 0.054 * sin(5.1 * t + 2.0 * side);
        let lift = 0.075 * cos(3.4 * t - side);
        let xz = arm.xz * cos(yaw) + vec2f(arm.z, -arm.x) * sin(yaw);
        let yz = vec2f(arm.y, xz.y) * cos(lift) + vec2f(-xz.y, arm.y) * sin(lift);
        moved = socket + vec3f(xz.x, yz);
    }
    let hinge = select(vec2f(0.46, 0.64), vec2f(0.54, -0.25), gaster) * point;
    let pitch = select(0.046 * sin(1.7 * t) + 0.019 * cos(3.9 * t), 0.022 * sin(1.56 * t), gaster);
    let d = moved.yz - hinge;
    return vec3f(moved.x, hinge + d * cos(pitch) + vec2f(-d.y, d.x) * sin(pitch));
}

// Match excavation in scene.vert. Both shadow and color passes use
// the same deformed comb. The earthen vault only receives shadows.
struct GardenForm {
    position: vec3f,
    normal: vec3f,
}

fn excavation(v: Vertex) -> GardenForm {
    let p = v.position;
    let n = v.normal;
    let left = v.up.w;
    if (v.joint == -102.0) {
        let d = max(vec3f(abs(p.x) - 0.18, p.y - 0.08, -p.z), vec3f(0.0));
        let k = d / (d + 0.08);
        let shrink = left * vec3f(0.57, 0.58, 0.52);
        let pos = p - vec3f(sign(p.x), 1.0, -1.0) * shrink * d * k;
        return GardenForm(pos, n / (1.0 - shrink * k * (2.0 - k)));
    }
    if (p.x > 2.65) {
        // A rounded lip below the gallery and a flat central work face.
        let d = p.xy - vec2f(3.53, 0.67);
        let radius = vec2f(0.84, 0.63);
        let q = (d + 0.078 * vec2f(d.y, -d.x)) / radius;
        let t = clamp((dot(q * q, q * q) - 0.31) / 0.69, 0.0, 1.0);
        let depth = 0.96 * max(0.0, v.forward.w);
        let g = q * q * q / radius;
        let grad = (g + 0.078 * vec2f(-g.y, g.x)) / 0.69;
        let xy = n.xy + 24.0 * depth * n.z * t * (1.0 - t) * grad;
        let offset = depth * (1.0 - t * t * (3.0 - 2.0 * t));
        return GardenForm(vec3f(p.xy, p.z + offset), vec3f(xy, n.z));
    }
    let x = p.x - 0.16;
    let t = clamp((abs(x) - 0.49) / 2.0, 0.0, 1.0);
    let w = 1.0 - t * t * (3.0 - 2.0 * t);
    let arch = w * (0.84 + 0.12 * x * x);
    let slope = w * 0.24 * x - 3.0 * sign(x) * t * (1.0 - t) * (0.84 + 0.12 * x * x);
    let extent = vec2f(clamp(p.y - 0.45, 0.0, 4.0), min(0.0, p.z + 1.752));
    let rate = left * vec2f(0.56, 0.58);
    let shrink = rate * arch;
    let yz = n.yz / (1.0 - shrink * vec2f(step(0.45, p.y) * (1.0 - step(4.45, p.y)), step(1.752, -p.z)));
    let nx = n.x + slope * dot(yz, rate * extent);
    return GardenForm(vec3f(p.x, p.yz - shrink * extent), vec3f(nx, yz));
}

@vertex
fn sunVertex(v: Vertex) -> @builtin(position) vec4f {
    var p = pinched(v) + peel(v).xyz;
    if (v.joint >= 0.0 && v.origin.w >= 0.0) {
        if (v.joint == 27.0) { p = balance(v, p); }
        if (v.up.w < 0.0 && (v.joint == 3.0 || v.joint == 6.0)) {
            p = snip(v, p, 1.0);
        }
        p = pitchHead(v, (animated(v) * vec4f(p, 1.0)).xyz, 1.0);
    } else if (v.joint == -102.0 && v.up.w > 0.0) {
        p = excavation(v).position;
    } else if (v.joint <= -120.0) {
        p = queenPose(v, p, 1.0);
    } else if (v.joint <= -13.0 && v.joint > -100.0) {
        p = canopy(v).xyz;
        let slope = canopyWind(p, v.uv.y);
        p += vec3f(slope.x, 0.0, slope.y) * max(p.y - 0.8, 0.0);
    } else if (v.joint <= -8.0 && v.joint > -13.0) {
        p = insertPosition(v).xyz;
    } else if (v.joint == -116.0 && v.origin.w == 13.0) {
        p = vec3f(0.0);
    } else if (v.joint == -118.0) {
        p = midgeWing(v, p, 1.0);
    } else if (v.joint == -117.0 && v.uv.y > 0.0) {
        p.y -= v.uv.x * v.origin.w;
    } else if (v.joint == -112.0) {
        p = foldWing(v, p, 1.0);
    } else if (v.joint == -113.0 && v.uv.y < 0.0) {
        p += probeBark(v);
    } else if (v.joint == -2.0 && ((v.uv.y >= 14.0 && v.uv.y <= 15.0) ||
            (v.origin.w == 42.0 && v.uv.y > 0.0 && v.uv.y < 1.0))) {
        p += flutter(v);
    } else if (v.joint == -6.0) {
        p = wing(v);
    } else if (v.joint == -1.0) {
        p.y += bend(v.origin.xyz) * p.z * p.z;
    } else if (v.joint == -2.0 && (v.uv.y < 0.0 || (v.uv.y > 5.5 && v.uv.y < 8.5 && v.position.y > 0.8 && v.origin.w != 43.0))) {
        let slope = crownSlope(v);
        p += vec3f(slope.x, 0.0, slope.y) * (p.y - 0.8);
    }
    p = basis(v) * p + v.origin.xyz;
    p += footLift(v);
    return vec4f(shadowPlane(p) / 20.0, 0.5 - p.y / 32.0, 1.0);
}

@vertex
fn sceneVertex(v: Vertex) -> Surface {
    let strip = peel(v);
    var p = pinched(v) + strip.xyz;
    var scar = 0.0;
    var crownEdge = 0.0;
    var n = v.normal;
    if (v.joint == 27.0) {
        n = mix(n, vec3f(sign(n.x), 0.0, 0.0), crease(v));
    }
    if (v.joint >= 0.0 && v.origin.w >= 0.0) {
        let skin = animated(v);
        if (v.joint == 27.0) {
            p = balance(v, p);
            n = balance(v, n);
        }
        if (v.up.w < 0.0 && (v.joint == 3.0 || v.joint == 6.0)) {
            p = snip(v, p, 1.0);
            n = snip(v, n, 0.0);
        }
        p = pitchHead(v, (skin * vec4f(p, 1.0)).xyz, 1.0);
        n = pitchHead(v, (skin * vec4f(n, 0.0)).xyz, 0.0);
    } else if (v.joint == -101.0 && v.origin.w == 41.0) {
        // Push back only the refuse wall. The roof and arch stay fixed.
        if (p.z < -1.72) {
            let width = 1.0 - smoothstep(0.79, 0.99, abs(p.x + 0.965));
            let height = 1.0 - smoothstep(1.06, 1.54, p.y);
            p.z -= 1.28 * v.up.w * width * height;
        }
    } else if (v.joint == -101.0 && v.uv.x < 0.0) {
        // Negative U is the distance from this part of the vault to the sealed face.
        p.z -= v.uv.x * v.origin.w;
    } else if (v.joint == -109.0 && v.up.w == 1.0 && v.position.x > 0.74) {
        // Trim only the pantry apron adjacent to the new bore.
        p.x = 0.74 + 0.235 * (v.position.x - 0.74);
        n.x /= 0.235;
    } else if (v.joint == -101.0 && ((v.uv.x == 3.0 && (v.right.w == -1.0 || v.right.w == -3.0)) ||
                                     (v.uv.x == 4.0 && v.right.w <= -2.0))) {
        // Independent openings for the annex (left) and waste chamber (right).
        p.z -= 1.79;
    } else if (v.joint == -101.0 && v.uv.x == 2.0 && v.forward.w < 0.0) {
        // The primary nursery uses the positive half of forward.w.
        p.z -= 0.31 - 1.55 * v.forward.w;
    } else if (v.joint == -101.0 && v.uv.x == 1.0 && v.origin.w > 0.0) {
        // Clear the five bank rows behind the storage alcove.
        p.z -= 0.28 + 1.42 * v.origin.w;
    } else if ((v.joint == -101.0 || v.joint == -102.0) && (v.up.w > 0.0 || v.forward.w > 0.0)) {
        let form = excavation(v);
        p = form.position;
        n = form.normal;
    } else if (v.joint <= -120.0) {
        p = queenPose(v, p, 1.0);
        n = queenPose(v, n, 0.0);
    } else if (v.joint <= -13.0 && v.joint > -100.0) {
        let leaf = canopy(v);
        p = leaf.xyz;
        crownEdge = leaf.w;
        let slope = canopyWind(p, v.uv.y);
        p += vec3f(slope.x, 0.0, slope.y) * max(p.y - 0.8, 0.0);
        n.y -= dot(slope, n.xz);
    } else if (v.joint <= -8.0 && v.joint > -13.0) {
        let sheet = insertPosition(v);
        p = sheet.xyz;
        scar = sheet.w;
    } else if (v.joint == -116.0 && v.origin.w == 13.0) {
        p = vec3f(0.0);
    } else if (v.joint == -118.0) {
        p = midgeWing(v, p, 1.0);
    } else if (v.joint == -117.0 && v.uv.y > 0.0) {
        p.y -= v.uv.x * v.origin.w;
    } else if (v.joint == -112.0) {
        p = foldWing(v, p, 1.0);
        n = foldWing(v, n, 0.0);
    } else if (v.joint == -113.0 && v.uv.y < 0.0) {
        p += probeBark(v);
    } else if (v.joint == -2.0 && ((v.uv.y >= 14.0 && v.uv.y <= 15.0) ||
            (v.origin.w == 42.0 && v.uv.y > 0.0 && v.uv.y < 1.0))) {
        p += flutter(v);
    } else if (v.joint == -6.0) {
        p = wing(v);
        let angle = v.up.w * sign(p.x);
        n = vec3f(-sin(angle), cos(angle), 0.0);
    } else if (v.joint == -1.0) {
        let slope = bend(v.origin.xyz) * p.z;
        p.y += slope * p.z;
        n.z -= 2.0 * slope * n.y;
    } else if (v.joint == -2.0 && (v.uv.y < 0.0 || (v.uv.y > 5.5 && v.uv.y < 8.5 && v.position.y > 0.8 && v.origin.w != 43.0))) {
        let slope = crownSlope(v);
        p += vec3f(slope.x, 0.0, slope.y) * (p.y - 0.8);
        n.y -= dot(slope, n.xz);
    }
    if (v.joint == -118.0) { n = midgeWing(v, n, 0.0); }
    var out: Surface;
    out.world = basis(v) * p + v.origin.xyz;
    out.world += footLift(v);
    if (v.joint == -109.0 || (v.joint <= -8.0 && v.joint > -13.0) || (v.joint == 27.0 && v.origin.w < 0.0)) {
        let x = v.right.xyz;
        let y = v.up.xyz;
        let z = v.forward.xyz;
        out.normal = normalize(mat3x3f(cross(y,z),cross(z,x),cross(x,y)) * n);
    } else {
        out.normal = normalize(basis(v) * n);
    }
    out.tint = v.color * v.right.w;
    // Instance tone runs from dark humus through copper to straw.
    // Limit the shift to the leaf, leaving the twig and grains alone.
    if (v.joint == -2.0 && v.origin.w == 42.0 && v.uv.y > 0.0 && v.uv.y < 1.0) {
        let dry = smoothstep(0.73, 1.27, v.right.w);
        let pigment = mix(vec3f(0.74,0.85,0.86), vec3f(2.42,1.19,0.57), smoothstep(0.55,0.96,v.right.w));
        out.tint *= mix(pigment, vec3f(2.96,4.35,1.36), dry*dry);
    }
    if (v.joint == -101.0 && v.right.w < 0.0) { out.tint = v.color; }
    if (v.joint == -109.0 && v.right.w < 0.0) {
        out.tint = v.color * mix(0.015, 1.0, smoothstep(-0.83, -0.05, v.position.z));
    }
    out.uv = v.uv;
    if (v.joint == -109.0 && v.origin.w == 41.0) {
        out.uv = vec2f(41.0, length(v.forward.xyz));
    }
    if (v.joint == -101.0 && v.uv.x < 0.0) { out.uv.y = 1.0 - v.origin.w; }
    if (v.joint == -2.0 && v.uv.y == 9.0) { out.uv.y += 0.32 * v.origin.w; }
    out.material = select(i32(v.joint), -2, v.joint == -116.0);
    // Distant blossom tags are free after decoding. Use one for macro dew.
    if (v.joint == -2.0 && v.origin.w == 43.0 && v.uv.y == 8.0) { out.material = -116; }
    if (v.joint <= -120.0) {
        out.material = select(0, 1, v.joint == -121.0);
    }
    if (v.joint <= -13.0 && v.joint > -100.0) {
        out.material = -2;
    } else if (v.joint <= -8.0 && v.joint > -13.0) {
        out.material = -1;
        out.tint = mix(vec3f(1.0), vec3f(2.08,0.66,0.31), scar);
        if (v.right.w < 0.0) { out.uv.y += (p.x-v.position.x)*(128.0/549.0); }
    }
    // Bare bark carries signed offsets from both lanes in place of color.
    if (out.material == -5) { out.tint = vec3f(v.color.xy, v.up.w); }
    if ((out.material == -2 || out.material == -3) && v.right.w < 0.0) {
        out.tint = v.color;
        // Bank and glade soil have separate masks. Two bytes per varying.
        if (v.joint == -2.0 && v.uv.y == 4.0 && (v.right.w < -1.0 || v.up.w < 0.0)) {
            let routes = u32(-v.right.w - 1.0);
            let farWear = u32(max(0.0,-v.up.w)) & 255u;
            out.uv = vec2f(f32(routes & 65535u), 64.0 + f32((routes >> 16u) + (farWear << 8u)));
        } else if (v.joint == -2.0 && v.uv.y == 5.0 && v.forward.w > 0.0) {
            out.uv = vec2f(-1.0,64.0 + round(v.forward.w*255.0));
        }
    }
    if (v.joint <= -13.0 && v.joint > -100.0) {
        // Generated crowns can select their own cuticle after decoding the petiole.
        if (v.forward.w == 2.0 && (v.origin.w == 12.0 || v.origin.w == 13.0)) {
            // Distance from petiole and the margin bit in the cacao band.
            out.uv = vec2f(length(v.position.xz - v.uv), 11.75 + 0.49 * floor(v.color.b * 0.5));
        }
        let code = floor(v.color.rb * 0.5) * 2.0;
        out.tint = mix(out.tint - vec3f(code.x, 0.0, code.y), vec3f(0.45,0.23,0.035), 0.77*crownEdge);
    }
    out.rest = v.position;
    if (v.joint == -115.0) { out.rest.z = v.up.w; }
    if (v.joint == -101.0 && v.origin.w == 41.0) { out.rest.z = p.z; }
    if (v.joint <= -8.0 && v.joint > -13.0 && v.right.w < 0.0) { out.rest = p; }
    // Unit clods are drawn at jaw scale. Match their soil grain to the bank.
    if (v.joint == -108.0) { out.rest *= 0.086; }
    if (v.joint <= -120.0) {
        out.rest *= 0.62;
    }
    if (v.joint == 27.0) {
        out.uv.y += strip.w;
        out.rest = cargoRest(v, out.uv);
        let contact = crease(v) * (1.0 - smoothstep(0.03, 0.094, v.position.y));
        out.tint = vec3f(select(v.right.w, 1.0, v.right.w < 0.0) * (1.0 - 0.62 * contact));
    }
    let q = out.world - camera[0].xyz;
    let z = dot(q, camera[3].xyz);
    let xy = vec2f(dot(q, camera[1].xyz) / abs(camera[1].w), dot(q, camera[2].xyz));
    // Positive view depth, WebGPU NDC z in [0,1]. Clip at 0.06 to 100 body lengths.
    out.clip = vec4f(xy * camera[0].w, (z - 0.06) * (100.0 / 99.94), z);
    out.depth = z;
    return out;
}

fn shade(p: vec3f, ndl: f32, spread: f32) -> f32 {
    // WebGPU textures have their origin at the upper left.
    let st = shadowPlane(p) * vec2f(0.025, -0.025) + vec2f(0.5);
    if (any(abs(st - vec2f(0.5)) > vec2f(0.493))) { return 1.0; }
    let z = 0.5 - p.y / 32.0 - 0.00045 - 0.001 * (1.0 - ndl);
    let d = vec2f(0.00032, 0.00014) * spread;
    let e = vec2f(d.y, -d.x);
    let occlusion = 0.25 * (
        textureSampleCompareLevel(shadowMap, shadowSampler, st + d, z) +
        textureSampleCompareLevel(shadowMap, shadowSampler, st - d, z) +
        textureSampleCompareLevel(shadowMap, shadowSampler, st + e, z) +
        textureSampleCompareLevel(shadowMap, shadowSampler, st - e, z));
    let edge = abs(st - vec2f(0.5));
    return mix(occlusion, 1.0, smoothstep(0.40, 0.493, max(edge.x, edge.y)));
}

fn clouds(p: vec2f) -> f32 {
    return 0.5 + 0.17 * sin(0.92 * p.x + 0.3 * p.y)
        + 0.15 * sin(1.67 * p.y + sin(1.36 * p.x))
        + 0.12 * cos(2.45 * p.x - 1.18 * p.y)
        + 0.06 * sin(3.71 * p.x + 2.89 * p.y);
}

fn hash3(x: vec2f) -> vec3f {
    var p = fract(x.xyx * vec3f(0.1031, 0.11369, 0.13787));
    p += vec3f(dot(p, p.yzx + 19.19));
    return fract((p.xxy + p.yzz) * p.zyx);
}

fn noise2(x: vec2f) -> vec2f {
    let p = floor(x);
    let t = smoothstep(vec2f(0.0), vec2f(1.0), fract(x));
    return mix(mix(hash3(p).xy, hash3(p + vec2f(1.0, 0.0)).xy, t.x),
               mix(hash3(p + vec2f(0.0, 1.0)).xy, hash3(p + 1.0).xy, t.x), t.y) - 0.5;
}

// Return coordinates measured in radii and fade beads smaller than a pixel.
// Centers and radii stay inside their cells, including the soft edge.
fn bead(coord: vec2f, pixelWidth: f32) -> vec3f {
    let seed = hash3(floor(coord));
    let radius = 0.008 + 0.203 * seed.z * seed.z * seed.z;
    let p = (fract(coord) - 0.5 - (seed.xy - 0.5) * (0.96 - radius * 2.4)) / radius;
    return vec3f(p, smoothstep(0.4, 1.35, radius / max(pixelWidth, 0.0001)));
}

// Convert local slopes into a surface gradient, also on moving leaf pieces.
fn dewdrop(base: vec3f, face: vec3f, view: vec3f, halfDir: vec3f, sun: f32,
           coord: vec2f, ux: vec2f, uy: vec2f, dx: vec3f, dy: vec3f, freq: f32) -> vec3f {
    let b = bead(coord * freq, freq * max(length(ux), length(uy)));
    let r2 = dot(b.xy, b.xy);
    if (r2 > 1.22 || b.z == 0.0) { return base; }
    let rx = cross(dy, face);
    let ry = cross(face, dx);
    let det = dot(dx, rx);
    let grad = rx * dot(b.xy, ux) + ry * dot(b.xy, uy);
    let n = normalize(face * sqrt(max(0.03, 1.0 - r2)) + grad * sign(det) / max(abs(det), 1e-15));
    let reflected = reflect(-view, n);
    let gleam = pow(max(0.0, dot(n, halfDir)), 90.0);
    let window = smoothstep(0.25, 0.85, reflected.y);
    let flash = pow(max(0.0, dot(reflected, normalize(vec3f(0.54, 0.78, -0.27)))), 32.0);
    let lip = smoothstep(0.43, 1.1, r2);
    let caustic = pow(max(0.0, dot(n, -halfDir + face * (2.0 * dot(halfDir, face)))), 11.0);
    let drop = base * (0.63 - 0.25 * lip + 0.84 * caustic)
        + vec3f(0.6, 0.84, 1.0) * (0.24 * window + 1.8 * flash + 0.085 * lip)
        + vec3f(1.0, 0.93, 0.75) * gleam * (0.52 + 2.6 * sun);
    return mix(base, drop, b.z * (1.0 - smoothstep(0.76, 1.22, r2)));
}

// Fade a vein by its pixel coverage as it narrows in perspective.
fn veinLine(d: f32, radius: f32, span: f32) -> f32 {
    let aa = max(0.38 * radius, 0.62 * span);
    return (1.0 - smoothstep(max(0.0, radius - aa), radius + aa, abs(d)))
        * (radius / max(radius, aa));
}

// Convert a slope in the resting mesh into a surface gradient after skinning.
// Reuse the existing derivatives so ridges and lenslets follow their joints.
fn sculpt(n: vec3f, dx: vec3f, dy: vec3f, restDx: vec3f, restDy: vec3f, slope: vec3f) -> vec3f {
    let rx = cross(dy, n);
    let ry = cross(n, dx);
    let det = dot(dx, rx);
    let grad = rx * dot(slope, restDx) + ry * dot(slope, restDy);
    return normalize(n + grad * sign(det) / max(abs(det), 1e-15));
}

@fragment
fn sceneFragment(s: Surface) -> @location(0) vec4f {
    // Compute derivatives before any material-dependent control flow.
    let du = dpdx(s.uv);
    let dv = dpdy(s.uv);
    let dx = dpdx(s.world);
    let dy = dpdy(s.world);
    let footprint = fwidth(s.rest);
    let restDx = dpdx(s.rest);
    let restDy = dpdy(s.rest);
    if (s.material == -4) {
        let r = length((s.uv - vec2f(0.5)) * 2.0);
        if (s.tint.r < 0.0) {
            let sun = smoothstep(0.31, 0.73, clouds(sunPlane(s.world)));
            let mote = 0.74 * (1.0 - smoothstep(0.09, 0.43, r))
                     + 0.26 * (1.0 - smoothstep(0.12, 1.0, r));
            return vec4f(1.0, 0.91, 0.60, -s.tint.r * mote * (0.13 + 0.87 * sun));
        }
        return vec4f(0.043, 0.025, 0.005, 0.74 * (1.0 - smoothstep(0.1, 1.0, r)));
    }
    let view = normalize(camera[0].xyz - s.world);
    var n = normalize(s.normal);
    if (dot(n, view) < 0.0) { n = -n; }
    let light = normalize(vec3f(-0.52, 1.0, 0.68));
    let halfVector = normalize(view + light);
    let t = camera[2].w;
    var c = s.tint;
    let bark = s.material == -5;
    if (bark) { c = vec3f(1.0); }
    let leaf = s.material == 27 || s.material == -1;
    var texel = vec3f(1.0);
    if (bark || leaf) {
        texel = textureSampleGrad(diffuse, linearSampler, s.uv, du, dv).rgb;
        c *= texel * texel;
    }
    var wet = 0.0;
    let prayer = s.material == -2 && abs(s.uv.y - 14.5) < 0.51 && s.world.z > 85.0;
    let pinna = s.material == -2 && abs(s.uv.y - 46.5) < 0.51;
    let foliage = prayer || (s.material == -2 && (pinna || abs(s.uv.y - 44.5) < 0.51)
        && s.uv.x >= -0.001 && s.uv.x <= 1.001);
    var transmission = 1.0;
    let greens = select(0.0, smoothstep(0.025, 0.17, (c.g - c.r) / (0.1 + c.g)), s.material == -2);
    let face = n;
    let grainScale = max(footprint.x, max(footprint.y, footprint.z));
    // The canopy closes over the last ascent beyond Inga. Anchor its
    // colour and light to the ground across tile seams and camera cuts.
    let grove = smoothstep(85.0, 96.0, s.world.z);
    // Locate the branch network in the same coordinates as foliage/generate.py.
    // Detached pieces use cargoRest so veins and wet patches survive pickup.
    if (leaf && grainScale < 0.18) {
        let sheet = s.rest.zx;
        let t = clamp(sheet.x / 8.5, 0.0, 1.0);
        let x = sheet.y - (0.15 * sin(t * 5.6) + 0.12 * t);
        let side = sign(x);
        let width = 2.06 * pow(max(0.0, sin(3.141593 * t)), 0.79) * (1.31 - 0.68 * t);
        let wave = 0.026 * sin(24.0 * t + side) + 0.014 * sin(53.0 * t - side);
        let span = width * (1.0 + wave + 0.042 * side * sin(t * 8.0));
        let u = min(1.1, abs(x) / max(0.025, span));
        let bend = min(1.0, 4.0 * (1.0 - t));
        let mainPhase = 11.0 * (t - bend * (0.115 * u + 0.075 * u*u*u))
                        + 0.12 * side + 0.11 * sin(11.0 * t);
        let phase = mainPhase + 0.054 * sin(2.9 * mainPhase + 2.0 * u - side) * bend;
        let fork = 9.2 * u + 0.57 * phase + 0.16 * sin(phase * 5.0 + u)
                   + 0.09 * cos(31.0 * u + phase * 6.0) + 0.041 * sin(t * 98.0 + u * 15.0);
        let footprintUV = max(length(restDx.xz), length(restDy.xz));
        let fine = (1.0 - smoothstep(0.014, 0.078, footprintUV)) * smoothstep(0.18, 1.3, span);
        let branch = abs(fract(phase + 0.5) - 0.5);
        let rib = 1.0 - smoothstep(0.011, 0.044 + 0.44 * footprintUV, branch);
        let net = 1.0 - smoothstep(0.016, 0.069 + 1.13 * footprintUV, abs(fract(fork + 0.5) - 0.5));
        let vein = (rib * (1.0 - 0.74 * u*u) + 0.31 * net * fine) * smoothstep(0.025, 0.16, abs(x));
        let resolve = 1.0 - smoothstep(0.026, 0.13, grainScale);
        let tinting = noise2(sheet * vec2f(1.8, 3.8) + vec2f(0.105 * cos(phase * 6.283185)));
        let age = smoothstep(0.04, 0.66, tinting.y + 0.47 * u*u*u - 0.24 * t);
        let border = 1.0 - smoothstep(0.0, 0.077, abs(span - abs(x)));
        let damage = smoothstep(0.24, 0.44, noise2(sheet * 8.4).x + 0.21 * tinting.y);
        let fleck = damage * fine * (0.17 + age);
        c *= 1.0 + resolve * (0.41 * tinting.x - 0.078 * cos(phase * 6.283185));
        c = mix(c, c * vec3f(1.69, 0.91, 0.63), age * resolve);
        c = mix(c, vec3f(0.19, 0.073, 0.012), min(1.0, fleck * fleck));
        // Foreshortening compresses several veins near a tip into a
        // single pixel, even on a large leaf. Keep the filtered atlas there.
        let clarity = 1.0 - smoothstep(0.045, 0.18, footprintUV / max(0.25, span));
        let strength = (0.73 + 0.43 * tinting.x) * clarity * min(s.tint.r, 1.0);
        c += vec3f(0.19, 0.19, 0.04) * (vein + 0.38 * border) * strength * resolve;
        // The central rib and side veins block the softer light that
        // passes through the tissue. Fade to a uniform sheet at distance.
        let core = 1.0 - smoothstep(0.025, 0.095, abs(x));
        transmission = 1.0 - resolve * clarity * min(0.86, 0.72 * core + 0.58 * vein + 0.32 * fleck);
        wet = clamp((0.55 + 0.72 * tinting.y - 0.53 * age - 0.34 * vein) * resolve, 0.0, 1.0);
    }
    if (leaf && grainScale < 0.038) {
        // Read the raised ribs from the leaf itself. A cutting keeps the
        // network on its parent blade even when it tilts toward the light.
        let relief = vec3f(0.68, 0.32, 0.0);
        let sx = textureSampleGrad(diffuse, linearSampler, s.uv + du, du, dv).rgb;
        let sy = textureSampleGrad(diffuse, linearSampler, s.uv + dv, du, dv).rgb;
        let base = texel;
        let rx = cross(dy, face);
        let ry = cross(face, dx);
        let det = dot(dx, rx);
        let grad = rx * dot(sx - base, relief) + ry * dot(sy - base, relief);
        let detail = 1.0 - smoothstep(0.009, 0.038, grainScale);
        n = normalize(face - 0.011 * detail * grad * sign(det) / max(abs(det), 1e-12));
        let fleck = noise2(s.rest.xz * 82.0);
        c *= 1.0 + detail * (0.32 * fleck.x + 0.17 * fleck.y);
    }
    // Only the grove encodes bracts here. Guava stores petiole Z in this range.
    let bract = s.material == -2 && s.uv.y >= 17.0 && s.uv.y <= 18.0 && s.world.z > 85.0;
    if (s.material == -119) {
        // Narrow, broken longitudinal fissures, with lichen in the damp hollows.
        let wood = vec2f(s.rest.x + 0.74*s.rest.z, s.rest.y);
        let flakes = noise2(wood * vec2f(25.0, 8.0));
        let grain = noise2(wood * vec2f(108.0, 28.0) + flakes);
        let crack = smoothstep(0.21, 0.39, grain.x + 0.24*flakes.x);
        let moss = smoothstep(0.13, 0.42, flakes.y + 0.44*grain.y);
        c = mix(c * (1.74 + 1.16*flakes.x), vec3f(0.145, 0.205, 0.047), moss);
        c *= (1.0 - 0.39 * crack) * (1.0 + 0.66 * grain.y);
        n = sculpt(n, dx, dy, restDx, restDy, vec3f(grain, flakes.x) * 0.68);
    } else if (bract) {
        let vein = abs(2.0 * s.uv.y - 35.0);
        let grain = noise2(vec2f(vein * 21.0, s.uv.x * 2.8));
        c *= 0.85 + 0.33 * vein + 0.27 * grain.x;
        wet = 0.36 + 0.3 * grain.y;
    } else if (foliage) {
        // The midrib tapers into the drip tip. Secondary ribs sweep forward
        // and meet in arcs near the margin, with short cross veins in between.
        let centerV = select(select(44.5, 46.5, pinna), 14.5, prayer);
        let side = 2.0 * (s.uv.y - centerV);
        let edge = abs(side);
        let span = abs(du) + abs(dv);
        let across = span.y * 2.0;
        let count = select(8.3, 12.0, pinna);
        let width = count * span.x + across * (0.94 + edge * 1.48);
        let resolve = 1.0 - smoothstep(0.22, 0.74, width);
        let fine = 1.0 - smoothstep(0.06, 0.32, width + 2.8 * across);
        let patchy = noise2(s.rest.xz * 2.9 + s.rest.y * vec2f(1.7, -3.2) + s.world.xz * 0.07);
        // A single filtered sample supplies fine wrinkles and broken pigment.
        let scale = vec2f(0.76, 0.36);
        let st = vec2f(s.uv.x, side * 0.5) * scale;
        let tissue = textureSampleGrad(loamMap, loamSampler, st, du * scale, dv * scale) - vec4f(0.5);
        let row = count * s.uv.x - edge * (0.94 + 0.74 * edge)
            + 0.18 * patchy.x + 0.14 * side + 1.15 * s.uv.x * (1.0 - s.uv.x) * (2.0 * s.uv.x - 1.0);
        let phase = fract(row + 0.5) - 0.5;
        let band = abs(phase);
        let tip = 1.0 - 0.72 * s.uv.x;
        let ribWidth = (0.013 + 0.029 * tip) * select(1.0, 1.7, pinna);
        let rib = veinLine(edge, ribWidth, across) * (0.44 + 0.56 * tip);
        let vein = veinLine(band, 0.052 - 0.024 * edge, width) * resolve;
        let arch = 0.78 + 0.32 * band * (1.0 - band) + 0.044 * patchy.y;
        let arcLine = veinLine(edge - arch, 0.010, across + 0.2 * width);
        let taper = smoothstep(0.04, 0.19, s.uv.x) * (1.0 - smoothstep(0.70, 0.94, s.uv.x));
        let branch = taper * ((1.0 - smoothstep(0.64, 0.96, edge)) * vein + 0.45 * arcLine * resolve);
        let cell = edge * 10.5 + 0.79 * band + 0.23 * patchy.y + 0.24 * tissue.b;
        let lace = veinLine(fract(cell) - 0.5, 0.035, across * 10.5 + width)
            * fine * taper * smoothstep(0.05, 0.32, edge) * (1.0 - smoothstep(0.68, 0.92, edge));

        // Velvety green bars along the prayer plant's veins. Narrow pinnae
        // have a lighter edge instead. Dry flecks sit inside an ochre halo.
        let bars = smoothstep(0.14, 0.44, band + 0.13 * patchy.x + 0.16 * tissue.b)
            * smoothstep(0.04, 0.32, edge) * (1.0 - smoothstep(0.66, 0.99, edge)) * resolve;
        let wear = 0.39 * edge + 0.54 * patchy.x + 0.49 * tissue.a + 0.16 * tissue.b;
        let scar = smoothstep(0.59, 0.74, wear) * resolve;
        let halo = smoothstep(0.48, 0.63, wear) * resolve;
        let rim = veinLine(edge - 0.977, 0.024, across) * (0.81 + 0.6 * patchy.x);
        c *= 1.13 - select(0.11, 0.47, prayer) * bars + 0.41 * patchy.y + 0.29 * tissue.b;
        c += vec3f(0.31, 0.35, 0.078) * (rib + 0.64 * branch + 0.19 * lace);
        c += vec3f(0.18, 0.16, 0.013) * (rim + 0.63 * halo);
        c = mix(c, vec3f(0.20, 0.070, 0.019), 0.74 * scar);

        // Perturb each side of the ridges in leaf space. The UV frame
        // follows the breeze and keeps highlights on the folded surfaces.
        let lengthwise = dx * dv.y - dy * du.y;
        let crosswise = dy * du.x - dx * dv.x;
        let orient = sign(du.x * dv.y - du.y * dv.x);
        let along = lengthwise * inverseSqrt(max(dot(lengthwise, lengthwise), 1e-22));
        let axis = crosswise * inverseSqrt(max(dot(crosswise, crosswise), 1e-22));
        let groove = taper * phase * (1.0 - smoothstep(0.045, 0.18, band)) * resolve;
        let slope = tissue.rg * 0.18 + vec2f(1.46 * groove, side / (edge + 0.012) * (0.35 * rib - groove));
        n = normalize(face + orient * (along * slope.x + axis * slope.y));
        wet = smoothstep(-0.33, 0.38, patchy.y - 0.19 * bars + 0.24 * tissue.b) * (1.0 - scar);
        transmission = (1.0 - 0.72 * rib) * (1.0 - 0.4 * branch - 0.16 * lace)
            * (1.0 - 0.76 * scar);
    } else if (s.material == -2 && s.uv.y > 1.5 && s.uv.y < 3.5) {
        // Fan maidenhair. Each ray splits twice on its way from the
        // stalk to the scalloped edge. Filter in the widening fan frame.
        let radius = max(s.uv.y - 2.0, 0.04);
        let ray = s.uv.x / radius;
        let spread = 4.5 * (abs(du.x - ray * du.y) + abs(dv.x - ray * dv.y)) / radius;
        let fork = 0.19 * smoothstep(0.28, 0.82, radius);
        let split = 0.082 * smoothstep(0.57, 0.98, radius);
        let dist = abs(fract(ray * 4.5) - 0.5) - fork;
        let vein = veinLine(abs(dist) - split, 0.046 - 0.025 * radius, spread)
            * (1.0 - smoothstep(0.21, 0.56, spread));
        let rim = smoothstep(0.93, 1.0, radius);
        let freckles = noise2(s.rest.xz * 36.0 + s.rest.y * vec2f(23.0, -17.0));
        let resolve = 1.0 - smoothstep(0.006, 0.038, grainScale);
        c *= 1.02 + resolve * (0.28 * freckles.x + 0.13 * freckles.y);
        c += vec3f(0.16, 0.19, 0.034) * (vein + 0.48 * rim);
        wet = 0.24 + 0.19 * freckles.x * resolve;
    } else if (s.material == -2 && s.uv.y > 5.5 && s.uv.y < 8.5) {
        // Waxy bracts and the droplets on their curled rims.
        if (s.uv.y > 7.5) {
            let sky = smoothstep(0.05, 0.84, reflect(-view, n).y);
            let flash = pow(max(0.0, dot(n, halfVector)), 80.0);
            c = c * (0.38 + 0.6 * s.uv.x) + vec3f(0.49, 0.74, 0.85) * sky + vec3f(2.0 * flash);
            wet = 1.0;
        } else {
            let rib = sin(83.0 * s.uv.x + 3.0 * sin(7.0 * s.uv.y)) * (1.0 - smoothstep(0.01, 0.05, grainScale));
            let lip = smoothstep(0.81, 1.0, abs(s.uv.x));
            c = c * (0.95 + 0.065 * rib) + vec3f(0.2, 0.075, 0.005) * lip;
            wet = 0.47 + 0.28 * lip;
        }
    } else if (s.material == -2 && s.uv.y > 11.5 && s.uv.y < 12.5) {
        // Fine arches and cross-veins fill the gaps between the raised
        // cacao ribbons. U stays in the uncut petiole frame as stock falls.
        let edge = clamp((s.uv.y - 11.75) / 0.49, 0.0, 1.0);
        let span = abs(du) + abs(dv);
        let width = span.x * 4.9 + span.y * 3.2;
        let resolve = 1.0 - smoothstep(0.12, 0.56, width);
        let tilt = vec2f(0.4, -0.71);
        let blade = s.rest.xz + tilt * s.rest.y;
        let grain = noise2(blade * 4.8);
        let ux = restDx.xz + tilt * restDx.y;
        let uy = restDy.xz + tilt * restDy.y;
        let tissue = textureSampleGrad(loamMap, loamSampler, blade * 0.54, ux * 0.54, uy * 0.54) - vec4f(0.5);
        let row = 4.9 * s.uv.x - edge * (1.07 + 0.52 * edge - 0.41 * s.uv.x) + 0.13 * grain.x;
        let band = abs(fract(row + 0.5) - 0.5);
        // Mature blades already carry strong, raised secondary veins.
        let copper = smoothstep(0.0, 0.22, c.r - c.g);
        let vein = veinLine(band, mix(0.028, 0.045, copper) * (1.0 - 0.42 * edge), width);
        let cell = edge * 8.3 + 0.74 * band + 0.33 * tissue.b;
        let lace = veinLine(fract(cell) - 0.5, 0.042, span.y * 17.0 + width);
        let freckle = smoothstep(0.46, 0.68, 0.47 * tissue.a + 0.66 * grain.y + 0.21 * edge);
        c *= 1.02 + 0.34 * grain.y + 0.36 * tissue.b - 0.10 * band * resolve;
        c += mix(vec3f(0.22, 0.28, 0.05), vec3f(0.48, 0.27, 0.072), copper)
            * (vein * mix(0.39, 0.87, copper) * (1.0 - 0.47 * edge) + 0.27 * lace) * resolve;
        c = mix(c, vec3f(0.21, 0.086, 0.009), 0.56 * freckle);
        n = sculpt(n, dx, dy, restDx, restDy, vec3f(tissue.rg, grain.x) * 0.17);
        wet = 0.4 + 0.37 * grain.x - 0.19 * freckle;
    } else if (s.material == -2 && s.uv.y > 10.5 && s.uv.y < 11.5) {
        // Freckles in the cacao husk stay on the flutes as the camera moves.
        let skin = s.rest.xz + vec2f(0.61, -0.89) * s.rest.y;
        let mottling = noise2(skin * 7.0);
        let fine = 1.0 - smoothstep(0.006, 0.03, grainScale);
        let pits = noise2(skin * 52.0 + mottling) * fine;
        let fleck = smoothstep(0.27, 0.42, pits.x + 0.24 * mottling.x);
        let tip = smoothstep(0.78, 1.0, s.uv.x);
        c *= 1.0 + 0.32 * mottling.y + 0.17 * pits.y;
        c = mix(c, vec3f(0.13, 0.034, 0.007), 0.57 * fleck + 0.32 * tip);
        n = sculpt(n, dx, dy, restDx, restDy, vec3f(pits, -pits.y) * 0.34);
        wet = 0.36 + 0.17 * mottling.x - 0.19 * fleck;
    } else if (s.material == -2 && s.uv.y > 9.5 && s.uv.y < 10.5) {
        // Canopy reflected in the seep. A drip sends a pair of
        // concentric waves across the surface, fading before reset.
        let offset = s.world.xz - vec2f(11.95, 43.68);
        let r = length(offset);
        let age = fract(t * 0.25) * 4.0;
        let wave = r - age * 0.77;
        let slope = sin(wave * 38.0) * (1.0 - smoothstep(0.03, 0.29, abs(wave + 0.1)))
            * (1.0 - smoothstep(0.0, 2.9, age)) * smoothstep(0.0, 0.14, age);
        let eddy = noise2(s.world.xz * 8.0 + vec2f(0.12, -0.23) * t);
        let ripple = 0.067 * slope * offset / max(0.01, r) + 0.073 * eddy;
        n = normalize(n + vec3f(ripple.x, 0.0, ripple.y));
        let sky = clouds(s.world.xz * 2.2 + reflect(-view, n).xz * 6.0);
        let edge = 1.0 - smoothstep(0.75, 1.0, s.uv.x);
        let flash = smoothstep(0.59, 0.82, sky) + 0.27 * max(slope, 0.0);
        let grazing = pow(1.0 - clamp(dot(view, n), 0.0, 1.0), 3.0);
        c = c * 0.7 + vec3f(0.37, 0.71, 0.93) * edge * (0.045 + 0.82 * flash + 0.4 * grazing);
        wet = 1.0;
    } else if (s.material == -2) {
        // Use world space on the trail, including both banks and the
        // rotated tiles beyond Heliconia. Other surfaces retain their pose.
        let crossing = s.uv.y > 8.5 && s.uv.y < 9.5;
        let earth = (s.uv.y > 3.5 && s.uv.y < 5.5) || s.uv.y > 63.5 || crossing;
        var buried = select(0.0, 1.0, earth);
        let site = select(s.rest, s.world, earth);
        let atlas = site.xz + vec2f(0.67, -0.52) * site.y;
        let fine = 1.0 - smoothstep(0.008, 0.049, grainScale);
        let coarse = noise2(atlas * (select(5.0, 0.74, earth)));
        let rough = noise2((site.xz + vec2f(-0.91, -0.5) * site.y) * (select(17.0, 3.4, earth))
            + coarse * 0.68) * (1.0 - smoothstep(0.025, 0.105, grainScale));
        var speck = vec2f(0.0);
        var grit = 0.54 * coarse + rough;
        if (!earth) {
            speck = fine * noise2((site.xz + vec2f(-0.21, 1.03) * site.y) * 47.0 + rough);
            grit = (grit + speck) * (1.0 - 0.55 * greens);
            let close = 1.0 - smoothstep(0.003, 0.012, grainScale);
            if (close > 0.0) { grit += close * 0.77 * noise2(atlas * 133.0 + speck); }
        }
        if (s.uv.y > 0.0 && s.uv.y < 1.0) {
            // Dry litter. The midrib and veins follow the curl of the mesh.
            let side = (s.uv.y - 0.5) / 0.49;
            let edge = abs(side);
            let row = s.uv.x * 7.0 + edge * (0.15 - 0.25 * edge) + 0.045 * rough.x;
            let band = abs(fract(row + 0.04) - 0.5);
            let rib = 1.0 - smoothstep(0.006, 0.046, edge);
            let branch = (1.0 - smoothstep(0.004, 0.043, band)) * (1.0 - edge);
            let vein = abs(fract(side * 13.0 + row * 2.0 + coarse.x * 0.6) - 0.5);
            let lace = fine * (1.0 - smoothstep(0.01, 0.13, vein)) * (1.0 - edge);
            let decay = smoothstep(0.55, 0.94, edge + 0.35 * rough.y + 0.16 * speck.x);
            c *= vec3f(0.76, 0.66, 0.64) * (1.0 - 0.56 * decay);
            c += vec3f(0.47, 0.24, 0.068) * (rib * 0.83 + branch * 0.7 + lace * 0.23);
            grit *= 0.49;
        }
        // U wraps around the buttress. Follow the flutes vertically,
        // breaking the ridges into lichen patches just above the roots.
        if (s.uv.y > 12.5 && s.uv.y < 13.5) {
            let barkUV = vec2f(s.uv.x, s.rest.y);
            let twist = noise2(barkUV * vec2f(3.8, 1.3));
            let furrows = noise2(barkUV * vec2f(21.0, 2.5) + 1.7 * twist + 0.22 * coarse);
            let ux = vec2f(du.x, restDx.y);
            let uy = vec2f(dv.x, restDy.y);
            // Seven full turns around the eleven-unit circumference.
            let scale = vec2f(7.0 / 11.0, 0.34);
            let crust = textureSampleGrad(loamMap, loamSampler, barkUV * scale, ux * scale, uy * scale) - vec4f(0.5);
            let crevice = smoothstep(0.07, 0.38, furrows.x + 0.31 * rough.y - 0.44 * crust.b);
            let lichen = smoothstep(0.24, 0.41, twist.x + 0.28 * rough.x + 0.19 * coarse.y + 0.55 * crust.a);
            let carpet = smoothstep(0.04, 0.45, n.y + 0.46 * coarse.x - 0.68 * crust.a)
                * (1.0 - smoothstep(1.23, 3.37, s.rest.y));
            c *= 1.12 - 0.61 * crevice + 0.49 * twist.y;
            c = mix(c, vec3f(0.22, 0.27, 0.118) * (0.7 + 0.6 * rough.y), lichen * 0.68);
            c = mix(c, c * 0.38 + vec3f(0.058, 0.116, 0.008), 0.65 * carpet);
            c *= 1.03 + (0.92 + 0.48 * carpet) * crust.b;
            n = sculpt(n, dx, dy, vec3f(ux, 0.0), vec3f(uy, 0.0), vec3f(crust.rg, 0.0));
            grit = grit * 0.67 + vec2f(furrows.y, -furrows.x) * 0.86;
        }
        var wear = 0.0;
        if (crossing) {
            // U follows the bend. Bury the grain in mud at either end.
            let wood = vec2f(s.uv.x, s.world.z);
            let twist = noise2(wood * vec2f(3.8, 2.7));
            let ridges = noise2(wood * vec2f(17.0, 4.1) + 2.1 * twist + rough * 0.42);
            let grain = noise2(wood * vec2f(58.0, 13.0) + 2.0 * twist + ridges) * fine;
            let woodMask = 1.0 - smoothstep(1.94, 3.34, abs(wood.y - 43.5) + coarse.x * 0.54);
            let stripe = abs(abs(wood.x) - 0.62 + twist.x * 0.14 + rough.x * 0.1);
            wear = clamp((s.uv.y - 9.0) / 0.32, 0.0, 1.0) * (1.0 - smoothstep(0.08, 0.42, stripe));
            let lines = (ridges + grain * 0.71) * (1.0 - 0.58 * wear);
            let soil = c;
            c *= 0.93 + 0.99 * lines.x + 0.36 * twist.y;
            c += vec3f(0.088, 0.046, 0.014) * wear;
            c = mix(soil, c, woodMask);
            buried = 1.0 - woodMask;
            grit = grit * (1.0 - 0.36 * wear) + vec2f(lines.y, -lines.x * 0.4) * woodMask;
        } else if (s.uv.y > 63.5) {
            // The far trail shares the blue channel until it forks
            // from Vine, then follows red across two adjacent masks.
            let farSoil = s.uv.x < -0.5;
            let pair = u32(max(0.0, round(s.uv.x)));
            let tail = u32(round(s.uv.y) - 64.0);
            let farUse = f32(tail >> 8u);
            let vine = f32(tail & 255u);
            let red = select(f32(pair & 255u), farUse, s.world.z > 20.0);
            let fork = mix(max(vine, farUse), vine, smoothstep(22.0, 24.0, s.world.z));
            let intensity = select(vec3f(red, f32(pair >> 8u), fork),vec3f(vine,0.0,0.0),farSoil) / 255.0;
            let scale = vec2f(1.0) / vec2f(28.0, 56.0);
            let st = (s.world.xz + vec2f(8.0, select(18.0, -10.0, farSoil)) + 0.15 * coarse + 0.05 * rough) * scale;
            let track = textureSampleGrad(diffuse, linearSampler, st, dx.xz * scale, dy.xz * scale).rgb * intensity;
            let strength = max(max(track.x, track.y), track.z);
            wear = strength * clamp(1.11 + 0.61 * grit.x, 0.4, 1.6);
            wear = min(wear, 1.0);
            c = mix(c, c * vec3f(1.2, 0.97, 0.74) + vec3f(0.071, 0.039, 0.012), wear);
            grit *= 1.0 - 0.34 * wear;
        }
        if (buried < 1.0) {
            let bumpy = dot(grit, vec2f(0.58, 0.59));
            c *= mix(1.0, clamp(0.90 + bumpy, 0.38, 1.47), 1.0 - buried);
            n = normalize(n + vec3f(grit.x, 0.0, grit.y) * 0.58 * (1.0 - buried));
            wet = smoothstep(0.04, 0.55, bumpy) * smoothstep(0.014, 0.12, c.r + c.g);
            wet = mix(wet, 0.62, wear);
        }
        if (buried > 0.0) {
            let base = c;
            // Use the same relief twice. The finer sediment crosses the
            // clumps at an angle. Gradients retain the proper mip on slopes.
            let tx = dx.xz + vec2f(0.67, -0.52) * dx.y;
            let ty = dy.xz + vec2f(0.67, -0.52) * dy.y;
            let bed = atlas * 0.19 + 0.046 * coarse;
            let lumps = textureSampleGrad(loamMap, loamSampler, bed, tx * 0.20, ty * 0.20);
            let turn = mat2x2f(vec2f(0.6, 0.8), vec2f(-0.8, 0.6));
            let grains = textureSampleGrad(loamMap, loamSampler, turn * atlas * 0.83 + vec2f(0.15, 0.37),
                turn * tx * 0.83, turn * ty * 0.83);
            let slope = lumps.rg - vec2f(0.5) + 0.5 * (transpose(turn) * (grains.rg - vec2f(0.5)));
            let gritTone = lumps.b - 0.48 + 0.46 * (grains.b - 0.48);
            let exposed = 1.0 - 0.83 * wear;
            // Damp hollows at the creek and seep turn cool under a film
            // of moss. Frequent foot traffic clears the dry blade fragments.
            let bank = (1.0 - smoothstep(-2.87, 0.08, s.world.y)) * (1.0 - smoothstep(9.0, 12.0, abs(s.world.z)));
            let seep = 1.0 - smoothstep(1.25, 3.4, length(s.world.xz - vec2f(11.94, 43.5)));
            let wetBank = max(bank, seep);
            let damp = smoothstep(-0.28, 0.53, 0.78 * wetBank + coarse.y - 0.42 * gritTone);
            let hollow = 0.43 - lumps.a + 0.42 * coarse.x + 0.19 * rough.y;
            let moss = smoothstep(0.17, 0.49, hollow + 0.12 * damp + 0.09 * grove) * exposed;
            let chips = smoothstep(0.66, 0.88, lumps.a) * exposed;
            c *= mix(vec3f(1.0), vec3f(0.72, 0.84, 0.94), damp);
            c *= mix(vec3f(1.0), vec3f(0.71, 0.83, 0.93), grove);
            c = mix(c, (c * 0.25 + vec3f(0.038, 0.085, 0.009)) * (0.88 + 0.69 * grains.a), moss);
            c = mix(c, c * vec3f(1.32, 0.89, 0.47) + vec3f(0.043, 0.023, 0.006), chips);
            c *= clamp(0.98 + (1.74 - 0.47 * wear) * gritTone + 0.43 * coarse.x + 0.23 * rough.x, 0.27, 1.87);
            c = mix(base, c, buried);
            let bump = vec3f(slope.x, dot(slope, vec2f(0.67, -0.52)), slope.y);
            n = normalize(n + (bump - n * dot(n, bump)) * (1.28 - 0.48 * wear) * buried);
            let sheen = clamp(0.12 + 0.54 * damp + 0.37 * wetBank + 0.27 * wear - 0.22 * chips, 0.0, 1.0);
            wet = mix(wet, sheen, buried);
        }
    } else if (bark) {
        // The normal image is baked with a Blender +V normal. glTF's
        // image coordinates point the other way along the branch.
        var slope = textureSampleGrad(barkNormal, linearSampler, s.uv, du, dv).rg * 2.0 - 1.0;
        var tangent = dx * dv.y - dy * du.y;
        var bitangent = dy * du.x - dx * dv.x;
        let signUV = sign(du.x * dv.y - du.y * dv.x);
        tangent *= signUV * inverseSqrt(max(dot(tangent, tangent), 1e-22));
        bitangent *= -signUV * inverseSqrt(max(dot(bitangent, bitangent), 1e-22));
        // Finer layers of bark fibres, mip filtered at grazing angles.
        let grain = s.uv * vec2f(7.0, 4.0) + vec2f(0.32, 0.14);
        let tile = 2.0 * fract(0.5 * grain) - 1.0;
        var fibre = textureSampleGrad(barkNormal, linearSampler, 1.0 - abs(tile),
            du * vec2f(7.0, 4.0), dv * vec2f(7.0, 4.0)).rg * 2.0 - 1.0;
        fibre *= -sign(tile);
        let exposed = smoothstep(0.024, 0.118, c.r);
        let pores = dot(fibre, vec2f(0.45, 0.38));

        let micro = grain * 3.1;
        let detailTile = 2.0 * fract(0.5 * micro) - 1.0;
        var fine = textureSampleGrad(barkNormal, linearSampler, 1.0 - abs(detailTile),
            du * vec2f(21.7, 12.4), dv * vec2f(21.7, 12.4)).rg * 2.0 - 1.0;
        fine *= -sign(detailTile);
        // Rain collects in broken furrows. Longitudinal fibres stay
        // matte on the exposed ridges, even against a gap in the sky.
        let grainUV = vec2f(s.uv.x * 394.0, s.uv.y * 75.0);
        let resolve = 1.0 - smoothstep(0.004, 0.028, grainScale);
        let split = noise2(grainUV + vec2f(3.6 * slope.x + 0.85 * fibre.x, 0.0)) * resolve;
        let groove = smoothstep(0.08, 0.43, split.x - 0.42 * pores);
        wet = exposed * smoothstep(0.22, 0.59, groove + 0.42 * slope.y) * (0.4 + 0.6 * resolve);
        c *= 1.07 - 0.43 * groove + 0.34 * split.y;
        slope.x += 0.21 * split.x;
        c *= clamp(0.57 + 0.37 * exposed + 1.6 * pores + dot(fine, vec2f(0.49, 0.46)), 0.35, 1.57);
        slope = slope * 1.5 + fibre * 1.12 + fine * 0.52;
        // The exposed ridges are burnished before the deepest grooves.
        let gap = min(abs(s.tint.x), abs(s.tint.y)) + 0.13 * fibre.x + 0.08 * split.x;
        let polish = s.tint.z * smoothstep(0.36, 0.84, s.normal.y) * (1.0 - smoothstep(0.13, 0.75, gap));
        c *= vec3f(1.0) + polish * vec3f(0.76, 0.71, 0.46) * (1.0 - 0.58 * groove);
        slope *= 1.0 - 0.45 * polish;
        wet = mix(wet, 0.43, polish);
        // Vertical fibres catch silt carried out from the banks. Mipmapped
        // pigment keeps the grooves continuous along the grazing camera ray.
        let along = s.uv * vec2f(5.7, 3.6);
        let flake = noise2(along * vec2f(3.2, 4.8));
        let husk = textureSampleGrad(loamMap, loamSampler, along + 0.041 * flake,
            du * vec2f(5.7, 3.6), dv * vec2f(5.7, 3.6)) - vec4f(0.5);
        let scale = vec2f(14.4, 4.0);
        let thread = textureSampleGrad(loamMap, loamSampler, s.uv * scale + 0.065 * flake,
            du * scale, dv * scale) - vec4f(0.5);
        let ridges = clamp(1.04 + 1.51 * husk.b + 0.86 * thread.b, 0.47, 1.68);
        let shoulder = smoothstep(0.54, 1.42, abs(s.world.x)) * (1.0 - polish);
        let lichen = shoulder * smoothstep(0.08, 0.44, -husk.a + 0.64 * flake.y);
        let chip = smoothstep(0.21, 0.34, husk.a + thread.b * 0.23);
        c *= mix(ridges, 1.0, 0.26 * polish);
        c += vec3f(0.052, 0.026, 0.006) * chip * (0.57 + exposed);
        c = mix(c, vec3f(0.037, 0.068, 0.013) * ridges, lichen * 0.64);
        slope += (husk.rg * 0.6 + thread.rg * 0.39) * (1.0 - 0.64 * polish);
        wet = clamp(wet + 0.23 * shoulder - 0.38 * husk.b, 0.0, 1.0);
        n = normalize(n + tangent * slope.x + bitangent * slope.y);
    }
    let inside = camera[1].w < 0.0;
    if (inside && s.material <= -101) {
        // Inclined coordinates avoid flattening the texture on the
        // walls and floor at their join. Keep the pores in object space.
        let tilt = select(vec2f(-0.39, 0.84), vec2f(0.81, 0.73), s.material == -109 && s.uv.x == 41.0);
        let soilUV = s.rest.xy + s.rest.z * tilt;
        let clump = noise2(soilUV * 5.8);
        let grit = noise2((s.rest.xz + vec2f(0.63, -0.8) * s.rest.y) * 23.0 + clump);
        let resolve = 1.0 - smoothstep(0.004, 0.024, grainScale);
        let pore = noise2(soilUV * 76.0 + grit) * resolve;
        var relief = grit + pore * 0.89;
        if (s.material == -101) {
            let layer = sin(s.rest.y * 26.0 + clump.x * 1.8 + sin(s.rest.x * 2.2));
            let grain = dot(relief, vec2f(0.74, 0.55)) + clump.y * 0.6;
            c *= clamp(0.88 + grain + 0.08 * layer, 0.23, 1.74);
            if (s.uv.x == 5.0) {
                // Damp streaks in the low gallery follow the sediment,
                // exposing flecks of pale sand between dark clay grains.
                let seam = noise2(soilUV * vec2f(1.85, 4.7) + 0.68 * clump);
                let speck = noise2(soilUV * 128.0 + 0.72 * grit) * resolve;
                let quartz = smoothstep(0.30, 0.50, speck.x + 0.34 * pore.y);
                wet = smoothstep(0.03, 0.46, seam.x + 0.23 * clump.x - 0.21 * grit.y);
                c *= mix(vec3f(1.0), vec3f(0.51, 0.59, 0.70), wet);
                c *= 1.0 + 0.72 * speck.y + 0.24 * seam.y;
                c += vec3f(0.31, 0.20, 0.086) * quartz * smoothstep(0.01, 0.19, s.tint.r);
                relief += 0.78 * speck;
            }
            if (s.uv.x < 0.0) {
                // Light falls off as the face recedes. Curved scratches
                // break up the two bite zones in the newly exposed clay.
                let depth = -s.uv.x * s.uv.y;
                let clay = s.rest.xy - vec2f(0.55, 0.98);
                let cut = vec2f(abs(clay.x) - 0.41, clay.y);
                let score = abs(sin(78.0 * (cut.y + 1.7 * cut.x * cut.x) + 0.63 * grit.x));
                let marks = (1.0 - smoothstep(0.06, 0.26, length(cut) + 0.04 * clump.x))
                    * smoothstep(0.0, 0.24, depth) * (1.0 - smoothstep(0.0, 0.46, score));
                let stratum = sin(12.0 * clay.y + 1.4 * sin(2.1 * clay.x) + clump.y);
                c *= 1.0 - 0.25 * depth + 0.12 * stratum - 0.37 * marks;
                c += vec3f(0.045, 0.021, 0.006) * marks;
            }
        } else if (s.material == -109) {
            let gritShade = clamp(0.87 + dot(relief, vec2f(0.57, 0.67)) + 0.35 * clump.y, 0.22, 1.47);
            c *= gritShade;
            if (s.uv.x == 41.0) {
                // Amber subsoil gives way to cool, damp clay under the lip.
                // Depth is the actual excavation, not time spent in this view.
                let depth = clamp(-s.rest.z * s.uv.y, 0.0, 1.22);
                let inset = smoothstep(0.04, 1.21, depth);
                let pocket = smoothstep(0.33, 0.73, abs(s.rest.x) + 0.29 * s.rest.y);
                let shade = 1.0 - inset * (0.32 + 0.39 * pocket);
                let bed = s.rest.xy + s.rest.z * vec2f(0.4, -0.26);
                let band = noise2(bed * vec2f(3.2, 13.0) + 0.55 * clump);
                let damp = smoothstep(0.05, 0.52, band.x + 0.20 * grit.y - 0.15 * s.rest.y);
                c *= mix(vec3f(1.0), vec3f(0.64, 0.77, 0.82), damp) * shade;
                c *= 1.0 + 0.23 * band.y;
                // Short arcs where each digger's mandibles rake the wall.
                let bite = vec2f(abs(s.rest.x) - 0.36, s.rest.y - 0.99);
                let zone = (1.0 - smoothstep(0.06, 0.26, length(bite) + 0.04 * grit.x))
                    * smoothstep(0.79, 0.99, -s.rest.z);
                let striae = sin(92.0 * (bite.y + 1.65 * bite.x * bite.x) + 1.4 * band.y);
                let scar = zone * (1.0 - smoothstep(0.12, 0.61, abs(striae))) * resolve;
                c = c * (1.0 - 0.48 * scar) + vec3f(0.13, 0.083, 0.051) * scar;
                relief += 0.42 * band + vec2f(0.0, 0.38 * scar);
                wet = 0.65 * damp;
            }
            if (grainScale < 0.014) {
                // Clay freshly cut across a gallery sill. A second
                // projection breaks up the stretched grit on steep faces.
                let bank = s.rest.xy - vec2f(0.72, 0.47) * s.rest.z;
                let fine = 1.0 - smoothstep(0.0025, 0.014, grainScale);
                let sand = noise2(bank * 119.0 + clump + 0.39 * grit) * fine;
                let fleck = smoothstep(0.26, 0.46, sand.y + 0.27 * sand.x);
                let seam = sin(47.0 * s.rest.y + 4.0 * clump.x + 8.3 * s.rest.x);
                relief += sand * 0.63;
                c *= 1.0 + 0.64 * sand.x + 0.12 * seam * fine;
                c += vec3f(0.23, 0.15, 0.073) * fleck * smoothstep(0.0, 0.12, s.tint.r);
            }
        } else if (s.material == -110) {
            // Secondary veins fork toward the fresh rim, following each cut.
            let across = abs(s.uv.y - 0.5);
            let phase = 8.0 * s.uv.x - across * (2.6 - 1.28 * across);
            let rib = 1.0 - smoothstep(0.004, 0.042, across);
            let vein = 1.0 - smoothstep(0.006, 0.08, abs(fract(phase) - 0.5));
            let fade = 1.0 - smoothstep(0.011, 0.054, length(du) + length(dv));
            // Fine branches curl toward the cut margin. Use the same
            // surface coordinates while stored, lifted and pressed.
            let closeVeins = 1.0 - smoothstep(0.004, 0.026, length(du) + length(dv));
            let edge = smoothstep(0.24, 0.48, across);
            let branch = abs(fract(3.0 * phase - 4.1 * across + 0.12 * sin(32.0 * s.uv.x)) - 0.5);
            let network = closeVeins * (1.0 - smoothstep(0.018, 0.13, branch)) * smoothstep(0.035, 0.11, across);
            c *= 0.79 + 0.36 * grit.y + 0.23 * pore.x + 0.14 * clump.x + 0.24 * network;
            c *= 1.0 - edge * smoothstep(0.02, 0.43, grit.x + 0.51 * pore.y) * 0.36;
            relief += vec2f(0.53, -0.26) * (network + rib);
            c += vec3f(0.21, 0.31, 0.04) * (rib + 0.37 * vein * fade);
        } else if (s.material == -108) {
            // Dark wet fines cling to the lighter inclusions in a pellet.
            c *= vec3f(0.84, 0.73, 0.84) * clamp(0.77 + dot(grit, vec2f(0.48, 0.51)) + 0.29 * clump.y, 0.21, 1.35);
        } else if (s.material == -102) {
            c *= 0.87 + 0.58 * grit.x + 0.87 * pore.y;
        } else if (s.material == -103) {
            let rib = 1.0 - smoothstep(0.0, 0.045, abs(s.uv.y - 0.5));
            c *= 1.0 + 0.23 * rib + 0.38 * grit.x;
        } else if (s.material == -105) {
            // Crumbled comb. The open pits are darkest in the larger folds.
            let pulp = 0.45 * clump.y + grit.x - 0.64 * grit.y + 0.72 * pore.y;
            let pit = smoothstep(0.22, 0.46, -pulp);
            c *= clamp(0.75 + 0.94 * pulp - 0.24 * pit, 0.16, 1.41);
        } else if (s.material == -106) {
            // Dried scraps retain the pale midrib. Side veins bend toward
            // the torn tip, fading as the blade becomes smaller than a pixel.
            let across = abs(s.uv.y - 0.5);
            let line = 7.0 * s.uv.x - across * (2.5 + 1.2 * across);
            let detail = 1.0 - smoothstep(0.04, 0.16, length(du) + length(dv));
            let mid = 1.0 - smoothstep(0.01, 0.075, across);
            let lateral = 1.0 - smoothstep(0.018, 0.14, abs(fract(line) - 0.5));
            let veins = 0.51 * mid + 0.37 * lateral * detail;
            let decay = smoothstep(0.12, 0.45, grit.x + 0.38 * pore.y);
            c *= (0.85 + veins + 0.41 * pore.x) * (1.0 - 0.57 * decay);
        } else if (s.material == -107) {
            // One UV field spans all three pieces, even after they separate.
            // The oblique veins fork on either side of the raised midrib.
            let across = abs(s.uv.y - 0.5);
            let phase = 7.0 * s.uv.x - 1.8 * across + 0.5 * across * across
                + 0.18 * (1.0 - step(0.5, s.uv.y));
            let aa = length(du) + length(dv);
            let rib = 1.0 - smoothstep(0.012, 0.057 + aa, abs(fract(phase) - 0.5));
            let fork = 1.0 - smoothstep(0.014, 0.09, abs(fract(phase * 3.0 - 3.7 * across) - 0.5));
            let veins = (0.49 * rib + 0.21 * fork * smoothstep(0.05, 0.18, across))
                * (1.0 - smoothstep(0.022, 0.08, aa));
            c *= 0.91 + veins + 0.22 * grit.y + 0.19 * pore.x;
            c += vec3f(0.17, 0.08, 0.01) * veins;
        }
        var roughness = 0.045 + 0.46 * smoothstep(-103.0, -101.0, f32(s.material));
        if (s.material == -109) { roughness = 0.44; }
        if (s.material == -108) { roughness = 0.42; }
        if (s.material == -105) { roughness = 0.58; }
        if (s.material == -106) { roughness = 0.16; }
        n = sculpt(n, dx, dy, restDx, restDy, vec3f(relief, -grit.y) * roughness);
    }
    let water = s.material == -3;
    let shell = (s.material >= 0 && !leaf) || s.material == -7;
    let eye = shell && s.uv.y > 0.5 && s.uv.y < 1.5;
    let hair = shell && s.uv.y > 1.5;
    var grain = 0.0;
    var facet = 0.0;
    if (shell && !hair) {
        let closeUp = 1.0 - smoothstep(0.0025, 0.008, grainScale);
        if (eye && grainScale < 0.0048) {
            // Staggered rows of convex lenslets break up the reflected sky.
            let spacing = vec2f(1.0, 1.73205);
            let p = s.rest.yz * vec2f(161.0, 152.0) / spacing;
            let a = (fract(p) - 0.5) * spacing;
            let b = (fract(p + 0.5) - 0.5) * spacing;
            let lens = select(b, a, dot(a, a) < dot(b, b));
            let focus = 1.0 - smoothstep(0.0017, 0.0048, grainScale);
            facet = focus * smoothstep(0.09, 0.29, dot(lens, lens));
            n = sculpt(n, dx, dy, restDx, restDy, vec3f(0.0, lens) * (0.32 * focus));
        } else if (!eye && closeUp > 0.0) {
            // Grooves follow the face lengthwise and cross the abdominal
            // plates. Anchor their irregular edges and pitting to the rest pose.
            let pores = noise2((s.rest.xy + s.rest.z * vec2f(0.68, -0.84)) * 192.0);
            let axis = select(vec3f(0.93, 0.54, -0.14), vec3f(0.16, 0.19, 1.0), s.material == 1);
            let wrinkle = sin(dot(s.rest, vec3f(105.0, 127.0, -118.0)));
            let phase = dot(s.rest, axis) * 388.0 + 1.8 * sin(s.rest.z * 48.0 + s.rest.x * 56.0)
                + 0.74 * wrinkle + 1.6 * pores.y;
            let furrow = 1.0 - smoothstep(-1.0, 0.07, sin(phase));
            let flute = s.uv.x * (0.65 + 0.28 * wrinkle);
            grain = closeUp * (flute * furrow + 0.82 * pores.x + 0.34 * pores.y);
            let slope = 0.135 * flute * cos(phase) * axis + 0.14 * vec3f(pores, pores.x * pores.y);
            n = sculpt(n, dx, dy, restDx, restDy, slope * closeUp);
            c *= 1.0 + closeUp * 0.055 - 0.41 * grain;
        }
    }
    var sunlight = vec3f(0.0);
    var mirror = vec3f(0.0);
    if (water) {
        // Two wave trains advect along the creek (+X). Ripples shed by
        // the two outcrops interrupt the flow near the crossing.
        let p = s.world.xz;
        let fine = 1.0 - smoothstep(0.045, 0.14, max(footprint.x, footprint.z));
        let wake = p - vec2f(-5.3, 1.26);
        let island = p - vec2f(5.7, 5.4);
        let r1 = length(wake);
        let r2 = length(island);
        let swell = sin(1.9 * p.x + 0.72 * p.y - 0.85 * t);
        let eddy = sin(2.4 * p.y + 0.68 * p.x + 1.36 * swell - 0.66 * t);
        let crest = sin(6.7 * p.x + 2.4 * p.y + 1.76 * eddy - 2.12 * t);
        let ripple = sin(11.2 * p.y - 3.6 * p.x + 1.55 * crest + 0.95 * t);
        var normalXZ = vec2f(0.083 * swell + 0.052 * crest, 0.085 * eddy + 0.044 * fine * ripple);
        normalXZ += fine * (wake * sin(18.0 * r1 - 3.7 * t + 0.6 * eddy) / (1.0 + r1 * r1 * r1)
            + island * sin(16.0 * r2 - 3.1 * t + 0.8 * crest) / (1.0 + r2 * r2 * r2)) * 0.21;
        // A sharper ripple train driven downstream under the slower swells.
        let capillary = sin(p * vec2f(19.0, 26.0) + vec2f(eddy * 2.3, swell * 3.7) - t * vec2f(5.8, 2.7));
        normalXZ += 0.023 * fine * capillary;
        n = normalize(vec3f(normalXZ.x, 1.0, normalXZ.y));
        // A ragged mirror of the canopy and the dark underside of the twig.
        let reflection = reflect(-view, n);
        let opening = clouds(p * 0.52 + reflection.xz * 4.9);
        let clearSky = smoothstep(0.5, 0.83, opening);
        let reflectedX = p.x + 1.37 * reflection.x / max(reflection.y, 0.12);
        let visibleSky = smoothstep(1.33, 2.15, abs(reflectedX));
        let skyColor = mix(vec3f(0.028, 0.088, 0.042), vec3f(0.62, 0.9, 1.0), clearSky);
        let fresnel = 0.057 + 0.69 * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 4.0);
        mirror = skyColor * fresnel * visibleSky;
        // Break the bright sky reflection into a few soft pin glints.
        let glint = max(0.0, dot(n, normalize(view + vec3f(0.08, 1.0, 0.22))));
        mirror += vec3f(0.68, 0.88, 1.0) * visibleSky * pow(glint, 211.0) * (0.042 + 0.29 * clearSky);
        // The apparent river bed shifts with the surface and viewing angle.
        let bed = p + normalXZ * 1.31 - view.xz * 0.48;
        let caustic = sin(dot(bed, vec2f(3.6, -2.4)) + 0.85 * eddy) + cos(5.1 * bed.y + 0.7 * swell)
            + 0.72 * sin(4.2 * bed.x + 3.1 * bed.y + 0.85 * crest);
        let lightNet = 1.0 - smoothstep(0.02, 0.32, abs(caustic));
        let shallows = smoothstep(1.8, 7.8, abs(p.y) + 0.69 * eddy);
        let strata = textureSampleGrad(barkNormal, linearSampler, abs(fract(bed * 0.027) * 2.0 - 1.0),
            dx.xz * 0.054, dy.xz * 0.054).rg - 0.5;
        let silt = clamp(dot(strata, vec2f(2.8, 3.4)), -0.52, 0.54);
        c *= mix(vec3f(0.47, 0.74, 0.91), vec3f(1.43, 1.15, 0.84), shallows) * (1.0 - fresnel)
            * (0.68 + 0.61 * clouds(bed * 2.1) + silt * shallows);
        sunlight = c * (lightNet * (1.08 + 0.58 * swell))
            + visibleSky * skyColor * smoothstep(0.71, 0.93, opening) * 0.34;
    }
    let ndl = max(0.0, dot(n, light));
    let sway = 0.13 * vec2f(sin(t * 0.28), cos(t * 0.25));
    let canopyUV = sunPlane(s.world) + sway;
    var canopy = smoothstep(0.26, 0.69, clouds(canopyUV) + 0.075 * sin(5.9 * canopyUV.x + 4.5 * canopyUV.y + sin(t * 0.4)));
    // Project the lower canopy across soil, shell and cargo.
    if (grove > 0.0) {
        let leaves = noise2(vec2f(canopyUV.x + 0.41 * canopyUV.y, canopyUV.y - 0.56 * canopyUV.x)
            * vec2f(0.83, 1.37) + vec2f(0.37 * canopy));
        let gap = smoothstep(0.23, 0.53, 0.48 * canopy + 0.63 * leaves.x + 0.34 * leaves.y);
        let penumbra = smoothstep(-0.32, 0.38, leaves.y + 0.52 * leaves.x + 0.18 * sin(t * 0.39));
        canopy = mix(canopy, 0.14 * canopy + (0.89 + 0.32 * penumbra) * gap + 0.045, grove);
    }
    let spread = select(1.0, 1.8, s.material == -2);
    let sh = shade(s.world, ndl, spread);
    var direct = sh * (0.09 + 1.18 * canopy);
    // Large foliage filters stray sunlight through the canopy, lifting
    // shadows without losing the contact silhouette of a passing worker.
    if (s.material == -2) { direct += 0.079 * canopy; }
    let sky = 0.35 + 0.65 * max(n.y, 0.0);
    let ambient = mix(vec3f(0.124, 0.076, 0.045), vec3f(0.216, 0.314, 0.36), sky);
    let key = vec3f(1.61, 1.33, 0.85);
    let back = max(0.0, dot(-n, light)) * select(greens * 0.79, 1.0, leaf);
    var result = c * (ambient + direct * (key * ndl + back * vec3f(1.58, 1.55, 0.69))) + direct * sunlight;
    let crown = s.material == -2 && s.uv.y > 1.0 && s.uv.y < 8.5 && greens > 0.7;
    if (!inside && (leaf || foliage || crown)) {
        // The folded blade gathers light even at grazing angles. Use its
        // broad normal so small ridges do not break up the glow.
        let wrap = smoothstep(-0.38, 0.78, dot(-face, light));
        let scatter = max(0.0, dot(-view, light));
        let backlight = direct * wrap * (0.76 + 0.82 * scatter * scatter);
        let filtered = vec3f(0.39 * c.g + 0.26 * c.r, 0.47 * c.g, 0.08 * c.b);
        result += filtered * transmission * backlight;
    }
    if (!inside && shell) {
        // Diffuse light bounced off the wet twig reaches the shell
        // even in the shade beneath a leaf.
        let bounce = (1.0 - smoothstep(0.05, 0.85, direct)) * (0.64 + 0.36 * abs(n.x));
        result += c * bounce * vec3f(0.24, 0.166, 0.093);
    }
    if (inside) {
        // Soft key through the open face with warm bounce from the floor
        // and a cool rim along the upper edge of the fungus comb.
        let vault = 1.0 - smoothstep(2.7, 4.4, s.world.y);
        let floorLight = smoothstep(-0.82, 0.14, s.world.y);
        let reach = 0.12 + 0.88 * smoothstep(-4.1, -0.2, s.world.z);
        let lamp = (0.19 + 0.81 * vault * floorLight) * reach;
        let fill = 0.32 + 0.68 * max(dot(n, vec3f(0.4, 0.32, 0.84)), 0.0);
        let edge = max(dot(n, vec3f(0.69, 0.42, -0.59)), 0.0);
        direct = lamp * (0.21 + 0.88 * sh);
        result = c * (vec3f(0.024, 0.009, 0.004) + lamp * fill * vec3f(0.65, 0.48, 0.33)
            + vec3f(1.12, 0.83, 0.61) * direct * ndl
            + vec3f(0.25, 0.32, 0.31) * edge * lamp);
    }
    let ndh = max(dot(n, halfVector), 0.0);
    let rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
    if (s.material == -2 && s.uv.y > 5.5 && s.uv.y < 7.5) {
        result += c * vec3f(0.50,0.37,0.14) * (0.85+0.55*rim+0.38*max(0.0,dot(-n,light)));
    }
    // Specular exponent, strength and grazing reflection.
    var gloss = vec3f(23.0, 0.065, 0.033);
    if (s.material == -116) {
        // A canopy gap reflects above a warm, magnified patch of sepal.
        // Light gathers on the lower lip opposite the sky.
        let env = reflect(-view, n);
        let sky = smoothstep(0.33, 0.78, env.y - 0.31 * env.x - 0.58 * abs(env.x + 0.22));
        let spark = pow(max(0.0, dot(n, normalize(view + vec3f(-0.54, 0.72, -0.33)))), 74.0);
        let lens = smoothstep(0.18, 0.94, s.uv.x);
        let lip = smoothstep(0.34, 0.97, -env.y + 0.26 * env.x) * smoothstep(0.12, 0.55, s.uv.x);
        result = mix(vec3f(0.059, 0.082, 0.037), vec3f(0.71, 0.59, 0.42), lens);
        result += vec3f(0.77, 0.91, 1.0) * (sky * 0.48 + 2.1 * spark);
        result += vec3f(0.88, 0.78, 0.47) * lip;
        gloss = vec3f(128.0, 1.4, 0.16);
    } else if (s.material == -115) {
        // Pale sepals transmit warm light. Three crimson veins converge
        // inside each hood before it narrows into a golden tongue.
        let u = s.uv.x;
        let rib = fract(s.uv.y);
        let hood = s.uv.y > 1.5 && s.uv.y < 3.5;
        let tissue = noise2(s.rest.xy * 254.0);
        let soft = max(0.0, dot(n, normalize(view + vec3f(0.43, 0.72, -0.36))));
        let through = 0.24 * max(0.0, -dot(n, light));
        result += c * vec3f(0.57, 0.49, 0.38) * (0.68 + through + 0.28 * canopy);
        if (s.uv.y < 3.5) {
            let filament = abs(rib - 0.5);
            let vein = 1.0 - smoothstep(0.018, 0.068, filament);
            let parallel = 1.0 - smoothstep(0.012, 0.052, abs(filament - 0.25 + 0.06*u));
            let line = smoothstep(0.015, 0.09, u) * (1.0 - smoothstep(0.28, 0.5, u));
            if (hood) {
                result *= mix(vec3f(1.0), vec3f(0.46, 0.046, 0.13), max(vein, parallel) * line);
            } else {
                result *= mix(vec3f(1.0), vec3f(1.05, 0.58, 0.62), vein * (1.0 - u));
            }
            result += vec3f(0.23, 0.19, 0.13) * pow(soft, 14.0);
        }
        let wash = smoothstep(-0.38, 0.35, dot(n, vec3f(-0.29, 0.63, -0.53)));
        result *= (0.64 + 0.45 * wash) * (1.0 + 0.095 * tissue.x + 0.04 * tissue.y);
        if (s.uv.y < 1.5) {
            let local = (s.rest.xy - vec2f(-2.078, 2.655)) * vec2f(25.0, 59.0);
            result *= 1.0 - 0.56 * s.rest.z * exp(-dot(local, local));
            let pin = vec2f(1.0, 0.8);
            result = mix(result, dewdrop(result, face, view, halfVector, direct,
                s.rest.xy * pin, restDx.xy * pin, restDy.xy * pin, dx, dy, 32.0), 0.68);
        }
        gloss = vec3f(78.0, 0.14, 0.043);
    } else if (s.material == -117) {
        // A reflected opening on the eye catches as the head dips.
        let glint = max(0.0, dot(n, normalize(view + vec3f(-0.52, 0.74, -0.46))));
        result += c * vec3f(0.5, 0.32, 0.19);
        result += vec3f(0.22, 0.19, 0.13) * pow(glint, 25.0);
        if (s.uv.y == 1.0) {
            result += vec3f(0.7, 0.9, 1.0) * pow(glint, 66.0);
        }
        gloss = vec3f(115.0, 0.62, 0.039);
    } else if (s.material == -112) {
        // The dorsal scales change hue as the wings turn. Subdivide
        // each pigmented fan along its baked veins, fading below pixel size.
        let fore = step(0.47, s.uv.y);
        let fan = (s.uv.y - 0.5 * fore) * mix(20.45455, 20.0, fore);
        let radius = s.uv.x;
        let span = abs(du.x) + abs(dv.x);
        let arc = 20.0 * (abs(du.y) + abs(dv.y));
        let rib = abs(fract(fan + 0.5) - 0.5);
        let channel = 1.0 - smoothstep(0.006, 0.056 + arc, rib);
        let vein = channel * (1.0 - smoothstep(0.075, 0.39, arc)) * (1.0 - smoothstep(0.76, 0.92, radius));
        let teeth = sin(390.0 * radius - 6.0 * rib) * (1.0 - smoothstep(0.002, 0.009, span));
        let dust = noise2(s.rest.xz * vec2f(186.0, 320.0)) * (1.0 - smoothstep(0.002, 0.012, grainScale));
        let sheen = clamp(dot(n,view),0.0,1.0);
        if (dot(s.normal,view) > 0.0) {
            let scales = smoothstep(0.05, 0.44, c.b - c.r);
            let skyBlue = vec3f(0.014, 0.68, 0.97);
            let indigo = vec3f(0.095, 0.016, 0.43);
            let flash = mix(indigo, skyBlue, smoothstep(0.25,0.91,sheen - 0.13 * rib + 0.09 * dust.x));
            result = c * (0.54 + 0.52 * direct + 0.35 * sheen) + scales * (0.31 * flash + 0.075 * c);
            result += vec3f(0.016,0.014,0.01) * (1.0 - scales);
        } else {
            // Bark-coloured underside with concentric ocelli between veins.
            let row = fan * 0.5 + 0.25 * fore;
            let d = length(vec2f((radius - 0.71 + 0.033 * sin(2.5 * fan)) * 8.5, fract(row) - 0.5));
            let ring = 1.0 - smoothstep(0.028,0.061 + span * 4.0,abs(d - 0.29));
            let pupil = 1.0 - smoothstep(0.074,0.107 + span * 3.0,d);
            let line = abs(sin(13.0 * radius + 0.23 * cos(3.0 * fan) + 0.31 * dust.x));
            let umber = mix(vec3f(0.28,0.094,0.033),vec3f(0.078,0.022,0.013),smoothstep(0.45,0.68,radius));
            result = umber * (0.65 + line) + vec3f(0.68,0.38,0.11) * ring + vec3f(0.94,0.75,0.45) * pupil;
            result *= 0.65 + 0.6 * direct;
        }
        result *= (1.0 - 0.66 * vein + 0.11 * teeth + 0.31 * dust.y) * (0.52 + 0.48 * smoothstep(0.01,0.36,radius));
        gloss = vec3f(41.0, 0.074, 0.027);
    } else if (s.material == -113 || s.material == -114) {
        // Bright windows in a canopy reflected in curved, polished cuticle.
        let incidence = clamp(dot(n, view), 0.0, 1.0);
        let reflection = reflect(-view,n);
        let window = smoothstep(0.25,0.86,reflection.y) * smoothstep(-0.23,0.11,reflection.x);
        let strip = exp(-18.0 * abs(dot(reflection,vec3f(0.32,0.61,0.52)) - 0.39));
        let catchlight = pow(max(0.0,dot(n,normalize(view + vec3f(-0.36,1.0,-0.46)))),93.0);
        let eye = step(2.9, s.uv.y) * (1.0 - step(3.5, s.uv.y));
        var polish = 1.0;
        if (s.material == -113 && s.uv.y >= 0.0 && s.uv.y <= 2.0) {
            let edge = (1.0 - incidence) * (1.0 - incidence);
            let metal = smoothstep(0.01,0.34,c.g - c.r);
            let dots = noise2(s.rest.xz * 153.0 + s.rest.y * vec2f(68.0,92.0));
            let deep = mix(vec3f(0.008,0.042,0.13),vec3f(0.035,0.39,0.26),incidence);
            result = result * (0.42 + 0.32 * incidence) + (0.11 + 0.32 * metal) * deep;
            result += metal * (vec3f(0.09,0.18,0.45)*edge + vec3f(0.59,0.38,0.037)*window);
            result *= 0.92 + 0.21 * dots.x;
            if (s.uv.y <= 1.0) {
                // Paired longitudinal rows of small impressed punctures.
                let q = s.uv * vec2f(8.0, 19.0);
                let pit = fract(q + vec2f(0.0, 0.17 * sin(q.x))) - 0.5;
                let resolve = 1.0 - smoothstep(0.05,0.31,length((abs(du) + abs(dv)) * vec2f(8.0,19.0)));
                let depthPit = (1.0 - smoothstep(0.085,0.25,length(pit))) * resolve;
                let furrow = exp(-14.0 * abs(pit.x)) * resolve;
                polish = 1.0 - 0.77 * depthPit - 0.24 * furrow;
                result *= polish * (0.53 + 0.46 * smoothstep(0.0,0.10,s.uv.x));
                result += vec3f(0.066,0.16,0.083) * depthPit * max(0.0, -pit.y * 8.0);
            }
        }
        result += vec3f(0.63,0.86,0.92) * (0.063 * window + 0.096 * strip + (0.56 + eye) * catchlight) * polish;
        gloss = vec3f(79.0 + 42.0 * eye, 0.38 * polish, 0.061);
    } else if (inside && s.material <= -101) {
        gloss = vec3f(58.0 + 53.0 * wet, 0.009 + 0.14 * wet, 0.011 * wet);
        if (s.material == -102) {
            let glint = smoothstep(2.0, 3.0, s.uv.y);
            gloss = vec3f(88.0, 0.022 + glint * 0.61, 0.008);
            result += c * vec3f(0.14, 0.16, 0.14) * (rim + 0.3);
        } else if (s.material == -103) {
            result += c * vec3f(0.39, 0.45, 0.05);
        } else if (s.material == -104) {
            gloss = vec3f(76.0, 0.19, 0.022);
            result += c * vec3f(0.31, 0.22, 0.16) * (0.6 + rim);
        } else if (s.material == -105 && s.uv.y > 1.5) {
            // Individual pale fibers pick up light along their free ends.
            result += c * (0.12 + s.uv.x * (0.36 + 0.44 * rim));
        } else if (s.material == -106) {
            result += c * vec3f(0.24, 0.16, 0.05) * (0.6 + rim);
        } else if (s.material == -109) {
            gloss = vec3f(70.0 + wet * 18.0, 0.028 + 0.12 * wet, 0.011);
            result += c * vec3f(0.17, 0.13, 0.07) * (0.6 + rim);
        } else if (s.material == -110) {
            gloss = vec3f(78.0, 0.11, 0.027);
            result += c * vec3f(0.44, 0.62, 0.12) * (0.81 + 0.5 * rim);
        } else if (s.material == -108) {
            gloss = vec3f(92.0, 0.105, 0.016);
            result += c * vec3f(0.21, 0.17, 0.08) * (0.61 + rim);
        } else if (s.material == -107) {
            gloss = vec3f(68.0, 0.086, 0.016);
            result += c * vec3f(0.36, 0.51, 0.07) * (0.82 + 0.42 * rim);
        }
    } else if (water) {
        gloss = vec3f(280.0, 2.4, 0.012);
        result += mirror;
    } else if (bark) {
        gloss = vec3f(98.0 + 90.0 * wet, 0.009 + 0.14 * wet, 0.004 + 0.012 * wet);
        let reflected = max(0.0, dot(n, normalize(view + vec3f(0.15, 1.0, 0.66))));
        result += vec3f(0.039, 0.052, 0.065) * wet * pow(reflected, 68.0) * (0.4 + 0.6 * direct);
    } else if (bract) {
        result += c * vec3f(0.57,0.43,0.22) * (0.56 + 0.55 * s.uv.x + 0.35 * rim);
        gloss = vec3f(48.0,0.23 * wet,0.036);
    } else if (foliage) {
        // Thin tissue catches backlight between veins. Wet ridges carry a
        // sharper reflection of the clearing than the rest of the blade.
        let through = max(0.0, dot(-face, light));
        let radiance = (0.17 + direct * (0.21 + 0.94 * through)) * transmission;
        result += c * vec3f(1.41, 1.12, 0.49) * radiance;
        gloss = vec3f(72.0 + 104.0 * wet, 0.063 + 0.26 * wet, 0.041 + 0.061 * wet);
        let gleam = max(0.0, dot(n, normalize(view + vec3f(0.23, 1.0, 0.3))));
        result += vec3f(0.094, 0.124, 0.14) * wet * pow(gleam, 21.0);
    } else if (s.material == -2) {
        gloss = vec3f(56.0 + 64.0 * wet, 0.024 + 0.089 * wet, 0.015 + 0.058 * greens);
        result += c * vec3f(0.11, 0.23, 0.03) * greens;
        if (s.uv.y > 10.5 && s.uv.y < 12.5) {
            let fill = 0.65 + 0.35 * max(0.0, dot(n, vec3f(0.6, 0.76, 0.24)));
            result += c * vec3f(0.38, 0.29, 0.12) * fill;
        }
        let glint = max(0.0, dot(n, normalize(view + vec3f(0.23, 1.0, 0.3))));
        result += vec3f(0.021, 0.025, 0.029) * wet * pow(glint, 20.0);
    } else if (s.material == -6 || s.material == -118) {
        // The costa and two branching veins thicken the amber membrane.
        let u = s.uv.x;
        let w = s.uv.y;
        var fine = min(min(w, 1.0 - w), abs(w - 0.71 + 0.16 * u));
        fine = min(fine, abs(w - 0.25 - 0.3 * u));
        fine = min(fine, max(abs(w - 0.85 + 1.08 * u), abs(u - 0.36) - 0.12));
        let aa = 0.5 * (length(du) + length(dv));
        let vein = 1.0 - smoothstep(0.004, 0.022 + aa, fine);
        let flash = direct * pow(ndh, 48.0);
        let film = mix(vec3f(0.67, 0.76, 0.81), vec3f(0.97, 0.83, 0.53), rim) + vec3f(flash * 0.6);
        return vec4f(mix(film, vec3f(0.26, 0.15, 0.072), vein),
            min(0.88, 0.28 + 0.23 * rim + 0.48 * vein + 0.37 * flash));
    } else if (eye) {
        gloss = vec3f(155.0, 1.56, 0.095);
        let glint = max(0.0, dot(n, normalize(view + vec3f(0.4, 0.8, -0.6))));
        let skyGap = smoothstep(0.30, 0.94, reflect(-view, n).y);
        result += vec3f(0.75, 0.88, 0.97) * pow(glint, 64.0) + vec3f(0.034, 0.074, 0.096) * skyGap;
        result += vec3f(0.008, 0.013, 0.018) * sky;
        result *= 1.0 - 0.67 * facet;
        gloss = vec3f(gloss.x, gloss.yz * (1.0 - 0.67 * facet));
    } else if (hair) {
        // Scatter light toward the free end and shade the embedded root.
        let tip = clamp(s.uv.x, 0.0, 1.0);
        let edge = 0.27 + 0.73 * max(rim, max(0.0, -dot(view, light)));
        gloss = vec3f(32.0, 0.19 * tip, 0.095 * tip);
        result = result * (0.41 + 0.68 * tip) + vec3f(0.99, 0.61, 0.27) * tip * edge * (0.55 + 1.35 * direct);
    } else if (shell) {
        let polish = clamp(1.0 - 0.52 * s.uv.x - 0.49 * grain, 0.12, 1.0);
        gloss = vec3f(105.0 + 155.0 * polish, 0.065 + 0.29 * polish * polish, 0.022);
        let reflected = reflect(-view, n);
        let canopyLight = smoothstep(0.12, 0.86, reflected.y);
        let opening = smoothstep(0.46, 0.72, clouds(reflected.xz * 2.8));
        let window = dot(reflected, normalize(vec3f(0.26, 0.95, 0.31)));
        let glint = smoothstep(0.98, 0.999, window);
        result += vec3f(0.028, 0.038, 0.044) * canopyLight * polish * (0.14 + 0.42 * opening + 1.4 * glint) * (0.5 + 0.5 * direct);
        result += vec3f(0.18, 0.06, 0.012) * rim * (0.38 + direct);
        result += c * vec3f(0.35, 0.096, 0.022) * max(0.0, -n.y);
        if (inside) {
            // The cutaway opening reflects across the curved plates even
            // when the worker is deep in the shadow of a chamber roof.
            let recess = smoothstep(0.88, 2.12, -s.world.z);
            let facing = max(0.0, dot(n, vec3f(-0.40, 0.34, 0.85)));
            let strip = smoothstep(0.78, 0.99, dot(reflected, vec3f(-0.55, 0.64, 0.53)));
            result += recess * (c * facing * vec3f(0.53, 0.36, 0.24)
                + vec3f(0.21, 0.23, 0.25) * strip * polish + vec3f(0.10, 0.073, 0.046) * rim);
        }
    } else if (leaf) {
        gloss = vec3f(48.0 + 62.0 * wet, 0.092 + 0.19 * wet, 0.046 + 0.065 * wet);
        let gap = max(0.0, dot(n, normalize(view + vec3f(0.28, 0.85, -0.33))));
        result += vec3f(0.11, 0.14, 0.15) * wet * pow(gap, 28.0) * (0.34 + canopy);
        result += c * vec3f(0.19, 0.29, 0.12);
        if (s.material == 27) {
            // Keep carriers readable in shade without flattening sunlit folds.
            let fill = select(0.78 + 0.22 * direct, 1.0, inside);
            result += c * vec3f(0.46, 0.61, 0.14) * fill;
        }
    }
    result += direct * pow(ndh, gloss.x) * gloss.y * vec3f(1.0, 0.9, 0.75);
    result += rim * sky * gloss.z * vec3f(0.82, 1.0, 0.84);
    // More dew remains on the shoulders of the log than on the trail.
    if ((bark || leaf || crown || foliage) && grainScale < 0.033) {
        var coords = s.rest.xz;
        var ux = restDx.xz;
        var uy = restDy.xz;
        var frequency = 3.9;
        if (bark) {
            let span = vec2f(13.0, 24.0);
            coords = s.uv * span;
            ux = du * span;
            uy = dv * span;
            frequency = 4.6;
        }
        var density = 1.0 - smoothstep(0.009, 0.033, grainScale);
        if (foliage) {
            coords = s.rest.xz + vec2f(0.44, -0.68) * s.rest.y;
            ux = restDx.xz + vec2f(0.44, -0.68) * restDx.y;
            uy = restDy.xz + vec2f(0.44, -0.68) * restDy.y;
            density *= wet;
        }
        if (bark) { density *= 0.25 + 0.56 * smoothstep(0.68, 1.4, abs(s.world.x)); }
        let moist = dewdrop(result, face, view, halfVector, direct, coords, ux, uy, dx, dy, frequency);
        result = mix(result, moist, density);
    }
    // Sample broad openings over two distances along the eye ray. This
    // keeps the warm shafts in the world as the camera follows a worker.
    let ray = sunPlane(view) * s.depth;
    let gap = sin(dot(canopyUV + 0.22 * ray, vec2f(0.56, 0.31)))
            + sin(dot(canopyUV + 0.46 * ray, vec2f(-0.43, 0.74)) + 0.42);
    let shaft = smoothstep(0.68, 1.92, gap) * smoothstep(4.0, 27.0, s.depth);
    let glow = 0.032 + 0.13 * pow(max(dot(-view, light), 0.0), 3.0);
    let haze = smoothstep(4.0, 46.0, s.depth - 0.73 * camera[3].w) * 0.71;
    if (!inside) {
        result = mix(result, vec3f(0.037, 0.122, 0.101), haze) + vec3f(1.0, 0.86, 0.49) * shaft * glow;
        let mist = grove * smoothstep(3.0, 24.0, s.depth - camera[3].w);
        result = mix(result, vec3f(0.075, 0.179, 0.163) + vec3f(0.22, 0.21, 0.112) * shaft, 0.36 * mist);
        // Lift the high crowns into the sun beyond the cool valley.
        // Ground-level silhouettes stay dark as the lens crosses the site.
        let farMist=grove*smoothstep(18.,55.,s.depth-camera[3].w);
        let skylight=smoothstep(1.,27.,s.world.y);
        let air=mix(vec3f(.11,.25,.208),vec3f(.61,.81,.62),skylight);
        result=mix(result,air+vec3f(.35,.31,.16)*shaft,farMist*(.44+.33*skylight));
        let canopyRay = smoothstep(0.15,0.93,shaft) * mist * smoothstep(2.0, 9.0, s.world.y);
        result += vec3f(0.095,0.103,0.056) * canopyRay;
    }
    let q = s.world - camera[0].xyz;
    let pos = vec2f(dot(q, camera[1].xyz) / abs(camera[1].w), dot(q, camera[2].xyz))
        * (camera[0].w * 0.5 / s.depth);
    let mapped = result * (vec3f(1.30) + result * 0.17) / (vec3f(1.0) + result);
    let focus = camera[3].w;
    var blur = clamp((abs(s.depth - focus) / focus - 0.115) * 2.4, 0.0, 1.0)
        * (1.0 - smoothstep(12.0, 24.0, focus));
    // The middle distance includes the crown as well as the cutting site.
    // Keep the narrow plane of focus on close subjects and inside the nest.
    if (!inside) {
        let field = smoothstep(5.8, 9.0, focus);
        let defocus = abs(s.depth - focus) / max(s.depth, focus);
        let landscape = clamp((defocus - 0.18) * 1.94, 0.0, 1.0);
        blur = mix(blur, landscape * (1.0 - smoothstep(12.0, 24.0, focus)), field);
    }
    blur *= 1.0 - 0.22 * grove * smoothstep(7.0, 12.0, focus);
    if (inside) { blur *= 0.24; }
    return vec4f(sqrt(max(mapped, vec3f(0.0))) * (1.0 - 0.39 * dot(pos, pos)), blur);
}

// WebGPU does not implicitly generate mipmaps. Downsample one level at a time
// on upload so receding veins and ridges remain stable as the camera moves.
@group(0) @binding(2) var previousMip: texture_2d<f32>;
@group(0) @binding(3) var postSampler: sampler;
struct ScreenPoint {
    @builtin(position) clip: vec4f,
    @location(0) uv: vec2f,
}
@vertex
fn fullscreen(@builtin(vertex_index) i: u32) -> ScreenPoint {
    let uv = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
    return ScreenPoint(vec4f(uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.0, 1.0), uv);
}
@fragment
fn mipFragment(s: ScreenPoint) -> @location(0) vec4f {
    return textureSample(previousMip, postSampler, s.uv);
}

// The alpha channel of the resolved color stores the local blur factor.
// Reduce contributions from sharp features so fine legs do not bleed out
// over the defocused stream behind them.
@group(0) @binding(4) var resolved: texture_2d<f32>;
fn lensTap(uv: vec2f) -> vec4f {
    let c = textureSampleLevel(resolved, postSampler, uv, 0.0);
    let weight = 0.05 + 0.95 * smoothstep(0.0, 0.24, c.a);
    return vec4f(c.rgb * weight, weight);
}

fn displayColor(c: vec3f) -> vec4f {
    let value = (c - vec3f(0.24)) * 1.12 + vec3f(0.25);
    return vec4f(clamp(value, vec3f(0.0), vec3f(1.0)), 1.0);
}
@fragment
fn lensFragment(s: ScreenPoint) -> @location(0) vec4f {
    let center = textureSampleLevel(resolved, postSampler, s.uv, 0.0);
    let sharp = vec4f(center.rgb, 1.0);
    if (center.a < 0.025) { return displayColor(sharp.rgb); }

    let size = vec2f(textureDimensions(resolved, 0));
    let radius = vec2f(0.01 * size.y * center.a) / size;
    var sum = sharp;
    sum += lensTap(s.uv + radius * vec2f(-0.266,  0.196));
    sum += lensTap(s.uv + radius * vec2f( 0.035, -0.394));
    sum += lensTap(s.uv + radius * vec2f( 0.300,  0.391));
    sum += lensTap(s.uv + radius * vec2f(-0.557, -0.098));
    sum += lensTap(s.uv + radius * vec2f( 0.542, -0.345));
    sum += lensTap(s.uv + radius * vec2f(-0.183,  0.677));
    sum += lensTap(s.uv + radius * vec2f(-0.343, -0.661));
    sum += lensTap(s.uv + radius * vec2f( 0.753,  0.275));
    sum += lensTap(s.uv + radius * vec2f(-0.789,  0.326));
    sum += lensTap(s.uv + radius * vec2f( 0.384, -0.812));
    sum += lensTap(s.uv + radius * vec2f( 0.281,  0.900));
    sum += lensTap(s.uv + radius * vec2f(-0.857, -0.494));
    return displayColor(sum.rgb / sum.a);
}

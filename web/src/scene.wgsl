// The four camera columns are eye, right, up and forward. Their w values
// hold focal scale, aspect, game time and focus distance respectively.
@group(0) @binding(0) var<uniform> camera: mat4x4f;
@group(0) @binding(1) var<storage, read> poses: array<mat4x4f>;
@group(1) @binding(0) var diffuse: texture_2d<f32>;
@group(1) @binding(1) var linearSampler: sampler;
@group(1) @binding(2) var shadowMap: texture_depth_2d;
@group(1) @binding(3) var shadowSampler: sampler_comparison;
@group(1) @binding(4) var barkNormal: texture_2d<f32>;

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
    let a = poses[(base + i) * 28u + j];
    let b = poses[(base + (i + 1u) % 24u) * 28u + j];
    let t = fract(frame);
    return a * (1.0 - t) + b * t;
}

fn basis(v: Vertex) -> mat3x3f {
    return mat3x3f(v.right.xyz, v.up.xyz, v.forward.xyz);
}

fn sunPlane(p: vec3f) -> vec2f {
    return p.xz + vec2f(0.52, -0.68) * p.y;
}

// Bend the standing leaves from the stalk. Both passes sample the same gust
// from the simulation clock, so leaf shadows stop when the colony pauses.
fn bend(origin: vec3f) -> f32 {
    let phase = camera[2].w * 0.72 - dot(origin.xz, vec2f(0.37, 0.19));
    return 0.0031 * sin(phase) + 0.0011 * sin(phase * 2.7 + origin.z);
}

@vertex
fn sunVertex(v: Vertex) -> @builtin(position) vec4f {
    var p = v.position;
    if (v.joint >= 0.0) {
        p = (animated(v) * vec4f(p, 1.0)).xyz;
    } else if (v.joint == -1.0) {
        p.y += bend(v.origin.xyz) * p.z * p.z;
    }
    p = basis(v) * p + v.origin.xyz;
    return vec4f(sunPlane(p) / 20.0, 0.5 - p.y / 32.0, 1.0);
}

@vertex
fn sceneVertex(v: Vertex) -> Surface {
    var p = v.position;
    var n = v.normal;
    if (v.joint >= 0.0) {
        let skin = animated(v);
        p = (skin * vec4f(p, 1.0)).xyz;
        n = (skin * vec4f(n, 0.0)).xyz;
    } else if (v.joint == -1.0) {
        let slope = bend(v.origin.xyz) * p.z;
        p.y += slope * p.z;
        n.z -= 2.0 * slope * n.y;
    }
    var out: Surface;
    out.world = basis(v) * p + v.origin.xyz;
    out.normal = normalize(basis(v) * n);
    out.tint = v.color * v.right.w;
    out.uv = v.uv;
    out.material = i32(v.joint);
    out.rest = v.position;
    let q = out.world - camera[0].xyz;
    let z = dot(q, camera[3].xyz);
    let xy = vec2f(dot(q, camera[1].xyz) / camera[1].w, dot(q, camera[2].xyz));
    // Positive view depth, WebGPU NDC z in [0,1]. Clip at 0.06 to 100 body lengths.
    out.clip = vec4f(xy * camera[0].w, (z - 0.06) * (100.0 / 99.94), z);
    out.depth = z;
    return out;
}

fn shade(p: vec3f, ndl: f32) -> f32 {
    // WebGPU textures have their origin at the upper left.
    let st = sunPlane(p) * vec2f(0.025, -0.025) + vec2f(0.5);
    if (any(abs(st - vec2f(0.5)) > vec2f(0.493))) { return 1.0; }
    let z = 0.5 - p.y / 32.0 - 0.00045 - 0.001 * (1.0 - ndl);
    let d = vec2f(0.00032, 0.00014);
    let e = vec2f(d.y, -d.x);
    return 0.25 * (
        textureSampleCompareLevel(shadowMap, shadowSampler, st + d, z) +
        textureSampleCompareLevel(shadowMap, shadowSampler, st - d, z) +
        textureSampleCompareLevel(shadowMap, shadowSampler, st + e, z) +
        textureSampleCompareLevel(shadowMap, shadowSampler, st - e, z));
}

fn clouds(p: vec2f) -> f32 {
    return 0.5 + 0.17 * sin(0.92 * p.x + 0.3 * p.y)
        + 0.15 * sin(1.67 * p.y + sin(1.36 * p.x))
        + 0.12 * cos(2.45 * p.x - 1.18 * p.y)
        + 0.06 * sin(3.71 * p.x + 2.89 * p.y);
}

@fragment
fn sceneFragment(s: Surface) -> @location(0) vec4f {
    // Compute derivatives before any material-dependent control flow.
    let du = dpdx(s.uv);
    let dv = dpdy(s.uv);
    let dx = dpdx(s.world);
    let dy = dpdy(s.world);
    let footprint = fwidth(s.rest);
    if (s.material == -4) {
        let r = length((s.uv - vec2f(0.5)) * 2.0);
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
    let leaf = s.material == 27 || s.material == -1;
    if (bark || leaf) {
        let texel = textureSampleGrad(diffuse, linearSampler, s.uv, du, dv).rgb;
        c *= texel * texel;
    }
    if (s.material == -2) {
        // Reuse the fine relief at a different scale for silt, mottled stone
        // and lichen. The projected coordinates stay fixed as the camera orbits.
        let axis = vec2f(0.67, -0.52);
        let grit = textureSampleGrad(barkNormal, linearSampler,
            (s.world.xz + axis * s.world.y) / 52.0 + vec2f(0.5),
            (dx.xz + axis * dx.y) / 52.0, (dy.xz + axis * dy.y) / 52.0).rg - vec2f(0.5);
        c *= clamp(1.0 + dot(grit, vec2f(2.2, 1.8)), 0.54, 1.5);
        n = normalize(n + vec3f(grit.x, 0.0, grit.y) * 0.72);
    } else if (bark) {
        // Reconstruct the tangents from the atlas in screen space. This keeps
        // the original 48-byte vertex layout even on the broken side branch.
        let slope = textureSampleGrad(barkNormal, linearSampler, s.uv, du, dv).rg * 2.0 - 1.0;
        let u = dx * dv.y - dy * du.y;
        let v = dy * du.x - dx * dv.x;
        let scale = sign(du.x * dv.y - du.y * dv.x) * inverseSqrt(max(max(dot(u,u), dot(v,v)), 1e-22));
        n = normalize(n + (u * slope.x + v * slope.y) * scale * 0.92);
    }
    let water = s.material == -3;
    let shell = s.material >= 0 && !leaf;
    let eye = shell && s.uv.y > 0.5 && s.uv.y < 1.5;
    let hair = shell && s.uv.y > 1.5;
    if (shell && !eye && !hair) {
        // The grooves move with the head. Fade them out below two pixels.
        let detail = s.uv.x * (1.0 - smoothstep(0.003, 0.009, footprint.x));
        let phase = s.rest.x * (398.0 + 60.0 * sin(14.0 * s.rest.z))
            + 1.7 * sin(s.rest.z * 44.0 + s.rest.x * 39.0) + s.rest.y * 22.0;
        c *= 1.0 - detail * (0.095 + 0.13 * sin(phase));
    }
    var sunlight = vec3f(0.0);
    if (water) {
        let p = s.world.xz;
        n = normalize(vec3f(
            0.07 * sin(2.8 * p.x - t + 2.0 * sin(p.y * 1.2)) +
            0.045 * sin(8.0 * p.x + t * 0.9 + p.y * 6.0),
            1.0,
            0.14 * sin(4.2 * p.y - t * 1.8 + sin(p.x * 2.0)) +
            0.06 * cos(p.x * 7.6 + p.y * 13.0 + t * 1.4)));
        let fresnel = 0.075 + 0.5 * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 4.0);
        // A broken reflection of openings in the canopy, stretched downstream.
        let reflection = reflect(-view, n);
        let opening = clouds(p * 0.58 + reflection.xz * 4.8 + vec2f(-0.09 * t, 0.0));
        let skyColor = mix(vec3f(0.075, 0.18, 0.10), vec3f(0.71, 0.95, 1.0), smoothstep(0.44, 0.88, opening));
        c = mix(c, skyColor, fresnel);
        let bend = sin(p.x * 4.8 + n.z * 4.0 - t * 1.6) + cos(p.y * 7.1 + n.x * 6.0);
        let caustic = 1.0 - smoothstep(0.0, 0.34, abs(bend));
        sunlight = skyColor * smoothstep(0.79, 0.98, opening) * 0.32 + c * caustic * 0.32;
    }
    let ndl = max(0.0, dot(n, light));
    let sway = 0.13 * vec2f(sin(t * 0.28), cos(t * 0.25));
    let canopyUV = sunPlane(s.world) + sway;
    let canopy = smoothstep(0.19, 0.68, clouds(canopyUV) + 0.075 * sin(5.9 * canopyUV.x + 4.5 * canopyUV.y + sin(t * 0.4)));
    let direct = shade(s.world, ndl) * (0.23 + 0.81 * canopy);
    let sky = 0.35 + 0.65 * max(n.y, 0.0);
    let ambient = mix(vec3f(0.12, 0.065, 0.032), vec3f(0.32, 0.39, 0.38), sky);
    let key = vec3f(1.54, 1.29, 0.85);
    let back = select(0.0, max(0.0, dot(-n, light)), leaf);
    var result = c * (ambient + direct * (key * ndl + back * vec3f(1.58, 1.55, 0.69))) + direct * sunlight;
    let ndh = max(dot(n, halfVector), 0.0);
    let rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
    // Specular exponent, strength and grazing reflection.
    var gloss = vec3f(23.0, 0.065, 0.033);
    if (water) {
        gloss = vec3f(330.0, 3.2, 0.033);
    } else if (eye) {
        gloss = vec3f(120.0, 1.7, 0.10);
        let glint = max(0.0, dot(n, normalize(view + vec3f(0.4, 0.8, -0.6))));
        result += vec3f(0.52, 0.70, 0.79) * pow(glint, 52.0);
    } else if (hair) {
        gloss = vec3f(25.0, 0.11, 0.08);
        result += vec3f(0.28, 0.13, 0.038) * (0.22 + direct);
    } else if (shell) {
        gloss = vec3f(92.0, 0.46, 0.15);
        let fill = max(dot(n, normalize(vec3f(0.4, 0.8, -0.6))), 0.0);
        result += vec3f(0.13, 0.055, 0.018) * pow(fill, 10.0);
        result += vec3f(0.19, 0.065, 0.018) * rim * (0.4 + direct);
    } else if (leaf) {
        gloss = vec3f(46.0, 0.14, 0.10);
        result += c * vec3f(0.22, 0.33, 0.07);
        if (s.material == 27) { result += c * vec3f(0.46, 0.61, 0.14); }
    }
    result += direct * pow(ndh, gloss.x) * gloss.y * vec3f(1.0, 0.9, 0.75);
    result += rim * sky * gloss.z * vec3f(0.82, 1.0, 0.84);
    let haze = smoothstep(9.0, 55.0, s.depth) * 0.56;
    result = mix(result, vec3f(0.046, 0.127, 0.09), haze);
    let q = s.world - camera[0].xyz;
    let pos = vec2f(dot(q, camera[1].xyz) / camera[1].w, dot(q, camera[2].xyz))
        * (camera[0].w * 0.5 / s.depth);
    let mapped = result * (vec3f(1.30) + result * 0.17) / (vec3f(1.0) + result);
    let focus = camera[3].w;
    let blur = clamp((abs(s.depth - focus) / focus - 0.115) * 2.4, 0.0, 1.0)
        * (1.0 - smoothstep(12.0, 24.0, focus));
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

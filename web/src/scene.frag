#version 300 es
precision highp float;
#ifdef CUTAWAY
const bool inside = true;
#else
const bool inside = false;
#endif
uniform sampler2D diffuse;
uniform sampler2D barkNormal;
uniform sampler2D loamMap;
uniform highp sampler2DShadow shadowMap;
uniform mat4 camera;
uniform vec2 screen;
in vec3 P,N,tint,rest;
in vec2 uv;
in float depth;
flat in int material;
out vec4 pixel;
float shade(vec3 pos,float ndl,float spread) {
    vec2 center=camera[0].xz+camera[3].xz*camera[3].w;
    vec2 st=(pos.xz+pos.y*vec2(.52,-.68)-floor(center*51.2+.5)/51.2)/40.+.5;
    if(any(greaterThan(abs(st-.5),vec2(.493))))return 1.;
    float z=.5-pos.y/32.-.00045-.001*(1.-ndl);
    vec2 d=vec2(.00032,.00014)*spread;
    float occlusion=.25*(texture(shadowMap,vec3(st+d,z))+texture(shadowMap,vec3(st-d,z))+
                texture(shadowMap,vec3(st+vec2(d.y,-d.x),z))+texture(shadowMap,vec3(st-vec2(d.y,-d.x),z)));
    vec2 edge=abs(st-.5);
    return mix(occlusion,1.,smoothstep(.40,.493,max(edge.x,edge.y)));
}
float clouds(vec2 p){
    return .5+.17*sin(p.x*.92+p.y*.3)+.15*sin(p.y*1.67+sin(p.x*1.36))+.12*cos(2.45*p.x-1.18*p.y)+.06*sin(p.x*3.71+p.y*2.89);
}
vec3 hash3(vec2 x){
    vec3 p=fract(x.xyx*vec3(.1031,.11369,.13787));
    p+=dot(p,p.yzx+19.19);
    return fract((p.xxy+p.yzz)*p.zyx);
}
vec2 noise2(vec2 x){
    vec2 p=floor(x);
    vec2 t=smoothstep(vec2(0.),vec2(1.),fract(x));
    return mix(mix(hash3(p).xy,hash3(p+vec2(1.,0.)).xy,t.x),
               mix(hash3(p+vec2(0.,1.)).xy,hash3(p+1.).xy,t.x),t.y)-.5;
}
// Return coordinates measured in radii and fade beads smaller than a pixel.
// Centers and radii stay inside their cells, including the soft edge.
vec3 bead(vec2 coord,float pixelWidth) {
    vec3 seed=hash3(floor(coord));
    float radius=.008+.203*seed.z*seed.z*seed.z;
    vec2 p=(fract(coord)-.5-(seed.xy-.5)*(.96-radius*2.4))/radius;
    return vec3(p,smoothstep(.4,1.35,radius/max(pixelWidth,.0001)));
}
// Convert local slopes into a surface gradient, also on moving leaf pieces.
vec3 dewdrop(vec3 base,vec3 face,vec3 view,vec3 halfDir,float sun,
             vec2 coord,vec2 ux,vec2 uy,vec3 dx,vec3 dy,float freq){
    vec3 b=bead(coord*freq,freq*max(length(ux),length(uy)));
    float r2=dot(b.xy,b.xy);
    if(r2>1.22||b.z==0.)return base;
    vec3 rx=cross(dy,face),ry=cross(face,dx);
    float det=dot(dx,rx);
    vec3 grad=rx*dot(b.xy,ux)+ry*dot(b.xy,uy);
    vec3 normal=normalize(face*sqrt(max(.03,1.-r2))+grad*sign(det)/max(abs(det),1e-15));
    vec3 reflected=reflect(-view,normal);
    float gleam=pow(max(0.,dot(normal,halfDir)),90.);
    float window=smoothstep(.25,.85,reflected.y);
    float flash=pow(max(0.,dot(reflected,normalize(vec3(.54,.78,-.27)))),32.);
    float lip=smoothstep(.43,1.1,r2);
    float caustic=pow(max(0.,dot(normal,-halfDir+face*(2.*dot(halfDir,face)))),11.);
    vec3 drop=base*(.63-.25*lip+.84*caustic)+vec3(.6,.84,1.)*(.24*window+1.8*flash+.085*lip);
    drop+=vec3(1.,.93,.75)*gleam*(.52+2.6*sun);
    return mix(base,drop,b.z*(1.-smoothstep(.76,1.22,r2)));
}
// Fade a vein by its pixel coverage as it narrows in perspective.
float veinLine(float d, float radius, float span) {
    float aa = max(0.38 * radius, 0.62 * span);
    return (1.0 - smoothstep(max(0.0, radius - aa), radius + aa, abs(d)))
        * (radius / max(radius, aa));
}

// Convert a slope in the resting mesh into a surface gradient after skinning.
// Reuse the existing derivatives so ridges and lenslets follow their joints.
vec3 sculpt(vec3 n,vec3 dx,vec3 dy,vec3 restDx,vec3 restDy,vec3 slope){
    vec3 rx=cross(dy,n),ry=cross(n,dx);
    float det=dot(dx,rx);
    vec3 grad=rx*dot(slope,restDx)+ry*dot(slope,restDy);
    return normalize(n+grad*sign(det)/max(abs(det),1e-15));
}
void main(){
    vec2 du=dFdx(uv),dv=dFdy(uv);
    vec3 dx=dFdx(P),dy=dFdy(P),footprint=fwidth(rest);
    vec3 restDx=dFdx(rest),restDy=dFdy(rest);
    // Both worker meshes contain only joints 0..26. Collapse their surface
    // classification at compile time but keep the joint ID for head ridges.
#ifdef WORKER
    const int kind=0;
#else
    int kind=material;
#endif
    if(kind==-4){
        float r=length((uv-.5)*2.);
        if(tint.r<0.){
            float sun=smoothstep(.31,.73,clouds(P.xz+vec2(.52,-.68)*P.y));
            float mote=.74*(1.-smoothstep(.09,.43,r))+.26*(1.-smoothstep(.12,1.,r));
            pixel=vec4(1.,.91,.60,-tint.r*mote*(.13+.87*sun));
            return;
        }
        pixel=vec4(.043,.025,.005,.74*(1.-smoothstep(.1,1.,r)));
        return;
    }
    vec3 v=normalize(camera[0].xyz-P);
    vec3 n=normalize(N);
    if(dot(n,v)<0.)n=-n;
    vec3 light=normalize(vec3(-.52,1.,.68));
    vec3 h=normalize(v+light);
    float time=camera[2].w;
    vec3 c=tint;
    bool bark=kind==-5;
    if(bark)c=vec3(1.);
    bool leaf=kind==27||kind==-1;
    vec3 texel=vec3(1.);
    if(bark||leaf){
        texel=textureGrad(diffuse,uv,du,dv).rgb;
        c*=texel*texel;
    }
    float wet=0.;
    bool prayer = kind == -2 && abs(uv.y - 14.5) < 0.51 && P.z > 85.0;
    bool pinna = kind == -2 && abs(uv.y - 46.5) < 0.51;
    bool foliage = prayer || (kind == -2 && (pinna || abs(uv.y - 44.5) < 0.51)
        && uv.x >= -0.001 && uv.x <= 1.001);
    float transmission=1.;
    float greens=kind==-2?smoothstep(.025,.17,(c.g-c.r)/(.1+c.g)):0.;
    vec3 face=n;
    float grainScale=max(footprint.x,max(footprint.y,footprint.z));
    // The canopy closes over the last ascent beyond Inga. Anchor its
    // colour and light to the ground across tile seams and camera cuts.
    float grove=smoothstep(85.,96.,P.z);
    // Locate the branch network in the same coordinates as foliage/generate.py.
    // Detached pieces use cargoRest so veins and wet patches survive pickup.
    if (leaf && grainScale < 0.18) {
        vec2 sheet = rest.zx;
        float t = clamp(sheet.x / 8.5, 0.0, 1.0);
        float x = sheet.y - (0.15 * sin(t * 5.6) + 0.12 * t);
        float side = sign(x);
        float width = 2.06 * pow(max(0.0, sin(3.141593 * t)), 0.79) * (1.31 - 0.68 * t);
        float wave = 0.026 * sin(24.0 * t + side) + 0.014 * sin(53.0 * t - side);
        float span = width * (1.0 + wave + 0.042 * side * sin(t * 8.0));
        float u = min(1.1, abs(x) / max(0.025, span));
        float bend = min(1.0, 4.0 * (1.0 - t));
        float mainPhase = 11.0 * (t - bend * (0.115 * u + 0.075 * u*u*u))
                        + 0.12 * side + 0.11 * sin(11.0 * t);
        float phase = mainPhase + 0.054 * sin(2.9 * mainPhase + 2.0 * u - side) * bend;
        float fork = 9.2 * u + 0.57 * phase + 0.16 * sin(phase * 5.0 + u)
                   + 0.09 * cos(31.0 * u + phase * 6.0) + 0.041 * sin(t * 98.0 + u * 15.0);
        float footprintUV = max(length(restDx.xz), length(restDy.xz));
        float fine = (1.0 - smoothstep(0.014, 0.078, footprintUV)) * smoothstep(0.18, 1.3, span);
        float branch = abs(fract(phase + 0.5) - 0.5);
        float rib = 1.0 - smoothstep(0.011, 0.044 + 0.44 * footprintUV, branch);
        float net = 1.0 - smoothstep(0.016, 0.069 + 1.13 * footprintUV, abs(fract(fork + 0.5) - 0.5));
        float vein = (rib * (1.0 - 0.74 * u*u) + 0.31 * net * fine) * smoothstep(0.025, 0.16, abs(x));
        float resolve = 1.0 - smoothstep(0.026, 0.13, grainScale);
        vec2 tinting = noise2(sheet * vec2(1.8, 3.8) + 0.105 * cos(phase * 6.283185));
        float age = smoothstep(0.04, 0.66, tinting.y + 0.47 * u*u*u - 0.24 * t);
        float border = 1.0 - smoothstep(0.0, 0.077, abs(span - abs(x)));
        float damage = smoothstep(0.24, 0.44, noise2(sheet * 8.4).x + 0.21 * tinting.y);
        float fleck = damage * fine * (0.17 + age);
        c *= 1.0 + resolve * (0.41 * tinting.x - 0.078 * cos(phase * 6.283185));
        c = mix(c, c * vec3(1.69, 0.91, 0.63), age * resolve);
        c = mix(c, vec3(0.19, 0.073, 0.012), min(1.0, fleck * fleck));
        // Foreshortening compresses several veins near a tip into a
        // single pixel, even on a large leaf. Keep the filtered atlas there.
        float clarity = 1.0 - smoothstep(0.045, 0.18, footprintUV / max(0.25, span));
        float strength = (0.73 + 0.43 * tinting.x) * clarity * min(tint.r, 1.0);
        c += vec3(0.19, 0.19, 0.04) * (vein + 0.38 * border) * strength * resolve;
        // The central rib and side veins block the softer light that
        // passes through the tissue. Fade to a uniform sheet at distance.
        float core = 1.0 - smoothstep(0.025, 0.095, abs(x));
        transmission = 1.0 - resolve * clarity * min(0.86, 0.72 * core + 0.58 * vein + 0.32 * fleck);
        wet = clamp((0.55 + 0.72 * tinting.y - 0.53 * age - 0.34 * vein) * resolve, 0.0, 1.0);
    }
    if(leaf && grainScale<.038){
        // The ribs of an insert still match the blade it came from.
        vec3 relief=vec3(.68,.32,0.);
        vec3 sx=textureGrad(diffuse,uv+du,du,dv).rgb;
        vec3 sy=textureGrad(diffuse,uv+dv,du,dv).rgb;
        vec3 base=texel;
        vec3 rx=cross(dy,face),ry=cross(face,dx);
        float det=dot(dx,rx);
        vec3 grad=rx*dot(sx-base,relief)+ry*dot(sy-base,relief);
        float detail=1.-smoothstep(.009,.038,grainScale);
        n=normalize(face-.011*detail*grad*sign(det)/max(abs(det),1e-12));
        vec2 fleck=noise2(rest.xz*82.);
        c*=1.+detail*(.32*fleck.x+.17*fleck.y);
    }
    // Only the grove encodes bracts here. Guava stores petiole Z in this range.
    bool bract=kind==-2 && uv.y>=17. && uv.y<=18. && P.z>85.;
    if (kind == -119) {
        // Narrow, broken longitudinal fissures, with lichen in the damp hollows.
        vec2 wood = vec2(rest.x + 0.74*rest.z, rest.y);
        vec2 flakes = noise2(wood * vec2(25.0, 8.0));
        vec2 grain = noise2(wood * vec2(108.0, 28.0) + flakes);
        float crack = smoothstep(0.21, 0.39, grain.x + 0.24*flakes.x);
        float moss = smoothstep(0.13, 0.42, flakes.y + 0.44*grain.y);
        c = mix(c * (1.74 + 1.16*flakes.x), vec3(0.145, 0.205, 0.047), moss);
        c *= (1.0 - 0.39 * crack) * (1.0 + 0.66 * grain.y);
        n = sculpt(n, dx, dy, restDx, restDy, vec3(grain, flakes.x) * 0.68);
    } else if (bract) {
        float vein=abs(2.*uv.y-35.);
        vec2 grain=noise2(vec2(vein*21.,uv.x*2.8));
        c*=.85+.33*vein+.27*grain.x;
        wet=.36+.3*grain.y;
    }else if(foliage){
        // The midrib tapers into the drip tip. Secondary ribs sweep forward
        // and meet in arcs near the margin, with short cross veins in between.
        float centerV = prayer ? 14.5 : (pinna ? 46.5 : 44.5);
        float side = 2.0 * (uv.y - centerV);
        float edge = abs(side);
        vec2 span = abs(du) + abs(dv);
        float across = span.y * 2.0;
        float count = (pinna ? 12.0 : 8.3);
        float width = count * span.x + across * (0.94 + edge * 1.48);
        float resolve = 1.0 - smoothstep(0.22, 0.74, width);
        float fine = 1.0 - smoothstep(0.06, 0.32, width + 2.8 * across);
        vec2 patchy = noise2(rest.xz * 2.9 + rest.y * vec2(1.7, -3.2) + P.xz * 0.07);
        // A single filtered sample supplies fine wrinkles and broken pigment.
        vec2 scale = vec2(0.76, 0.36);
        vec2 st = vec2(uv.x, side * 0.5) * scale;
        vec4 tissue = textureGrad(loamMap, st, du * scale, dv * scale) - vec4(0.5);
        float row = count * uv.x - edge * (0.94 + 0.74 * edge)
            + 0.18 * patchy.x + 0.14 * side + 1.15 * uv.x * (1.0 - uv.x) * (2.0 * uv.x - 1.0);
        float phase = fract(row + 0.5) - 0.5;
        float band = abs(phase);
        float tip = 1.0 - 0.72 * uv.x;
        float ribWidth = (0.013 + 0.029 * tip) * (pinna ? 1.7 : 1.0);
        float rib = veinLine(edge, ribWidth, across) * (0.44 + 0.56 * tip);
        float vein = veinLine(band, 0.052 - 0.024 * edge, width) * resolve;
        float arch = 0.78 + 0.32 * band * (1.0 - band) + 0.044 * patchy.y;
        float arcLine = veinLine(edge - arch, 0.010, across + 0.2 * width);
        float taper = smoothstep(0.04, 0.19, uv.x) * (1.0 - smoothstep(0.70, 0.94, uv.x));
        float branch = taper * ((1.0 - smoothstep(0.64, 0.96, edge)) * vein + 0.45 * arcLine * resolve);
        float cell = edge * 10.5 + 0.79 * band + 0.23 * patchy.y + 0.24 * tissue.b;
        float lace = veinLine(fract(cell) - 0.5, 0.035, across * 10.5 + width)
            * fine * taper * smoothstep(0.05, 0.32, edge) * (1.0 - smoothstep(0.68, 0.92, edge));

        // Velvety green bars along the prayer plant's veins. Narrow pinnae
        // have a lighter edge instead. Dry flecks sit inside an ochre halo.
        float bars = smoothstep(0.14, 0.44, band + 0.13 * patchy.x + 0.16 * tissue.b)
            * smoothstep(0.04, 0.32, edge) * (1.0 - smoothstep(0.66, 0.99, edge)) * resolve;
        float wear = 0.39 * edge + 0.54 * patchy.x + 0.49 * tissue.a + 0.16 * tissue.b;
        float scar = smoothstep(0.59, 0.74, wear) * resolve;
        float halo = smoothstep(0.48, 0.63, wear) * resolve;
        float rim = veinLine(edge - 0.977, 0.024, across) * (0.81 + 0.6 * patchy.x);
        c *= 1.13 - (prayer ? 0.47 : 0.11) * bars + 0.41 * patchy.y + 0.29 * tissue.b;
        c += vec3(0.31, 0.35, 0.078) * (rib + 0.64 * branch + 0.19 * lace);
        c += vec3(0.18, 0.16, 0.013) * (rim + 0.63 * halo);
        c = mix(c, vec3(0.20, 0.070, 0.019), 0.74 * scar);

        // Perturb each side of the ridges in leaf space. The UV frame
        // follows the breeze and keeps highlights on the folded surfaces.
        vec3 lengthwise = dx * dv.y - dy * du.y;
        vec3 crosswise = dy * du.x - dx * dv.x;
        float orient = sign(du.x * dv.y - du.y * dv.x);
        vec3 along = lengthwise * inversesqrt(max(dot(lengthwise, lengthwise), 1e-22));
        vec3 axis = crosswise * inversesqrt(max(dot(crosswise, crosswise), 1e-22));
        float groove = taper * phase * (1.0 - smoothstep(0.045, 0.18, band)) * resolve;
        vec2 slope = tissue.rg * 0.18 + vec2(1.46 * groove, side / (edge + 0.012) * (0.35 * rib - groove));
        n = normalize(face + orient * (along * slope.x + axis * slope.y));
        wet = smoothstep(-0.33, 0.38, patchy.y - 0.19 * bars + 0.24 * tissue.b) * (1.0 - scar);
        transmission = (1.0 - 0.72 * rib) * (1.0 - 0.4 * branch - 0.16 * lace)
            * (1.0 - 0.76 * scar);
    }else if(kind==-2&&uv.y>1.5&&uv.y<3.5){
        // Fan maidenhair. Each ray splits twice on its way from the
        // stalk to the scalloped edge. Filter in the widening fan frame.
        float radius = max(uv.y - 2.0, 0.04);
        float ray = uv.x / radius;
        float spread = 4.5 * (abs(du.x - ray * du.y) + abs(dv.x - ray * dv.y)) / radius;
        float fork = 0.19 * smoothstep(0.28, 0.82, radius);
        float split = 0.082 * smoothstep(0.57, 0.98, radius);
        float dist = abs(fract(ray * 4.5) - 0.5) - fork;
        float vein = veinLine(abs(dist) - split, 0.046 - 0.025 * radius, spread)
            * (1.0 - smoothstep(0.21, 0.56, spread));
        float rim = smoothstep(0.93, 1.0, radius);
        vec2 freckles = noise2(rest.xz * 36.0 + rest.y * vec2(23.0, -17.0));
        float resolve = 1.0 - smoothstep(0.006, 0.038, grainScale);
        c *= 1.02 + resolve * (0.28 * freckles.x + 0.13 * freckles.y);
        c += vec3(0.16, 0.19, 0.034) * (vein + 0.48 * rim);
        wet = 0.24 + 0.19 * freckles.x * resolve;
    }else if(kind==-2&&uv.y>5.5&&uv.y<8.5){
        // Waxy Heliconia bracts. Fine ribs run from the folded base
        // to the yellow lip. The raised droplets catch a small sky image.
        if(uv.y>7.5){
            float sky=smoothstep(.05,.84,reflect(-v,n).y);
            float flash=pow(max(0.,dot(n,h)),80.);
            c=c*(.38+.6*uv.x)+vec3(.49,.74,.85)*sky+vec3(2.*flash);
            wet=1.;
        }else{
            float rib=sin(83.*uv.x+3.*sin(7.*uv.y))*(1.-smoothstep(.01,.05,grainScale));
            float lip=smoothstep(.81,1.,abs(uv.x));
            c=c*(.95+.065*rib)+vec3(.2,.075,.005)*lip;
            wet=.47+.28*lip;
        }
    } else if (kind == -2 && uv.y > 11.5 && uv.y < 12.5) {
        // Fine arches and cross-veins fill the gaps between the raised
        // cacao ribbons. U stays in the uncut petiole frame as stock falls.
        float edge = clamp((uv.y - 11.75) / 0.49, 0.0, 1.0);
        vec2 span = abs(du) + abs(dv);
        float width = span.x * 4.9 + span.y * 3.2;
        float resolve = 1.0 - smoothstep(0.12, 0.56, width);
        vec2 tilt = vec2(0.4, -0.71);
        vec2 blade = rest.xz + tilt * rest.y;
        vec2 grain = noise2(blade * 4.8);
        vec2 ux = restDx.xz + tilt * restDx.y;
        vec2 uy = restDy.xz + tilt * restDy.y;
        vec4 tissue = textureGrad(loamMap, blade * 0.54, ux * 0.54, uy * 0.54) - vec4(0.5);
        float row = 4.9 * uv.x - edge * (1.07 + 0.52 * edge - 0.41 * uv.x) + 0.13 * grain.x;
        float band = abs(fract(row + 0.5) - 0.5);
        // Mature blades already carry strong, raised secondary veins.
        float copper = smoothstep(0.0, 0.22, c.r - c.g);
        float vein = veinLine(band, mix(0.028, 0.045, copper) * (1.0 - 0.42 * edge), width);
        float cell = edge * 8.3 + 0.74 * band + 0.33 * tissue.b;
        float lace = veinLine(fract(cell) - 0.5, 0.042, span.y * 17.0 + width);
        float freckle = smoothstep(0.46, 0.68, 0.47 * tissue.a + 0.66 * grain.y + 0.21 * edge);
        c *= 1.02 + 0.34 * grain.y + 0.36 * tissue.b - 0.10 * band * resolve;
        c += mix(vec3(0.22, 0.28, 0.05), vec3(0.48, 0.27, 0.072), copper)
            * (vein * mix(0.39, 0.87, copper) * (1.0 - 0.47 * edge) + 0.27 * lace) * resolve;
        c = mix(c, vec3(0.21, 0.086, 0.009), 0.56 * freckle);
        n = sculpt(n, dx, dy, restDx, restDy, vec3(tissue.rg, grain.x) * 0.17);
        wet = 0.4 + 0.37 * grain.x - 0.19 * freckle;
    } else if (kind == -2 && uv.y > 10.5 && uv.y < 11.5) {
        // Freckles in the cacao husk stay on the flutes as the camera moves.
        vec2 skin = rest.xz + vec2(0.61, -0.89) * rest.y;
        vec2 mottling = noise2(skin * 7.0);
        float fine = 1.0 - smoothstep(0.006, 0.03, grainScale);
        vec2 pits = noise2(skin * 52.0 + mottling) * fine;
        float fleck = smoothstep(0.27, 0.42, pits.x + 0.24 * mottling.x);
        float tip = smoothstep(0.78, 1.0, uv.x);
        c *= 1.0 + 0.32 * mottling.y + 0.17 * pits.y;
        c = mix(c, vec3(0.13, 0.034, 0.007), 0.57 * fleck + 0.32 * tip);
        n = sculpt(n, dx, dy, restDx, restDy, vec3(pits, -pits.y) * 0.34);
        wet = 0.36 + 0.17 * mottling.x - 0.19 * fleck;
    } else if (kind == -2 && uv.y > 9.5 && uv.y < 10.5) {
        // Canopy reflected in the seep. A drip sends a pair of
        // concentric waves across the surface, fading before reset.
        vec2 offset = P.xz - vec2(11.95, 43.68);
        float r = length(offset);
        float age = fract(time * 0.25) * 4.0;
        float wave = r - age * 0.77;
        float slope = sin(wave * 38.0) * (1.0 - smoothstep(0.03, 0.29, abs(wave + 0.1)))
            * (1.0 - smoothstep(0.0, 2.9, age)) * smoothstep(0.0, 0.14, age);
        vec2 eddy = noise2(P.xz * 8.0 + vec2(0.12, -0.23) * time);
        vec2 ripple = 0.067 * slope * offset / max(0.01, r) + 0.073 * eddy;
        n = normalize(n + vec3(ripple.x, 0.0, ripple.y));
        float sky = clouds(P.xz * 2.2 + reflect(-v, n).xz * 6.0);
        float edge = 1.0 - smoothstep(0.75, 1.0, uv.x);
        float flash = smoothstep(0.59, 0.82, sky) + 0.27 * max(slope, 0.0);
        float grazing = pow(1.0 - clamp(dot(v, n), 0.0, 1.0), 3.0);
        c = c * 0.7 + vec3(0.37, 0.71, 0.93) * edge * (0.045 + 0.82 * flash + 0.4 * grazing);
        wet = 1.0;
    }else if(kind==-2){
        // Use world space on the trail, including both banks and the
        // rotated tiles beyond Heliconia. Other surfaces retain their pose.
        bool crossing = uv.y > 8.5 && uv.y < 9.5;
        bool earth = (uv.y > 3.5 && uv.y < 5.5) || uv.y > 63.5 || crossing;
        float buried = earth ? 1.0 : 0.0;
        vec3 site = earth ? P : rest;
        vec2 atlas = site.xz + vec2(0.67, -0.52) * site.y;
        float fine = 1.0 - smoothstep(0.008, 0.049, grainScale);
        vec2 coarse = noise2(atlas * (earth ? 0.74 : 5.0));
        vec2 rough = noise2((site.xz + vec2(-0.91, -0.5) * site.y) * (earth ? 3.4 : 17.0)
            + coarse * 0.68) * (1.0 - smoothstep(0.025, 0.105, grainScale));
        vec2 speck = vec2(0.0);
        vec2 grit = 0.54 * coarse + rough;
        if (!earth) {
            speck = fine * noise2((site.xz + vec2(-0.21, 1.03) * site.y) * 47.0 + rough);
            grit = (grit + speck) * (1.0 - 0.55 * greens);
            float close = 1.0 - smoothstep(0.003, 0.012, grainScale);
            if (close > 0.0) { grit += close * 0.77 * noise2(atlas * 133.0 + speck); }
        }
        if(uv.y>0.&&uv.y<1.){
            // Curled litter has its own vein network, dark decomposing
            // edges and pale fibers across each oblique fold.
            float side=(uv.y-.5)/.49;
            float edge=abs(side);
            float row=uv.x*7.+edge*(.15-.25*edge)+.045*rough.x;
            float band=abs(fract(row+.04)-.5);
            float rib=1.-smoothstep(.006,.046,edge);
            float branch=(1.-smoothstep(.004,.043,band))*(1.-edge);
            float vein=abs(fract(side*13.+row*2.+coarse.x*.6)-.5);
            float lace=fine*(1.-smoothstep(.01,.13,vein))*(1.-edge);
            float decay=smoothstep(.55,.94,edge+.35*rough.y+.16*speck.x);
            c*=vec3(.76,.66,.64)*(1.-.56*decay);
            c+=vec3(.47,.24,.068)*(rib*.83+branch*.7+lace*.23);
            grit*=.49;
        }
        // U wraps around the buttress. Follow the flutes vertically,
        // breaking the ridges into lichen patches just above the roots.
        if (uv.y > 12.5 && uv.y < 13.5) {
            vec2 barkUV = vec2(uv.x, rest.y);
            vec2 twist = noise2(barkUV * vec2(3.8, 1.3));
            vec2 furrows = noise2(barkUV * vec2(21.0, 2.5) + 1.7 * twist + 0.22 * coarse);
            vec2 ux = vec2(du.x, restDx.y);
            vec2 uy = vec2(dv.x, restDy.y);
            // Seven full turns around the eleven-unit circumference.
            vec2 scale = vec2(7.0 / 11.0, 0.34);
            vec4 crust = textureGrad(loamMap, barkUV * scale, ux * scale, uy * scale) - vec4(0.5);
            float crevice = smoothstep(0.07, 0.38, furrows.x + 0.31 * rough.y - 0.44 * crust.b);
            float lichen = smoothstep(0.24, 0.41, twist.x + 0.28 * rough.x + 0.19 * coarse.y + 0.55 * crust.a);
            float carpet = smoothstep(0.04, 0.45, n.y + 0.46 * coarse.x - 0.68 * crust.a)
                * (1.0 - smoothstep(1.23, 3.37, rest.y));
            c *= 1.12 - 0.61 * crevice + 0.49 * twist.y;
            c = mix(c, vec3(0.22, 0.27, 0.118) * (0.7 + 0.6 * rough.y), lichen * 0.68);
            c = mix(c, c * 0.38 + vec3(0.058, 0.116, 0.008), 0.65 * carpet);
            c *= 1.03 + (0.92 + 0.48 * carpet) * crust.b;
            n = sculpt(n, dx, dy, vec3(ux, 0.0), vec3(uy, 0.0), vec3(crust.rg, 0.0));
            grit = grit * 0.67 + vec2(furrows.y, -furrows.x) * 0.86;
        }
        float wear=0.;
        if (crossing) {
            // U follows the bend. Bury the grain in mud at either end.
            vec2 wood = vec2(uv.x, P.z);
            vec2 twist = noise2(wood * vec2(3.8, 2.7));
            vec2 ridges = noise2(wood * vec2(17.0, 4.1) + 2.1 * twist + rough * 0.42);
            vec2 grain = noise2(wood * vec2(58.0, 13.0) + 2.0 * twist + ridges) * fine;
            float woodMask = 1.0 - smoothstep(1.94, 3.34, abs(wood.y - 43.5) + coarse.x * 0.54);
            float stripe = abs(abs(wood.x) - 0.62 + twist.x * 0.14 + rough.x * 0.1);
            wear = clamp((uv.y - 9.0) / 0.32, 0.0, 1.0) * (1.0 - smoothstep(0.08, 0.42, stripe));
            vec2 lines = (ridges + grain * 0.71) * (1.0 - 0.58 * wear);
            vec3 soil = c;
            c *= 0.93 + 0.99 * lines.x + 0.36 * twist.y;
            c += vec3(0.088, 0.046, 0.014) * wear;
            c = mix(soil, c, woodMask);
            buried = 1.0 - woodMask;
            grit = grit * (1.0 - 0.36 * wear) + vec2(lines.y, -lines.x * 0.4) * woodMask;
        } else if(uv.y>63.5){
            // Red is free beyond Guava. Heliconia uses it past the
            // shared Vine turn, then continues on the glade's own mask.
            bool farSoil=uv.x<-.5;
            uint pair=uint(max(0.,round(uv.x)));
            uint tail=uint(round(uv.y)-64.);
            float farUse=float(tail>>8u);
            float vine=float(tail&255u);
            float red=P.z>20.?farUse:float(pair&255u);
            float fork=mix(max(vine,farUse),vine,smoothstep(22.,24.,P.z));
            vec3 intensity=(farSoil?vec3(vine,0.,0.):vec3(red,float(pair>>8u),fork))/255.;
            vec2 scale=1./vec2(28.,56.);
            vec2 st=(P.xz+vec2(8.,farSoil?-10.:18.)+.15*coarse+.05*rough)*scale;
            vec3 track=textureGrad(diffuse,st,dx.xz*scale,dy.xz*scale).rgb*intensity;
            float strength=max(max(track.x,track.y),track.z);
            wear=strength*clamp(1.11+.61*grit.x,.4,1.6);
            wear=min(wear,1.);
            c=mix(c,c*vec3(1.2,.97,.74)+vec3(.071,.039,.012),wear);
            grit*=1.-.34*wear;
        }
        if (buried < 1.0) {
            float bumpy = dot(grit, vec2(0.58, 0.59));
            c *= mix(1.0, clamp(0.90 + bumpy, 0.38, 1.47), 1.0 - buried);
            n = normalize(n + vec3(grit.x, 0.0, grit.y) * 0.58 * (1.0 - buried));
            wet = smoothstep(0.04, 0.55, bumpy) * smoothstep(0.014, 0.12, c.r + c.g);
            wet = mix(wet, 0.62, wear);
        }
        if (buried > 0.0) {
            vec3 base = c;
            // Use the same relief twice. The finer sediment crosses the
            // clumps at an angle. Gradients retain the proper mip on slopes.
            vec2 tx = dx.xz + vec2(0.67, -0.52) * dx.y;
            vec2 ty = dy.xz + vec2(0.67, -0.52) * dy.y;
            vec2 bed = atlas * 0.19 + 0.046 * coarse;
            vec4 lumps = textureGrad(loamMap, bed, tx * 0.20, ty * 0.20);
            mat2 turn = mat2(vec2(0.6, 0.8), vec2(-0.8, 0.6));
            vec4 grains = textureGrad(loamMap, turn * atlas * 0.83 + vec2(0.15, 0.37),
                turn * tx * 0.83, turn * ty * 0.83);
            vec2 slope = lumps.rg - vec2(0.5) + 0.5 * (transpose(turn) * (grains.rg - vec2(0.5)));
            float gritTone = lumps.b - 0.48 + 0.46 * (grains.b - 0.48);
            float exposed = 1.0 - 0.83 * wear;
            // Damp hollows at the creek and seep turn cool under a film
            // of moss. Frequent foot traffic clears the dry blade fragments.
            float bank = (1.0 - smoothstep(-2.87, 0.08, P.y)) * (1.0 - smoothstep(9.0, 12.0, abs(P.z)));
            float seep = 1.0 - smoothstep(1.25, 3.4, length(P.xz - vec2(11.94, 43.5)));
            float wetBank = max(bank, seep);
            float damp = smoothstep(-0.28, 0.53, 0.78 * wetBank + coarse.y - 0.42 * gritTone);
            float hollow = 0.43 - lumps.a + 0.42 * coarse.x + 0.19 * rough.y;
            float moss = smoothstep(0.17, 0.49, hollow + 0.12 * damp + 0.09 * grove) * exposed;
            float chips = smoothstep(0.66, 0.88, lumps.a) * exposed;
            c *= mix(vec3(1.0), vec3(0.72, 0.84, 0.94), damp);
            c *= mix(vec3(1.0), vec3(0.71, 0.83, 0.93), grove);
            c = mix(c, (c * 0.25 + vec3(0.038, 0.085, 0.009)) * (0.88 + 0.69 * grains.a), moss);
            c = mix(c, c * vec3(1.32, 0.89, 0.47) + vec3(0.043, 0.023, 0.006), chips);
            c *= clamp(0.98 + (1.74 - 0.47 * wear) * gritTone + 0.43 * coarse.x + 0.23 * rough.x, 0.27, 1.87);
            c = mix(base, c, buried);
            vec3 bump = vec3(slope.x, dot(slope, vec2(0.67, -0.52)), slope.y);
            n = normalize(n + (bump - n * dot(n, bump)) * (1.28 - 0.48 * wear) * buried);
            float sheen = clamp(0.12 + 0.54 * damp + 0.37 * wetBank + 0.27 * wear - 0.22 * chips, 0.0, 1.0);
            wet = mix(wet, sheen, buried);
        }
    }else if(bark){
        // The normal image is baked with a Blender +V normal. glTF's
        // image coordinates point the other way along the branch.
        vec2 slope=textureGrad(barkNormal,uv,du,dv).rg*2.-1.;
        vec3 tangent=dx*dv.y-dy*du.y,bitangent=dy*du.x-dx*dv.x;
        float signUV=sign(du.x*dv.y-du.y*dv.x);
        tangent*=signUV*inversesqrt(max(dot(tangent,tangent),1e-22));
        bitangent*=-signUV*inversesqrt(max(dot(bitangent,bitangent),1e-22));
        // Finer layers of bark fibres, mip filtered at grazing angles.
        vec2 grain=uv*vec2(7.,4.)+vec2(.32,.14);
        vec2 tile=2.*fract(.5*grain)-1.;
        vec2 fibre=textureGrad(barkNormal,1.-abs(tile),du*vec2(7.,4.),dv*vec2(7.,4.)).rg*2.-1.;
        fibre*=-sign(tile);
        float exposed=smoothstep(.024,.118,c.r);
        float pores=dot(fibre,vec2(.45,.38));

        vec2 micro=grain*3.1;
        vec2 detailTile=2.*fract(.5*micro)-1.;
        vec2 fine=textureGrad(barkNormal,1.-abs(detailTile),
            du*vec2(21.7,12.4),dv*vec2(21.7,12.4)).rg*2.-1.;
        fine*=-sign(detailTile);
        // Rain collects in broken furrows. Longitudinal fibres stay
        // matte on the exposed ridges, even against a gap in the sky.
        vec2 grainUV = vec2(uv.x * 394.0, uv.y * 75.0);
        float resolve = 1.0 - smoothstep(0.004, 0.028, grainScale);
        vec2 split = noise2(grainUV + vec2(3.6 * slope.x + 0.85 * fibre.x, 0.0)) * resolve;
        float groove = smoothstep(0.08, 0.43, split.x - 0.42 * pores);
        wet = exposed * smoothstep(0.22, 0.59, groove + 0.42 * slope.y) * (0.4 + 0.6 * resolve);
        c *= 1.07 - 0.43 * groove + 0.34 * split.y;
        slope.x += 0.21 * split.x;
        c*=clamp(.57+.37*exposed+1.6*pores+dot(fine,vec2(.49,.46)),.35,1.57);
        slope=slope*1.5+fibre*1.12+fine*.52;
        // The exposed ridges are burnished before the deepest grooves.
        float gap=min(abs(tint.x),abs(tint.y))+.13*fibre.x+.08*split.x;
        float polish=tint.z*smoothstep(.36,.84,N.y)*(1.-smoothstep(.13,.75,gap));
        c*=1.+polish*vec3(.76,.71,.46)*(1.-.58*groove);
        slope*=1.-.45*polish;
        wet=mix(wet,.43,polish);
        // Vertical fibres catch silt carried out from the banks. Mipmapped
        // pigment keeps the grooves continuous along the grazing camera ray.
        vec2 along = uv * vec2(5.7, 3.6);
        vec2 flake = noise2(along * vec2(3.2, 4.8));
        vec4 husk = textureGrad(loamMap, along + 0.041 * flake,
            du * vec2(5.7, 3.6), dv * vec2(5.7, 3.6)) - vec4(0.5);
        vec2 scale = vec2(14.4, 4.0);
        vec4 thread = textureGrad(loamMap, uv * scale + 0.065 * flake,
            du * scale, dv * scale) - vec4(0.5);
        float ridges = clamp(1.04 + 1.51 * husk.b + 0.86 * thread.b, 0.47, 1.68);
        float shoulder = smoothstep(0.54, 1.42, abs(P.x)) * (1.0 - polish);
        float lichen = shoulder * smoothstep(0.08, 0.44, -husk.a + 0.64 * flake.y);
        float chip = smoothstep(0.21, 0.34, husk.a + thread.b * 0.23);
        c *= mix(ridges, 1.0, 0.26 * polish);
        c += vec3(0.052, 0.026, 0.006) * chip * (0.57 + exposed);
        c = mix(c, vec3(0.037, 0.068, 0.013) * ridges, lichen * 0.64);
        slope += (husk.rg * 0.6 + thread.rg * 0.39) * (1.0 - 0.64 * polish);
        wet = clamp(wet + 0.23 * shoulder - 0.38 * husk.b, 0.0, 1.0);
        n=normalize(n+tangent*slope.x+bitangent*slope.y);
    }
    if (inside && kind <= -101) {
        // Inclined coordinates avoid flattening the texture on the
        // walls and floor at their join. Keep the pores in object space.
        vec2 tilt = kind == -109 && uv.x == 41.0 ? vec2(0.81, 0.73) : vec2(-0.39, 0.84);
        vec2 soilUV = rest.xy + rest.z * tilt;
        vec2 clump = noise2(soilUV * 5.8);
        vec2 grit = noise2((rest.xz + vec2(0.63, -0.8) * rest.y) * 23.0 + clump);
        float resolve = 1.0 - smoothstep(0.004, 0.024, grainScale);
        vec2 pore = noise2(soilUV * 76.0 + grit) * resolve;
        vec2 relief = grit + pore * 0.89;
        if (kind == -101) {
            float layer = sin(rest.y * 26.0 + clump.x * 1.8 + sin(rest.x * 2.2));
            float grain = dot(relief, vec2(0.74, 0.55)) + clump.y * 0.6;
            c *= clamp(0.88 + grain + 0.08 * layer, 0.23, 1.74);
            if (uv.x == 5.0) {
                // Damp streaks in the low gallery follow the sediment,
                // exposing flecks of pale sand between dark clay grains.
                vec2 seam = noise2(soilUV * vec2(1.85, 4.7) + 0.68 * clump);
                vec2 speck = noise2(soilUV * 128.0 + 0.72 * grit) * resolve;
                float quartz = smoothstep(0.30, 0.50, speck.x + 0.34 * pore.y);
                wet = smoothstep(0.03, 0.46, seam.x + 0.23 * clump.x - 0.21 * grit.y);
                c *= mix(vec3(1.0), vec3(0.51, 0.59, 0.70), wet);
                c *= 1.0 + 0.72 * speck.y + 0.24 * seam.y;
                c += vec3(0.31, 0.20, 0.086) * quartz * smoothstep(0.01, 0.19, tint.r);
                relief += 0.78 * speck;
            }
            if (uv.x < 0.0) {
                // Light falls off as the face recedes. Curved scratches
                // break up the two bite zones in the newly exposed clay.
                float depth = -uv.x * uv.y;
                vec2 clay = rest.xy - vec2(0.55, 0.98);
                vec2 cut = vec2(abs(clay.x) - 0.41, clay.y);
                float score = abs(sin(78.0 * (cut.y + 1.7 * cut.x * cut.x) + 0.63 * grit.x));
                float marks = (1.0 - smoothstep(0.06, 0.26, length(cut) + 0.04 * clump.x))
                    * smoothstep(0.0, 0.24, depth) * (1.0 - smoothstep(0.0, 0.46, score));
                float stratum = sin(12.0 * clay.y + 1.4 * sin(2.1 * clay.x) + clump.y);
                c *= 1.0 - 0.25 * depth + 0.12 * stratum - 0.37 * marks;
                c += vec3(0.045, 0.021, 0.006) * marks;
            }
        } else if (kind == -109) {
            float gritShade = clamp(0.87 + dot(relief, vec2(0.57, 0.67)) + 0.35 * clump.y, 0.22, 1.47);
            c *= gritShade;
            if (uv.x == 41.0) {
                // Amber subsoil gives way to cool, damp clay under the lip.
                // Depth is the actual excavation, not time spent in this view.
                float depth = clamp(-rest.z * uv.y, 0.0, 1.22);
                float inset = smoothstep(0.04, 1.21, depth);
                float pocket = smoothstep(0.33, 0.73, abs(rest.x) + 0.29 * rest.y);
                float shade = 1.0 - inset * (0.32 + 0.39 * pocket);
                vec2 bed = rest.xy + rest.z * vec2(0.4, -0.26);
                vec2 band = noise2(bed * vec2(3.2, 13.0) + 0.55 * clump);
                float damp = smoothstep(0.05, 0.52, band.x + 0.20 * grit.y - 0.15 * rest.y);
                c *= mix(vec3(1.0), vec3(0.64, 0.77, 0.82), damp) * shade;
                c *= 1.0 + 0.23 * band.y;
                // Short arcs where each digger's mandibles rake the wall.
                vec2 bite = vec2(abs(rest.x) - 0.36, rest.y - 0.99);
                float zone = (1.0 - smoothstep(0.06, 0.26, length(bite) + 0.04 * grit.x))
                    * smoothstep(0.79, 0.99, -rest.z);
                float striae = sin(92.0 * (bite.y + 1.65 * bite.x * bite.x) + 1.4 * band.y);
                float scar = zone * (1.0 - smoothstep(0.12, 0.61, abs(striae))) * resolve;
                c = c * (1.0 - 0.48 * scar) + vec3(0.13, 0.083, 0.051) * scar;
                relief += 0.42 * band + vec2(0.0, 0.38 * scar);
                wet = 0.65 * damp;
            }
            if (grainScale < 0.014) {
                // Clay freshly cut across a gallery sill. A second
                // projection breaks up the stretched grit on steep faces.
                vec2 bank = rest.xy - vec2(0.72, 0.47) * rest.z;
                float fine = 1.0 - smoothstep(0.0025, 0.014, grainScale);
                vec2 sand = noise2(bank * 119.0 + clump + 0.39 * grit) * fine;
                float fleck = smoothstep(0.26, 0.46, sand.y + 0.27 * sand.x);
                float seam = sin(47.0 * rest.y + 4.0 * clump.x + 8.3 * rest.x);
                relief += sand * 0.63;
                c *= 1.0 + 0.64 * sand.x + 0.12 * seam * fine;
                c += vec3(0.23, 0.15, 0.073) * fleck * smoothstep(0.0, 0.12, tint.r);
            }
        } else if (kind == -110) {
            // Secondary veins fork toward the fresh rim, following each cut.
            float across = abs(uv.y - 0.5);
            float phase = 8.0 * uv.x - across * (2.6 - 1.28 * across);
            float rib = 1.0 - smoothstep(0.004, 0.042, across);
            float vein = 1.0 - smoothstep(0.006, 0.08, abs(fract(phase) - 0.5));
            float fade = 1.0 - smoothstep(0.011, 0.054, length(du) + length(dv));
            // Fine branches curl toward the cut margin. Use the same
            // surface coordinates while stored, lifted and pressed.
            float closeVeins = 1.0 - smoothstep(0.004, 0.026, length(du) + length(dv));
            float edge = smoothstep(0.24, 0.48, across);
            float branch = abs(fract(3.0 * phase - 4.1 * across + 0.12 * sin(32.0 * uv.x)) - 0.5);
            float network = closeVeins * (1.0 - smoothstep(0.018, 0.13, branch)) * smoothstep(0.035, 0.11, across);
            c *= 0.79 + 0.36 * grit.y + 0.23 * pore.x + 0.14 * clump.x + 0.24 * network;
            c *= 1.0 - edge * smoothstep(0.02, 0.43, grit.x + 0.51 * pore.y) * 0.36;
            relief += vec2(0.53, -0.26) * (network + rib);
            c += vec3(0.21, 0.31, 0.04) * (rib + 0.37 * vein * fade);
        } else if (kind == -108) {
            // Dark wet fines cling to the lighter inclusions in a pellet.
            c *= vec3(0.84, 0.73, 0.84) * clamp(0.77 + dot(grit, vec2(0.48, 0.51)) + 0.29 * clump.y, 0.21, 1.35);
        } else if (kind == -102) {
            c *= 0.87 + 0.58 * grit.x + 0.87 * pore.y;
        } else if (kind == -103) {
            float rib = 1.0 - smoothstep(0.0, 0.045, abs(uv.y - 0.5));
            c *= 1.0 + 0.23 * rib + 0.38 * grit.x;
        } else if (kind == -105) {
            // Crumbled comb. The open pits are darkest in the larger folds.
            float pulp = 0.45 * clump.y + grit.x - 0.64 * grit.y + 0.72 * pore.y;
            float pit = smoothstep(0.22, 0.46, -pulp);
            c *= clamp(0.75 + 0.94 * pulp - 0.24 * pit, 0.16, 1.41);
        } else if (kind == -106) {
            // Dried scraps retain the pale midrib. Side veins bend toward
            // the torn tip, fading as the blade becomes smaller than a pixel.
            float across = abs(uv.y - 0.5);
            float line = 7.0 * uv.x - across * (2.5 + 1.2 * across);
            float detail = 1.0 - smoothstep(0.04, 0.16, length(du) + length(dv));
            float mid = 1.0 - smoothstep(0.01, 0.075, across);
            float lateral = 1.0 - smoothstep(0.018, 0.14, abs(fract(line) - 0.5));
            float veins = 0.51 * mid + 0.37 * lateral * detail;
            float decay = smoothstep(0.12, 0.45, grit.x + 0.38 * pore.y);
            c *= (0.85 + veins + 0.41 * pore.x) * (1.0 - 0.57 * decay);
        } else if (kind == -107) {
            // One UV field spans all three pieces, even after they separate.
            // The oblique veins fork on either side of the raised midrib.
            float across = abs(uv.y - 0.5);
            float phase = 7.0 * uv.x - 1.8 * across + 0.5 * across * across
                + 0.18 * (1.0 - step(0.5, uv.y));
            float aa = length(du) + length(dv);
            float rib = 1.0 - smoothstep(0.012, 0.057 + aa, abs(fract(phase) - 0.5));
            float fork = 1.0 - smoothstep(0.014, 0.09, abs(fract(phase * 3.0 - 3.7 * across) - 0.5));
            float veins = (0.49 * rib + 0.21 * fork * smoothstep(0.05, 0.18, across))
                * (1.0 - smoothstep(0.022, 0.08, aa));
            c *= 0.91 + veins + 0.22 * grit.y + 0.19 * pore.x;
            c += vec3(0.17, 0.08, 0.01) * veins;
        }
        float roughness = 0.045 + 0.46 * smoothstep(-103.0, -101.0, float(kind));
        if (kind == -109) { roughness = 0.44; }
        if (kind == -108) { roughness = 0.42; }
        if (kind == -105) { roughness = 0.58; }
        if (kind == -106) { roughness = 0.16; }
        n = sculpt(n, dx, dy, restDx, restDy, vec3(relief, -grit.y) * roughness);
    }
    bool water=kind==-3;
    bool shell=(kind>=0&&!leaf)||kind==-7;
    bool eye=shell&&uv.y>.5&&uv.y<1.5;
    bool hair=shell&&uv.y>1.5;
    float grain=0.,facet=0.;
    if(shell&&!hair){
        float closeUp=1.-smoothstep(.0025,.008,grainScale);
        if(eye&&grainScale<.0048){
            // Staggered rows of convex lenslets break up the reflected sky.
            vec2 spacing=vec2(1.,1.73205);
            vec2 p=rest.yz*vec2(161.,152.)/spacing;
            vec2 a=(fract(p)-.5)*spacing,b=(fract(p+.5)-.5)*spacing;
            vec2 lens=dot(a,a)<dot(b,b)?a:b;
            float focus=1.-smoothstep(.0017,.0048,grainScale);
            facet=focus*smoothstep(.09,.29,dot(lens,lens));
            n=sculpt(n,dx,dy,restDx,restDy,vec3(0.,lens)*(.32*focus));
        }else if(!eye&&closeUp>0.){
            // Grooves follow the face lengthwise and cross the abdominal
            // plates. Anchor their irregular edges and pitting to the rest pose.
            vec2 pores=noise2((rest.xy+rest.z*vec2(.68,-.84))*192.);
            vec3 axis=material==1?vec3(.16,.19,1.):vec3(.93,.54,-.14);
            float wrinkle=sin(dot(rest,vec3(105.,127.,-118.)));
            float phase=dot(rest,axis)*388.+1.8*sin(rest.z*48.+rest.x*56.)+.74*wrinkle+1.6*pores.y;
            float furrow=1.-smoothstep(-1.,.07,sin(phase));
            float flute=uv.x*(.65+.28*wrinkle);
            grain=closeUp*(flute*furrow+.82*pores.x+.34*pores.y);
            vec3 slope=.135*flute*cos(phase)*axis+.14*vec3(pores,pores.x*pores.y);
            n=sculpt(n,dx,dy,restDx,restDy,slope*closeUp);
            c*=1.+closeUp*.055-.41*grain;
        }
    }
    vec3 sunlight=vec3(0.),mirror=vec3(0.);
    if(water){
        // Two wave trains advect along the creek (+X). Ripples shed by
        // the two outcrops interrupt the flow near the crossing.
        vec2 p=P.xz;
        float fine=1.-smoothstep(.045,.14,max(footprint.x,footprint.z));
        vec2 wake=p-vec2(-5.3,1.26);
        vec2 island=p-vec2(5.7,5.4);
        float r1=length(wake),r2=length(island);
        float swell=sin(1.9*p.x+.72*p.y-.85*time);
        float eddy=sin(2.4*p.y+.68*p.x+1.36*swell-.66*time);
        float crest=sin(6.7*p.x+2.4*p.y+1.76*eddy-2.12*time);
        float ripple=sin(11.2*p.y-3.6*p.x+1.55*crest+.95*time);
        vec2 normalXZ=vec2(.083*swell+.052*crest,.085*eddy+.044*fine*ripple);
        normalXZ+=fine*(wake*sin(18.*r1-3.7*time+.6*eddy)/(1.+r1*r1*r1)
                         +island*sin(16.*r2-3.1*time+.8*crest)/(1.+r2*r2*r2))*.21;
        // A sharper ripple train driven downstream under the slower swells.
        vec2 capillary=sin(p*vec2(19.,26.)+vec2(eddy*2.3,swell*3.7)-time*vec2(5.8,2.7));
        normalXZ+=.023*fine*capillary;
        n=normalize(vec3(normalXZ.x,1.,normalXZ.y));
        // A ragged mirror of the canopy and the dark underside of the twig.
        vec3 reflection=reflect(-v,n);
        float opening=clouds(p*.52+reflection.xz*4.9);
        float clearSky=smoothstep(.5,.83,opening);
        float reflectedX=p.x+1.37*reflection.x/max(reflection.y,.12);
        float visibleSky=smoothstep(1.33,2.15,abs(reflectedX));
        vec3 skyColor=mix(vec3(.028,.088,.042),vec3(.62,.9,1.),clearSky);
        float fresnel=.057+.69*pow(1.-clamp(dot(n,v),0.,1.),4.);
        mirror=skyColor*fresnel*visibleSky;
        // Break the bright sky reflection into a few soft pin glints.
        float glint=max(0.,dot(n,normalize(v+vec3(.08,1.,.22))));
        mirror+=vec3(.68,.88,1.)*visibleSky*pow(glint,211.)*(.042+.29*clearSky);
        // The apparent river bed shifts with the surface and viewing angle.
        vec2 bed=p+normalXZ*1.31-v.xz*.48;
        float caustic=sin(dot(bed,vec2(3.6,-2.4))+.85*eddy)+cos(5.1*bed.y+.7*swell)
            +.72*sin(4.2*bed.x+3.1*bed.y+.85*crest);
        float lightNet=1.-smoothstep(.02,.32,abs(caustic));
        float shallows=smoothstep(1.8,7.8,abs(p.y)+.69*eddy);
        vec2 strata=textureGrad(barkNormal,abs(fract(bed*.027)*2.-1.),dx.xz*.054,dy.xz*.054).rg-.5;
        float silt=clamp(dot(strata,vec2(2.8,3.4)),-.52,.54);
        c*=mix(vec3(.47,.74,.91),vec3(1.43,1.15,.84),shallows)*(1.-fresnel)
            *(.68+.61*clouds(bed*2.1)+silt*shallows);
        sunlight=c*(lightNet*(1.08+.58*swell))+visibleSky*skyColor*smoothstep(.71,.93,opening)*.34;
    }
    float diffuseLight=max(0.,dot(n,light));
    float spread=kind==-2?1.8:1.;
    float sh=shade(P,diffuseLight,spread);
    vec2 canopyUV=P.xz+vec2(.52,-.68)*P.y+.13*vec2(sin(time*.28),cos(time*.25));
    float canopy=smoothstep(.26,.69,clouds(canopyUV)+.075*sin(5.9*canopyUV.x+4.5*canopyUV.y+sin(time*.4)));
    // Gaps in a lower tier of foliage break the broad sun patches into
    // smaller flecks. The same projection crosses soil, shell and cargo.
    if(grove>0.){
        vec2 leaves=noise2(vec2(canopyUV.x+.41*canopyUV.y,canopyUV.y-.56*canopyUV.x)
                          *vec2(.83,1.37)+.37*canopy);
        float gap=smoothstep(.23,.53,.48*canopy+.63*leaves.x+.34*leaves.y);
        float penumbra=smoothstep(-.32,.38,leaves.y+.52*leaves.x+.18*sin(time*.39));
        canopy=mix(canopy,.14*canopy+(.89+.32*penumbra)*gap+.045,grove);
    }
    float direct=sh*(.09+1.18*canopy);
    // Large foliage filters stray sunlight through the canopy, lifting
    // shadows without losing the contact silhouette of a passing worker.
    if(kind==-2)direct+=.079*canopy;
    float sky=.35+.65*max(n.y,0.);
    vec3 ambient=mix(vec3(.124,.076,.045),vec3(.216,.314,.36),sky);
    vec3 key=vec3(1.61,1.33,.85);
    float back=max(0.,dot(-n,light))*(leaf?1.:greens*.79);
    vec3 result=c*(ambient+direct*(key*diffuseLight+back*vec3(1.58,1.55,.69)))+direct*sunlight;
    bool crown=kind==-2&&uv.y>1.&&uv.y<8.5&&greens>.7;
    if (!inside && (leaf || foliage || crown)) {
        // The folded blade gathers light even at grazing angles. Use its
        // broad normal so small ridges do not break up the glow.
        float wrap = smoothstep(-0.38, 0.78, dot(-face, light));
        float scatter = max(0.0, dot(-v, light));
        float backlight = direct * wrap * (0.76 + 0.82 * scatter * scatter);
        vec3 filtered = vec3(0.39 * c.g + 0.26 * c.r, 0.47 * c.g, 0.08 * c.b);
        result += filtered * transmission * backlight;
    }
    if(!inside && shell){
        float bounce=(1.-smoothstep(.05,.85,direct))*(.64+.36*abs(n.x));
        result+=c*bounce*vec3(.24,.166,.093);
    }
    if (inside) {
        // Soft key through the open face with warm bounce from the floor
        // and a cool rim along the upper edge of the fungus comb.
        float vault = 1.0 - smoothstep(2.7, 4.4, P.y);
        float floorLight = smoothstep(-0.82, 0.14, P.y);
        float reach = 0.12 + 0.88 * smoothstep(-4.1, -0.2, P.z);
        float lamp = (0.19 + 0.81 * vault * floorLight) * reach;
        float fill = 0.32 + 0.68 * max(dot(n, vec3(0.4, 0.32, 0.84)), 0.0);
        float edge = max(dot(n, vec3(0.69, 0.42, -0.59)), 0.0);
        direct = lamp * (0.21 + 0.88 * sh);
        result = c * (vec3(0.024, 0.009, 0.004) + lamp * fill * vec3(0.65, 0.48, 0.33)
            + vec3(1.12, 0.83, 0.61) * direct * diffuseLight
            + vec3(0.25, 0.32, 0.31) * edge * lamp);
    }
    float ndh=max(dot(n,h),0.);
    float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
    // Thin red tissue transmits warm light behind the curled edges.
    if(kind==-2&&uv.y>5.5&&uv.y<7.5)
        result+=c*vec3(.50,.37,.14)*(.85+.55*rim+.38*max(0.,dot(-n,light)));
    vec3 gloss=vec3(23.,.065,.033);
    if (kind == -116) {
        // A canopy gap reflects above a warm, magnified patch of sepal.
        // Light gathers on the lower lip opposite the sky.
        vec3 env = reflect(-v, n);
        float sky = smoothstep(0.33, 0.78, env.y - 0.31 * env.x - 0.58 * abs(env.x + 0.22));
        float spark = pow(max(0.0, dot(n, normalize(v + vec3(-0.54, 0.72, -0.33)))), 74.0);
        float lens = smoothstep(0.18, 0.94, uv.x);
        float lip = smoothstep(0.34, 0.97, -env.y + 0.26 * env.x) * smoothstep(0.12, 0.55, uv.x);
        result = mix(vec3(0.059, 0.082, 0.037), vec3(0.71, 0.59, 0.42), lens);
        result += vec3(0.77, 0.91, 1.0) * (sky * 0.48 + 2.1 * spark);
        result += vec3(0.88, 0.78, 0.47) * lip;
        gloss = vec3(128.0, 1.4, 0.16);
    } else if (kind == -115) {
        // Pale sepals transmit warm light. Three crimson veins converge
        // inside each hood before it narrows into a golden tongue.
        float u = uv.x;
        float rib = fract(uv.y);
        bool hood = uv.y > 1.5 && uv.y < 3.5;
        vec2 tissue = noise2(rest.xy * 254.0);
        float soft = max(0.0, dot(n, normalize(v + vec3(0.43, 0.72, -0.36))));
        float through = 0.24 * max(0.0, -dot(n, light));
        result += c * vec3(0.57, 0.49, 0.38) * (0.68 + through + 0.28 * canopy);
        if (uv.y < 3.5) {
            float filament = abs(rib - 0.5);
            float vein = 1.0 - smoothstep(0.018, 0.068, filament);
            float parallel = 1.0 - smoothstep(0.012, 0.052, abs(filament - 0.25 + 0.06*u));
            float line = smoothstep(0.015, 0.09, u) * (1.0 - smoothstep(0.28, 0.5, u));
            if (hood) {
                result *= mix(vec3(1.0), vec3(0.46, 0.046, 0.13), max(vein, parallel) * line);
            } else {
                result *= mix(vec3(1.0), vec3(1.05, 0.58, 0.62), vein * (1.0 - u));
            }
            result += vec3(0.23, 0.19, 0.13) * pow(soft, 14.0);
        }
        float wash = smoothstep(-0.38, 0.35, dot(n, vec3(-0.29, 0.63, -0.53)));
        result *= (0.64 + 0.45 * wash) * (1.0 + 0.095 * tissue.x + 0.04 * tissue.y);
        if (uv.y < 1.5) {
            vec2 local = (rest.xy - vec2(-2.078, 2.655)) * vec2(25.0, 59.0);
            result *= 1.0 - 0.56 * rest.z * exp(-dot(local, local));
            vec2 pin = vec2(1.0, 0.8);
            result = mix(result, dewdrop(result, face, v, h, direct,
                rest.xy * pin, restDx.xy * pin, restDy.xy * pin, dx, dy, 32.0), 0.68);
        }
        gloss = vec3(78.0, 0.14, 0.043);
    } else if (kind == -117) {
        // A reflected opening on the eye catches as the head dips.
        float glint = max(0.0, dot(n, normalize(v + vec3(-0.52, 0.74, -0.46))));
        result += c * vec3(0.5, 0.32, 0.19);
        result += vec3(0.22, 0.19, 0.13) * pow(glint, 25.0);
        if (uv.y == 1.0) {
            result += vec3(0.7, 0.9, 1.0) * pow(glint, 66.0);
        }
        gloss = vec3(115.0, 0.62, 0.039);
    } else if (kind == -112) {
        // The dorsal scales change hue as the wings turn. Subdivide
        // each pigmented fan along its baked veins, fading below pixel size.
        float fore = step(0.47, uv.y);
        float fan = (uv.y - 0.5 * fore) * mix(20.45455, 20.0, fore);
        float radius = uv.x;
        float span = abs(du.x) + abs(dv.x);
        float arc = 20.0 * (abs(du.y) + abs(dv.y));
        float rib = abs(fract(fan + 0.5) - 0.5);
        float channel = 1.0 - smoothstep(0.006, 0.056 + arc, rib);
        float vein = channel * (1.0 - smoothstep(0.075, 0.39, arc)) * (1.0 - smoothstep(0.76, 0.92, radius));
        float teeth = sin(390.0 * radius - 6.0 * rib) * (1.0 - smoothstep(0.002, 0.009, span));
        vec2 dust = noise2(rest.xz * vec2(186.0, 320.0)) * (1.0 - smoothstep(0.002, 0.012, grainScale));
        float sheen = clamp(dot(n,v),0.0,1.0);
        if (dot(N,v) > 0.0) {
            float scales = smoothstep(0.05, 0.44, c.b - c.r);
            vec3 skyBlue = vec3(0.014, 0.68, 0.97);
            vec3 indigo = vec3(0.095, 0.016, 0.43);
            vec3 flash = mix(indigo, skyBlue, smoothstep(0.25,0.91,sheen - 0.13 * rib + 0.09 * dust.x));
            result = c * (0.54 + 0.52 * direct + 0.35 * sheen) + scales * (0.31 * flash + 0.075 * c);
            result += vec3(0.016,0.014,0.01) * (1.0 - scales);
        } else {
            // Bark-coloured underside with concentric ocelli between veins.
            float row = fan * 0.5 + 0.25 * fore;
            float d = length(vec2((radius - 0.71 + 0.033 * sin(2.5 * fan)) * 8.5, fract(row) - 0.5));
            float ring = 1.0 - smoothstep(0.028,0.061 + span * 4.0,abs(d - 0.29));
            float pupil = 1.0 - smoothstep(0.074,0.107 + span * 3.0,d);
            float line = abs(sin(13.0 * radius + 0.23 * cos(3.0 * fan) + 0.31 * dust.x));
            vec3 umber = mix(vec3(0.28,0.094,0.033),vec3(0.078,0.022,0.013),smoothstep(0.45,0.68,radius));
            result = umber * (0.65 + line) + vec3(0.68,0.38,0.11) * ring + vec3(0.94,0.75,0.45) * pupil;
            result *= 0.65 + 0.6 * direct;
        }
        result *= (1.0 - 0.66 * vein + 0.11 * teeth + 0.31 * dust.y) * (0.52 + 0.48 * smoothstep(0.01,0.36,radius));
        gloss = vec3(41.0, 0.074, 0.027);
    } else if (kind == -113 || kind == -114) {
        // Bright windows in a canopy reflected in curved, polished cuticle.
        float incidence = clamp(dot(n, v), 0.0, 1.0);
        vec3 reflection = reflect(-v,n);
        float window = smoothstep(0.25,0.86,reflection.y) * smoothstep(-0.23,0.11,reflection.x);
        float strip = exp(-18.0 * abs(dot(reflection,vec3(0.32,0.61,0.52)) - 0.39));
        float catchlight = pow(max(0.0,dot(n,normalize(v + vec3(-0.36,1.0,-0.46)))),93.0);
        float eye = step(2.9, uv.y) * (1.0 - step(3.5, uv.y));
        float polish = 1.0;
        if (kind == -113 && uv.y >= 0.0 && uv.y <= 2.0) {
            float edge = (1.0 - incidence) * (1.0 - incidence);
            float metal = smoothstep(0.01,0.34,c.g - c.r);
            vec2 dots = noise2(rest.xz * 153.0 + rest.y * vec2(68.0,92.0));
            vec3 deep = mix(vec3(0.008,0.042,0.13),vec3(0.035,0.39,0.26),incidence);
            result = result * (0.42 + 0.32 * incidence) + (0.11 + 0.32 * metal) * deep;
            result += metal * (vec3(0.09,0.18,0.45)*edge + vec3(0.59,0.38,0.037)*window);
            result *= 0.92 + 0.21 * dots.x;
            if (uv.y <= 1.0) {
                // Paired longitudinal rows of small impressed punctures.
                vec2 q = uv * vec2(8.0, 19.0);
                vec2 pit = fract(q + vec2(0.0, 0.17 * sin(q.x))) - 0.5;
                float resolve = 1.0 - smoothstep(0.05,0.31,length((abs(du) + abs(dv)) * vec2(8.0,19.0)));
                float depthPit = (1.0 - smoothstep(0.085,0.25,length(pit))) * resolve;
                float furrow = exp(-14.0 * abs(pit.x)) * resolve;
                polish = 1.0 - 0.77 * depthPit - 0.24 * furrow;
                result *= polish * (0.53 + 0.46 * smoothstep(0.0,0.10,uv.x));
                result += vec3(0.066,0.16,0.083) * depthPit * max(0.0, -pit.y * 8.0);
            }
        }
        result += vec3(0.63,0.86,0.92) * (0.063 * window + 0.096 * strip + (0.56 + eye) * catchlight) * polish;
        gloss = vec3(79.0 + 42.0 * eye, 0.38 * polish, 0.061);
    } else if (inside && kind <= -101) {
        gloss = vec3(58.0 + 53.0 * wet, 0.009 + 0.14 * wet, 0.011 * wet);
        if (kind == -102) {
            float glint = smoothstep(2.0, 3.0, uv.y);
            gloss = vec3(88.0, 0.022 + glint * 0.61, 0.008);
            result += c * vec3(0.14, 0.16, 0.14) * (rim + 0.3);
        } else if (kind == -103) {
            result += c * vec3(0.39, 0.45, 0.05);
        } else if (kind == -104) {
            gloss = vec3(76.0, 0.19, 0.022);
            result += c * vec3(0.31, 0.22, 0.16) * (0.6 + rim);
        } else if (kind == -105 && uv.y > 1.5) {
            // Individual pale fibers pick up light along their free ends.
            result += c * (0.12 + uv.x * (0.36 + 0.44 * rim));
        } else if (kind == -106) {
            result += c * vec3(0.24, 0.16, 0.05) * (0.6 + rim);
        } else if (kind == -109) {
            gloss = vec3(70.0 + wet * 18.0, 0.028 + 0.12 * wet, 0.011);
            result += c * vec3(0.17, 0.13, 0.07) * (0.6 + rim);
        } else if (kind == -110) {
            gloss = vec3(78.0, 0.11, 0.027);
            result += c * vec3(0.44, 0.62, 0.12) * (0.81 + 0.5 * rim);
        } else if (kind == -108) {
            gloss = vec3(92.0, 0.105, 0.016);
            result += c * vec3(0.21, 0.17, 0.08) * (0.61 + rim);
        } else if (kind == -107) {
            gloss = vec3(68.0, 0.086, 0.016);
            result += c * vec3(0.36, 0.51, 0.07) * (0.82 + 0.42 * rim);
        }
    } else if(water){
        gloss=vec3(280.,2.4,.012);
        result+=mirror;
    }else if(bark){
        gloss = vec3(98.0 + 90.0 * wet, 0.009 + 0.14 * wet, 0.004 + 0.012 * wet);
        float reflected = max(0.0, dot(n, normalize(v + vec3(0.15, 1.0, 0.66))));
        result += vec3(0.039, 0.052, 0.065) * wet * pow(reflected, 68.0) * (0.4 + 0.6 * direct);
    }else if(bract){
        result+=c*vec3(.57,.43,.22)*(.56+.55*uv.x+.35*rim);
        gloss=vec3(48.,.23*wet,.036);
    }else if(foliage){
        // Thin tissue catches backlight between veins. Wet ridges carry a
        // sharper reflection of the clearing than the rest of the blade.
        float through = max(0.0, dot(-face, light));
        float radiance = (0.17 + direct * (0.21 + 0.94 * through)) * transmission;
        result += c * vec3(1.41, 1.12, 0.49) * radiance;
        gloss = vec3(72.0 + 104.0 * wet, 0.063 + 0.26 * wet, 0.041 + 0.061 * wet);
        float gleam = max(0.0, dot(n, normalize(v + vec3(0.23, 1.0, 0.3))));
        result += vec3(0.094, 0.124, 0.14) * wet * pow(gleam, 21.0);
    }else if(kind==-2){
        gloss=vec3(56.+64.*wet,.024+.089*wet,.015+.058*greens);
        result+=c*vec3(.11,.23,.03)*greens;
        if (uv.y > 10.5 && uv.y < 12.5) {
            float fill = 0.65 + 0.35 * max(0.0, dot(n, vec3(0.6, 0.76, 0.24)));
            result += c * vec3(0.38, 0.29, 0.12) * fill;
        }
        result+=vec3(.021,.025,.029)*wet*pow(max(0.,dot(n,normalize(v+vec3(.23,1.,.3)))),20.);
    }else if(kind==-6||kind==-118){
        // The costa and two branching veins thicken the amber membrane.
        float u=uv.x,w=uv.y;
        float fine=min(min(w,1.-w),abs(w-.71+.16*u));
        fine=min(fine,abs(w-.25-.3*u));
        fine=min(fine,max(abs(w-.85+1.08*u),abs(u-.36)-.12));
        float aa=.5*(length(du)+length(dv));
        float vein=1.-smoothstep(.004,.022+aa,fine);
        float flash=direct*pow(ndh,48.);
        vec3 film=mix(vec3(.67,.76,.81),vec3(.97,.83,.53),rim)+flash*.6;
        pixel=vec4(mix(film,vec3(.26,.15,.072),vein),min(.88,.28+.23*rim+.48*vein+.37*flash));
        return;
    }else if(eye){
        gloss=vec3(155.,1.56,.095);
        float glint=max(0.,dot(n,normalize(v+vec3(.4,.8,-.6))));
        float skyGap=smoothstep(.30,.94,reflect(-v,n).y);
        result+=vec3(.75,.88,.97)*pow(glint,64.)+vec3(.034,.074,.096)*skyGap;
        result+=vec3(.008,.013,.018)*sky;
        result*=1.-.67*facet;
        gloss.yz*=1.-.67*facet;
    }else if(hair){
        // Fine setae scatter the backlight near the free end. The
        // embedded root stays dark even against a sunlit body plate.
        float tip=clamp(uv.x,0.,1.);
        float edge=.27+.73*max(rim,max(0.,-dot(v,light)));
        gloss=vec3(32.,.19*tip,.095*tip);
        result=result*(.41+.68*tip)+vec3(.99,.61,.27)*tip*edge*(.55+1.35*direct);
    }else if(shell){
        float polish=clamp(1.-.52*uv.x-.49*grain,.12,1.);
        gloss=vec3(105.+155.*polish,.065+.29*polish*polish,.022);
        vec3 reflected=reflect(-v,n);
        float canopyLight=smoothstep(.12,.86,reflected.y);
        float opening=smoothstep(.46,.72,clouds(reflected.xz*2.8));
        float window=dot(reflected,normalize(vec3(.26,.95,.31)));
        float glint=smoothstep(.98,.999,window);
        result+=vec3(.028,.038,.044)*canopyLight*polish*(.14+.42*opening+1.4*glint)*(.5+.5*direct);
        result+=vec3(.18,.06,.012)*rim*(.38+direct);
        result+=c*vec3(.35,.096,.022)*max(0.,-n.y);
        if(inside){
            // Reflection of the cutaway opening on plates under the roof.
            float recess=smoothstep(.88,2.12,-P.z);
            float facing=max(0.,dot(n,vec3(-.40,.34,.85)));
            float strip=smoothstep(.78,.99,dot(reflected,vec3(-.55,.64,.53)));
            result+=recess*(c*facing*vec3(.53,.36,.24)
                +vec3(.21,.23,.25)*strip*polish+vec3(.10,.073,.046)*rim);
        }
    }else if(leaf){
        gloss=vec3(48.+62.*wet,.092+.19*wet,.046+.065*wet);
        float gap=max(0.,dot(n,normalize(v+vec3(.28,.85,-.33))));
        result+=vec3(.11,.14,.15)*wet*pow(gap,28.)*(.34+canopy);
        result+=c*vec3(.19,.29,.12);
        if (kind == 27) {
            // Keep carriers readable in shade without flattening sunlit folds.
            float fill = inside ? 1.0 : 0.78 + 0.22 * direct;
            result += c * vec3(0.46, 0.61, 0.14) * fill;
        }
    }
    result+=direct*pow(ndh,gloss.x)*gloss.y*vec3(1.,.9,.75);
    result+=rim*sky*gloss.z*vec3(.82,1.,.84);
    // More dew remains on the shoulders of the log than on the trail.
    if((bark||leaf||crown||foliage)&&grainScale<.033){
        vec2 coords=rest.xz,ux=restDx.xz,uy=restDy.xz;
        float frequency=3.9;
        if(bark){
            vec2 span=vec2(13.,24.);
            coords=uv*span;ux=du*span;uy=dv*span;
            frequency=4.6;
        }
        float density=1.-smoothstep(.009,.033,grainScale);
        if(foliage){
            coords=rest.xz+vec2(.44,-.68)*rest.y;
            ux=restDx.xz+vec2(.44,-.68)*restDx.y;
            uy=restDy.xz+vec2(.44,-.68)*restDy.y;
            density*=wet;
        }
        if(bark)density*=.25+.56*smoothstep(.68,1.4,abs(P.x));
        result=mix(result,dewdrop(result,face,v,h,direct,coords,ux,uy,dx,dy,frequency),density);
    }
    // Project gaps in the canopy onto two layers of humid air. A small
    // forward-scattering term comes into view as the lens faces the sun.
    vec2 ray=(v.xz+vec2(.52,-.68)*v.y)*depth;
    float gap=sin(dot(canopyUV+.22*ray,vec2(.56,.31)))
             +sin(dot(canopyUV+.46*ray,vec2(-.43,.74))+.42);
    float shaft=smoothstep(.68,1.92,gap)*smoothstep(4.,27.,depth);
    float glow=.032+.13*pow(max(dot(-v,light),0.),3.);
    float haze=smoothstep(4.,46.,depth-.73*camera[3].w)*.71;
    if (!inside) {
        result=mix(result,vec3(.037,.122,.101),haze)+vec3(1.,.86,.49)*shaft*glow;
        float mist=grove*smoothstep(3.,24.,depth-camera[3].w);
        result=mix(result,vec3(.075,.179,.163)+vec3(.22,.21,.112)*shaft,.36*mist);
        // Lift the high crowns into the sun beyond the cool valley.
        // Ground-level silhouettes stay dark as the lens crosses the site.
        float farMist=grove*smoothstep(18.,55.,depth-camera[3].w);
        float skylight=smoothstep(1.,27.,P.y);
        vec3 air=mix(vec3(.11,.25,.208),vec3(.61,.81,.62),skylight);
        result=mix(result,air+vec3(.35,.31,.16)*shaft,farMist*(.44+.33*skylight));
        float canopyRay = smoothstep(0.15,0.93,shaft) * mist * smoothstep(2.0, 9.0, P.y);
        result += vec3(0.095,0.103,0.056) * canopyRay;
    }
    // Soft shoulder, approximate display transform and lens falloff.
    vec2 pos=gl_FragCoord.xy/screen-.5;
    vec3 mapped=result*(1.30+result*.17)/(1.+result);
    float focus=camera[3].w;
    float blur=clamp((abs(depth-focus)/focus-.115)*2.4,0.,1.)*(1.-smoothstep(12.,24.,focus));
    // The middle distance includes the crown as well as the cutting site.
    // Keep the narrow plane of focus on close subjects and inside the nest.
    if(!inside){
        float field = smoothstep(5.8,9.,focus);
        float defocus = abs(depth-focus)/max(depth,focus);
        float landscape = clamp((defocus-.18)*1.94,0.,1.);
        blur=mix(blur,landscape*(1.-smoothstep(12.,24.,focus)),field);
    }
    blur*=1.-.22*grove*smoothstep(7.,12.,focus);
    if (inside) { blur *= 0.24; }
    pixel=vec4(sqrt(max(mapped,vec3(0.)))*(1.-.39*dot(pos,pos)),blur);
}

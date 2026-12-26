#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aN;
layout(location=2) in vec3 aColor;
layout(location=3) in vec2 aUv;
layout(location=4) in float joint;
layout(location=5) in mat4 model;
uniform mat4 camera;
uniform highp sampler2D bones;
uniform bool sun;
out vec3 P,N,tint,rest;
out vec2 uv;
out float depth;
flat out int material;
mat4 pose(int f,int j){
    ivec2 p=ivec2(4*j,f);
    return mat4(texelFetch(bones,p,0),texelFetch(bones,p+ivec2(1,0),0),
        texelFetch(bones,p+ivec2(2,0),0),texelFetch(bones,p+ivec2(3,0),0));
}
float bend(vec2 origin){
    float phase=camera[2].w*.72-dot(origin,vec2(.37,.19));
    return .0031*sin(phase)+.0011*sin(phase*2.7+origin.y);
}
// The shadow program uses the same vertex shader. Keep both fans
// attached to the thorax along a single longitudinal hinge.
vec3 foldWing(vec3 p,float point){
    float side=sign(aPos.x);
    float angle=model[1].w*side;
    vec2 hinge=vec2(.045*side,.15)*point;
    vec2 d=p.xy-hinge;
    return vec3(hinge+d*cos(angle)+vec2(-d.y,d.x)*sin(angle),p.z);
}
// Fold the membrane behind the shoulder after the stroke.
vec3 midgeWing(vec3 p,float point){
    float side=sign(aPos.x);
    vec3 hinge=point*vec3(.075*side,.37,.09);
    vec3 d=p-hinge;
    float beat=side*model[1].w, sweep=side*model[2].w;
    d.xy=d.xy*cos(beat)+vec2(-d.y,d.x)*sin(beat);
    d.xz=d.xz*cos(sweep)+vec2(d.z,-d.x)*sin(sweep);
    return d+hinge;
}
vec3 probeBark(){
    float side=sign(aPos.x);
    if(aUv.y==-3.){
        float t=camera[2].w;
        return aUv.x*vec3(.055*sin(t*4.9+side),.046*sin(t*3.8-1.8*side),0.);
    }
    side=aUv.y==-1.?1.:-1.;
    return aUv.x*vec3(0.,max(0.,side*model[2].w),side*model[1].w);
}
// Quiver at the thin outer edges. No motion at the petiole or
// at the snapped twigs lying alongside the dead leaves.
vec3 flutter(){
    float gust=bend(model[3].xz+.46*aPos.xz);
    if(aUv.y>=14.)return vec3(4.,17.,4.)*gust*aUv.x*aUv.x;
    float edge=abs(2.*aUv.y-1.);
    // Paler, drier blades curl toward the sun. Keep the rib on the soil.
    float curl = smoothstep(.75, 1.27, model[0].w) * edge * edge;
    return vec3(0., 7.*(gust+.0018)*aUv.x*edge + .087*curl, 0.);
}
// Outdoor support from gait.rs. Keep the hip and knee fixed, reach
// along the local travel arc in stance and fan out on the return stroke.
vec3 footLift(int j){
    if(j<10||j>=27||model[1].w<1.||(j-9)%3==0)return vec3(0.);
    int leg=(j-9)/3;
    int pair=leg/2;
    float fade=1.-smoothstep(.021,.245,aPos.y);
    float heel=clamp(1.+aUv.y,0.,1.);
    vec2 words=vec2(model[1].w,model[2].w);
    if(model[0].w==.73){
        int q=(int(words[leg%2])>>(8*pair))&255;
        float dy=(float(q)-128.)/1024.;
        return normalize(model[1].xyz)*(dy-.4*min(dy,0.)*heel)*fade;
    }
    uvec2 codes=floatBitsToUint(words)-uvec2(floatBitsToUint(1.));
    float q=float((codes[leg%2]>>uint(7*pair))&127u)-64.;
    float low=clamp(q,-32.,32.);
    float dy=(low+3.2*(q-low))/1024.;
    dy+=heel*(.006+.021*abs(model[0].y)+.59*max(-dy,0.));
    uvec2 reach=codes>>uvec2(21u);
    vec2 drift=(vec2(reach&uvec2(63u))-32.)/256.;
    float yaw=(float((reach.x>>6u)|((reach.y>>6u)<<3u))-32.)/256.;
    float p=fract(model[3].w/24.+.5*float(pair+leg%2));
    float t=max(0.,2.*p-1.);
    float stroke=.25-p+t*t*(3.-2.*t);
    float air=4.*t*(1.-t);
    air*=air;
    vec2 delta=stroke*(drift+yaw*vec2(aPos.z,-aPos.x))+air*vec2(.057,.049)*aPos.xz;
    float lift=(model[3].w>=24.?-.006:.011)*air;
    return (mat3(model)*vec3(delta.x,lift,delta.y)+vec3(0.,dy,0.))*fade;
}
// The queen rests on six planted feet. Her antennae pivot in head space,
// then move with the neck. Normals rotate about the origin (point = 0).
vec3 queenPose(vec3 p,float point){
    if(joint==-120.)return p;
    float t=camera[2].w+model[3].w;
    bool gaster=joint==-121.;
    if(joint<=-123.){
        float side=joint==-123.?-1.:1.;
        vec3 socket=vec3(side*.113,.54,1.042)*point;
        vec3 arm=p-socket;
        float yaw=.115*sin(2.7*t+side)+.054*sin(5.1*t+2.*side);
        float lift=.075*cos(3.4*t-side);
        arm.xz=arm.xz*cos(yaw)+vec2(arm.z,-arm.x)*sin(yaw);
        arm.yz=arm.yz*cos(lift)+vec2(-arm.z,arm.y)*sin(lift);
        p=socket+arm;
    }
    vec2 hinge=(gaster?vec2(.54,-.25):vec2(.46,.64))*point;
    float pitch=gaster?.022*sin(1.56*t):.046*sin(1.7*t)+.019*cos(3.9*t);
    vec2 d=p.yz-hinge;
    return vec3(p.x,hinge+d*cos(pitch)+vec2(-d.y,d.x)*sin(pitch));
}
// Match excavation in scene.wgsl. At maturity the baked meshes are
// unchanged. Apply the inverse transpose of each deformation to normals.
void excavation(inout vec3 p,inout vec3 n){
    float left=model[1].w;
    if(joint==-102.){
        // Compress the shoulders, crown and rear lobe toward the core.
        // The front center remains within reach of the gardener's jaws.
        vec3 d=max(vec3(abs(p.x)-.18,p.y-.08,-p.z),vec3(0.));
        vec3 k=d/(d+.08);
        vec3 shrink=left*vec3(.57,.58,.52);
        p-=vec3(sign(p.x),1.,-1.)*shrink*d*k;
        n/=1.-shrink*k*(2.-k);
    }else if(p.x>2.65){
        // A rounded, slightly tilted bank. Preserve the graded footing
        // in the center and feather it into the lip under the gallery.
        vec2 d=p.xy-vec2(3.53,.67);
        vec2 radius=vec2(.84,.63);
        vec2 q=(d+.078*vec2(d.y,-d.x))/radius;
        float t=clamp((dot(q*q,q*q)-.31)/.69,0.,1.);
        float depth=.96*max(0.,model[2].w);
        vec2 g=q*q*q/radius;
        n.xy+=24.*depth*n.z*t*(1.-t)*(g+.078*vec2(-g.y,g.x))/.69;
        p.z+=depth*(1.-t*t*(3.-2.*t));
    }else{
        // Lower the vault between the tunnels. Pin the work floor, its
        // rear edge at z=-1.752, both gallery mouths and their ramps.
        float x=p.x-.16;
        float t=clamp((abs(x)-.49)/2.,0.,1.);
        float w=1.-t*t*(3.-2.*t);
        float arch=w*(.84+.12*x*x);
        float slope=w*.24*x-3.*sign(x)*t*(1.-t)*(.84+.12*x*x);
        vec2 extent=vec2(clamp(p.y-.45,0.,4.),min(0.,p.z+1.752));
        vec2 rate=left*vec2(.56,.58);
        vec2 shrink=rate*arch;
        n.yz/=1.-shrink*vec2(step(.45,p.y)*(1.-step(4.45,p.y)),step(1.752,-p.z));
        n.x+=slope*dot(n.yz,rate*extent);
        p.yz-=shrink*extent;
    }
}
// Crop rectangles in the original 1280 x 640 atlas. Recover the blade
// coordinates for dew even though each load has a tightly cropped texture.
vec3 cargoRest(vec2 st){
    int slot=int(round(aColor.x));
    vec4 crop=slot==0?vec4(288,455,227,136):slot==1?vec4(376,42,194,167):
        slot==2?vec4(657,390,208,190):vec4(760,66,201,144);
    vec2 tc=(crop.xy+crop.zw*st)/vec2(1280,640);
    return vec3(.15*sin(5.6*tc.x)+.12*tc.x+5.*(tc.y-.5),0.,8.5*tc.x);
}
// A row runs from seam to rim. The nth crescent occupies [(n-1)/10,n/10].
// Keep both tips fixed, opening to the curled load as it turns upright.
vec4 peel(){
    if(model[3].w>=0.||model[2].w<1.)return vec4(0.);
    vec3 code=round(aColor/vec3(1.,4.,2.));
    vec3 span=aColor-code*vec3(1.,4.,2.);
    float part=(.1*(model[2].w-1.)-.9*code.y/7.)*(1.-model[1].w);
    return part*vec4(span,code.z/256.);
}
// XYZ is the attached sheet and W its exposed, drying cuticle.
vec4 blade(){
    vec4 growth=vec4(model[0].w,model[1].w,model[2].w,model[3].w);
    if(growth.x>=0.){
        if(joint==-8.)return vec4(aPos,0.);
        return vec4(mix(aColor,aPos,growth[-int(joint)-9]),0.);
    }
    vec4 rows=-growth-1.;
    vec4 count=floor(rows/256.);
    if(joint!=-8.){
        float ratio=count[-int(joint)-9]*.1;
        float edge=smoothstep(.45,.86,abs(aPos.x-aColor.x));
        return vec4(mix(aColor,aPos,ratio),edge*(1.-ratio));
    }
    if(aColor.z<0.)return vec4(aPos,0.);
    // Match both seams exactly through the lift. Outside them, scallops
    // advance toward the spine. Retain a narrow spent midrib at the end.
    bool left=aPos.x<aColor.x;
    float t=left?smoothstep(.439,.60,aUv.x):smoothstep(.396,.52,aUv.x);
    vec2 sides=mix(count.xy,count.zw,t);
    vec4 held=(rows-count*256.)/255.;
    vec2 supports=mix(held.xy,held.zw,t);
    float support=left?supports.y:supports.x;
    float loss=1.-(left?sides.y:sides.x)*.1;
    float nick=max(0.,sin(83.*aUv.x+(left?2.:0.))-.46);
    float width=mix(.019+.15*nick*nick,1.-loss*aColor.z,support);
    float scar=1.-width;
    return vec4(mix(aColor.xy,aPos.xy,width),aPos.z,scar);
}
void main(){
    material=int(joint);
    rest=aPos;
    if(material==-115)rest.z=model[1].w;
    // Unit clods are drawn at jaw scale. Match their soil grain to the bank.
    if(joint==-108.)rest*=.086;
    vec3 position=aPos, normal=aN;
    // Pull a band of the lower edge between the cutting surfaces.
    float contact=0.,scar=0.,crop=0.,crownEdge=0.;
    if(material==27){
        vec4 strip=peel();
        position+=strip.xyz;
        crop=strip.w;
        float grip=model[3].w<0.?model[1].w:1.;
        float fold=grip*(1.-smoothstep(.095,.24,aPos.y));
        position-=vec3(aPos.x,.032,.026)*fold;
        // Indoor scraps shrink about the bite before skeletal animation.
        if(model[0].w<0.)position*=-model[0].w;
        normal=mix(aN,vec3(sign(aN.x),0.,0.),fold);
        contact=grip*(1.-smoothstep(.03,.094,aPos.y));
    }
    if(material>=0&&model[3].w>=0.){
        // A negative cargo phase is the peel from the parent leaf, already
        // posed in world space. Ordinary loads use the animated jaw.
        float time=model[3].w;
        int base=time>=24.?24:0;
        int i=int(floor(time))%24;
        float f=fract(time);
        // A braced worker blends Walk[0] into LoadedWalk[0].
        bool brace=time>=64.;
        int first=brace?0:base+i;
        int last=brace?24:base+(i+1)%24;
        if(brace)f=min(time-64.,1.);
        mat4 skin=pose(first,material)*(1.-f)+pose(last,material)*f;
        if(material==27){
            float s=model[1].w,c=model[2].w;
            mat2 balance=mat2(c,s,-s,c);
            position.xy=balance*position.xy;
            normal.xy=balance*normal.xy;
        }
        if(model[1].w<0.&&(material==3||material==6)){
            float side=material==3?-1.:1.;
            float angle=-side*model[1].w;
            float c=cos(angle),s=sin(angle);
            vec2 hinge=vec2(side*.065,.353);
            mat2 jaw=mat2(c,-s,s,c);
            position.xz=hinge+jaw*(position.xz-hinge);
            normal.xz=jaw*normal.xz;
        }
        position=(skin*vec4(position,1.)).xyz;
        normal=mat3(skin)*normal;
        if(brace&&material>=2&&material<=8){
            // Sweep both links of each antenna clear of the turning blade.
            if(material>=4&&material!=6){
                float side=material<6?-1.:1.;
                // Indoor attendants fold back to neutral before walking.
                float sweepWeight=camera[1].w<0. ? .5*sin(3.14159265*clamp(time-64.,0.,1.)) : 1.-abs(time-65.);
                float angle=side*1.02*sweepWeight;
                float c=cos(angle),s=sin(angle);
                mat2 sweep=mat2(c,-s,s,c);
                vec2 socket=vec2(side*.054-.00326,.348);
                position.xz=socket+sweep*(position.xz-socket);
                normal.xz=sweep*normal.xz;
                // Lift over the foreleg as the antenna swings outward.
                vec2 pivot=vec2(socket.x,.22172);
                float lift=.30*angle;
                mat2 raiseArm=mat2(cos(lift),sin(lift),-sin(lift),cos(lift));
                position.xy=pivot+raiseArm*(position.xy-pivot);
                normal.xy=raiseArm*normal.xy;
            }
            // Pitch the head, including jaws and both antennae, at the neck.
            float c=cos(model[2].w),s=sin(model[2].w);
            vec2 neck=vec2(.202,.149);
            mat2 pitch=mat2(c,s,-s,c);
            position.yz=neck+pitch*(position.yz-neck);
            normal.yz=pitch*normal.yz;
        }
    }else if(joint==-101.&&model[3].w==41.){
        // Push back only the refuse wall. The roof and arch stay fixed.
        if(position.z < -1.72){
            float width=1.-smoothstep(.79,.99,abs(position.x+.965));
            float height=1.-smoothstep(1.06,1.54,position.y);
            position.z-=1.28*model[1].w*width*height;
            rest.z=position.z;
        }
    }else if(joint==-101.&&aUv.x<0.){
        // Negative U is the distance from this part of the vault to the sealed face.
        position.z-=aUv.x*model[3].w;
    }else if(joint==-109.&&model[1].w==1.&&aPos.x>.74){
        // Trim the pantry's apron beside the garden passage. Preserve
        // the shelf under the leaves and transform the sloping normals.
        position.x=.74+.235*(aPos.x-.74);
        normal.x/=.235;
    }else if(joint==-101.&&((aUv.x==3.&&(model[0].w==-1.||model[0].w==-3.))||
                             (aUv.x==4.&&model[0].w<=-2.))){
        // Independent openings for the annex (left) and waste chamber (right).
        position.z-=1.79;
    }else if(joint==-101.&&aUv.x==2.&&model[2].w<0.){
        position.z-=.31-1.55*model[2].w;
    }else if(joint==-101.&&aUv.x==1.&&model[3].w>0.){
        // Clear the five rows behind the storage alcove without moving
        // the arch above it, the tunnel floor or either delivery lane.
        position.z-=.28+1.42*model[3].w;
    }else if((joint==-101.||joint==-102.)&&(model[1].w>0.||model[2].w>0.)){
        excavation(position,normal);
    }else if(joint<=-120.){
        position=queenPose(position,1.);
        normal=queenPose(normal,0.);
        // Give the larger plates wider furrows, visible at chamber distance.
        rest=aPos*.62;
        material=joint==-121.?1:0;
    }else if(joint<=-13.&&joint>-100.){
        // Tree leaves retract to their own petioles in staggered order.
        vec3 base=vec3(aUv.x,-joint-13.,aUv.y);
        int tree=base.z<22.?1:(base.z<32.?2:3);
        float threshold=fract(dot(base,vec3(13.41,17.7,4.8)));
        float stock=base.z>50.?model[1].w:model[tree].w;
        if(stock<0.)stock=floor(-stock/256.)*.001;
        bool farTree=base.z>50.;
        bool limited=(farTree?model[1].w:model[2].w)>=2.;
        float fullness=.12+.88*smoothstep(threshold-.31,threshold+.05,stock);
        if(limited){
            if(farTree||tree==2)stock-=2.;
            float slots=farTree?8.:(tree==1?20.:(tree==2?35.:11.));
            float rank=floor(aColor.r*.5);
            fullness=smoothstep(max(0.,rank-1.),min(slots,rank+2.),slots*stock);
            crownEdge=floor(aColor.b*.5)*(1.-fullness);
        }
        position=mix(base,position,fullness);
        vec2 root=tree==1?vec2(-5.7,18.53):(tree==2?vec2(2.8,27.7):vec2(19.1,37.75));
        if(base.z>50.)root=vec2(12.4,55.7);
        vec2 slope=vec2(6.,2.5)*bend(mix(root,position.xz,.18));
        position.xz+=slope*max(position.y-.8,0.);
        normal.y-=dot(slope,normal.xz);
        material=-2;
    }else if(joint<=-8.&&joint>-13.){
        vec4 sheet=blade();
        position=sheet.xyz;
        scar=sheet.w;
        if(model[0].w<0.){
            rest=position;
            crop=(position.x-aPos.x)*(128./549.);
        }
        material=-1;
    }else if(material==-116){
        if(model[3].w==13.)position=vec3(0.);
        material=-2;
    }else if(material==-118){
        position=midgeWing(position,1.);
        normal=midgeWing(normal,0.);
    }else if(material==-117&&aUv.y>0.){
        position.y-=aUv.x*model[3].w;
    }else if(material==-112){
        position=foldWing(position,1.);
        normal=foldWing(normal,0.);
    }else if(material==-113&&aUv.y<0.){
        position+=probeBark();
    }else if(material==-2&&((aUv.y>=14.&&aUv.y<=15.)||
             (model[3].w==42.&&aUv.y>0.&&aUv.y<1.))){
        position+=flutter();
    }else if(material==-6){
        float angle=model[1].w*sign(aPos.x);
        vec2 hinge=vec2(.035*sign(aPos.x),.242);
        vec2 d=position.xy-hinge;
        position.xy=hinge+d*cos(angle)+vec2(-d.y,d.x)*sin(angle);
        normal=vec3(-sin(angle),cos(angle),0.);
    }else if(material==-1){
        float slope=bend(model[3].xz)*position.z;
        position.y+=slope*position.z;
        normal.z-=2.*slope*normal.y;
    }else if(material==-2&&(aUv.y<0.||(aUv.y>5.5&&aUv.y<8.5&&aPos.y>.8&&model[3].w!=43.))){
        // Share the root's gust with a slight delay across the crown.
        vec2 origin=mix(aUv.y>5.5?vec2(12.4,55.7):vec2(aUv.x,-aUv.y),aPos.xz,.18);
        vec2 slope=vec2(6.,2.5)*bend(origin);
        position.xz+=slope*(aPos.y-.8);
        normal.y-=dot(slope,normal.xz);
    }
    P=mat3(model)*position+model[3].xyz;
    P+=footLift(material);
    // The flattened blade and lifting insert use nonuniform scales.
    // Transform their normals by the cofactor matrix through the peel.
    if(joint==-109.||(joint<=-8.&&joint>-13.)||(material==27&&model[3].w<0.)){
        vec3 x=model[0].xyz,y=model[1].xyz,z=model[2].xyz;
        N=normalize(mat3(cross(y,z),cross(z,x),cross(x,y))*normal);
    }else N=normalize(mat3(model)*normal);
    tint=joint<=-8.&&joint>-13.?vec3(1.):aColor*model[0].w;
    // Instance tone runs from dark humus through copper to straw.
    // Limit the shift to the leaf, leaving the twig and grains alone.
    if (joint == -2. && model[3].w == 42. && aUv.y > 0. && aUv.y < 1.) {
        float dry = smoothstep(.73, 1.27, model[0].w);
        vec3 pigment = mix(vec3(.74,.85,.86), vec3(2.42,1.19,.57), smoothstep(.55,.96,model[0].w));
        tint *= mix(pigment, vec3(2.96,4.35,1.36), dry*dry);
    }
    if(joint==-101.&&model[0].w<0.)tint=aColor;
    if(joint==-109.&&model[0].w<0.)
        tint=aColor*mix(.015,1.,smoothstep(-.83,-.05,aPos.z));
    if(scar>0.)tint=mix(tint,vec3(2.08,.66,.31),scar);
    if(material==27){rest=cargoRest(aUv+vec2(0.,crop));tint=vec3((model[0].w<0.?1.:model[0].w)*(1.-.62*contact));}
    uv=aUv+vec2(0.,crop);
    if(joint==-109.&&model[3].w==41.)uv=vec2(41.,length(model[2].xyz));
    if(joint==-101.&&aUv.x<0.)uv.y=1.-model[3].w;
    if(joint==-2.&&aUv.y==9.)uv.y+=.32*model[3].w;
    // Bare bark carries signed offsets from both lanes in place of color.
    if(material==-5)tint=vec3(aColor.xy,model[1].w);
    if((material==-2||material==-3)&&model[0].w<0.){
        tint=aColor;
        // Bank and glade soil have separate masks. Pack two bytes per
        // varying to preserve all four trail intensities on both passes.
        if(joint==-2.&&aUv.y==4.&&(model[0].w< -1.||model[1].w<0.)){
            uint routes=uint(-model[0].w-1.);
            uint farWear=uint(max(0.,-model[1].w))&255u;
            uv=vec2(float(routes&65535u),64.+float((routes>>16u)+(farWear<<8u)));
        }else if(joint==-2.&&aUv.y==5.&&model[2].w>0.){
            uv=vec2(-1.,64.+round(model[2].w*255.));
        }
    }
    if(joint<=-13.&&joint>-100.){
        // Generated crowns can select their own cuticle after decoding the petiole.
        if(model[2].w==2. && (model[3].w==12.||model[3].w==13.)){
            // Distance from petiole and the margin bit in the cacao band.
            uv=vec2(length(aPos.xz-aUv),11.75+.49*floor(aColor.b*.5));
        }
        tint.rb-=2.*floor(aColor.rb*.5);
        tint=mix(tint,vec3(.45,.23,.035),.77*crownEdge);
    }
    // The distant blossoms have decoded to bark. Reuse their tag for
    // the close flower's curved droplets, separate from the glade dew.
    if(joint==-2.&&model[3].w==43.&&aUv.y==8.)material=-116;
    vec3 q=P-camera[0].xyz;
    depth=dot(q,camera[3].xyz);
    vec2 xy=vec2(dot(q,camera[1].xyz)/abs(camera[1].w),dot(q,camera[2].xyz));
    vec2 center=camera[0].xz+camera[3].xz*camera[3].w;
    gl_Position=sun?vec4((P.xz+P.y*vec2(.52,-.68)-floor(center*51.2+.5)/51.2)/20.,-P.y/16.,1.):
        vec4(xy*camera[0].w,depth*1.0012-.12007,depth);
}

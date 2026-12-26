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
// Six leg chains start at joint 9, in femur/tibia/tarsus order.
// Adapt the lower links to the ground, keeping each foot's baked lift.
float footLift(int j){
    if(j<10||j>=27||model[1].w<1.||(j-9)%3==0)return 0.;
    int leg=(j-9)/3;
    int packedHeights=int(leg%2==0?model[1].w:model[2].w);
    int q=(packedHeights>>(8*(leg/2)))&255;
    // When reaching downhill the ankle drops less than the claws.
    // The baked V coordinate runs from 0 at the ankle to -1 at the tips.
    float dy=(float(q)-128.)/1024.;
    dy-=min(dy,0.)*.4*min(1.,1.+aUv.y);
    return dy*(1.-smoothstep(.021,.245,aPos.y));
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
        float depth=.96*model[2].w;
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
void main(){
    material=int(joint);
    rest=aPos;
    // Unit clods are drawn at jaw scale. Match their soil grain to the bank.
    if(joint==-108.)rest*=.086;
    vec3 position=aPos, normal=aN;
    // Pull a band of the lower edge between the cutting surfaces.
    float contact=0.;
    if(material==27){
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
    }else if(joint==-101.&&aUv.x<0.){
        // Negative U is the distance from this part of the vault to the sealed face.
        position.z-=aUv.x*model[3].w;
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
        float fullness=.12+.88*smoothstep(threshold-.31,threshold+.05,stock);
        position=mix(base,position,fullness);
        vec2 root=tree==1?vec2(-5.7,18.53):(tree==2?vec2(2.8,27.7):vec2(19.1,37.75));
        if(base.z>50.)root=vec2(12.4,55.7);
        vec2 slope=vec2(6.,2.5)*bend(mix(root,position.xz,.18));
        position.xz+=slope*max(position.y-.8,0.);
        normal.y-=dot(slope,normal.xz);
        material=-2;
    }else if(joint<=-8.&&joint>-13.){
        if(material<-8)position=mix(aColor,position,model[-material-9].w);
        material=-1;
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
    }else if(material==-2&&(aUv.y<0.||(aUv.y>5.5&&aUv.y<8.5&&aPos.y>.8))){
        // Share the root's gust with a slight delay across the crown.
        vec2 origin=mix(aUv.y>5.5?vec2(12.4,55.7):vec2(aUv.x,-aUv.y),aPos.xz,.18);
        vec2 slope=vec2(6.,2.5)*bend(origin);
        position.xz+=slope*(aPos.y-.8);
        normal.y-=dot(slope,normal.xz);
    }
    P=mat3(model)*position+model[3].xyz;
    // A minim's packed offsets are measured along the blade normal.
    float dy=footLift(material);
    if(model[0].w==.73)P+=dy*normalize(model[1].xyz);
    else P.y+=dy;
    // The flattened blade and lifting insert use nonuniform scales.
    // Transform their normals by the cofactor matrix through the peel.
    if(joint==-109.||(joint<=-8.&&joint>-13.)||(material==27&&model[3].w<0.)){
        vec3 x=model[0].xyz,y=model[1].xyz,z=model[2].xyz;
        N=normalize(mat3(cross(y,z),cross(z,x),cross(x,y))*normal);
    }else N=normalize(mat3(model)*normal);
    tint=joint<=-8.&&joint>-13.?vec3(1.):aColor*model[0].w;
    // Cargo carries the source leaf position for continuous dew.
    if(material==27){rest=aColor;tint=vec3((model[0].w<0.?1.:model[0].w)*(1.-.62*contact));}
    uv=aUv;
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
    vec3 q=P-camera[0].xyz;
    depth=dot(q,camera[3].xyz);
    vec2 xy=vec2(dot(q,camera[1].xyz)/abs(camera[1].w),dot(q,camera[2].xyz));
    vec2 center=camera[0].xz+camera[3].xz*camera[3].w;
    gl_Position=sun?vec4((P.xz+P.y*vec2(.52,-.68)-floor(center*51.2+.5)/51.2)/20.,-P.y/16.,1.):
        vec4(xy*camera[0].w,depth*1.0012-.12007,depth);
}

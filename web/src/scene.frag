#version 300 es
precision highp float;
uniform sampler2D diffuse;
uniform highp sampler2DShadow shadowMap;
uniform mat4 camera;
uniform vec2 screen;
in vec3 P,N,tint;
in vec2 uv;
in float depth;
flat in int material;
out vec4 pixel;
float shade(vec3 pos,float ndl) {
    vec2 st=(pos.xz+pos.y*vec2(.52,-.68))/40.+.5;
    if(any(greaterThan(abs(st-.5),vec2(.493))))return 1.;
    float z=.5-pos.y/32.-.00045-.001*(1.-ndl);
    vec2 d=vec2(.00032,.00014);
    return .25*(texture(shadowMap,vec3(st+d,z))+texture(shadowMap,vec3(st-d,z))+
                texture(shadowMap,vec3(st+vec2(d.y,-d.x),z))+texture(shadowMap,vec3(st-vec2(d.y,-d.x),z)));
}
float clouds(vec2 p){
    return .5+.17*sin(p.x*.92+p.y*.3)+.15*sin(p.y*1.67+sin(p.x*1.36))+.12*cos(2.45*p.x-1.18*p.y)+.06*sin(p.x*3.71+p.y*2.89);
}
void main(){
    if(material==-4){
        float r=length((uv-.5)*2.);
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
    bool leaf=material==27;
    if(material==-1||leaf){
        vec3 texel=texture(diffuse,uv).rgb;
        c*=texel*texel;
        leaf=leaf||texel.g>texel.r*1.21;
    }
    bool water=material==-3;
    bool shell=material>=0&&!leaf;
    if(water){
        vec2 p=P.xz;
        n=normalize(vec3(.07*sin(2.8*p.x-time+2.*sin(p.y*1.2))+.045*sin(8.*p.x+time*.9+p.y*6.),1.,
            .14*sin(4.2*p.y-time*1.8+sin(p.x*2.))+.06*cos(p.x*7.6+p.y*13.+time*1.4)));
        float reflectance=.075+.5*pow(1.-max(0.,dot(n,v)),4.);
        c=mix(c,vec3(.32,.54,.42)*(.25+clouds(p*1.3+n.xz*3.)),reflectance);
    }
    float diffuseLight=max(0.,dot(n,light));
    float sh=shade(P,diffuseLight);
    float canopy=smoothstep(.19,.68,clouds(P.xz+vec2(.52,-.68)*P.y+.13*vec2(sin(time*.28),cos(time*.25))));
    float direct=sh*(.28+.72*canopy);
    float sky=.35+.65*max(n.y,0.);
    vec3 ambient=mix(vec3(.12,.065,.032),vec3(.32,.39,.38),sky);
    vec3 key=vec3(1.54,1.29,.85);
    float back=leaf?max(0.,dot(-n,light)):0.;
    vec3 result=c*(ambient+direct*(key*diffuseLight+back*vec3(1.58,1.55,.69)));
    float ndh=max(dot(n,h),0.);
    float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
    result+=direct*pow(ndh,water?330.:shell?78.:leaf?46.:23.)*
        (water?3.2:shell?.71:leaf?.14:.065)*vec3(1.,.9,.75);
    result+=rim*sky*(shell?.24:leaf?.10:.033)*vec3(.82,1.,.84);
    if(shell)result+=vec3(.18,.09,.03)*pow(max(dot(n,normalize(vec3(.4,.8,-.6))),0.),12.);
    if(leaf)result+=c*vec3(.22,.33,.07);
    if(material==27)result+=c*vec3(.46,.61,.14);
    float haze=smoothstep(9.,55.,depth)*.56;
    result=mix(result,vec3(.046,.127,.09),haze);
    // Soft shoulder, approximate display transform and lens falloff.
    vec2 pos=gl_FragCoord.xy/screen-.5;
    vec3 mapped=result*(1.30+result*.17)/(1.+result);
    float focus=camera[3].w;
    float blur=clamp((abs(depth-focus)/focus-.115)*2.4,0.,1.)*(1.-smoothstep(12.,24.,focus));
    pixel=vec4(sqrt(max(mapped,vec3(0.)))*(1.-.39*dot(pos,pos)),blur);
}

#version 300 es
precision highp float;
uniform sampler2D diffuse;
uniform sampler2D barkNormal;
uniform highp sampler2DShadow shadowMap;
uniform mat4 camera;
uniform vec2 screen;
in vec3 P,N,tint,rest;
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
    vec2 du=dFdx(uv),dv=dFdy(uv);
    vec3 dx=dFdx(P),dy=dFdy(P),footprint=fwidth(rest);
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
    bool bark=material==-5;
    bool leaf=material==27||material==-1;
    if(bark||leaf){
        vec3 texel=textureGrad(diffuse,uv,du,dv).rgb;
        c*=texel*texel;
    }
    if(material==-2){
        vec2 axis=vec2(.67,-.52);
        vec2 grit=textureGrad(barkNormal,(P.xz+axis*P.y)/52.+.5,
            (dx.xz+axis*dx.y)/52.,(dy.xz+axis*dy.y)/52.).rg-.5;
        c*=clamp(1.+dot(grit,vec2(2.2,1.8)),.54,1.5);
        n=normalize(n+vec3(grit.x,0.,grit.y)*.72);
    }else if(bark){
        vec2 slope=textureGrad(barkNormal,uv,du,dv).rg*2.-1.;
        vec3 tangent=dx*dv.y-dy*du.y,bitangent=dy*du.x-dx*dv.x;
        float scale=sign(du.x*dv.y-du.y*dv.x)*inversesqrt(max(max(dot(tangent,tangent),dot(bitangent,bitangent)),1e-22));
        n=normalize(n+(tangent*slope.x+bitangent*slope.y)*scale*.92);
    }
    bool water=material==-3;
    bool shell=material>=0&&!leaf;
    bool eye=shell&&uv.y>.5&&uv.y<1.5;
    bool hair=shell&&uv.y>1.5;
    if(shell&&!eye&&!hair){
        float detail=uv.x*(1.-smoothstep(.003,.009,footprint.x));
        float phase=rest.x*(398.+60.*sin(14.*rest.z))+1.7*sin(rest.z*44.+rest.x*39.)+rest.y*22.;
        c*=1.-detail*(.095+.13*sin(phase));
    }
    vec3 sunlight=vec3(0.);
    if(water){
        vec2 p=P.xz;
        n=normalize(vec3(.07*sin(2.8*p.x-time+2.*sin(p.y*1.2))+.045*sin(8.*p.x+time*.9+p.y*6.),1.,
            .14*sin(4.2*p.y-time*1.8+sin(p.x*2.))+.06*cos(p.x*7.6+p.y*13.+time*1.4)));
        float reflectance=.075+.5*pow(1.-clamp(dot(n,v),0.,1.),4.);
        vec3 reflection=reflect(-v,n);
        float opening=clouds(p*.58+reflection.xz*4.8+vec2(-.09*time,0.));
        vec3 skyColor=mix(vec3(.075,.18,.10),vec3(.71,.95,1.),smoothstep(.44,.88,opening));
        c=mix(c,skyColor,reflectance);
        float bend=sin(p.x*4.8+n.z*4.-time*1.6)+cos(p.y*7.1+n.x*6.);
        float caustic=1.-smoothstep(0.,.34,abs(bend));
        sunlight=skyColor*smoothstep(.79,.98,opening)*.32+c*caustic*.32;
    }
    float diffuseLight=max(0.,dot(n,light));
    float sh=shade(P,diffuseLight);
    vec2 canopyUV=P.xz+vec2(.52,-.68)*P.y+.13*vec2(sin(time*.28),cos(time*.25));
    float canopy=smoothstep(.19,.68,clouds(canopyUV)+.075*sin(5.9*canopyUV.x+4.5*canopyUV.y+sin(time*.4)));
    float direct=sh*(.23+.81*canopy);
    float sky=.35+.65*max(n.y,0.);
    vec3 ambient=mix(vec3(.12,.065,.032),vec3(.32,.39,.38),sky);
    vec3 key=vec3(1.54,1.29,.85);
    float back=leaf?max(0.,dot(-n,light)):0.;
    vec3 result=c*(ambient+direct*(key*diffuseLight+back*vec3(1.58,1.55,.69)))+direct*sunlight;
    float ndh=max(dot(n,h),0.);
    float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 gloss=vec3(23.,.065,.033);
    if(water){
        gloss=vec3(330.,3.2,.033);
    }else if(eye){
        gloss=vec3(120.,1.7,.10);
        float glint=max(0.,dot(n,normalize(v+vec3(.4,.8,-.6))));
        result+=vec3(.52,.70,.79)*pow(glint,52.);
    }else if(hair){
        gloss=vec3(25.,.11,.08);
        result+=vec3(.28,.13,.038)*(.22+direct);
    }else if(shell){
        gloss=vec3(92.,.46,.15);
        result+=vec3(.13,.055,.018)*pow(max(dot(n,normalize(vec3(.4,.8,-.6))),0.),10.);
        result+=vec3(.19,.065,.018)*rim*(.4+direct);
    }else if(leaf){
        gloss=vec3(46.,.14,.10);
        result+=c*vec3(.22,.33,.07);
        if(material==27)result+=c*vec3(.46,.61,.14);
    }
    result+=direct*pow(ndh,gloss.x)*gloss.y*vec3(1.,.9,.75);
    result+=rim*sky*gloss.z*vec3(.82,1.,.84);
    float haze=smoothstep(9.,55.,depth)*.56;
    result=mix(result,vec3(.046,.127,.09),haze);
    // Soft shoulder, approximate display transform and lens falloff.
    vec2 pos=gl_FragCoord.xy/screen-.5;
    vec3 mapped=result*(1.30+result*.17)/(1.+result);
    float focus=camera[3].w;
    float blur=clamp((abs(depth-focus)/focus-.115)*2.4,0.,1.)*(1.-smoothstep(12.,24.,focus));
    pixel=vec4(sqrt(max(mapped,vec3(0.)))*(1.-.39*dot(pos,pos)),blur);
}

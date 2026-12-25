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
void main(){
    material=int(joint);
    rest=aPos;
    vec3 position=aPos, normal=aN;
    if(material>=0){
        float time=model[3].w;
        int base=time>=24.?24:0;
        int i=int(floor(time))%24;
        float f=fract(time);
        mat4 skin=pose(base+i,material)*(1.-f)+pose(base+(i+1)%24,material)*f;
        if(material==27){
            float s=model[1].w,c=model[2].w;
            mat2 balance=mat2(c,s,-s,c);
            position.xy=balance*position.xy;
            normal.xy=balance*normal.xy;
        }
        position=(skin*vec4(position,1.)).xyz;
        normal=mat3(skin)*normal;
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
    }else if(material==-2&&aUv.y<0.){
        // Share the root's gust with a slight delay across the crown.
        vec2 origin=mix(vec2(aUv.x,-aUv.y),aPos.xz,.18);
        vec2 slope=vec2(6.,2.5)*bend(origin);
        position.xz+=slope*(aPos.y-.8);
        normal.y-=dot(slope,normal.xz);
    }
    P=mat3(model)*position+model[3].xyz;
    N=normalize(mat3(model)*normal);
    tint=aColor*model[0].w;
    uv=aUv;
    vec3 q=P-camera[0].xyz;
    depth=dot(q,camera[3].xyz);
    vec2 xy=vec2(dot(q,camera[1].xyz)/camera[1].w,dot(q,camera[2].xyz));
    vec2 center=camera[0].xz+camera[3].xz*camera[3].w;
    gl_Position=sun?vec4((P.xz+P.y*vec2(.52,-.68)-floor(center*51.2+.5)/51.2)/20.,-P.y/16.,1.):
        vec4(xy*camera[0].w,depth*1.0012-.12007,depth);
}

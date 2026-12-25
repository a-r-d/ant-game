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
    vec2 center=camera[0].xz+camera[3].xz*camera[3].w;
    vec2 st=(pos.xz+pos.y*vec2(.52,-.68)-floor(center*51.2+.5)/51.2)/40.+.5;
    if(any(greaterThan(abs(st-.5),vec2(.493))))return 1.;
    float z=.5-pos.y/32.-.00045-.001*(1.-ndl);
    vec2 d=vec2(.00032,.00014);
    float occlusion=.25*(texture(shadowMap,vec3(st+d,z))+texture(shadowMap,vec3(st-d,z))+
                texture(shadowMap,vec3(st+vec2(d.y,-d.x),z))+texture(shadowMap,vec3(st-vec2(d.y,-d.x),z)));
    vec2 edge=abs(st-.5);
    return mix(occlusion,1.,smoothstep(.40,.493,max(edge.x,edge.y)));
}
float clouds(vec2 p){
    return .5+.17*sin(p.x*.92+p.y*.3)+.15*sin(p.y*1.67+sin(p.x*1.36))+.12*cos(2.45*p.x-1.18*p.y)+.06*sin(p.x*3.71+p.y*2.89);
}
void main(){
    vec2 du=dFdx(uv),dv=dFdy(uv);
    vec3 dx=dFdx(P),dy=dFdy(P),footprint=fwidth(rest);
    if(material==-4){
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
    bool bark=material==-5;
    bool leaf=material==27||material==-1;
    if(bark||leaf){
        vec3 texel=textureGrad(diffuse,uv,du,dv).rgb;
        c*=texel*texel;
    }
    float wet=0.;
    if(material==-2){
        vec2 axis=vec2(.67,-.52);
        vec2 atlas=(P.xz+axis*P.y)/52.+.5;
        vec2 grit=textureGrad(barkNormal,1.-abs(2.*fract(atlas*.5)-1.),
            (dx.xz+axis*dx.y)/52.,(dy.xz+axis*dy.y)/52.).rg-.5;
        c*=clamp(1.+dot(grit,vec2(2.2,1.8)),.54,1.5);
        n=normalize(n+vec3(grit.x,0.,grit.y)*.72);
    }else if(bark){
        // The normal image is baked with a Blender +V normal. glTF's
        // image coordinates point the other way along the branch.
        vec2 slope=textureGrad(barkNormal,uv,du,dv).rg*2.-1.;
        vec3 tangent=dx*dv.y-dy*du.y,bitangent=dy*du.x-dx*dv.x;
        float signUV=sign(du.x*dv.y-du.y*dv.x);
        tangent*=signUV*inversesqrt(max(dot(tangent,tangent),1e-22));
        bitangent*=-signUV*inversesqrt(max(dot(bitangent,bitangent),1e-22));
        // A second scale of bark fibres, mip filtered at grazing angles.
        vec2 grain=uv*vec2(7.,4.)+vec2(.32,.14);
        vec2 tile=2.*fract(.5*grain)-1.;
        vec2 fibre=textureGrad(barkNormal,1.-abs(tile),du*vec2(7.,4.),dv*vec2(7.,4.)).rg*2.-1.;
        fibre*=-sign(tile);
        float exposed=smoothstep(.024,.118,c.r);
        float pores=dot(fibre,vec2(.45,.38));
        wet=exposed*clamp(.53+pores+slope.y*.67,.1,1.);
        c*=clamp(.71+.23*exposed+pores,.52,1.35);
        slope=slope*1.42+fibre*.84;
        n=normalize(n+tangent*slope.x+bitangent*slope.y);
    }
    bool water=material==-3;
    bool shell=(material>=0&&!leaf)||material==-7;
    bool eye=shell&&uv.y>.5&&uv.y<1.5;
    bool hair=shell&&uv.y>1.5;
    float grain=0.;
    if(shell&&!eye&&!hair){
        float closeUp=1.-smoothstep(.003,.010,max(footprint.x,footprint.z*.5));
        if(closeUp>0.){
            float phase=rest.x*(642.+88.*sin(17.*rest.z))+1.9*sin(61.*rest.z+rest.x*73.)+rest.y*66.;
            float wrinkle=sin(dot(rest,vec3(197.,261.,-288.)));
            float furrow=1.-smoothstep(-1.,.08,sin(phase+.48*wrinkle));
            vec3 cell=rest*vec3(639.,737.,804.);
            float pores=sin(cell.x+cell.z+wrinkle)*cos(cell.y-cell.z*.7);
            grain=closeUp*(uv.x*furrow*(.42+.32*wrinkle)+.40*pores);
            c*=1.-.05*closeUp-.19*grain;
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
        n=normalize(vec3(normalXZ.x,1.,normalXZ.y));
        // A ragged mirror of the canopy and the dark underside of the twig.
        vec3 reflection=reflect(-v,n);
        float opening=clouds(p*.52+reflection.xz*4.9);
        float clearSky=smoothstep(.5,.83,opening);
        float reflectedX=p.x+1.37*reflection.x/max(reflection.y,.12);
        float visibleSky=smoothstep(1.33,2.15,abs(reflectedX));
        vec3 skyColor=mix(vec3(.028,.088,.042),vec3(.62,.9,1.),clearSky);
        float fresnel=.05+.69*pow(1.-clamp(dot(n,v),0.,1.),4.);
        mirror=skyColor*fresnel*visibleSky;
        // Break the bright sky reflection into a few soft pin glints.
        float glint=max(0.,dot(n,normalize(v+vec3(.08,1.,.22))));
        mirror+=vec3(.68,.88,1.)*visibleSky*pow(glint,211.)*(.035+.2*clearSky);
        // The apparent river bed shifts with the surface and viewing angle.
        vec2 bed=p+normalXZ*1.31-v.xz*.48;
        float caustic=sin(dot(bed,vec2(3.6,-2.4))+.85*eddy)+cos(5.1*bed.y+.7*swell)
            +.72*sin(4.2*bed.x+3.1*bed.y+.85*crest);
        float lightNet=1.-smoothstep(.02,.32,abs(caustic));
        c*=vec3(.83,.90,1.02)*(1.-fresnel)*(.79+.47*clouds(bed*2.1));
        sunlight=c*(lightNet*(.45+.32*swell))+visibleSky*skyColor*smoothstep(.73,.93,opening)*.26;
    }
    float diffuseLight=max(0.,dot(n,light));
    float sh=shade(P,diffuseLight);
    vec2 canopyUV=P.xz+vec2(.52,-.68)*P.y+.13*vec2(sin(time*.28),cos(time*.25));
    float canopy=smoothstep(.19,.68,clouds(canopyUV)+.075*sin(5.9*canopyUV.x+4.5*canopyUV.y+sin(time*.4)));
    float direct=sh*(.16+1.02*canopy);
    float sky=.35+.65*max(n.y,0.);
    vec3 ambient=mix(vec3(.124,.076,.045),vec3(.26,.36,.407),sky);
    vec3 key=vec3(1.61,1.33,.85);
    float back=leaf?max(0.,dot(-n,light)):0.;
    vec3 result=c*(ambient+direct*(key*diffuseLight+back*vec3(1.58,1.55,.69)))+direct*sunlight;
    float ndh=max(dot(n,h),0.);
    float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 gloss=vec3(23.,.065,.033);
    if(water){
        gloss=vec3(280.,2.4,.012);
        result+=mirror;
    }else if(bark){
        gloss=vec3(64.+wet*55.,.045+wet*.26,.018+.048*wet);
        // Broad cool sheen from a gap in the canopy, broken by wet fibres.
        float reflected=max(0.,dot(n,normalize(v+vec3(.15,1.,.66))));
        result+=vec3(.084,.11,.12)*wet*pow(reflected,20.)*(.45+.55*direct);
    }else if(material==-6){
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
        vec2 spacing=vec2(1.,1.73205);
        vec2 p=rest.yz*vec2(230.,211.)/spacing;
        float lens=min(length((fract(p)-.5)*spacing),length((fract(p+.5)-.5)*spacing));
        float facets=(1.-smoothstep(.002,.005,max(footprint.y,footprint.z)))*smoothstep(.18,.53,lens);
        gloss=vec3(144.,1.7,.11);
        float glint=max(0.,dot(n,normalize(v+vec3(.4,.8,-.6))));
        result+=vec3(.54,.73,.81)*pow(glint,52.)+vec3(.012,.027,.032)*sky*sky;
        result*=1.-.55*facets;
        gloss.yz*=1.-.55*facets;
    }else if(hair){
        gloss=vec3(25.,.11,.08);
        result+=vec3(.28,.13,.038)*(.22+direct);
    }else if(shell){
        float polish=clamp(1.-.4*uv.x-.48*grain,.1,1.);
        gloss=vec3(54.+82.*polish,.23+.45*polish,.078);
        vec3 reflected=reflect(-v,n);
        float canopyLight=smoothstep(.14,.94,reflected.y);
        float opening=smoothstep(.45,.73,clouds(reflected.xz*2.8));
        result+=vec3(.12,.174,.194)*canopyLight*polish*(.19+opening)*(.44+.56*direct);
        result+=vec3(.30,.090,.013)*rim*(.46+direct);
        result+=c*vec3(.26,.075,.018)*max(0.,-n.y);
    }else if(leaf){
        gloss=vec3(46.,.14,.10);
        result+=c*vec3(.22,.33,.07);
        if(material==27)result+=c*vec3(.46,.61,.14);
    }
    result+=direct*pow(ndh,gloss.x)*gloss.y*vec3(1.,.9,.75);
    result+=rim*sky*gloss.z*vec3(.82,1.,.84);
    // Project gaps in the canopy onto two layers of humid air. A small
    // forward-scattering term comes into view as the lens faces the sun.
    vec2 ray=(v.xz+vec2(.52,-.68)*v.y)*depth;
    float gap=sin(dot(canopyUV+.22*ray,vec2(.56,.31)))
             +sin(dot(canopyUV+.46*ray,vec2(-.43,.74))+.42);
    float shaft=smoothstep(.68,1.92,gap)*smoothstep(4.,27.,depth);
    float glow=.022+.079*pow(max(dot(-v,light),0.),3.);
    float haze=smoothstep(7.,54.,depth)*.61;
    result=mix(result,vec3(.037,.122,.101),haze)+vec3(1.,.86,.49)*shaft*glow;
    // Soft shoulder, approximate display transform and lens falloff.
    vec2 pos=gl_FragCoord.xy/screen-.5;
    vec3 mapped=result*(1.30+result*.17)/(1.+result);
    float focus=camera[3].w;
    float blur=clamp((abs(depth-focus)/focus-.115)*2.4,0.,1.)*(1.-smoothstep(12.,24.,focus));
    pixel=vec4(sqrt(max(mapped,vec3(0.)))*(1.-.39*dot(pos,pos)),blur);
}

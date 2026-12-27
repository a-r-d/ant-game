// Third-person view of the same workers used by the cutaway. One instance
// describes both the body pose and its load, including the animated grip.
function deepRig(gl,rooms=[],grove=false,packed=false,ford=null,raised=false){
  const queen=rooms.find(r=>r.type==='nursery'&&r.open);
  const aa=gl.getParameter(gl.SAMPLES)>1;
  const vs=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 vertex;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 paint;
    layout(location=3) in vec2 st;
    layout(location=4) in float joint;
    layout(location=5) in vec4 place;
    layout(location=6) in vec4 walk;
    layout(location=7) in vec4 bite; // reach, neck pitch, jaw spread, lift
    layout(location=8) in float age;
    layout(location=9) in float visibility;
    ${raised?deepButtressShader:''}
    flat out float coverage;
    ${deepSun}
    uniform vec3 castRay;
    ${deepRamp}
    uniform mat4 vp;
    ${ford?.timber?deepDeckShader+'uniform vec4 bridge; uniform float front;':''}
    uniform highp sampler2D bones;
    uniform highp int kind;
    uniform float clock;
    out vec3 P,N,albedo,local;
    out vec2 uv;


    mat4 pose(int frame,int index){
      ivec2 p=ivec2(4*index,frame);
      return mat4(texelFetch(bones,p,0),texelFetch(bones,p+ivec2(1,0),0),
                  texelFetch(bones,p+ivec2(2,0),0),texelFetch(bones,p+ivec2(3,0),0));
    }
    mat4 skin(int index){
      int base=int(walk.y),frame=int(walk.x)%24;
      float t=fract(walk.x);
      return (1.-t)*pose(base+frame,index)+t*pose(base+(frame+1)%24,index);
    }
    mat2 turn(float t){
      float c=cos(t),s=sin(t);
      return mat2(c,s,-s,c);
    }
    void main(){
      vec3 p=vertex,n=normal;
      coverage=visibility;
      albedo=paint*walk.w;
      local=vertex;uv=st;
      if(kind==0){
        // The worker has 27 rigid bones, including three links per leg.
        mat4 m=skin(int(joint));
        if(age<4.){
          // Uncurl in the worker mesh's rest frame. Opposite pairs
          // find their stance in sequence, then bear the rising body.
          float rise=smoothstep(.92,2.95,age);
          float shake=.012*sin(13.*age)*(1.-rise);
          if(joint>=9.){
            float pair=floor((joint-9.)/6.);
            float spread=smoothstep(.65+pair*.29,1.85+pair*.29,age);
            p.x*=mix(.38,1.,spread);
            p.z*=mix(.76,1.,spread);
            p.y*=1.-.23*(1.-rise)*smoothstep(.02,.16,p.y);
          }else{
            p.y*=.77+.23*rise;
            if(joint==1.){
              mat2 swing=turn(-.18*(1.-rise)+shake);
              vec2 hinge=vec2(.18,-.238);
              p.yz=hinge+swing*(p.yz-hinge);
              n.yz=swing*n.yz;
            }
            if(joint>=2.){
              if(joint==4.||joint==5.||joint==7.||joint==8.){
                float side=joint<6.?-1.:1.;
                float open=smoothstep(.41,.94,age)*.34+.66*smoothstep(1.44,3.28,age);
                mat2 sweep=turn(side*((1.-open)*.49+.21*sin(7.*age+side)*open*(1.-rise)));
                vec2 base=vec2(side*.06,.334);
                p.xz=base+sweep*(p.xz-base);
                n.xz=sweep*n.xz;
              }
              mat2 rock=turn(.159*(1.-rise)-.11*sin(age*6.)*sin(3.14159*age/4.));
              vec2 socket=vec2(.217*(.77+.23*rise),.119);
              p.yz=socket+rock*(p.yz-socket);
              n.yz=rock*n.yz;
            }
          }
          float stand=smoothstep(3.43,4.,age);
          p=mix(p,(m*vec4(vertex,1.)).xyz,stand);
          n=mix(n,mat3(m)*normal,stand);
        }else if(bite.w>=0.){
          bool head=joint>=2.&&joint<=8.;
          if(head){
            // Hinge both mandibles in rest coordinates, then bring the
            // complete head assembly into the loaded grip at pickup.
            m=pose(0,int(joint))*(1.-bite.w)+pose(24,int(joint))*bite.w;
            if(joint==3.||joint==6.){
              float side=joint==3.?-1.:1.;
              vec2 socket=vec2(side*.065,.353);
              mat2 spread=turn(-side*.61*bite.z);
              p.xz=socket+spread*(p.xz-socket);
              n.xz=spread*n.xz;
            }else if(joint>3.){
              float side=joint<6.?-1.:1.;
              vec2 socket=vec2(side*.06,.334);
              mat2 sweep=turn(-side*(.23*bite.z+.88*bite.y));
              p.xz=socket+sweep*(p.xz-socket);
              n.xz=sweep*n.xz;
            }
          }
          p=(m*vec4(p,1.)).xyz;
          n=mat3(m)*n;
          if(head){
            mat2 nod=turn(bite.y);
            vec2 neck=vec2(.217,.119);
            p.yz=neck+nod*(p.yz-neck);
            n.yz=nod*n.yz;
          }
          // A sheared leg advances the hips above six fixed tarsi.
          float brace=joint<9.?1.:smoothstep(.027,.18,vertex.y);
          p.z+=brace*bite.x/12.;
        }else{
          p=(m*vec4(vertex,1.)).xyz;
          n=mat3(m)*normal;
        }
        ${packed?`
        // Individual cuticle warmth stays with this worker. These two
        // attributes are constant across gait, cargo and mesh changes.
        if(st.y<.5){
          float russet=sin(27.1*walk.w+8.9*walk.z);
          albedo*=vec3(1.+.31*russet,1.+.14*russet,1.-.21*russet);
        }`:''}
        // Dark eyes contrast with the pale, newly expanded cuticle.
        // Harden through amber before returning to the baked pigments.
        if(age<90.&&st.y<.5){
          float gold=smoothstep(.68,9.,age);
          vec3 wax=mix(vec3(.88,.62,.31),vec3(.68,.231,.033),gold);
          wax*=.44+.56*smoothstep(.02,.44,paint.r);
          if(joint>=9.)wax*=.76;
          albedo=mix(wax,albedo,smoothstep(5.,90.,age));
        }
        // The 70% nurse rig is 8.12–8.71 units long. Two amber
        // seams on the gaster emerge as the callow cuticle hardens.
        if(walk.z<9.&&st.y<.5){
          float hard=smoothstep(6.,74.,age);
          float band=min(abs(vertex.z+.418),abs(vertex.z+.354));
          float amber=joint==1.?1.-smoothstep(.009,.025,band):0.;
          albedo*=mix(vec3(1.),vec3(1.17,1.29,.9),hard);
          albedo=mix(albedo,vec3(.71,.318,.057),hard*amber*.72);
        }
      }else if(kind==7){
        // Three pieces on each side peel around the ventral seam.
        float t=st.x,side=joint;
        float part=smoothstep(.18+.65*(1.-t),1.78+.68*(1.-t),age);
        float settle=smoothstep(1.32,3.2,age);
        float gone=smoothstep(3.18,4.,age);
        mat2 peel=turn(-side*part*1.26);
        p.xy=peel*p.xy;
        n.xy=peel*n.xy;
        p.x+=side*(.013+.36*part+.045*settle);
        p.y+=-.019+sin(3.14159*part)*.04+.22*part;
        p.y=mix(p.y,.044+.28*p.y,settle);
        p.y-=.31*gone;
        p.z+=part*(.09*sign(t-.5)+side*.051);
        p.x+=side*.027*settle*sin(t*20.);
      }else if(kind==5){
        // Soft contact ellipses. Each foot's center follows its ankle,
        // and the contact fades as the foot clears the ground.
        if(joint>=0.&&walk.z>30.){
          albedo.x=0.;
        }else if(joint>=0.){
          vec3 foot=(skin(int(joint))*vec4(vertex,1.)).xyz;
          if(age<4.){
            float pair=floor((joint-9.)/6.);
            float spread=smoothstep(.65+pair*.29,1.85+pair*.29,age);
            vec3 rest=vertex*vec3(mix(.38,1.,spread),1.,mix(.76,1.,spread));
            foot=mix(rest,foot,smoothstep(3.43,4.,age));
          }
          if(paint.y>0.){
            // A projected, feathered limb reaches from the shoulder
            // to the claw. It softens during the recovery stroke.
            vec2 axis=normalize(foot.xz);
            p.xz=foot.xz*(.57+.5*st.x)+vec2(-axis.y,axis.x)*st.y*.088;
            albedo.x*=1.-.52*smoothstep(.008,.048,foot.y);
          }else{
            p.xz=foot.xz+st*.052;
            albedo.x*=1.-smoothstep(.006,.042,foot.y);
          }
        }
        if(joint== -4.){
          vec3 egg=(skin(27)*vec4(0.,.043,.108,1.)).xyz;
          p.xz+=egg.xz;
        }
        if(joint<0.)p.z+=bite.x/12.;
        if(joint== -2.||joint== -3.){
          float drop=smoothstep(.56,2.18,age);
          p.x+=sign(joint+2.5)*.64*drop;
          albedo.x*=1.-smoothstep(3.18,4.,age);
        }
        p.y=.008;
      }else if(kind==6){
        // As on the nest cutaway, six stationary feet support a slowly
        // rocking gaster and two independently sweeping antennae.
        if(joint<=-123.){
          float side=joint==-123.?-1.:1.;
          mat2 sweep=turn(.14*sin(clock*2.7+side));
          vec2 socket=vec2(side*.113,1.042);
          p.xz=socket+sweep*(p.xz-socket);
          n.xz=sweep*n.xz;
        }
        if(joint<=-121.){
          bool tail=joint==-121.;
          vec2 hinge=tail?vec2(.54,-.25):vec2(.46,.64);
          mat2 rock=turn(tail?.022*sin(1.56*clock):.047*sin(1.7*clock));
          if(tail&&walk.x>0.){
            // Abdomen contracts after a real laying event.
            p.z=hinge.y+(p.z-hinge.y)*(1.-.072*walk.x);
            p.x*=1.+.059*walk.x;
            rock=turn(-.14*walk.x)*rock;
          }
          p.yz=hinge+rock*(p.yz-hinge);
          n.yz=rock*n.yz;
        }
      }else{
        // Grip 27 follows the loaded head. Fold the blade around its
        // lower edge before canting it, exactly at the mandible socket.
        if(kind==1){
          float bite=1.-smoothstep(.095,.24,p.y);
          p-=vec3(p.x,.032,.026)*bite;
          // Fan neighbouring blades around the jaw, not the body.
          mat2 sway=turn(${packed?'.285*sin(27.1*walk.w+8.9*walk.z)':'.22*sin(walk.z)'}+.047*sin(walk.x*.261799+walk.z));
          p.xy=sway*p.xy;n.xy=sway*n.xy;
          albedo=vec3(.44+.56*smoothstep(.04,.26,p.y))*vec3(walk.w,1.,walk.w);
        }else if(kind==2){
          p=p*.109+vec3(0.,.003,.06);
        }else if(kind==3){
          // Lift the cut stem above its carrier's feelers.
          mat2 lift=turn(-.42);
          p.yz=lift*p.yz;n.yz=lift*n.yz;
        }
        // A meal is eaten in place. Only this food instance uses
        // walk.w as the remaining fraction of the mouthful.
        bool eating=kind==4&&bite.w>=0.;
        if(eating){p*=walk.w;albedo=paint;}
        // The jaw socket moves with the smaller head. Tilt the same
        // portion up from its base before the socket transform, keeping
        // its lower edge off the ground even during a tired stride.
        if(kind==4&&walk.z<9.&&!eating){
          mat2 cradle=turn(-.41);
          p.yz=cradle*p.yz+vec2(.018,.008);
          p/=.7;n.yz=cradle*n.yz;
        }
        mat4 m=skin(27);
        p=(m*vec4(p,1.)).xyz;
        n=mat3(m)*n;
        if(eating){
          mat2 nod=turn(bite.y);
          vec2 neck=vec2(.217,.119);
          p.yz=neck+nod*(p.yz-neck);
          n.yz=nod*n.yz;
          p.z+=bite.x/12.;
        }
      }
      // The regular stride already follows the reduced distance traveled.
      // Flex above the anchored feet, lowering the live grip by the same
      // amount as the head. Negative lift keeps the walking rig active.
      if(bite.w<0.&&bite.y>0.&&kind!=5){
        float flex=kind==0&&joint>=9.?smoothstep(.03,.16,p.y):1.;
        p.y-=flex*bite.y*(.036+.009*cos(walk.x*.5235988));
        if(kind==0&&joint>=2.&&joint<=8.&&walk.y==0.){
          mat2 nod=turn(.109*bite.y);
          vec2 neck=vec2(.217,.119);
          p.yz=neck+nod*(p.yz-neck);
          n.yz=nod*n.yz;
        }
      }
      // The source worker faces local +Z, with +Y up.
      mat2 heading=mat2(place.w,-place.z,place.z,place.w);
      p.xz=heading*p.xz;n.xz=heading*n.xz;
      ${raised?`
      // Cant the skinned pose and the cargo together. Use the same slope
      // for the whole worker so the grip stays rigid at the crest.
      float baseLift=buttress(place.xy);
      float grade=buttressSlope(place.xy);
      mat2 pitch=turn(-atan(grade));
      p.yz=pitch*p.yz;n.yz=pitch*n.yz;
      `:''}
      P=p*walk.z+vec3(place.x,0.,place.y);
      // Project the skinned pose, including its grip transform, onto
      // the same surface as the contacts before applying the grade.
      if(castRay.z>0.){
        vec3 sun=sunDirection();
        vec2 drift=castRay.xy-sun.xz/sun.y;
        ${raised?`
        float above=P.y-grade*(P.z-place.y);
        P.xz+=drift*above/(1.-grade*drift.y);
        P.y=.085+grade*(P.z-place.y);
        `:'P.xz+=P.y*drift;P.y=.085;'}
      }
      ${ford?.timber?`
      vec2 q=place.xy-bridge.xy;
      float along=dot(q,bridge.zw);
      if(along>=-48.&&along<=front+2.&&front> -42.&&abs(dot(q,vec2(-bridge.w,bridge.z)))<21.){
        // Foot-by-foot contact on the short ramps. Reduce deformation
        // along the upper body and keep cargo rigid at jaw height.
        float a=dot(P.xz-bridge.xy,bridge.zw);
        float footing=tread(a);
        float body=tread(along);
        float lift=kind==5?footing:mix(footing,body,smoothstep(.28,1.72,P.y));
        P.y+=lift;
      }`:''}
      ${raised?'P.y+=baseLift;':''}
      N=n;
      N=liftNormal(N,P.z);
      gl_Position=vp*vec4(liftPoint(P),1.);
    }`;
  const fs=`#version 300 es
    precision highp float;
    ${deepNight}
    ${deepSun}
    uniform vec3 castRay;
    uniform sampler2D blade;
    uniform vec4 crop;
    ${deepRamp}
    uniform vec3 eye;
    uniform bool panorama;
    uniform highp int kind;
    in vec3 P,N,albedo,local;
    in vec2 uv;

    out vec4 pixel;
    ${deepCoverage(aa)}
    void main(){
      float dist=distance(P,eye),fog=smoothstep(55.,190.,dist);
      if(panorama)fog=smoothstep(109.,282.,dist);
      if(castRay.z>0.){
        float power=sunExposure(P)*(.08+.92*sunGap(P));
        float fade=coverage*(1.-smoothstep(37.,63.,dist));
        pixel=vec4(.029,.021,.041,castRay.z*fade*power);
        return;
      }
      if(kind==5){
        float r2=dot(uv,uv);
        pixel=vec4(.034,.013,.008,coverage*albedo.x*(1.-fog)*(1.-smoothstep(.03,1.,r2)));
        return;
      }
      if(concealed())discard;
      vec3 n=normalize(N),v=normalize(liftPoint(eye)-liftPoint(P));
      if(dot(n,v)<0.)n=-n;
      float outside=sunExposure(P);
      vec3 key=normalize(mix(normalize(vec3(-.56,.88,-.46)),sunDirection(),outside));
      vec3 cool=normalize(vec3(.65,.4,.89));
      float incidence=clamp(dot(n,v),0.,1.);
      float rim=pow(1.-incidence,3.);
      float sun=max(0.,dot(n,key)),sky=max(0.,dot(n,cool));
      float glint=max(0.,dot(n,normalize(v+key)));
      float glint2=max(0.,dot(n,normalize(v+cool)));
      vec3 copper=vec3(1.,.68,.34),slate=vec3(.36,.67,1.);
      vec3 light=.31*vec3(1.,.72,.66)+sun*vec3(1.64,1.27,.92)+sky*vec3(.43,.62,.92);
      vec3 color=albedo*light;
      if(kind==0||kind==6){
        bool eyePlate=uv.y>.5&&uv.y<1.5;
        bool hair=uv.y>1.5;
        float polish=clamp(1.-.61*uv.x,.18,1.);
        float grain=sin(198.*local.x+4.*sin(63.*local.z)+92.*local.y);
        float closeUp=1.-smoothstep(22.,60.,dist);
        color*=1.+grain*.088*closeUp*max(uv.x,0.);
        vec3 window=reflect(-v,n);
        float soft=smoothstep(.31,.88,window.y);
        color+=polish*(.016*slate*soft+.034*copper*pow(glint,12.));
        color+=copper*(.29*pow(glint,118.)*polish+.104*rim*sun);
        color+=slate*(.24*pow(glint2,82.)*polish+.084*rim*sky);
        ${packed?`
        if(kind==0&&!eyePlate&&!hair){
          // Grazing skylight picks out thorax edges against other ants.
          color+=rim*(.14*copper*sun+.129*slate*sky+.037*slate);
        }`:''}
        if(eyePlate){
          color*=.45;
          color+=vec3(.82,.91,1.)*(pow(glint,69.)+.48*pow(glint2,96.)+.071*soft);
        }
        if(hair)color+=copper*uv.x*(.14+.58*sun+.35*rim);
        color*=.6+.4*smoothstep(.0,1.45,P.y);
      }else if(kind==9){
        // The dark belly reflects the trail. A pale crescent of refracted
        // skylight rolls around the drop as the worker pitches her head.
        vec3 reflection=reflect(-v,n);
        vec3 skyHue=vec3(.41,.784,.97);
        float lens=smoothstep(-.64,.64,reflection.y);
        float crescent=pow(max(0.,dot(reflection,normalize(vec3(.13,-.91,.36)))),9.);
        float glimmer=pow(max(0.,dot(reflection,normalize(vec3(-.68,.79,-.41)))),49.);
        color=mix(vec3(.027,.146,.29),skyHue,lens);
        color+=vec3(.36,.89,1.)*(.54*rim+.49*crescent);
        color+=vec3(1.,.98,.91)*(1.42*glimmer+.89*pow(glint2,81.));
        // The soft horizon of the forest and a broken canopy highlight
        // remain legible even on a drop only a few pixels across.
        vec3 right=normalize(cross(v,vec3(.001,1.,.002)));
        vec2 disc=vec2(dot(n,right),dot(n,cross(right,v)));
        float facet=dot(disc,vec2(.33,.94));
        color*=.68+.32*smoothstep(-.32,.1,facet);
        float spot=length((disc-vec2(-.36,.49))*vec2(.78,1.44));
        float fan=length(disc-vec2(.44,-.5));
        color+=vec3(.88,1.,1.)*(2.1*(1.-smoothstep(.035,.155,spot))+
          .61*(1.-smoothstep(.06,.28,fan)));
        color+=skyHue*.42*smoothstep(.65,.95,length(disc));
      }else if(kind==8){
        // The translucent chorion picks up cool rim light. Fine ridges
        // converge at the poles above a warm, softly scattering core.
        float t=uv.x,a=uv.y*6.283185;
        float fiber=a*12.+1.8*sin(9.*t+sin(a*3.));
        float film=pow(.5+.5*cos(fiber),9.)*sin(t*3.14159);
        float detail=1.-smoothstep(.02,.15,length(fwidth(uv)));
        float core=incidence*incidence*sin(t*3.14159);
        vec3 shell=mix(vec3(.72,.88,.96),vec3(1.,.75,.44),core);
        color=shell*(.28+.67*sun+.33*sky+.21*detail*film);
        color+=vec3(.41,.55,.65)*rim+vec3(.86,.96,1.)*(.52*pow(glint,39.)+.35*pow(glint2,57.));
        color+=vec3(.14,.107,.073);
      }else if(kind==7){
        float seam=1.-smoothstep(.004,.04,abs(uv.y));
        float bands=.88+.10*cos(57.*uv.x)+.04*cos(112.*uv.x);
        float thread=sin(121.*uv.y+2.*sin(32.*uv.x));
        color=albedo*light*(bands+.032*thread);
        color+=vec3(.31,.21,.09)*(seam+rim+.48*pow(glint,26.));
        color*=.42+.58*smoothstep(.0,1.,P.y);
      }else if(kind==1){
        vec3 leaf=texture(blade,uv).rgb;
        float through=max(0.,-dot(n,key));
        // Recover this cutting's exact crop of the original intact blade.
        // Curved secondary veins continue across both faces of the cut.
        vec2 sheet=(crop.xy+uv*crop.zw)/vec2(1280.,640.);
        float t=sheet.x,x=(sheet.y-.5)*5.;
        float width=2.06*pow(sin(3.141593*t),.79)*(1.31-.68*t);
        float wave=.026*sin(24.*t+sign(x))+.014*sin(53.*t-sign(x));
        float u=min(1.1,abs(x)/(width*(1.+wave+.042*sign(x)*sin(8.*t))));
        float phase=11.*(t-.115*u-.075*u*u*u)+.12*sign(x)+.11*sin(11.*t);
        float fork=9.2*u+.57*phase+.16*sin(5.*phase+u)+.09*cos(31.*u+phase*6.);
        float footprint=length(fwidth(uv));
        float detail=1.-smoothstep(.007,.04,footprint);
        float rib=1.-smoothstep(.012,.049+footprint,abs(fract(phase+.5)-.5));
        float net=1.-smoothstep(.016,.068+footprint,abs(fract(fork+.5)-.5));
        float vein=detail*(rib*(1.-.64*u*u)+.29*net);
        float edge=smoothstep(.91,1.,u);
        float mottling=sin(22.*u-4.*phase)+cos(34.*u+8.*phase);
        float thin=1.-.59*vein-.17*edge;
        vec3 sunlight=through*vec3(1.37,1.18,.38)*thin;
        color=leaf*leaf*albedo*(light+.25+sunlight)*(.83+.063*mottling);
        color+=vec3(.18,.17,.026)*(vein+.4*edge);
        color+=vec3(.65,.85,.23)*rim*.12+vec3(.8,.94,.52)*pow(glint,48.)*.19;
      }else if(kind==2){
        color*=.86+.14*sin(dot(floor(local*72.),vec3(72.,39.,18.)));
      }else if(kind==3){
        float rib=1.-smoothstep(.015,.07,abs(uv.y-.5));
        color*=vec3(.71,.44,.32)*(.87+.13*cos(local.z*179.));
        color+=vec3(.15,.077,.016)*rib;
      }else if(kind==11){
        float grain=sin(dot(floor(local*121.),vec3(71.,24.,55.)));
        color*=.86+.29*grain;
        color+=vec3(.08,.047,.018)*rim+.15*pow(glint,32.);
      }else if(kind==10){
        float bark=.34*cos(53.*uv.y+sin(31.*uv.x))+.26*sin(131.*uv.y+12.*uv.x);
        color*=.95+bark;
        float scar=smoothstep(.431,.477,abs(uv.x-.5)+.016*sin(uv.y*19.));
        color+=vec3(.35,.176,.053)*scar+vec3(.135,.043,.011);
        color+=vec3(.14,.116,.072)*rim+slate*pow(glint,33.)*.27;
      }else if(kind==4){
        float grain=fract(sin(dot(floor(local*441.),vec3(15.32,8.27,93.5)))*4357.);
        color*=vec3(1.04,.95,.76)*(.74+.24*grain);
        color+=vec3(.11,.055,.011)+.15*pow(glint,9.);
      }
      vec3 display=sqrt(max(color,vec3(0.))/(.87+.52*max(color,vec3(0.))));
      vec3 mist=vec3(.066,.038,.029);
      ${grove?`
      float day=outside;
      if(day>0.){
        float gap=sunGap(P);
        display*=mix(vec3(1.),sunTint(gap)*(.995+.15*gap),day);
        display+=day*rim*mix(vec3(.083,.121,.151),vec3(.19,.149,.058),gap);
      }
      display=nightGrade(display,day)+day*flySpill(P,normalize(N))+uTwilight.x*day*(.048+.28*rim)*vec3(.42,.77,1.);
      mist=mix(mist,nightHaze(),day);
      fog=mix(fog,smoothstep(62.,295.,dist),day);`:''}
      if(panorama){
        // Separate the real stream of workers from the misty background.
        // A drop catches the pale sky even on the shaded side of the trail.
        fog=smoothstep(119.,289.,dist);
        mist=nightHaze();
        if(kind==9)display=mix(display,vec3(.58,.953,1.),.4);
      }
      pixel=vec4(mix(display,mist,fog),${aa?'coverage':'1.0'});
    }`;

  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=key=>gl.getUniformLocation(program,key);
  const canCast=grove&&gl.getParameter(gl.STENCIL_BITS)>=3;
  const castRay=loc('castRay');
  const high=loc('panorama');
  const vpLoc=loc('vp'),eyeLoc=loc('eye'),kindLoc=loc('kind'),clockLoc=loc('clock');
  const front=loc('front');
  gl.useProgram(program);
  if(ford?.timber)gl.uniform4f(loc('bridge'),ford.x,ford.y,Math.cos(ford.angle),Math.sin(ford.angle));
  gl.uniform1i(loc('bones'),0);gl.uniform1i(loc('blade'),1);
  function texture(unit,filter){
    const t=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?gl.NEAREST:gl.LINEAR);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
    return t;
  }
  const bones=texture(0,gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,112,48,0,gl.RGBA,gl.FLOAT,
    new Float32Array(decode(files['poses.bin']).buffer));
  const cropLoc=loc('crop');
  const crops=[[288,455,227,136],[376,42,194,167],[657,390,208,190],[760,66,201,144]];
  const cuttings=crops.map((crop,i)=>{
    const name='cargo'+(i+1),tex=texture(1,gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([133,180,42,255]));
    return {name,tex,crop,batch:mesh(1,read(name)),bitmap:null};
  });
  const ready=Promise.all(cuttings.map(async item=>{
    const blob=new Blob([decode(files[item.name+'.png'])],{type:'image/png'});
    try{
      item.bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none'});
    }catch{
      console.warn('Using plain leaf pigment for '+item.name);
    }
  }));

  function read(name){
    const buffer=decode(files[name+'.bin']).buffer,n=info[name].vertices*12;
    return {v:new Float32Array(buffer,0,n),i:new Uint32Array(buffer,n*4)};
  }
  function mesh(kind,{v,i}){
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    function upload(target,data,usage){
      const b=gl.createBuffer();
      gl.bindBuffer(target,b);gl.bufferData(target,data,usage);
      return b;
    }
    function attr(index,width,stride,offset){
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index,width,gl.FLOAT,false,stride,offset);
    }
    upload(gl.ELEMENT_ARRAY_BUFFER,i,gl.STATIC_DRAW);
    upload(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
    [3,3,3,2,1].forEach((width,k)=>attr(k,width,48,[0,12,24,36,44][k]));
    const stream=upload(gl.ARRAY_BUFFER,0,gl.STREAM_DRAW);
    for(let k=0;k<3;k++){
      attr(5+k,4,56,k*16);gl.vertexAttribDivisor(5+k,1);
    }
    attr(8,1,56,48);gl.vertexAttribDivisor(8,1);
    attr(9,1,56,52);gl.vertexAttribDivisor(9,1);
    const instances=[];
    function draw(rows=instances){
      if(!rows.length)return;
      gl.uniform1i(kindLoc,kind);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,stream);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rows),gl.STREAM_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES,i.length,gl.UNSIGNED_INT,0,rows.length/14);
      if(rows===instances)instances.length=0;
    }
    return {draw,instances};
  }
  // A bite of cultivated fungus is a tight bunch of pale gongylidia.
  function cluster(clod){
    const v=[],i=[];
    for(let k=0;k<10;k++){
      const angle=2.4*k,spread=.107*Math.sqrt(k/10),radius=.06+.008*(k%3);
      const x=Math.cos(angle)*spread,y=Math.sin(angle)*spread,z=.126-.007*k;
      const offset=v.length/12;
      for(const index of clod.i)i.push(offset+index);
      for(let j=0;j<clod.v.length;j+=12){
        const p=clod.v;
        v.push(x+p[j]*radius,.035+y+p[j+1]*radius,z+p[j+2]*radius,
          p[j+3],p[j+4],p[j+5],.73,.46+.018*k,.185+.019*k,0,0,27);
      }
    }
    return {v:new Float32Array(v),i:new Uint32Array(i)};
  }
  // One compact plug of compost at grip 27. Dark aggregates break up
  // the silhouette, with bits of straw caught in the damp surface.
  function compost(clod){
    const v=[],i=[],p=clod.v;
    for(let k=0;k<=22;k++){
      const a=k*2.4,b=(k-11.5)/11,r=k?.121:0;
      const spread=r*Math.sqrt(Math.max(0,1-b*b));
      const x=Math.cos(a)*spread,y=.022+b*r*.82,z=.114+Math.sin(a)*spread*.89;
      const straw=k>16,size=!k?.146:straw?.022:.062+.013*Math.cos(7*k);
      const tint=straw?[.51,.232,.041]:k%3?[.134,.042,.017]:[.061,.018,.009];
      const offset=v.length/12;
      for(const index of clod.i)i.push(offset+index);
      for(let j=0;j<p.length;j+=12){
        const w=straw?2.81:1;
        v.push(x+p[j]*size*w,y+p[j+1]*size,z+p[j+2]*size,
          p[j+3]/w,p[j+4],p[j+5],...tint,0,0,27);
      }
    }
    return {v:new Float32Array(v),i:new Uint32Array(i)};
  }
  // A tapered, slightly bowed egg rests crosswise in the mandibles.
  // Its underside touches the origin of grip 27 throughout the stride.
  function royalEgg(){
    const v=[],i=[];
    const sides=20;
    for(let j=0;j<=28;j++)for(let k=0;k<=sides;k++){
      const t=j/28,u=k/sides,a=(t-.5)*Math.PI,b=u*2*Math.PI;
      const x=Math.sin(a),r=Math.cos(a)*(1-.12*x);
      const y=r*Math.cos(b),z=r*Math.sin(b);
      const idx=v.length/12;
      v.push(.238*x,.043+.115*y+.021*x*x,.108+.118*z,
        x/.238,y/.115,z/.118,.96,.9,.78,t,u,27);
      if(j&&k)i.push(idx-sides-2,idx-sides-1,idx,idx-sides-2,idx,idx-1);
    }
    return {v:new Float32Array(v),i:new Uint32Array(i)};
  }
  // A single convex bead pinched at the same grip as the royal egg.
  // The mouth socket, stride, coverage and camera are shared with its bearer.
  function waterDrop(){
    const v=[],i=[],sides=28;
    for(let j=0;j<=20;j++)for(let k=0;k<=sides;k++){
      const a=(j/20-.5)*Math.PI,b=k/sides*Math.PI*2;
      const x=Math.cos(a)*Math.cos(b),y=Math.cos(a)*Math.sin(b),z=Math.sin(a);
      const neck=.97+.17*z,idx=v.length/12;
      v.push(.18*x*neck,.054+.174*y*neck,.148+.183*z,
        x,y,z-.17*(1-z*z)/neck,.6,.91,1,j/20,k/sides,27);
      if(j&&k)i.push(idx-sides-2,idx-sides-1,idx,idx-sides-2,idx,idx-1);
    }
    return {v:new Float32Array(v),i:new Uint32Array(i)};
  }
  // Pupal cuticle in local worker coordinates. Each open-sided strip
  // carries a matching fractured edge and fine transverse segment ribs.
  function pupalSkin(){
    const v=[],i=[];
    for(const side of [-1,1])for(let panel=0;panel<3;panel++){
      for(let j=0;j<=16;j++)for(let k=0;k<=12;k++){
        const f=k/12,t=(panel+j/16)/3;
        const a=f*2.77+.045*Math.sin(t*83)*(1-f);
        const arch=Math.sin(t*Math.PI)**.39;
        const size=arch*(1+.037*Math.sin(t*57));
        const x=side*.236*Math.sin(a)*size;
        const y=(.202+.2*Math.cos(a))*size;
        const z=-.64+t*1.36+.017*Math.sin(f*15.+panel)*Math.sin(Math.PI*t);
        const idx=v.length/12;
        v.push(x,y,z,side*Math.sin(a),Math.cos(a),-.73*Math.cos(Math.PI*t),
          .89,.714,.44,t,f,side);
        if(j&&k)i.push(idx-14,idx-13,idx,idx-14,idx,idx-1);
      }
    }
    return {v:new Float32Array(v),i:new Uint32Array(i)};
  }
  // Crosswise in socket 27. The short lateral fork and broken amber
  // ends echo the finite wood on the two shoulders of Piper.
  function twig(){
    const v=[],i=[];
    function stem(branch){
      const sides=12,n=branch?9:32;
      for(let j=0;j<=n+2;j++)for(let k=0;k<=sides;k++){
        const f=Math.max(0,Math.min(1,(j-1)/n)),a=k/sides*Math.PI*2;
        const cap=j===0||j===n+2;
        const x=branch?.55+.54*f:3*(f-.5);
        const y=.048+.049*Math.sin(x*4)+.037*x+(branch?.51*f:0);
        const z=.086+.062*Math.sin(x*2)+(branch?.17*f:0);
        const radius=cap?0:(branch?.061-.03*f:.1-.026*f)*(1+.071*Math.cos(a*5+f*8));
        const u=Math.cos(a),w=Math.sin(a),idx=v.length/12;
        v.push(x,y+u*radius,z+w*radius,cap?(j?1:-1):0,u,w,
          ...(cap?[.98,.58,.19]:[.64,.259,.057]),f,k/sides,27);
        if(j&&k)i.push(idx-sides-2,idx-sides-1,idx,idx-sides-2,idx,idx-1);
      }
    }
    stem(false);stem(true);
    return {v:new Float32Array(v),i:new Uint32Array(i)};
  }
  function contacts(body,emerging=false){
    const v=[],i=[];
    function patch(x,y,z,w,h,strength,j=-1,limb=0){
      const base=v.length/12;
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        v.push(x+a*w,y,z+b*h,0,1,0,strength,limb,0,a,b,j);
      }
      i.push(base,base+1,base+2,base+2,base+3,base);
    }
    if(!body){
      patch(0,0,0,.34,.184,.43,-4);
      return {v:new Float32Array(v),i:new Uint32Array(i)};
    }
    if(emerging){
      patch(0,0,0,.21,.78,.54,-2);
      patch(0,0,0,.21,.78,.54,-3);
      return {v:new Float32Array(v),i:new Uint32Array(i)};
    }
    patch(0,0,-.02,.41,.72,.57);
    patch(0,0,-.365,.21,.27,.53);
    patch(0,0,.316,.195,.209,.48);
    // Anchor the contact to the lowest rest-pose vertex of each toe.
    for(let joint=11;joint<=26;joint+=3){
      let tip=-1;
      for(let j=0;j<body.v.length;j+=12){
        if(body.v[j+11]===joint&&(tip<0||body.v[j+1]<body.v[tip+1]))tip=j;
      }
      if(tip>=0){
        const pos=body.v.subarray(tip,tip+3);
        patch(...pos,0,0,.61,joint);
        patch(...pos,0,0,.28,joint,1);
      }
    }
    return {v:new Float32Array(v),i:new Uint32Array(i)};
  }
  const worker=read('worker'),clod=read('clod');
  const near=mesh(0,worker),far=mesh(0,read('worker-low')),shadow=mesh(5,contacts(worker));
  const casing=mesh(7,pupalSkin()),cast=mesh(5,contacts(worker,true));
  const loads={soil:mesh(2,clod),waste:mesh(3,read('husk')),food:mesh(4,cluster(clod))};
  const royal=queen&&mesh(6,read('queen'));
  let eggShadow;
  function release(){
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.useProgram(null);
  }
  release();

  const idle=[0,0,0,-1],tired=[0,1,0,-1];
  const illuminate=deepSunBinding(gl,program);
  function draw({vp,eye,focus,tracked,ants,time,cradle,panorama=false,sunlight}){
    gl.useProgram(program);
    illuminate(sunlight);
    gl.uniform1i(high,panorama?1:0);
    gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform3fv(eyeLoc,eye);
    gl.uniform1f(clockLoc,time);
    if(ford?.timber)gl.uniform1f(front,7*ford.timber.laid-42);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,bones);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,cuttings[0].tex);
    draw.visible.length=0;
    const clear=deepClearance(eye,focus,cradle?0:tracked,ants);
    const nearby=[],visible=[];
    const padX=panorama?1+Math.hypot(vp[0],vp[4],vp[8]):0;
    const padY=panorama?1+Math.hypot(vp[1],vp[5],vp[9]):0;
    const u=focus[0]-eye[0],v=focus[2]-eye[2],range=Math.max(1,Math.hypot(u,v));
    for(const a of ants){
      const dx=a.x-eye[0],dz=a.y-eye[2];
      const dist2=dx*dx+dz*dz;
      const followed=tracked===a.id||(!cradle&&tracked==null&&Math.hypot(a.x-focus[0],a.y-focus[2])<.1);
      let alpha=1;
      if(panorama){
        // Elevated views have no close obstruction in front of the lens.
        // Keep the central lanes and their loads intact up to the fog.
        if(dist2>290*290||a.y>44)continue;
        // World (x,y) lies in the X,Z plane. Clip w's vertical
        // coefficient is vp[7]; this conservative bound uses the deck
        // plane at height zero, with room for the whole blade below.
        const depth=vp[3]*a.x+vp[11]*a.y+vp[15];
        if(depth< -25)continue;
        // Bound the *whole* instance (including its blade) before
        // submitting. Keep both members of a pair on the same decision.
        const r=a.cargo==='leaf'?26:16;
        if(Math.abs(vp[0]*a.x+vp[8]*a.y+vp[12])>depth+r*padX||
           Math.abs(vp[1]*a.x+vp[9]*a.y+vp[13])>depth+r*padY)continue;
      }else if(!followed){
        if(dist2>190*190||dist2<8*8)continue;
        const along=(dx*u+dz*v)/range;
        if(along< -12)continue;
        if(clear){
          if(dist2<100*100){
            const x=Math.cos(a.angle),z=Math.sin(a.angle);
            alpha=Math.min(clear(a.x,a.y,3.7),clear(a.x-4*x,a.y-4*z,2.4),
              clear(a.x+5.6*x,a.y+5.6*z,a.cargo==='leaf'?9.3:2.4));
            if(a.cargo==='twig'){
              // The builder grips the middle. Fade the whole worker
              // when either half of the stick occludes the follow target.
              for(const offset of [-17,-9,9,17]){
                alpha=Math.min(alpha,clear(a.x+6*x-offset*z,a.y+6*z+offset*x,3.6));
              }
            }
            // Keep a clear silhouette in a knot of overlapping nestmates.
            // Poses arrive in stable worker-ID order. Never move a worker
            // off her route or let the crowd thin out in the distance.
            if(!packed&&dist2<40*40&&alpha>0){
              const near=Math.min(1,(40-Math.sqrt(dist2))/11);
              for(const q of nearby){
                const d=Math.hypot(q.x-a.x,q.y-a.y);
                if(d<9)alpha=Math.min(alpha,1-near*q.alpha*Math.min(1,(9-d)/4));
              }
              if(alpha>.001)nearby.push({x:a.x,y:a.y,alpha});
            }
            if(alpha<=.001)continue;
          }
        }else{
          if(a.cargo==='leaf'){
            const x=dx+5.6*Math.cos(a.angle),z=dz+5.6*Math.sin(a.angle);
            if((x*u+z*v)/range<range+1&&Math.abs(x*v-z*u)/range<8.4)continue;
          }
          if(along<range-2.5&&Math.abs(dx*v-dz*u)/range<(a.cargo==='leaf'?6.2:3.3))continue;
        }
      }
      visible.push({a,dist2,followed,alpha});
    }
    if(packed&&!panorama){
      // Resolve only bodies that would interpenetrate at viewing distance.
      // Tracked workers always win, then laden workers, then stable ID.
      // Evaluate the strongest conflict, never compound a whole crowd.
      const rank=p=>p.followed?0:p.a.cargo?1:2;
      for(const p of visible)if(p.dist2<96*96)nearby.push(p);
      nearby.sort((p,q)=>rank(p)-rank(q)||p.a.id-q.a.id);
      function smooth(x){
        const t=Math.max(0,Math.min(1,x));
        return t*t*(3-2*t);
      }
      for(let i=0;i<nearby.length;i++){
        const p=nearby[i],a=p.a;
        p.weight=smooth((96-Math.sqrt(p.dist2))/38);
        if(p.followed)continue;
        for(let j=0;j<i;j++){
          const q=nearby[j],b=q.a;
          const dx=a.x-b.x,dz=a.y-b.y,d2=dx*dx+dz*dz;
          if(d2>=49)continue;
          // Preserve adjacent lanes and passing traffic. Only a direct
          // overlay can fully mask a worker and her attached instance set.
          const parallel=Math.abs(Math.cos(a.angle-b.angle));
          const radius=5.4+1.6*parallel;
          const clash=smooth((radius-Math.sqrt(d2))/(radius-1.4));
          p.alpha=Math.min(p.alpha,1-clash*p.weight*q.weight*q.alpha);
        }
      }
    }
    for(const {a,dist2,followed,alpha} of visible){
      if(alpha<=.001)continue;
      if(alpha>.45)draw.visible.push(a);
      const size=(11.6+.21*(a.id%5))*(a.minim?.7:1),loaded=!!a.cargo;
      // Keep the planted tarsus still over a flat floor. The two baked
      // cycles advance by 0.22 and 0.165 model lengths respectively.
      const digging=!loaded&&a.dig>=0&&a.dig<=1;
      // Remain on the loaded socket for the pickup tick, until she steps.
      const meal=deepMealPose(a);
      // The tender braces for eight ticks. Reuse only the slow jaw
      // action, never the meal mesh or a cargo assignment.
      const tending=packed&&a.bed?.rounds.at(-1);
      const tend=tending&&tending.arrivedAt!=null&&tending.tendedAt==null&&
        deepMealPose({meal:(time-tending.arrivedAt)*.5});
      const brace=digging||meal||tend||(a.cargo==='soil'&&a.moving===false);
      const phase=brace?0:24*((a.stride/(size*(loaded?.165:.22))+a.id*.371)%1);
      const age=a.age>=0?Math.min(a.age,90):90;
      const row=[a.x,a.y,Math.cos(a.angle),Math.sin(a.angle),phase,loaded?24:0,size,.86+.036*(a.id%8),
        ...(digging?deepBite(a.dig):meal||tend||(a.tired?tired:idle)),age,alpha];
      if(age<4){
        casing.instances.push(...row);
        cast.instances.push(...row);
      }
      (!panorama&&(followed||dist2<40*40)?near:far).instances.push(...row);
      // Preserve the legacy blade choices. In the grove even a handoff
      // keeps the cutting's original outline.
      if(a.cargo==='leaf'){
        const index=(Math.imul(grove?a.cargoId:a.id,2654435761)>>>30)^2;
        cuttings[index].batch.instances.push(...row);
      }else if(loaded){
        if(a.cargo==='twig')loads.twig??=mesh(10,twig());
        if(a.cargo==='egg'||a.cargo==='water'||a.cargo==='compost'){
          loads[a.cargo]??=a.cargo==='compost'?mesh(11,compost(clod)):
            a.cargo==='egg'?mesh(8,royalEgg()):mesh(9,waterDrop());
          eggShadow??=mesh(5,contacts(null));
          if(dist2<(panorama?180*180:112*112))eggShadow.instances.push(...row);
        }
        if(a.minim&&a.cargo==='food'&&dist2<112*112){
          eggShadow??=mesh(5,contacts(null));
          eggShadow.instances.push(...row);
        }
        loads[a.cargo].instances.push(...row);
      }
      if(meal){
        const portion=row.slice();
        portion[7]=.86*(1-a.meal/4);
        loads.food.instances.push(...portion);
      }
      if(dist2<(panorama?180*180:112*112))shadow.instances.push(...row);
    }
    if(queen&&Math.hypot(queen.x-eye[0],queen.y-eye[2])<210){
      const x=queen.x-.27*queen.rx,z=queen.y-.02*queen.ry;
      const alpha=clear?clear(x,z,17):1;
      const row=[x,z,Math.cos(-.12),Math.sin(-.12),deepLaying(queen,time),0,14,1,...idle,90,alpha];
      royal.instances.push(...row);
      // A broad soft pool under the much larger queen.
      shadow.instances.push(x,z,row[2],row[3],0,0,34,1,...idle,90,alpha);
    }
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    if(canCast&&!panorama&&eye[2]<110){
      // One stencil bit per solar sample. Folded leaves and overlapping
      // limbs shade each pixel once per sample, regardless of winding.
      const casts=[];
      function queue(batch,source=batch.instances){
        const rows=[];
        for(let i=0;i<source.length;i+=14){
          if(source[i+1]>65||(source[i]-eye[0])**2+(source[i+1]-eye[2])**2>85**2)continue;
          for(let k=i;k<i+14;k++)rows.push(source[k]);
        }
        if(rows.length)casts.push({batch,rows});
      }
      queue(far,near.instances);queue(far);
      for(const item of cuttings)queue(item.batch);
      for(const batch of Object.values(loads))queue(batch);
      if(casts.length){
        gl.enable(gl.STENCIL_TEST);gl.clear(gl.STENCIL_BUFFER_BIT);
        gl.stencilOp(gl.KEEP,gl.KEEP,gl.INVERT);
        for(const [bit,x,y] of [[1,-.034,.02],[2,.034,.02],[4,0,-.04]]){
          gl.stencilMask(bit);gl.stencilFunc(gl.EQUAL,0,bit);
          gl.uniform3f(castRay,x,y,.151);
          for(const {batch,rows} of casts)batch.draw(rows);
        }
        gl.stencilMask(255);gl.disable(gl.STENCIL_TEST);
        gl.uniform3f(castRay,0,0,0);
      }
    }
    shadow.draw();cast.draw();eggShadow?.draw();
    gl.disable(gl.BLEND);gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    if((packed||clear)&&aa)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    near.draw();far.draw();
    gl.disable(gl.CULL_FACE);
    casing.draw();
    if(royal)royal.draw();
    for(const b of Object.values(loads))b.draw();
    for(const item of cuttings){
      if(!item.batch.instances.length)continue;
      gl.bindTexture(gl.TEXTURE_2D,item.tex);
      if(item.bitmap){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,item.bitmap);
        gl.generateMipmap(gl.TEXTURE_2D);
        item.bitmap.close();item.bitmap=null;
      }
      gl.uniform4fv(cropLoc,item.crop);
      item.batch.draw();
    }
    if((packed||clear)&&aa)gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    release();
  }
  draw.visible=[];
  draw.ready=ready;
  return draw;
}

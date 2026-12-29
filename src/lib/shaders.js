// Ink, paint and sticker-paper shaders.
import * as THREE from 'three';

const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aReg;
varying vec3 vP; varying vec3 vN; varying vec4 vR; varying vec3 vV;
#ifdef OUTLINE
uniform float uW; uniform float uBoil;
${NOISE}
#endif
void main(){
  vP=position; vR=aReg;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vN=normalMatrix*objectNormal;
  #ifdef OUTLINE
    float wob=vn(position*3.1+uBoil*7.3);
    transformed+=normalize(objectNormal)*uW*(.62+.8*wob);
  #endif
  vec4 mv=modelViewMatrix*vec4(transformed,1.);
  vV=mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;

const FRAG = /* glsl */`
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec4 vR; varying vec3 vV;
uniform vec3 cA,cB,cC,cEye,cInk; uniform float uPat; uniform float uBoil;
uniform vec3 uHC,uHR; uniform float uOpen; uniform vec2 uLook; uniform float uHappy; uniform float uDizzy; uniform float uMouth; uniform float uFlat;
${NOISE}
float aa(float d){float w=fwidth(d)*.75+1e-5;return smoothstep(w,-w,d);}
float ell(vec2 p,vec2 r){float k=length(p/r);return (k-1.)*min(r.x,r.y);}
// distance to an arc-ish curve y = c*x^2 between -w..w
float arc(vec2 p,float w,float c,float t){float x=clamp(p.x,-w,w);return length(p-vec2(x,c*(x*x-w*w)))-t;}

vec3 eyes(vec3 col,vec2 a,vec2 at,vec2 r,float big){
  float s=sign(a.x); vec2 e=vec2(abs(a.x)-at.x,a.y-at.y);
  e.x*=cos(a.y);
  if(uDizzy>.5){ // a slowly turning spiral
    vec2 q=e/r; float l=length(q), k=abs(fract(l*1.7+atan(q.y,q.x)*.159155-uDizzy)-.5)-.2;
    col=mix(col,cInk,aa(ell(e,r+.03))); return mix(col,mix(vec3(1.),cInk,aa(k*.12)),aa(ell(e,r)));
  }
  float o=clamp(uOpen,0.,1.);
  if(o<.22||uHappy>.5){
    float c=uHappy>.5?-3.8:3.2;
    return mix(col,cInk,aa(arc(e-vec2(0.,uHappy>.5?-.03:-.05),r.x*.85,c,.026)));
  }
  vec2 rr=vec2(r.x*(1.+.1*(1.-o)),r.y*o);
  col=mix(col,cInk,aa(ell(e,rr+.03)));
  vec2 lk=vec2(uLook.x*s,uLook.y)*vec2(.045,.04);
  float inside=aa(ell(e,rr));
  vec3 ir=mix(cEye,cEye*.62,smoothstep(-.05,.18,e.y));
  vec3 c2=mix(ir,cInk,aa(ell(e-lk,r*vec2(big,big*1.05))));
  vec2 hl=vec2(e.x*s,e.y)-vec2(-.055,.075)*(r.y/.2)-uLook*.02;
  c2=mix(c2,vec3(1.),aa(ell(hl,vec2(.052,.062)*(r.y/.2))));
  hl=vec2(e.x*s,e.y)-vec2(.055,-.085)*(r.y/.2);
  c2=mix(c2,vec3(1.),aa(ell(hl,vec2(.026,.026)*(r.y/.2))));
  return mix(col,c2,inside);
}

#if KIND==1
vec3 paint(vec3 p){
  float hd=vR.x+vR.z, tl=vR.y, lg=vR.w;
  vec3 q=normalize((p-uHC)/uHR); vec2 a=vec2(atan(q.x,q.z),asin(clamp(q.y,-1.,1.)));
  float n=vn(p*5.)-.5, n2=vn(p*2.6+4.)-.5;
  vec3 c=cA; float ax=abs(p.x);
  bool body=hd<.5&&tl<.03;
  // soft belly + muzzle in the light colour
  float belly=length((p-vec3(0.,.3,.12))/vec3(.33,.36,.62))-1.+n*.12;
  float muzz=min(ell(vec2(abs(a.x)-.13,a.y+.36),vec2(.22,.19)),ell(vec2(a.x,a.y+.5),vec2(.24,.22)));
  if(uPat<4.5||uPat>5.5){
    if(uPat>.5&&uPat<4.5||uPat>5.5){ if(hd<.5&&tl<.05) c=mix(c,cC,aa(belly)); if(hd>.5&&vR.z<.3) c=mix(c,cC,aa(muzz)); }
  }
  if(uPat>.5&&uPat<1.5){ // tabby
    if(hd>.5&&vR.z<.45){
      float st=ell(vec2(a.x,a.y-.86),vec2(.06,.33)); st=min(st,ell(vec2(abs(a.x)-.27+(a.y-.8)*.12,a.y-.82),vec2(.055,.22)));
      st=min(st,ell(vec2(abs(a.x)-1.28,a.y+.02-(abs(a.x)-1.28)*.35),vec2(.24,.055)));
      st=min(st,ell(vec2(abs(a.x)-1.3,a.y+.27-(abs(a.x)-1.3)*.35),vec2(.2,.05)));
      c=mix(c,cB,aa(st+n*.03));
    } else if(tl>.03){ float s=abs(fract(tl*5.2+.1)-.5)-.17; c=mix(c,cB,aa(s*.3+n*.02)); if(tl>.88)c=cB; }
    else { float s=abs(fract((p.z+.02+ax*.12+n2*.05)*3.6)-.5)-.17+smoothstep(.62,.42,p.y+n*.1)*.5; c=mix(c,cB,aa(s*.3));
      }
  } else if(uPat>1.5&&uPat<2.5){ // tuxedo
    if(hd>.5&&vR.z<.3){ float bl=ell(vec2(a.x,a.y-.05),vec2(.09+.0*a.y,.42)); c=mix(c,cC,aa(bl)); }
    if(p.y<.17+n*.05&&hd<.5&&tl<.05) c=cC;
    if(hd<.5&&tl<.05){float bib=length((p-vec3(0.,.72,.62))/vec3(.27,.36,.3))-1.+n*.15; c=mix(c,cC,aa(bib));}
    if(tl>.84) c=cC;
  } else if(uPat>2.5&&uPat<3.5){ // calico
    float m1=length(p-vec3(.42,1.62,.3))-.42+n2*.22; float m2=length(p-vec3(-.36,.86,-.38))-.34+n2*.2;
    float m3=length(p-vec3(-.5,1.56,.24))-.4+n2*.22; float m4=length(p-vec3(.34,.8,-.02))-.24+n2*.2;
    if(hd>.5?a.y>-.32:true){ c=mix(c,cB,aa(min(m1,m2))); c=mix(c,cInk*.6+vec3(.1,.08,.1),aa(min(m3,m4))); }
    if(tl>.03) c=mix(cA,cB,step(.45,tl+n*.1));
  } else if(uPat>3.5&&uPat<4.5){ // points
    float f=length((p-uHC-vec3(0.,-.1,.5))/vec3(.5,.42,.42))-1.+n*.16;
    c=cA; if(hd>.5) c=mix(c,cB,aa(f)); if(vR.z>.3) c=cB; if(tl>.03) c=cB; if(hd<.5&&p.y<.26+n*.08) c=cB;
  } else if(uPat>4.5&&uPat<5.5){ c=cA; }
  // ears
  if(vR.z>.42&&q.z>0.) { vec2 e=vec2(abs(p.x)-.4,p.y-1.8); float t=max(abs(e.x+e.y*.0)*1.75+e.y*.8-.13,-e.y-.17); if(vN.z>-.2) c=mix(c,vec3(1.,.66,.68),aa(t)*step(uHC.z-.02,p.z)); }
  // face
  if(hd>.5&&q.z>.0){
    c=mix(c,mix(c,vec3(1.,.36,.42),.6),aa(ell(vec2(abs(a.x)-.80,a.y+.29),vec2(.14,.08))));
    c=eyes(c,a,vec2(.49,.05),vec2(.215,.255),.70);
    vec2 m=a-vec2(0.,-.21);
    float mo=clamp(uMouth,0.,1.);
    if(mo>.1){ float om=ell(m-vec2(0.,-.13-.03*mo),vec2(.085,.03+.085*mo)); c=mix(c,cInk,aa(om-.02)); c=mix(c,vec3(.93,.36,.4),aa(om)); }
    float mw=min(arc(vec2(abs(m.x)-.075,m.y+.115),.075,5.,.018),max(abs(m.x)-.016,abs(m.y+.06)-.05));
    c=mix(c,cInk,aa(mw));
    float ns=ell(m,vec2(.07,.046)); c=mix(c,cInk,aa(ns-.018)); c=mix(c,vec3(1.,.52,.56),aa(ns));
  }
  // toe lines
  if(lg>.5&&p.y<.13&&vN.z>-9.){ float fx=ax-.23; float zf=p.z>-.1?.30:-.42; if(p.z>zf+.13){ float tline=max(abs(abs(fx)-.05)-.012,p.y-.1); c=mix(c,cInk,aa(tline)*.9);} }
  return c;
}
#elif KIND==2
vec3 paint(vec3 p){
  float hd=vR.x, n=vn(p*5.)-.5, n2=vn(p*2.6+4.)-.5; vec3 c=cA;
  vec3 q=normalize((p-uHC)/uHR); vec2 a=vec2(atan(q.x,q.z),asin(clamp(q.y,-1.,1.)));
  float belly=length((p-vec3(0.,.34,.2))/vec3(.42,.34,.6))-1.+n*.1;
  if(uPat<.5){ c=mix(c,cC,aa(belly)); }
  else if(uPat<1.5){ // mallard
    float yy=p.y-p.z*.12;
    c=mix(c,cC,aa(belly));
    float chest=length((p-vec3(0.,.72,.42))/vec3(.44,.36,.36))-1.+n*.08; c=mix(c,mix(cA*.72,vec3(.42,.2,.16),.45),aa(chest));
    c=mix(c,vec3(1.),aa(.93+n*.03-yy)); c=mix(c,cB,aa(1.0+n*.03-yy));
  } else if(uPat<2.5){ // patches
    float m=min(length(p-vec3(.28,.92,-.32))-.33,length(p-vec3(-.38,.62,.02))-.26)+n2*.2;
    m=min(m,length(p-vec3(-.16,1.72,.1))-.3+n2*.16); c=mix(c,cB,aa(m)); }
  else { // cap + saddle
    float cap=.42-a.y+n*.12+max(0.,a.x*a.x*.0); if(hd>.5) c=mix(c,cB,aa(cap));
    float sd=length((p-vec3(0.,.98,-.3))/vec3(.34,.3,.62))-1.+n*.14; if(hd<.5) c=mix(c,cB,aa(sd)); }
  if(hd>.4&&q.z>0.){
    c=mix(c,mix(c,vec3(1.,.4,.35),.5),aa(ell(vec2(abs(a.x)-.86,a.y+.27),vec2(.14,.09))));
    c=eyes(c,a,vec2(.6,.12),vec2(.165,.215),.8);
  }
  return c;
}
#elif KIND==3
vec3 paint(vec3 p){
  float hd=vR.x, n=vn(p*5.)-.5, n2=vn(p*2.6+4.)-.5; vec3 c=cA;
  vec3 q=normalize((p-uHC)/uHR); vec2 a=vec2(atan(q.x,q.z),asin(clamp(q.y,-1.,1.)));
  float belly=length((p-vec3(0.,.3,.2))/vec3(.4,.3,.5))-1.+n*.1;
  c=mix(c,cC,aa(belly));
  if(uPat>.5&&uPat<1.5){ // speckled
    vec3 g=p*5.2; vec3 id=floor(g); float d=9.;
    for(int i=0;i<8;i++){vec3 o=vec3(i&1,(i>>1)&1,i>>2)-.0; vec3 k=floor(g-.5)+o; vec3 r=vec3(h31(k),h31(k+7.),h31(k+13.)); d=min(d,length(g-k-.2-.6*r)-.17-.17*r.x);}
    if(!(hd>.5&&q.z>.35)) c=mix(c,cB,aa(d*.2));
  } else if(uPat>1.5&&uPat<2.5){ // hackle: scalloped cape
    float an=atan(p.x,p.z-.05); float yy=p.y-.92-.055*abs(sin(an*5.)); if(hd<.6) c=mix(c,cB,aa(-yy)*step(p.y,1.24));
  } else if(uPat>2.5){ // scallop feathers
    float r=p.y*6.; float row=floor(r); float an=atan(p.x,p.z)*3.2+mod(row,2.)*.5; vec2 f=vec2(fract(an)-.5,fract(r)-.0);
    float s=abs(length(f*vec2(1.05,1.)-vec2(0.,1.))-.78)-.07; if(hd<.45&&p.y<1.15) c=mix(c,cB,aa(s*.12)); }
  if(hd>.4&&q.z>0.){
    c=mix(c,mix(c,vec3(1.,.4,.35),.5),aa(ell(vec2(abs(a.x)-.92,a.y+.24),vec2(.15,.1))));
    c=eyes(c,a,vec2(.62,.12),vec2(.18,.22),.8);
  }
  return c;
}
#else
vec3 paint(vec3 p){
  vec3 c=cA;
  #if KIND==4
    // wing: long feather strokes
    float n=vn(p*5.)-.5;
    float e=p.y*.8-p.z*.9; float s=abs(fract(e*4.2+n*.12)-.5)-.44; float m=smoothstep(.12,-.1,p.z)*step(p.y,.12);
    c=mix(cA,cB,aa(-(p.z+.12)+n*.08>0.?-.01:.01)*uPat);
    c=mix(c,cInk,aa(-s*.2-.0)*.0);
    vec2 w=vec2(p.z+.2,p.y); float f=min(arc(w-vec2(-.02,-.02),.13,-2.,.014),min(arc(w-vec2(-.16,.05),.1,-2.,.013),arc(w-vec2(-.13,-.13),.1,-2.,.013)));
    c=mix(c,cInk,aa(f)*.85);
  #elif KIND==5
    c=mix(cA,cB,step(.0,sin(p.y*uPat+p.x*4.)));
  #elif KIND==6
    // spotted cloth
    vec3 g=p*7.; vec3 k=floor(g)+.5; c=mix(cA,cB,aa((length(g-k)-.26)*.14));
  #elif KIND==7
    // roof shingles
    float r=p.y*5.2; float row=floor(r); vec2 f=vec2(fract(p.z*2.6+mod(row,2.)*.5)-.5,fract(r));
    c=mix(c,cB,aa((abs(length(f*vec2(1.,.9)-vec2(0.,.95))-.72)-.085)*.18));
  #elif KIND==8
    // woven straw
    float an=atan(p.x,p.z); float w1=abs(fract(an*4.4+p.y*4.5+vn(p*3.)*.7)-.5)-.13, w2=abs(fract(an*3.7-p.y*5.5+vn(p*3.+7.)*.7)-.5)-.09;
    c=mix(c,cB,aa(w1*.2)*.8); c=mix(c,mix(cA,vec3(1.),.35),aa(w2*.2)*.7);
  #elif KIND==9
    // planks
    c=mix(c,cB,aa((abs(fract(p.x*2.6+.5)-.5)-.035)*.35)); c=mix(c,mix(cA,cB,.35),aa((abs(fract(p.x*7.+vn(p*vec3(6.,1.2,6.))*1.4)-.5)-.07)*.14)*.7);
  #endif
  return c;
}
#endif

void main(){
  vec3 p=vP+(vec3(vn(vP*4.+uBoil*3.),vn(vP*4.+9.+uBoil*3.),vn(vP*4.+19.))-.5)*.014;
  vec3 base=paint(p);
  if(uFlat>.5){gl_FragColor=vec4(base,1.);return;}
  vec3 N=normalize(vN);
  float wob=(vn(vP*4.5+uBoil*2.)-.5)*.16;
  float l=dot(N,normalize(vec3(-.36,.62,.70)))+wob;
  // painted blotches, like marker over paper
  float bl=vn(vP*3.3+2.)*.6+vn(vP*8.)*.4;
  base*=.975+.05*step(.5,bl);
  vec3 sh=base*vec3(.74,.66,.80)+vec3(.0,.0,.012);
  float lit=aa(-(l-.02)*.5);
  vec3 col=mix(sh,base,lit);
  // hatch marks along the shadow edge
  float hz=fract((vV.x*.9+vV.y)*9.+wob*1.2);
  float hatch=aa((abs(hz-.5)-.11)*.1)*aa((l-.02)*.4)*aa((-.32-l)*.4);
  col=mix(col,sh*vec3(.78,.72,.86),hatch*.75);
  // deepest tone
  col=mix(col,sh*vec3(.84,.8,.9),aa((l+.55)*.4));
  // top light, glossy
  col=mix(col,mix(base,vec3(1.,.99,.94),.34),aa((.93+wob*.3-l)*.4));
  gl_FragColor=vec4(col,1.);
}`;

const INKF = `precision highp float; uniform vec3 cInk; void main(){gl_FragColor=vec4(cInk,1.);}`;

export const col = (h) => new THREE.Color(h);

export function shared() {
  return {
    uBoil: { value: 0 }, uW: { value: 0.032 }, cInk: { value: col('#2b1a2e') },
    uOpen: { value: 1 }, uLook: { value: new THREE.Vector2() }, uHappy: { value: 0 }, uDizzy: { value: 0 }, uMouth: { value: 0 },
  };
}

export function toon(sh, kind, a = '#fff', b = '#000', c = '#fff', extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, defines: { KIND: kind },
    uniforms: {
      ...sh, cA: { value: col(a) }, cB: { value: col(b) }, cC: { value: col(c) }, cEye: { value: col('#7cc36a') },
      uPat: { value: 0 }, uHC: { value: new THREE.Vector3() }, uHR: { value: new THREE.Vector3(1, 1, 1) }, uFlat: { value: 0 }, ...extra,
    },
  });
}

export const ink = (sh, w) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader: INKF, defines: { OUTLINE: 1 }, side: THREE.BackSide, uniforms: w ? { ...sh, uW: { value: w } } : sh,
});

export const COMPOSITE = {
  vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uR; uniform float uBorder; uniform float uAlpha;
float ring(vec2 uv,float r){float m=0.;for(int i=0;i<32;i++){float a=float(i)*.19635;m=max(m,texture2D(tC,uv+vec2(cos(a),sin(a))*r*uPx).a);}return m;}
void main(){
  vec4 c=texture2D(tC,vUv);
  vec4 o=vec4(0.);
  if(uBorder>.5){
    float d=max(max(ring(vUv,uR),ring(vUv,uR*.72)),ring(vUv,uR*.4));
    // paper edge: a darker rim offset down so the sticker reads as having thickness
    vec2 off=vec2(-.18,.42)*uR*uPx;
    float e=max(ring(vUv+off,uR),ring(vUv+off,uR*.55));
    o=vec4(vec3(.66,.67,.76)*e,e);
    o=mix(o,vec4(vec3(1.)*d,d),d);
  }
  o=c+o*(1.-c.a);
  gl_FragColor=o*uAlpha;
}`,
};

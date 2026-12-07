/* Claude OS background gallery (Dec 2026). Every new background from the "background ideas" previews:
   real-glass pieces, anime scenery, and gouache paintings. bg.js picks these up from window.OSBG_EXTRA.
   Each entry: { name, group, from, scale (render resolution), src (shader body, uses COMMON from bg.js) }. */
/* Real glass: each shard is a convex solid cut by 7 planes. Rays are intersected exactly, bent on the way
   in and out (once per color for dispersion), and the sun is traced through each bevel to place the flecks. */
const GLASS = `
#define NS 7
const float TH=.05;
vec3 Ls;
vec3 ry(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }
vec3 rz(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z); }
void pl(float id,int k,float sz,out vec3 n,out float d){ float fk=float(k);
  if(k<2){ vec2 tl=(h2(vec2(id,fk+3.))-.5)*.12; n=normalize(vec3(tl,k==0?1.:-1.)); d=TH*(.75+.5*h1(vec2(id,fk+1.))); }
  else{ float a=(fk-2.)*1.2566+(h1(vec2(id,fk))-.5)*.85+id*2.; float bz=(h1(vec2(id,fk+9.))-.5)*1.3; n=normalize(vec3(cos(a),sin(a)*.55,bz)); d=sz*(.45+.55*h1(vec2(id,fk+5.))); } }
bool hitS(vec3 ro,vec3 rd,float id,float sz,out float tN,out vec3 nN,out float tF,out vec3 nF){
  tN=-1e5; tF=1e5; nN=vec3(0.,0.,1.); nF=vec3(0.,0.,1.);
  for(int k=0;k<7;k++){ vec3 n; float d; pl(id,k,sz,n,d); float dn=dot(n,rd), di=d-dot(n,ro);
    if(dn<-1e-5){ float t=di/dn; if(t>tN){ tN=t; nN=n; } }
    else if(dn>1e-5){ float t=di/dn; if(t<tF){ tF=t; nF=n; } }
    else if(di<0.) return false; }
  return tN<tF; }
vec3 bgT(vec3 pw,vec3 dw);
vec3 refrC(vec3 p1,vec3 lrd,vec3 n,float ior,float id,float sz,vec3 c,float th,float tl){
  vec3 r1=refract(lrd,n,1./ior); float tN,tF; vec3 nN,nF; hitS(p1,r1,id,sz,tN,nN,tF,nF);
  vec3 p2=p1+r1*tF; vec3 r2=refract(r1,-nF,ior); float len=tF;
  if(dot(r2,r2)<.5){ vec3 rb=reflect(r1,nF); hitS(p2,rb,id,sz,tN,nN,tF,nF); p2+=rb*tF; len+=tF; r2=refract(rb,-nF,ior); if(dot(r2,r2)<.5) r2=rb; }
  return bgT(c+rz(ry(p2,th),tl),rz(ry(r2,th),tl))*exp(-len*vec3(1.3,.3,.5)); }
vec3 thru(vec3 Ll,vec3 nin,vec3 nout,float ior){ vec3 d1=refract(-Ll,nin,1./ior); if(dot(d1,nout)<.03) return vec3(0.); return refract(d1,-nout,ior); }
`;
window.FX_GLASS = {
  spin: { name: "Spinning shards", group: "Glass and light", from: "Hanging glass turning in a sunbeam. The light is traced through every bevel, so the flecks on the wall are where they would really land.", scale: 0.45, src: GLASS + `
void geo(float fi,out vec3 c,out float th,out float tl,out float sz){ vec2 hh=h2(vec2(fi,2.7)); float asp=R.x/R.y;
  c=vec3((fi/6.-.5)*1.72*asp+(hh.x-.5)*.25+sin(T*.21+fi)*.015,(hh.y-.5)*.75+.1,.32+.4*h1(vec2(fi,4.4)));
  th=T*(.1+.16*h1(vec2(fi,5.)))*(mod(fi,2.)*2.-1.)+fi*1.7; tl=(hh.x-.5)*.5+sin(T*.17+fi*2.)*.03; sz=.13+.19*h1(vec2(fi,8.)); }
float band(vec2 P){ vec2 n=normalize(vec2(-.36,1.)); float dd=dot(P-vec2(0.,.08),n); float al=dot(P,vec2(n.y,-n.x));
  float b=smoothstep(.72,.6,abs(dd)); float bar=smoothstep(.018,.034,abs(dd+.1))*smoothstep(.02,.04,abs(fract(al*.62+.3)-.5)/.62);
  float dp=smoothstep(.3,.6,fbm(P*1.7+vec2(T*.02,sin(T*.11)*.12))); return b*bar*mix(1.,dp,.6); }
vec3 wallc(vec2 P,float sh){ float tex=fbm(P*8.)*.6+nz(P*90.)*.4; float bump=fbm(P*8.+vec2(.02,.03))-fbm(P*8.);
  vec3 alb=vec3(.76,.7,.62)*(.88+.22*tex); float lit=band(P)*sh;
  return alb*(vec3(.075,.082,.11)*(1.+bump*2.)+vec3(1.,.72,.42)*lit*(.52+bump*3.)); }
vec3 env(vec3 d){ float s=max(dot(d,Ls),0.);
  vec3 c=vec3(.03,.028,.03)+vec3(.1,.15,.26)*max(d.y,0.)*.7+vec3(.1,.07,.05)*max(-d.y,0.);
  return c+vec3(1.,.86,.66)*(smoothstep(.93,.975,s)*7.+pow(s,10.)*.6); }
vec3 bgT(vec3 pw,vec3 dw){ if(dw.z<-.001){ float t=-pw.z/dw.z; return wallc((pw+dw*t).xy,1.); } return env(dw); }
float shadow(vec2 P){ float s=1.; vec3 po=vec3(P,0.);
  for(int i=0;i<NS;i++){ float fi=float(i); vec3 c; float th,tl,sz; geo(fi,c,th,tl,sz); vec3 oc=po-c; float b=dot(oc,Ls);
    if(b*b-dot(oc,oc)+sz*sz*5.<0.) continue;
    float tN,tF; vec3 nN,nF; if(hitS(ry(rz(oc,-tl),-th),ry(rz(Ls,-tl),-th),fi,sz,tN,nN,tF,nF)&&tF>0.){
      float face=step(.8,abs(nN.z))*step(.8,abs(nF.z)); s*=mix(.28,.84,face); } }
  return s; }
vec3 flecks(vec2 P){ vec3 acc=vec3(0.);
  for(int i=0;i<NS;i++){ float fi=float(i); vec3 c; float th,tl,sz; geo(fi,c,th,tl,sz);
    vec3 Ll=ry(rz(Ls,-tl),-th); vec3 nin,nout; float din,dout; int kin=Ll.z>0.?0:1;
    pl(fi,kin,sz,nin,din); float ci=dot(nin,Ll); ci=max(ci,0.);
    vec3 Nw=rz(ry(nin,th),tl); vec3 Dm=reflect(-Ls,Nw);
    if(Dm.z<-.08){ vec2 a=c.xy+Dm.xy*(-c.z/Dm.z); vec2 e=(P-a)*vec2(1.,.6); acc+=vec3(1.,.9,.74)*smoothstep(sz*.9,sz*.45,length(e))*.3*ci; }
    vec3 nbk; float dbk; pl(fi,1-kin,sz,nbk,dbk);
    for(int jj=0;jj<15;jj++){ int j=2+jj-(jj/5)*5; pl(fi,j,sz,nout,dout); vec3 dr,db; float cj=ci;
      if(jj<5){ dr=thru(Ll,nin,nout,1.46); db=thru(Ll,nin,nout,1.56); }
      else if(jj<10){ cj=dot(nout,Ll); if(cj<.08) continue; dr=thru(Ll,nout,nbk,1.46); db=thru(Ll,nout,nbk,1.56); cj*=.8; }
      else{ int j2=j+2>6?j-3:j+2; vec3 n2; float d2; pl(fi,j2,sz,n2,d2); cj=dot(n2,Ll); if(cj<.08) continue; dr=thru(Ll,n2,nout,1.46); db=thru(Ll,n2,nout,1.56); cj*=.9; }
      if(dot(dr,dr)<.5||dot(db,db)<.5) continue;
      vec3 Dr=rz(ry(dr,th),tl), Db=rz(ry(db,th),tl); if(Dr.z>-.08||Db.z>-.08) continue;
      vec3 q=c+rz(ry(nout*dout*.85,th),tl);
      vec2 a=q.xy+Dr.xy*(-q.z/Dr.z), b=q.xy+Db.xy*(-q.z/Db.z);
      vec2 pa=P-a, ba=b-a; float L2=dot(ba,ba)+1e-5; float hc=clamp(dot(pa,ba)/L2,0.,1.); float dist=length(pa-ba*hc);
      float w=sz*(.1+.16*h1(vec2(fi,float(jj))));
      float m=smoothstep(w,w*.35,dist); float sat=clamp(sqrt(L2)/(w*1.3),0.,1.);
      float foc=1./(1.+length(a-q.xy)*.6);
      acc+=mix(vec3(1.,.95,.85),spec(1.-hc*.67),sat)*m*(.35+cj)*foc*1.5; } }
  return acc; }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; vec3 ro=vec3(0.,0.,3.); vec3 rd=normalize(vec3(uv,-1.5));
  Ls=normalize(vec3(-.5+.12*sin(T*.02),.52,.68));
  vec2 P=(ro+rd*(-ro.z/rd.z)).xy; vec3 base=wallc(P,1.);
  vec3 col=wallc(P,shadow(P))+flecks(P)*(.55+.45*base/max(base.r,.001))*.9;
  float best=1e5, bid=-1.; vec3 bn=vec3(0.);
  for(int i=0;i<NS;i++){ float fi=float(i); vec3 c; float th,tl,sz; geo(fi,c,th,tl,sz);
    vec2 sp=c.xy*1.5/(3.-c.z); if(uv.y>sp.y) col=mix(col,vec3(.03),smoothstep(1.6/R.y,0.,abs(uv.x-sp.x))*.55);
    vec3 oc=ro-c; float b=dot(oc,rd); if(b*b-dot(oc,oc)+sz*sz*5.<0.) continue;
    float tN,tF; vec3 nN,nF; if(hitS(ry(rz(oc,-tl),-th),ry(rz(rd,-tl),-th),fi,sz,tN,nN,tF,nF)&&tN>0.&&tN<best){ best=tN; bid=fi; bn=nN; } }
  if(bid>-.5){ vec3 c; float th,tl,sz; geo(bid,c,th,tl,sz);
    vec3 lro=ry(rz(ro-c,-tl),-th), lrd=ry(rz(rd,-tl),-th); vec3 p1=lro+lrd*best;
    float F=.04+.96*pow(1.-max(dot(-lrd,bn),0.),5.);
    vec3 rc=env(rz(ry(reflect(lrd,bn),th),tl));
    vec3 tr=vec3(refrC(p1,lrd,bn,1.47,bid,sz,c,th,tl).r,refrC(p1,lrd,bn,1.5,bid,sz,c,th,tl).g,refrC(p1,lrd,bn,1.535,bid,sz,c,th,tl).b);
    float bev=1.-step(.8,abs(bn.z)); col=mix(tr,rc,F)+vec3(.012,.016,.02)+vec3(1.,.8,.55)*bev*.1*band((c+rz(ry(p1,th),tl)).xy+vec2(.3,-.3)); }
  gl_FragColor=vec4(finish(col,uv),1.); }` },
  train: { name: "Light train", group: "Glass and light", from: "One small light gliding around a dark floor full of standing glass. Shadows and color are traced through each piece from wherever the light is right now.", scale: 0.45, src: GLASS + `
#define NT 32
vec3 Lp;
vec2 loopP(float a){ float r=1.+.17*sin(a*3.+.5); return vec2(cos(a)*1.8,sin(a)*.85)*r; }
void geoT(float fi,out vec3 c,out float th,out float tl,out float sz,out vec3 tint){ vec2 hh=h2(vec2(fi,7.7)); float a=hh.x*6.28318+fi*.7;
  float f=hh.y<.42?.1+hh.y*1.5:1.27+(hh.y-.42)*.95; vec2 s=loopP(a)*f; sz=.15+.17*h1(vec2(fi,8.));
  c=vec3(s.x,sz*.95,s.y); th=hh.y*6.28318+fi*2.3+sin(T*.05+fi)*.06; tl=(hh.x-.5)*.35;
  tint=mix(vec3(1.),spec(h1(vec2(fi,3.))),.55); }
vec3 lampOn(vec3 p,vec3 n){ vec3 L=Lp-p; float d2=dot(L,L); float nl=max(dot(n,L)/sqrt(d2),0.); return vec3(1.,.9,.74)*(.55+.45*nl)*1.5/(.3+d2*.55); }
vec3 floorAlb(vec2 q){ float sp=nz(q*170.), bl=fbm(q*3.); return vec3(.34,.35,.38)*(.78+.3*bl)*(.9+.2*sp)+vec3(.1)*pow(nz(q*90.+7.),9.); }
vec3 bgT(vec3 pw,vec3 dw){ vec3 c=vec3(.006,.007,.012)+vec3(.02,.03,.055)*max(dw.y,0.);
  if(dw.y<-.001){ float t=-pw.y/dw.y; vec3 p=pw+dw*t; c=floorAlb(p.xz)*(vec3(.012,.014,.02)+lampOn(p,vec3(0.,1.,0.))); }
  vec3 tl=Lp-pw; float dl=length(tl); float s=max(dot(dw,tl/dl),0.); c+=vec3(1.,.9,.75)*(pow(s,900.)*60.+pow(s,60.)*1.2)/(1.+dl*dl*.6); return c; }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
  vec3 ro=vec3(sin(T*.013)*.4,3.5,3.), ta=vec3(0.,.0,-.02); vec3 fw=normalize(ta-ro), rt=normalize(cross(fw,vec3(0.,1.,0.))), up=cross(rt,fw);
  vec3 rd=normalize(fw*1.55+rt*uv.x+up*uv.y);
  float la=T*.085; vec2 lp2=loopP(la); Lp=vec3(lp2.x,.13,lp2.y);
  vec3 col=vec3(.006,.007,.012); float tfl=1e5;
  if(rd.y<-.001){ tfl=-ro.y/rd.y; vec3 p=ro+rd*tfl; vec3 L=Lp-p; float dl=length(L); vec3 ld=L/dl; vec3 sh=vec3(1.);
    for(int i=0;i<NT;i++){ float fi=float(i); vec3 c; float th,tl,sz; vec3 tint; geoT(fi,c,th,tl,sz,tint); vec3 oc=p-c; float b=dot(oc,ld);
      if(b*b-dot(oc,oc)+sz*sz*5.<0.) continue;
      float tN,tF; vec3 nN,nF; if(hitS(ry(rz(oc,-tl),-th),ry(rz(ld,-tl),-th),fi,sz,tN,nN,tF,nF)&&tF>0.&&tN<dl){
        float face=step(.8,abs(nN.z))*step(.8,abs(nF.z));
        float x=clamp((tF-max(tN,0.))/(TH*3.),0.,1.); vec3 rb=spec(1.-x*.67)*1.25;
        float k=fract(dot(nN-nF,vec3(2.3,.7,1.9))*1.3);
        sh*=mix(mix(vec3(.1),rb*1.5,step(.3,k)),mix(vec3(.95),tint*1.25,.7),face); } }
    float dm=9.; vec2 pa=loopP(0.); for(int i=1;i<=40;i++){ vec2 pb=loopP(float(i)*.15708); vec2 e=pb-pa, w=p.xz-pa; dm=min(dm,length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.))); pa=pb; }
    vec3 alb=floorAlb(p.xz); alb=mix(alb,vec3(.6,.6,.66),smoothstep(.02,.008,dm)*.8);
    col=alb*(vec3(.012,.014,.02)+lampOn(p,vec3(0.,1.,0.))*sh);
    vec3 rr=reflect(rd,vec3(0.,1.,0.)); vec3 tl2=Lp-p; float s=max(dot(rr,normalize(tl2)),0.); col+=vec3(1.,.9,.75)*pow(s,40.)*.5/(1.+dot(tl2,tl2)); }
  float best=tfl, bid=-1.; vec3 bn=vec3(0.);
  for(int i=0;i<NT;i++){ float fi=float(i); vec3 c; float th,tl,sz; vec3 tint; geoT(fi,c,th,tl,sz,tint);
    vec3 oc=ro-c; float b=dot(oc,rd); if(b*b-dot(oc,oc)+sz*sz*5.<0.) continue;
    float tN,tF; vec3 nN,nF; if(hitS(ry(rz(oc,-tl),-th),ry(rz(rd,-tl),-th),fi,sz,tN,nN,tF,nF)&&tN>0.&&tN<best){ best=tN; bid=fi; bn=nN; } }
  if(bid>-.5){ vec3 c; float th,tl,sz; vec3 tint; geoT(bid,c,th,tl,sz,tint);
    vec3 lro=ry(rz(ro-c,-tl),-th), lrd=ry(rz(rd,-tl),-th); vec3 p1=lro+lrd*best; vec3 pw=ro+rd*best; vec3 nw=rz(ry(bn,th),tl);
    float F=.04+.96*pow(1.-max(dot(-lrd,bn),0.),5.);
    vec3 rc=bgT(pw,reflect(rd,nw));
    vec3 tr=vec3(refrC(p1,lrd,bn,1.47,bid,sz,c,th,tl).r,refrC(p1,lrd,bn,1.5,bid,sz,c,th,tl).g,refrC(p1,lrd,bn,1.535,bid,sz,c,th,tl).b);
    float bev=1.-step(.8,abs(bn.z)); vec3 L=Lp-pw; float d2=dot(L,L);
    float sl=pow(max(dot(reflect(rd,nw),normalize(L)),0.),180.); vec3 ec=mix(tint,spec(dot(bn,vec3(1.7,2.3,.9))+bid*.3),.6);
    col=mix(tr*mix(vec3(1.),tint,.25),rc,F)+ec*(lampOn(pw,nw)+lampOn(pw,-nw))*(.008+.14*bev)+vec3(1.,.93,.8)*sl*6./(1.+d2*.4); }
  vec3 v=Lp-ro; float z=dot(v,fw); vec2 sp=vec2(dot(v,rt),dot(v,up))*1.55/z; vec2 dq=uv-sp; float occ=best<length(v)-.05?.35:1.;
  col+=vec3(1.,.92,.78)*(exp(-dot(dq,dq)*5000.)*4.+exp(-length(dq)*16.)*.45+exp(-abs(dq.y)*60.-abs(dq.x)*5.)*.25)*occ;
  gl_FragColor=vec4(finish(col,uv),1.); }` },
};

window.FX_LIGHT = {
  suncatcher: { name: "Suncatcher", group: "Glass and light", from: "The one you liked, turned up: a faceted crystal swinging on a thread, more flecks, dust in the beam, a real wood desk.", scale: 0.6, src: `
float wood(vec2 p){ float ring=fbm(vec2(p.x*.9,p.y*5.)+fbm(p*vec2(.5,2.))*1.3); float fine=fbm(vec2(p.x*6.,p.y*120.)); return ring*.86+fine*.14; }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; float px=1.5/R.y;
  float sw=sin(T*.5)*.05+sin(T*.31)*.03; float tw=T*.09+sin(T*.23)*.5;
  vec2 piv=vec2(-.17*asp,.75); vec2 c=piv+vec2(sin(sw),-cos(sw))*.72;
  float wg=wood(uv*vec2(1.,1.)+vec2(3.,1.)); vec3 wd=mix(vec3(.24,.13,.07),vec3(.46,.28,.15),smoothstep(.2,.8,wg)); wd*=.82+.3*fbm(uv*3.+9.);
  float ws=wood(uv+vec2(3.004,1.004))-wg;
  vec2 n=normalize(vec2(-.42,1.)); float dd=dot(uv-vec2(0.,.03*sin(T*.03)),n); float al=dot(uv,vec2(n.y,-n.x));
  float shaft=smoothstep(.27,.2,abs(dd-.02))*smoothstep(.006,.016,abs(dd+.07))*smoothstep(.008,.02,abs(fract(al*.9+.2)-.5)/.9);
  float leafs=smoothstep(.28,.55,fbm(uv*2.2+vec2(T*.03,sin(T*.13)*.1))); shaft*=mix(1.,leafs,.5);
  vec3 col=wd*(vec3(.09,.085,.1)+vec3(1.,.66,.32)*shaft*(.95+ws*9.));
  vec2 sp=c+vec2(.11,-.09); float shd=smoothstep(.05,.02,length((uv-sp)*vec2(1.,1.2))); col*=1.-.45*shd*shaft;
  for(int i=0;i<90;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,3.3)); float lay=mod(fi,3.)-1.;
    float an=hh.x*6.28318+tw*(1.+.5*lay)+sw*2.; float rad=.06+.95*pow(hh.y,.8);
    vec2 dr=vec2(cos(an),sin(an)); vec2 pos=c+vec2(.11,-.09)+dr*rad*vec2(1.,.8); vec2 p=uv-pos;
    float L=.012+.04*h1(vec2(fi,9.)); if(dot(p,p)>L*L*4.) continue;
    float al2=dot(p,dr), pe=dot(p,vec2(-dr.y,dr.x)); float wdt=L*(.25+.4*hh.x);
    float kind=h1(vec2(fi,5.5));
    float m=kind<.6?smoothstep(1.,.35,abs(al2)/L)*smoothstep(1.,.3,abs(pe)/wdt):exp(-al2*al2/(L*L)*3.-pe*pe/(wdt*wdt)*3.);
    float gl=pow(.5+.5*sin(tw*(3.+hh.x*5.)+fi*3.1),2.);
    vec3 sc=mix(spec(1.-clamp(al2/L*.5+.5,0.,1.)*.67),vec3(1.,.96,.88),kind>.85?.8:.08);
    col+=sc*m*(.2+gl)*1.25*(.55+.45*wd/max(wd.r,.01)); }
  vec2 p=uv-c; float d=length(p); float a=atan(p.y,p.x)+tw;
  float thr=smoothstep(px*1.2,0.,abs(dot(uv-piv,vec2(cos(sw),sin(sw)))))*step(c.y,uv.y)*step(uv.y,piv.y); col=mix(col,vec3(.75,.72,.68)*(.25+shaft),thr*.6);
  float rr=.052; if(d<rr){ float k=6.28318/8.; float fa=floor(a/k+.5)*k; float ring=floor(d/rr*2.4);
    vec2 fn=vec2(cos(fa+ring*.4),sin(fa+ring*.4)); float fl=pow(max(dot(fn,vec2(cos(tw*2.3),sin(tw*2.3))),0.),6.);
    float fl2=pow(.5+.5*sin(fa*3.+ring*2.+tw*4.),8.);
    vec3 body=mix(vec3(.5,.42,.36)*(.5+shaft),spec(fa*.16+ring*.21+tw*.2),.35+.4*fl2)*(.35+1.6*fl+.9*fl2);
    float edge=smoothstep(.012,.0,abs(fract(a/k+.5)-.5)*d)+smoothstep(.004,0.,abs(fract(d/rr*2.4)-.5)*rr*.4)*.5;
    body+=vec3(1.)*edge*.25+vec3(1.,.97,.9)*pow(fl,3.)*2.5;
    col=mix(col,body,smoothstep(rr,rr-px*1.5,d)); }
  float star=pow(abs(cos(a*2.)),60.)*exp(-d*9.)+pow(abs(cos(a*4.+.6)),120.)*exp(-d*14.)*.7;
  col+=mix(vec3(1.),spec(a/6.28318),.35)*(star*.8+exp(-d*d*2500.)*.9+exp(-d*16.)*.16)*(.4+shaft*.6+.3);
  for(int i=0;i<34;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,12.7)); vec2 mp=vec2((hh.x-.5)*asp*1.1,(hh.y-.5)*1.1)+vec2(sin(T*.07+fi)*.05+T*.004*(hh.x-.5),cos(T*.05+fi*1.3)*.04);
    mp=mod(mp+vec2(asp*.55,.55),vec2(asp*1.1,1.1))-vec2(asp*.55,.55); float md=length(uv-mp);
    float inb=smoothstep(.27,.15,abs(dot(mp,n)-.02)); col+=vec3(1.,.85,.6)*exp(-md*md*90000.)*inb*(.5+.5*sin(T*.9+fi*2.))*.9; }
  gl_FragColor=vec4(finish(col,uv),1.); }` },
  drops: { name: "Reaction drops", group: "Glass and light", from: "Not one drop now: a handful of water drops that drift, touch and merge, with color blooming through them and slowly changing over time.", scale: 0.5, src: `
float fld(vec2 p){ float f=0.; for(int i=0;i<10;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,5.1));
    vec2 c=(hh-.5)*vec2(R.x/R.y*.9,.72)+vec2(sin(T*.05*(.6+hh.x)+fi*2.),cos(T*.043*(.6+hh.y)+fi*3.3))*.13;
    float r=.1+.13*h1(vec2(fi,2.2)); vec2 d=p-c; f+=exp(-dot(d,d)/(r*r)*1.6); } return f; }
float hgt(vec2 p){ return sqrt(clamp((fld(p)-.42)*1.5,0.,1.)); }
vec3 ink(vec2 q,out float m){ vec2 w=vec2(fbm(q*1.4+vec2(0.,T*.05)),fbm(q*1.4+vec2(5.2,-T*.045)));
  float f=fbm(q*1.2+w*2.4+T*.014), g=fbm(q*2.2-w*1.7+3.); float cyc=T*.012;
  float bloom=.5+.5*sin(T*.07+fbm(q*.6)*6.); m=smoothstep(.3+.2*bloom,.62+.1*bloom,f);
  vec3 a=spec(cyc+.6), b=spec(cyc+.82), c=spec(cyc+.38);
  vec3 col=mix(a*vec3(.45,.9,1.)+.05,b*.55,smoothstep(.45,.7,f)); col=mix(col,c*.8,smoothstep(.5,.8,g)*.7); col=mix(col,vec3(.02,.02,.05),smoothstep(.76,.95,f));
  col=mix(col,pal(f+g),C*.7);
  return col*m*1.3+mix(vec3(.75,.95,1.),a,.3)*pow(max(0.,1.-abs(f-(.36+.2*bloom))*12.),2.)*.4; }
vec3 paper(vec2 p){ float fib=fbm(p*vec2(60.,18.))*.5+fbm(p*vec2(14.,70.)+3.)*.5; return vec3(.105,.11,.125)*(.75+.5*fib)*(.9+.2*fbm(p*4.)); }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float e=.004;
  float h=hgt(uv); vec2 gr=vec2(hgt(uv+vec2(e,0.))-hgt(uv-vec2(e,0.)),hgt(uv+vec2(0.,e))-hgt(uv-vec2(0.,e)))/(2.*e);
  vec2 Ld=normalize(vec2(-.6,.75)); vec3 L3=normalize(vec3(Ld*.8,.75));
  vec3 col=paper(uv)*(.75+.5*dot(Ld,vec2(.3,.4)));
  float sh=hgt(uv+Ld*.035); float sh2=hgt(uv+Ld*.07); col*=1.-.55*smoothstep(0.,.5,sh)*(1.-step(.001,h))-.2*smoothstep(0.,.5,sh2)*(1.-step(.001,h));
  float m0; vec3 cs=ink(uv*2.2+Ld*.2,m0); col+=(cs+vec3(.25,.3,.34)*.5)*smoothstep(.0,.6,sh)*smoothstep(.9,.2,sh)*(1.-step(.001,h))*1.1;
  if(h>.001){ vec3 n=normalize(vec3(-gr*.11,1.)); vec2 q=uv-gr*h*.012; float m; vec3 k=ink(q*2.2,m);
    vec3 under=paper(q*.8)*(.55+.3*h); vec3 inside=mix(under,under*.25+k,clamp(m+.15,0.,1.))+k*.35;
    float ca=pow(max(dot(normalize(gr+1e-5),Ld),0.),2.)*smoothstep(.0,.5,length(gr)*.1); inside+=(k*1.6+vec3(.3,.36,.4))*ca*.55*h;
    float fr=pow(1.-n.z,2.); inside+=vec3(.5,.62,.75)*fr*.5;
    vec3 H=normalize(L3+vec3(0.,0.,1.)); float sp=pow(max(dot(n,H),0.),900.)*9.+pow(max(dot(n,H),0.),60.)*.18;
    vec3 H2=normalize(normalize(vec3(.7,-.5,.6))+vec3(0.,0.,1.)); sp+=pow(max(dot(n,H2),0.),200.)*.6;
    inside+=vec3(1.,.98,.95)*sp;
    col=mix(col,inside,smoothstep(0.,.12,h)); }
  gl_FragColor=vec4(finish(col,uv),1.); }` },

  plume: { name: "Blue ember", group: "Glass and light", from: "Reworked as a backdrop: a slow fountain of sparks that cool from gold to violet to blue, each one its own streak, lighting smoke and the ground.", scale: 0.6, src: `
vec2 ppos(float fi,float cyc,float age,vec2 o,float lean){ vec2 hh=h2(vec2(fi,cyc)); float an=1.5708+lean+(hh.x-.5)*.85; float sp=.7+.95*hh.y;
  float t=age*(1.6+h1(vec2(fi,3.))); vec2 v=vec2(cos(an),sin(an))*sp; float k=1.3;
  return o+v*(1.-exp(-k*t))/k+vec2(lean*.25*t*t,-.11*t*t)+vec2(sin(t*3.+fi)*.01,0.); }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y;
  float lean=sin(T*.13)*.42+sin(T*.057)*.25; vec2 o=vec2(sin(T*.021)*.2*asp,-.43);
  vec2 p=uv-o; float a=1.5708+lean*(1.+p.y*.9); vec2 dv=vec2(cos(a),sin(a)); float s=dot(p,dv), r=dot(p,vec2(-dv.y,dv.x));
  r+=(fbm(vec2(s*2.2-T*.6,T*.12))-.5)*.3*s; float w=.035+.4*s; float x=r/w; float along=smoothstep(-.02,.05,s)*exp(-s*1.25);
  float nn=fbm(vec2(x*2.,s*5.-T*1.8)); float body=exp(-x*x*1.7)*along*(.35+nn);
  float e=abs(x)+s*.5; vec3 hot=vec3(1.,.84,.5), mid=vec3(.74,.4,1.), cool=vec3(.1,.22,1.);
  vec3 fc=mix(hot,mid,smoothstep(.05,.6,e)); fc=mix(fc,cool,smoothstep(.5,1.3,e)); fc=mix(fc,pal(e*.5+T*.01),C*.7);
  float smoke=fbm(uv*1.6+vec2(T*.02,-T*.05)); float gd=length(p*vec2(.7,1.6));
  vec3 col=vec3(.01,.008,.016)+vec3(.1,.08,.22)*smoke*exp(-length(p*vec2(.55,.8))*1.5)*.6;
  float gy=smoothstep(-.3,-.5,uv.y); float rock=fbm(vec2(uv.x*7.,uv.y*22.))*.6+nz(uv*90.)*.4;
  col+=mix(vec3(.6,.16,.05),vec3(.25,.2,.6),smoothstep(.1,.7,gd))*exp(-gd*2.6)*gy*(.3+.9*rock);
  col+=fc*body*1.25;
  for(int i=0;i<120;i++){ float fi=float(i); float per=2.+1.8*h1(vec2(fi,1.7)); float ph=(T+h1(vec2(fi,9.1))*per)/per; float cyc=floor(ph), age=fract(ph);
    vec2 p1=ppos(fi,cyc,age,o,lean), p0=ppos(fi,cyc,max(age-.035,0.),o,lean);
    vec2 pa=uv-p0, ba=p1-p0; float hcl=clamp(dot(pa,ba)/(dot(ba,ba)+1e-6),0.,1.); float d=length(pa-ba*hcl);
    float wd=.0014+.0024*h1(vec2(fi,4.)); float m=exp(-d*d/(wd*wd))*hcl+exp(-d*d/(wd*wd*30.))*.06;
    vec3 sc=mix(vec3(1.,.9,.6),vec3(.8,.45,1.),smoothstep(.1,.45,age)); sc=mix(sc,vec3(.2,.35,1.),smoothstep(.4,.85,age));
    float tw=.7+.3*sin(T*20.+fi*7.); col+=sc*m*smoothstep(0.,.04,age)*pow(1.-age,1.3)*2.6*tw; }
  col+=vec3(1.,.9,.62)*(exp(-dot(p,p)*500.)*1.6+exp(-length(p)*7.)*.22);
  gl_FragColor=vec4(finish(col,uv),1.); }` },

  wall: { name: "Light wall", group: "Glass and light", from: "Re-watched frame by frame. Fixed white arcs cover the wall, and the light picks a path through them: lines draw themselves across, then re-route into circles and waves.", scale: 0.6, src: `
const float PER=34.;
float cellO(vec2 id,float tt){ float ep=floor(tt/PER); float m=mod(ep,3.); float r=step(.5,h1(id+ep*7.3)); float ch=mod(id.x+id.y,2.);
  return m<.5?r:(m<1.5?ch:mod(id.x,2.)); }
float arcD(vec2 q,vec2 cn){ vec2 sg=-sign(cn); vec2 a=q*sg; float an=clamp(atan(a.y,a.x),.11,1.4608); return length(a-.5*vec2(cos(an),sin(an))); }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float S=.2; vec2 gp=uv/S+vec2(.5,.0); vec2 id=floor(gp); vec2 f=fract(gp)-.5; float w=.05;
  vec3 warm=mix(vec3(1.,.5,.08),pal(.05),C), cold=mix(vec3(.05,.65,1.),pal(.55),C), deep=mix(vec3(.2,.2,1.),pal(.7),C);
  float tex=fbm(uv*7.)*.6+nz(uv*120.)*.4; vec3 alb=mix(vec3(.8,.77,.72),vec3(.9,.88,.84),LM)*(.9+.14*tex);
  float du=min(min(arcD(f-vec2(-.5,-.5),vec2(-.5,-.5)),arcD(f-vec2(.5,.5),vec2(.5,.5))),min(arcD(f-vec2(-.5,.5),vec2(-.5,.5)),arcD(f-vec2(.5,-.5),vec2(.5,-.5))));
  vec2 f2=f+vec2(.03,.045); float ds=min(min(arcD(f2-vec2(-.5,-.5),vec2(-.5,-.5)),arcD(f2-vec2(.5,.5),vec2(.5,.5))),min(arcD(f2-vec2(-.5,.5),vec2(-.5,.5)),arcD(f2-vec2(.5,-.5),vec2(.5,-.5))));
  vec3 glow=vec3(0.); vec3 core=vec3(0.); float cm=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 off=vec2(float(i),float(j)); vec2 nid=id+off;
    float tt=T-(nid.x*.8+nid.y*.3)*.75+60.; float ep=floor(tt/PER); float age=tt-ep*PER;
    float o=cellO(nid,tt); float reg=nz(nid*.33+vec2(ep*3.1,T*.012));
    float on=smoothstep(.36,.42,abs(reg-.5)*2.+.12*h1(nid+ep));
    vec3 tc=reg>.5?warm:mix(cold,deep,step(.72,h1(nid*1.7+ep)));
    float rip=.72+.28*sin(length(nid*S-vec2(sin(T*.05),cos(T*.04))*.5)*7.-T*.9);
    float br=on*rip*smoothstep(0.,1.2,age)*(1.-smoothstep(PER-2.5,PER-.5,age))+exp(-age*1.1)*1.6*step(.02,age);
    if(br<.01) continue;
    vec2 c1=o<.5?vec2(-.5,-.5):vec2(-.5,.5), c2=-c1; vec2 q=f-off;
    float d=min(arcD(q-c1,c1),arcD(q-c2,c2)); float dd=max(d-w,0.);
    vec3 lc=mix(tc,vec3(1.,.95,.85),clamp(exp(-age*1.1)*1.2,0.,.8));
    glow+=lc*br*(exp(-dd*9.)*.7+exp(-dd*2.8)*.26)*smoothstep(.95,.5,dd);
    float cr=smoothstep(w,w*.72,d); core=mix(core,mix(lc,vec3(1.),.45+.3*smoothstep(w*.7,0.,d))*br*1.5,cr*step(cm,br)); cm=max(cm,cr*br); }
  vec3 col=alb*(mix(vec3(.085,.085,.1),vec3(.42,.41,.4),LM)+glow*mix(1.25,.6,LM));
  col*=1.-.3*smoothstep(w*1.25,w*.5,ds)*(1.-smoothstep(w,w*.7,du));
  float tube=smoothstep(w,w*.75,du); vec3 un=alb*(mix(vec3(.16,.16,.18),vec3(.6),LM)+glow*1.1)*(1.05+.25*smoothstep(w,0.,du));
  col=mix(col,un,tube); col=mix(col,core,clamp(cm,0.,1.));
  col*=B*(1.-.25*dot(uv,uv)); col=1.-exp(-col*1.5); gl_FragColor=vec4(col,1.); }` },
};

/* Anime-style scenery. Flat painted color, cel-shaded clouds and foliage, big light. Not realistic on purpose. */
const ANI = `
vec3 cel(vec3 c,float n,float k){ return mix(c,floor(c*k+.5+n*.6)/k,.5); }
float star4(vec2 d,float a,float b){ return exp(-abs(d.x)*a)*exp(-abs(d.y)*b)+exp(-abs(d.y)*a)*exp(-abs(d.x)*b); }
`;
window.FX_ANIME = {
  cloudsea: { name: "Above the clouds", group: "Anime scenery", from: "The sunrise-over-a-sea-of-clouds shot from your reel: gold rims, violet shadows, a comet crossing.", scale: 0.6, src: ANI + `
float ch(vec2 p){ return fbm(p*2.)+fbm(p*5.3+3.)*.28; }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; float hor=.04; vec2 su=vec2(-.07*asp,hor+.014); float y=uv.y-hor; vec3 col;
  float br=fbm(uv*vec2(26.,80.));
  if(y>0.){ float t=y/(.5-hor);
    col=mix(vec3(1.,.66,.26),vec3(.98,.47,.5),smoothstep(0.,.1,t)); col=mix(col,vec3(.36,.45,.93),smoothstep(.06,.36,t)); col=mix(col,vec3(.06,.11,.45),smoothstep(.3,1.,t));
    vec2 sc=floor(uv*210.); col+=vec3(.9,.95,1.)*pow(h1(sc),140.)*smoothstep(.3,.9,t)*(.6+.4*sin(T*2.+h1(sc)*40.))*1.5;
    float ci=fbm(vec2(uv.x*1.1+T*.006,y*13.+2.)); float cm=smoothstep(.48,.6,ci)*smoothstep(0.,.06,t)*smoothstep(.62,.2,t);
    float cl=smoothstep(.6,.68,ci)+exp(-length(uv-su)*2.2);
    col=mix(col,mix(vec3(.5,.34,.68),vec3(1.,.78,.5),clamp(cl,0.,1.)),cm*.85);
  } else { float z=1./(-y+.006); vec2 pc=vec2(uv.x*z,z)*.2+vec2(T*.004,T*.012);
    float h=ch(pc), h2=ch(pc+vec2(0.,.05)), h3=ch(pc+vec2(.04,.02));
    float crest=smoothstep(-.015,.05,h-h2); float side=smoothstep(-.02,.04,h-h3); float dep=smoothstep(.4,.85,h);
    vec3 shd=mix(vec3(.09,.1,.36),vec3(.3,.27,.62),dep); shd=mix(shd,vec3(.5,.36,.7),side*.5);
    vec3 lit=mix(vec3(1.,.5,.28),vec3(1.,.86,.6),dep);
    col=mix(shd,lit,crest*smoothstep(.45,.7,h)); col=cel(col,br,9.);
    float hz=exp(y*8.); col=mix(col,vec3(1.,.68,.38),hz*.8);
    col+=vec3(1.,.55,.25)*exp(-abs(uv.x-su.x)*4.)*exp(y*2.5)*.3*(.3+crest);
    float ray=pow(max(0.,sin((uv.x-su.x)*14.+y*9.+fbm(vec2(uv.x*3.,T*.03))*3.)),8.); col+=vec3(1.,.75,.5)*ray*exp(y*3.)*.12; }
  vec2 d=uv-su; float r=length(d);
  col+=vec3(1.,.92,.75)*(exp(-r*r*1200.)*2.5+exp(-r*8.)*.5)+vec3(1.,.85,.62)*(exp(-abs(d.x)*110.)*exp(-abs(d.y)*2.)*1.1+exp(-abs(d.y)*150.)*exp(-abs(d.x)*1.5)*.9);
  col+=vec3(.6,.8,1.)*exp(-pow(r-.24,2.)*1400.)*.07;
  float ct=fract(T/60.); vec2 dir=normalize(vec2(-.42,-.9)); vec2 hd=vec2(.2*asp,.62)+dir*ct*.75; vec2 q=uv-hd;
  float al=dot(q,-dir), pe=dot(q,vec2(-dir.y,dir.x)); float fade=smoothstep(0.,.1,ct)*smoothstep(1.,.75,ct)*step(hor,uv.y);
  col+=vec3(.85,.93,1.)*(exp(-pe*pe*60000.)*exp(-max(al,0.)*5.)*step(0.,al)*.9+exp(-dot(q,q)*20000.)*2.)*fade;
  col+=(br-.5)*.035; col*=B*(1.-.22*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },

  lake: { name: "Misty lake", group: "Anime scenery", from: "Painted dusk, grown up: pine slopes rim-lit in orange, pink mist rolling over a glowing lake.", scale: 0.6, src: ANI + `
float hill(float x,float id){ return id<.5?-.12+.34*smoothstep(.1,-1.15,x)+(fbm(vec2(x*2.2+3.,1.))-.5)*.09
  :id<1.5?-.47+.5*smoothstep(-.25,1.15,x)+(fbm(vec2(x*2.6+9.,2.))-.5)*.08:-.115+.05*smoothstep(-.2,-.9,x)+(fbm(vec2(x*1.6+5.,3.))-.5)*.05; }
float conifer(vec2 p,float h,float w){ float t=p.y/h; if(t<-.05||t>1.) return 0.; float tier=fract(t*5.5+.3); float ww=w*(1.-t)*(.5+.5*(1.-tier))+.002*step(t,.12); return smoothstep(ww,ww-.0035,abs(p.x)); }
float forest(vec2 uv,float id,float f,float hmin,float hmax){ float m=0.;
  for(int k=-1;k<=1;k++){ float c=floor(uv.x*f)+float(k); if(h1(vec2(c,id+2.))<.08) continue; float bx=(c+.5+(h1(vec2(c,id))-.5)*.7)/f;
    float h=mix(hmin,hmax,h1(vec2(c,id+1.))); m=max(m,conifer(vec2(uv.x-bx,uv.y-hill(bx,id)+.01),h,h*.27)); } return m; }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; vec2 su=vec2(-.02*asp,.31); float br=fbm(uv*vec2(30.,90.));
  float t=uv.y+.5; vec3 col=mix(vec3(1.,.72,.55),vec3(.93,.56,.72),smoothstep(.45,.7,t)); col=mix(col,vec3(.5,.45,.86),smoothstep(.66,1.,t));
  float sd=length(uv-su); col+=vec3(1.,.8,.5)*exp(-sd*3.)*.5;
  float cl=fbm(vec2(uv.x*1.3+T*.01,uv.y*5.+2.)); col=mix(col,mix(vec3(.66,.44,.74),vec3(1.,.82,.74),smoothstep(.56,.7,cl)),smoothstep(.5,.56,cl)*smoothstep(.12,.3,uv.y)*.8);
  for(int i=0;i<3;i++){ float fi=float(i); float x=uv.x*(1.+fi*.3)+fi*7.3+T*.003*(fi+1.); float h=.2-fi*.05+(fbm(vec2(x*1.2,fi*3.1))-.4)*(.2-.03*fi);
    vec3 lc=mix(vec3(.72,.5,.76),vec3(.5,.3,.6),fi/2.); lc+=vec3(1.,.5,.3)*smoothstep(.03,0.,h-uv.y)*.2;
    lc=mix(lc,vec3(1.,.74,.76),smoothstep(h,h-.14,uv.y)*.7); col=mix(col,lc,smoothstep(h+.002,h-.002,uv.y)); }
  float lk=smoothstep(.065,.055,uv.y);
  vec3 water=mix(vec3(1.,.86,.84),vec3(.74,.6,.9),smoothstep(0.,.75,abs(uv.x-su.x)/asp*2.)); water=mix(water,vec3(.86,.62,.82),smoothstep(.05,-.2,uv.y)*.5);
  float spk=pow(nz(vec2(uv.x*55.,uv.y*240.+T*.45)),6.)*exp(-abs(uv.x-su.x)*4.2)*smoothstep(-.2,.04,uv.y); water+=vec3(1.,.95,.85)*spk*1.3;
  col=mix(col,water,lk);
  float mv=fbm(vec2(uv.x*2.+T*.02,uv.y*9.)); col=mix(col,vec3(1.,.78,.8),smoothstep(.1,.045,abs(uv.y-.06))*(.35+.5*mv)*.8);
  float hq=hill(uv.x,2.); float m2=max(smoothstep(hq+.002,hq-.002,uv.y),forest(uv,2.,16.,.03,.07)); vec3 c2=mix(vec3(.5,.22,.36),vec3(.86,.5,.56),smoothstep(hq-.02,hq-.14,uv.y)); col=mix(col,c2,m2*smoothstep(.1,-.25,uv.x/asp*2.+.3));
  float mist1=fbm(vec2(uv.x*1.5-T*.015,uv.y*6.+4.)); col=mix(col,vec3(1.,.72,.72),smoothstep(-.02,-.2,uv.y)*smoothstep(-.42,-.15,uv.y)*(.25+.6*mist1)*.75);
  float h0=hill(uv.x,0.); float g0=smoothstep(h0+.002,h0-.002,uv.y); float f0=forest(uv,0.,15.,.06,.17);
  vec3 c0=mix(vec3(1.,.5,.2),vec3(.55,.2,.2),smoothstep(h0,h0-.1,uv.y)); c0=mix(c0,vec3(.98,.62,.6),smoothstep(h0-.06,h0-.3,uv.y)*.8);
  col=mix(col,c0,g0); float tr0=uv.y-h0; vec3 t0=mix(vec3(.13,.11,.17),vec3(.3,.16,.2),smoothstep(.0,.15,tr0)); t0=mix(t0,vec3(.95,.45,.25),smoothstep(.02,-.03,tr0)*.0+.12);
  col=mix(col,t0,f0*(1.-g0*.0)); col=mix(col,vec3(1.,.7,.68),g0*smoothstep(h0-.05,h0-.28,uv.y)*.55*(.5+mist1));
  float h1v=hill(uv.x,1.); float g1=smoothstep(h1v+.002,h1v-.002,uv.y); float f1=forest(uv,1.,11.,.09,.25);
  vec3 c1=mix(vec3(.85,.4,.16),vec3(.2,.1,.2),smoothstep(h1v,h1v-.06,uv.y)); float tuft=smoothstep(.5,.8,fbm(vec2(uv.x*40.,uv.y*14.))); c1+=vec3(.5,.25,.05)*tuft*smoothstep(h1v-.08,h1v,uv.y);
  vec3 t1=mix(vec3(.07,.07,.13),vec3(.16,.12,.2),smoothstep(0.,.2,uv.y-h1v)); col=mix(col,t1,f1); col=mix(col,c1,g1);
  float rayk=pow(max(0.,sin((uv.x+uv.y*.7)*9.+fbm(vec2(uv.x*2.,T*.02))*2.5)),5.); col+=vec3(1.,.8,.6)*rayk*smoothstep(-.3,.4,uv.y)*.09;
  for(int i=0;i<24;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,6.6)); vec2 mp=(hh-.5)*vec2(asp,1.)+vec2(sin(T*.1+fi)*.04+T*.006,cos(T*.08+fi*2.)*.03); mp.x=mod(mp.x+asp*.5,asp)-asp*.5;
    col+=vec3(1.,.9,.7)*exp(-dot(uv-mp,uv-mp)*60000.)*(.5+.5*sin(T+fi*3.))*.7; }
  col=cel(col,br,12.); col+=(br-.5)*.04; col*=B*(1.-.22*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },

  forest: { name: "Forest light", group: "Anime scenery", from: "Looking up through tall trunks at the sun, like the first shot in your painted reel: leaf clusters, light rays, a lens flare.", scale: 0.6, src: ANI + `
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; vec2 V=vec2(-.1*asp,.24); vec2 d=uv-V; float r=length(d); float ang=atan(d.y,d.x);
  float br=fbm(uv*vec2(40.,40.));
  vec3 col=mix(vec3(.86,.98,1.),vec3(.32,.72,.96),smoothstep(0.,.9,r));
  vec2 lp=uv*2.+vec2(sin(T*.13+uv.y*2.)*.015,cos(T*.1+uv.x*2.)*.012);
  float n1=fbm(lp*1.2+3.), n2=fbm(lp*3.3+7.), n3=fbm(lp*8.+1.);
  float dens=n1*.55+n2*.32+n3*.16+smoothstep(.06,.7,r)*.26-.03; float leaf=smoothstep(.43,.46,dens);
  float lt=(1.-smoothstep(0.,1.,r))*.55+n2*.45+n3*.35-(dens-.45)*.9;
  vec3 lc=mix(vec3(.03,.24,.25),vec3(.07,.46,.38),smoothstep(.3,.34,lt)); lc=mix(lc,vec3(.22,.66,.4),smoothstep(.46,.5,lt)); lc=mix(lc,vec3(.62,.86,.36),smoothstep(.64,.68,lt)); lc=mix(lc,vec3(.95,1.,.7),smoothstep(.92,.96,lt));
  col=mix(col,lc,leaf);
  for(int pass=0;pass<2;pass++) for(int i=0;i<11;i++){ float fi=float(i); float near=h1(vec2(fi,3.1)); if((pass==0)==(near>.5)) continue;
    vec2 Bp=vec2(((fi+.5)/11.-.5+(h1(vec2(fi,7.7))-.5)*.07)*asp*2.3,-.62-.3*abs(fi-5.)/5.); vec2 Tp=V+(Bp-V)*(.22+.12*near); vec2 e=Tp-Bp; vec2 q=uv-Bp; float tt=clamp(dot(q,e)/dot(e,e),0.,1.);
    float pe=dot(q,normalize(vec2(-e.y,e.x))); float w=mix(.02+.085*near,.006+.02*near,tt)*(1.+.06*sin(tt*40.+fi)); float m=smoothstep(w,w-.003,abs(pe))*step(0.,dot(q,e));
    float sidel=smoothstep(-w,w,pe*sign(Bp.x-V.x)*-1.); float bark=fbm(vec2(pe*60.,tt*14.+fi));
    vec3 tc=mix(vec3(.13,.06,.06),vec3(.5,.24,.14),sidel*sidel)*(.75+.5*bark); tc+=vec3(1.,.7,.4)*smoothstep(.75,1.,sidel)*.35*(1.-tt*.5);
    tc=mix(tc,vec3(.1,.35,.4),(1.-near)*.55); col=mix(col,tc,m*(1.-leaf*smoothstep(.5,.85,tt))*smoothstep(1.,.82,tt)); }
  float d2=n1*.5+fbm(lp*2.6+20.)*.35+n3*.14+smoothstep(.55,1.15,r)*.45-.1; float leaf2=smoothstep(.56,.59,d2);
  float lt2=fbm(lp*5.+30.)+ (1.-r)*.25; vec3 lc2=mix(vec3(.01,.12,.14),vec3(.04,.3,.26),smoothstep(.5,.54,lt2)); lc2=mix(lc2,vec3(.16,.5,.3),smoothstep(.68,.72,lt2));
  col=mix(col,lc2,leaf2);
  float gr=pow(fbm(vec2(ang*5.,T*.04)),2.)*exp(-r*1.5)*1.4; col+=vec3(1.,.95,.75)*gr*(1.-leaf2*.6);
  col+=vec3(1.,.98,.9)*(exp(-r*r*500.)*2.2+exp(-r*7.)*.5); col+=vec3(1.,.95,.85)*star4(d,70.,3.)*.5;
  float a6=pow(abs(cos(ang*3.+.3)),50.)*exp(-r*5.)*.7; col+=vec3(1.,.95,.8)*a6;
  col+=vec3(.7,.95,1.)*exp(-abs(d.y+.11)*220.)*exp(-abs(d.x)*1.4)*.35;
  vec2 fd=normalize(vec2(.55,-.5)); vec2 fq=uv-(V+fd*.42); float fa=dot(fq,fd), fp=dot(fq,vec2(-fd.y,fd.x));
  col+=spec(1.-clamp(fp/.07+.5,0.,1.)*.67)*smoothstep(.07,.03,abs(fp))*smoothstep(.2,.05,abs(fa))*.28;
  col+=vec3(.6,1.,.8)*exp(-dot(uv-(V+fd*.7),uv-(V+fd*.7))*600.)*.2;
  for(int i=0;i<26;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,2.2)); vec2 mp=(hh-.5)*vec2(asp,1.)+vec2(sin(T*.09+fi)*.05,-T*.008*(.5+hh.x)+cos(T*.07+fi)*.03); mp.y=mod(mp.y+.5,1.)-.5;
    col+=vec3(1.,1.,.8)*exp(-dot(uv-mp,uv-mp)*50000.)*(.5+.5*sin(T*1.2+fi*3.))*.8; }
  col=cel(col,br,12.); col+=(br-.5)*.03; col*=B*(1.-.25*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },

  avenue: { name: "Blossom avenue", group: "Anime scenery", from: "The neon tunnel-of-trees shots, minus the characters: a wet stone path under a blossom canopy that slowly moves forward and shifts between pink, violet, crimson and gold.", scale: 0.6, src: ANI + `
vec3 pk(float i,vec3 a,vec3 b,vec3 c,vec3 d){ i=mod(i,4.); return i<.5?a:i<1.5?b:i<2.5?c:d; }
vec3 pm(vec3 a,vec3 b,vec3 c,vec3 d){ float ph=T/75.; float f=smoothstep(.78,1.,fract(ph)); return mix(pk(floor(ph),a,b,c,d),pk(floor(ph)+1.,a,b,c,d),f); }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; float hor=.0; float sc=T*.06; float br=fbm(uv*vec2(40.,40.));
  vec3 cDeep=pm(vec3(.55,.05,.4),vec3(.2,.08,.62),vec3(.5,.02,.06),vec3(.7,.3,.02));
  vec3 cMid=pm(vec3(1.,.36,.74),vec3(.62,.3,1.),vec3(1.,.12,.12),vec3(1.,.62,.08));
  vec3 cHi=pm(vec3(1.,.82,.94),vec3(.9,.72,1.),vec3(1.,.55,.4),vec3(1.,.93,.5));
  vec3 cSky=pm(vec3(.1,.28,.7),vec3(.03,.05,.3),vec3(.05,.12,.3),vec3(.3,.6,.95));
  vec3 cGlow=pm(vec3(.5,.9,1.),vec3(.75,.5,1.),vec3(1.,.4,.3),vec3(1.,.9,.6));
  vec3 col; float y=uv.y-hor;
  if(y>0.){ float z=1./(y+.012); float xc=uv.x*z; float zz=z+sc;
    vec3 sky=mix(cSky*1.5+cGlow*.25,cSky*.55,smoothstep(0.,.5,y)); vec2 scl=floor(uv*230.); sky+=vec3(.9,.95,1.)*pow(h1(scl),90.)*(.5+.5*sin(T*1.6+h1(scl+3.)*40.))*1.8;
    float band=fbm(vec2(uv.x*7.,uv.y*2.5+3.)); sky+=cGlow*pow(band,3.)*exp(-uv.x*uv.x*14.)*.7;
    float gap=.55+.35*fbm(vec2(zz*.8,1.))+.9/z; float edge=abs(xc)+ (fbm(vec2(xc*1.3,zz*1.3))-.5)*1.1;
    float m=smoothstep(gap-.05,gap+.05,edge);
    float c1=fbm(vec2(xc*1.1,zz*1.1)+4.), c2=fbm(vec2(xc*3.,zz*3.)+9.), c3=fbm(vec2(xc*7.,zz*7.));
    float lt=c1*.5+c2*.4+c3*.25+exp(-abs(xc)*.5)*.15;
    vec3 bl=mix(cDeep,cMid,smoothstep(.48,.52,lt)); bl=mix(bl,cHi,smoothstep(.7,.74,lt)); bl=mix(bl,cDeep*.45,smoothstep(.4,.36,lt));
    float tas=pow(max(0.,sin(xc*26.+c1*8.)),6.)*smoothstep(.3,.8,fract(zz*1.5+c2)); bl=mix(bl,cHi,tas*.35);
    bl=mix(bl,cMid*1.1+cGlow*.2,exp(-y*7.)*.6);
    col=mix(sky,bl,m);
    vec2 tg=vec2(xc*9.,zz*9.); vec2 tw=floor(tg); col+=cHi*pow(h1(tw),22.)*m*(.5+.5*sin(T*(1.+h1(tw)*2.)+h1(tw+1.)*30.))*2.2*smoothstep(.3,.05,length(fract(tg)-.5));
  } else { float z=1./(-y+.012); float xf=uv.x*z; float zz=z+sc; float pw=1.25;
    vec2 tl=vec2(xf*1.6+step(.5,fract(zz*.9))*.5,zz*1.8); vec2 tf=fract(tl)-.5; float th=h1(floor(tl));
    float grout=smoothstep(.5,.44,max(abs(tf.x),abs(tf.y)));
    vec3 stone=mix(vec3(.07,.07,.2),vec3(.2,.2,.42),th)*(.5+.5*grout);
    float rz=1./(-y*1.+.012); float rc1=fbm(vec2(uv.x*rz*1.1,(rz+sc)*1.1)+4.+vec2(sin(uv.y*60.+T)*.03,0.));
    vec3 refl=mix(cDeep,cMid,smoothstep(.4,.6,rc1)); refl=mix(refl,cHi,smoothstep(.62,.75,rc1)); refl=mix(refl,cSky*1.4+cGlow*.4,exp(-xf*xf*2.5)*.7);
    stone=mix(stone,refl,.6*grout+.15); vec2 sg2=tl*4.; stone+=cHi*pow(h1(floor(sg2)),26.)*(.5+.5*sin(T*2.+h1(floor(sg2)+2.)*30.))*1.6*smoothstep(.3,.05,length(fract(sg2)-.5));
    float gb=fbm(vec2(xf*2.,zz*2.)), gb2=fbm(vec2(xf*6.,zz*6.)+3.);
    vec3 bed=mix(vec3(.03,.2,.2),vec3(.08,.42,.3),smoothstep(.45,.5,gb2)); bed=mix(bed,cMid,smoothstep(.5,.54,gb)); bed=mix(bed,cHi,smoothstep(.66,.7,gb*.6+gb2*.4));
    float side=smoothstep(pw-.03,pw+.03,abs(xf)+(gb2-.5)*.25);
    col=mix(stone,bed,side); col=mix(col,cMid*.9+cGlow*.3,exp(y*9.)*.75); }
  for(int k=0;k<7;k++){ float fk=float(k); float zk=1.2+mod(fk*1.6-sc,11.2); float fade=smoothstep(11.2,9.,zk)*smoothstep(1.2,1.6,zk);
    for(int sgi=0;sgi<2;sgi++){ float sg=sgi==0?-1.:1.; float hsh=h1(vec2(fk,sg)); float X=sg*(1.75+.3*hsh);
      float by=hor-1./zk+.012; float x0=X/zk; float hgt=(2.2+hsh)/zk; float ty=(uv.y-by)/hgt;
      if(ty>-.02&&ty<1.2){ float cx=x0+sin(ty*3.+hsh*6.)*.05/zk*2.-sg*ty*ty*.25/zk; float w=(.11+.05*hsh)/zk*(1.-ty*.45);
        float fk2=max(ty-.55,0.); float dxl=abs(abs(uv.x-cx)-fk2*.9/zk); float m=max(smoothstep(w,w-.003,abs(uv.x-cx))*step(ty,.62),smoothstep(w*.6,w*.6-.003,dxl)*step(.55,ty))*smoothstep(-.02,0.,ty); float sl=smoothstep(-w,w,(uv.x-cx)*-sg);
        vec3 tc=mix(cDeep*.12,cDeep*.55+vec3(.12,.02,.04),sl)*(.7+.5*fbm(vec2((uv.x-cx)*90.*zk,ty*9.))); tc+=cMid*smoothstep(.8,1.,sl)*.35; tc=mix(tc,cMid*.7,smoothstep(4.,11.,zk)*.6);
        col=mix(col,tc,m*fade*step(ty,1.1)); }
      float lz=zk+.8; vec2 lpn=vec2(sg*1.45/lz,hor-1./lz+.012+.62/lz); vec2 q=uv-lpn; float fl=.9+.1*sin(T*2.+fk*4.+sg);
      col+=vec3(1.,.62,.3)*(exp(-dot(q,q)*lz*lz*260.)*1.8+exp(-length(q)*lz*5.)*.28)*fl*fade;
      vec2 rq=uv-vec2(lpn.x,2.*(hor-1./lz+.012)-lpn.y); rq.y*=.3; col+=vec3(1.,.55,.3)*exp(-dot(rq,rq)*lz*lz*120.)*.45*fade*step(uv.y,hor); } }
  vec2 g=uv-vec2(0.,hor+.012); float gate=max(step(abs(abs(g.x)-.03),.0045)*step(-.012,g.y)*step(g.y,.06),max(step(abs(g.y-.058),.005)*step(abs(g.x),.048),step(abs(g.y-.042),.0035)*step(abs(g.x),.04)));
  col=mix(col,vec3(.95,.16,.14),gate); col+=cGlow*exp(-dot(g,g)*90.)*.35;
  vec2 span=vec2(asp+.4,1.4);
  for(int i=0;i<46;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,4.1)), hg=h2(vec2(fi,9.7)); float dep=.4+.6*hg.x;
    vec2 vel=vec2(-.015-.03*hh.x,-(.03+.035*hh.y))*dep; vec2 dr=vec2(sin(T*(.2+hg.y*.3)+fi)*.05,cos(T*(.15+hh.x*.2)+fi*1.7)*.02);
    vec2 pos=mod(hh*span+vel*T+dr+span*.5,span)-span*.5; vec2 p=uv-pos; float s=(.006+.012*hg.y)*(.5+dep);
    if(dot(p,p)>s*s*1.6) continue;
    float ro=T*(.5+hh.y)*(hg.x>.5?1.:-1.)+fi; float cr=cos(ro), sr=sin(ro); vec2 e=vec2(cr*p.x+sr*p.y,-sr*p.x+cr*p.y); e.y*=1.9+sin(ro*1.3);
    float v=smoothstep(s,s*.6,length(e)); col=mix(col,mix(cMid,cHi,pow(.5+.5*sin(ro*2.),3.)),v*(.6+.4*dep)); }
  col=cel(col,br,10.); col+=(br-.5)*.03; col*=B*(1.-.28*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },
};

/* Gouache: flat loud patches of paint that change color as a light passes, colored outlines, paper, little stars. */
const GOU = `
float ves(vec2 p,float r,float d){ p=abs(p); float b=sqrt(r*r-d*d); return ((p.y-b)*d>p.x*b)?length(p-vec2(0.,b)):length(p-vec2(-d,0.))-r; }
float leafD(vec2 p,float hw,float hl){ float r=.5*(hw+hl*hl/hw); return ves(p,r,r-hw); }
vec3 ramp(float v){ v=clamp(v,0.,.999)*5.; float k=floor(v);
  vec3 a=vec3(.3,.18,.58), b=vec3(.52,.4,.86), c=vec3(.93,.47,.66), d=vec3(1.,.72,.4), e=vec3(1.,.93,.62);
  return k<1.?a:k<2.?b:k<3.?c:k<4.?d:e; }
float dab(vec2 p,float seed){ vec2 w=p+(vec2(fbm(p*22.+seed),fbm(p*22.+seed+7.))-.5)*.05; return h1(floor(w*vec2(24.,13.))+seed*13.); }
vec3 gp(vec2 p,float seed,float shade){ float pn=dab(p,seed); vec3 c=ramp(shade+(pn-.5)*.42); if(pn>.9) c=vec3(.2,.74,.8); if(pn<.07) c=vec3(.9,.25,.27); return mix(c,pal(shade+pn*.3),C*.6); }
vec3 paperC(vec2 uv,vec3 dk){ return mix(dk,vec3(.94,.92,.87),LM)*(.95+.1*nz(uv*240.))*(.96+.08*fbm(uv*7.)); }
float star5(vec2 p,float r){ float a=atan(p.x,p.y); float s=6.28318/5.; a=mod(a+s*.5,s)-s*.5; float l=length(p); return l*cos(a)-r*(.55+.45*cos(a*2.5)); }
vec3 starsG(vec2 uv,vec3 col,float dens){ vec2 g=uv*4.6; vec2 gc=floor(g); vec2 gh=h2(gc+2.); vec2 q=fract(g)-.5-(gh-.5)*.5;
  float tws=.5+.5*sin(T*(.5+gh.x)+gh.y*30.); float sr=.05+.05*gh.y*tws; float ca=cos(gh.x*3.), sa=sin(gh.x*3.);
  float sd=star5(vec2(ca*q.x+sa*q.y,-sa*q.x+ca*q.y),sr);
  if(h1(gc+5.)>1.-dens) col=mix(col,mix(vec3(1.,.74,.28),vec3(1.,.9,.5),tws),smoothstep(.004,-.004,sd)); return col; }
float band(vec2 uv){ float la=T*.13; return exp(-pow(dot(uv,vec2(cos(la),sin(la)))-sin(T*.17)*.7,2.)*12.); }
vec3 ink(vec3 col,vec3 st,float d,float w){ return mix(col,st,smoothstep(w,w*.5,abs(d))); }
`;
window.FX_GOUACHE = {
  leaves: { name: "Leaves", group: "Gouache", from: "The one you called super dope, now at full sharpness.", scale: 0.6, src: `
float ves(vec2 p,float r,float d){ p=abs(p); float b=sqrt(r*r-d*d); return ((p.y-b)*d>p.x*b)?length(p-vec2(0.,b)):length(p-vec2(-d,0.))-r; }
vec3 ramp(float v){ v=clamp(v,0.,.999)*5.; float k=floor(v);
  vec3 a=vec3(.3,.18,.58), b=vec3(.52,.4,.86), c=vec3(.93,.47,.66), d=vec3(1.,.72,.4), e=vec3(1.,.93,.62);
  return k<1.?a:k<2.?b:k<3.?c:k<4.?d:e; }
float star5(vec2 p,float r){ float a=atan(p.x,p.y); float s=6.28318/5.; a=mod(a+s*.5,s)-s*.5; float l=length(p); return l*cos(a)-r*(.55+.45*cos(a*2.5*1.)); }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y;
  vec3 paper=mix(vec3(.075,.062,.14),vec3(.94,.92,.87),LM)*(.95+.1*nz(uv*240.))*(.96+.08*fbm(uv*7.));
  vec3 col=paper; float la=T*.13; vec2 Ld=vec2(cos(la),sin(la)); float sweep=sin(T*.17)*.7;
  vec2 g=uv*4.6; vec2 gc=floor(g); vec2 gh=h2(gc+2.); vec2 gp=fract(g)-.5-(gh-.5)*.5;
  float tws=.5+.5*sin(T*(.5+gh.x)+gh.y*30.); float sr=.05+.05*gh.y*tws; float ca=cos(gh.x*3.), sa=sin(gh.x*3.);
  float sd=star5(vec2(ca*gp.x+sa*gp.y,-sa*gp.x+ca*gp.y),sr);
  if(h1(gc+5.)>.45) col=mix(col,mix(vec3(1.,.74,.28),vec3(1.,.9,.5),tws),smoothstep(.004,-.004,sd));
  for(int i=0;i<5;i++){ float fi=float(i); float hsh=h1(vec2(fi,3.7));
    vec2 bp=vec2((fi-2.)*.2*asp+(hsh-.5)*.06,-.62+.1*hsh);
    float a=(fi-2.)*.24+(hsh-.5)*.3+sin(T*.25+fi*1.7)*.05; float hw=.085+.035*hsh, hlen=.3+.1*h1(vec2(fi,1.2));
    float rr=.5*(hw+hlen*hlen/hw), dd=rr-hw;
    vec2 p=uv-bp; float cr=cos(a), sn=sin(a); p=vec2(cr*p.x-sn*p.y,sn*p.x+cr*p.y);
    float stem=smoothstep(.006,.003,abs(p.x-sin(p.y*6.)*.004))*step(0.,p.y)*step(p.y,.2);
    p.y-=.2+hlen; p.x+=sin(p.y*5.+T*.3+fi)*.012;
    float d=ves(p,rr,dd);
    vec3 st=mix(vec3(.92,.28,.3),vec3(.2,.34,.92),step(.5,hsh));
    col=mix(col,st,stem*.9);
    if(d<.012){ vec2 w=p+(vec2(fbm(p*22.+fi),fbm(p*22.+fi+7.))-.5)*.05; vec2 cell=floor(w*vec2(24.,13.)); float pn=h1(cell+fi*13.);
      vec2 wp=uv; float lightband=exp(-pow(dot(wp,Ld)-sweep,2.)*14.);
      float side=p.x/hw; float v=.42+side*Ld.x*.3+(p.y/hlen)*Ld.y*.22+(pn-.5)*.42+lightband*.42;
      vec3 lc=ramp(v); if(pn>.9) lc=vec3(.2,.74,.8); if(pn<.07) lc=vec3(.9,.25,.27);
      lc=mix(lc,pal(v+pn*.3),C*.6);
      float mid=smoothstep(.006,.003,abs(p.x)); float vy=fract(p.y*13.-abs(p.x)*9.)-.5;
      float vein=smoothstep(.09,.04,abs(vy))*smoothstep(hw*.95,hw*.5,abs(p.x))*step(.01,abs(p.x));
      lc=mix(lc,vec3(1.,.95,.8),vein*.55); lc=mix(lc,st*.85,mid);
      float fill=smoothstep(.002,-.002,d); col=mix(col,lc,fill);
      col=mix(col,st,smoothstep(.0075,.004,abs(d))); } }
  col*=B*(1.-.22*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },

  koi: { name: "Koi", group: "Gouache", from: "Painted koi circling a dark pond, with lily pads and ripple strokes. Their patches shift as the light passes.", scale: 0.6, src: GOU + `
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; float px=1.5/R.y; float lb=band(uv);
  vec3 col=paperC(uv,vec3(.05,.1,.2)); float wv=fbm(uv*3.+vec2(T*.03,0.)); col=mix(col,col*1.5+vec3(.0,.03,.06),smoothstep(.5,.56,wv)*(1.-LM)*.5);
  for(int i=0;i<5;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,8.4)); vec2 c=(hh-.5)*vec2(asp,1.)*.9; float ph=fract(T*.09+hh.x); float rr=ph*.3;
    float d=abs(length(uv-c)-rr)-.0035+.004*sin(atan(uv.y-c.y,uv.x-c.x)*5.+fi); col=mix(col,mix(vec3(.45,.75,.95),vec3(.75,.9,1.),hh.y),smoothstep(px,-px,d)*(1.-ph)*.8*step(.3,sin(atan(uv.y-c.y,uv.x-c.x)*3.+fi*2.+T*.2)+.6)); }
  for(int i=0;i<4;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,3.9)); vec2 c=vec2((fi/3.-.5)*asp*.95+(hh.x-.5)*.2,(hh.y-.5)*.85)+vec2(sin(T*.05+fi),cos(T*.04+fi*2.))*.02;
    float r=.07+.05*h1(vec2(fi,6.)); vec2 p=uv-c; float a=atan(p.y,p.x)+fi*2.+sin(T*.07+fi)*.2; float d=length(p)-r*(1.+.04*sin(a*7.)); float notch=smoothstep(.12,.2,abs(mod(a,6.28318)-3.14159)-2.9+.25);
    if(d<.01&&abs(mod(a,6.28318)-3.14159)<2.85){ vec3 lc=gp(p*1.2,fi+20.,.25+p.x/r*.2+p.y/r*.15+lb*.4); lc=mix(lc,vec3(.25,.7,.5),.5); float vn=smoothstep(.05,.02,abs(fract(a*1.6)-.5))*step(.015,length(p));
      lc=mix(lc,vec3(.9,1.,.7),vn*.4); col=mix(col,lc,smoothstep(px,-px,d)); col=ink(col,vec3(.1,.45,.4),d,.006); } }
  for(int i=0;i<4;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,1.7)); float sp=.11+.05*hh.x; float dirn=mod(fi,2.)*2.-1.; float t=T*sp*dirn+fi*1.9;
    vec2 ctr=vec2((fi/3.-.5)*.9*asp,(hh.y-.5)*.3); vec2 rad=vec2(.2+.1*hh.y,.16+.1*hh.x)*vec2(asp*.5,1.);
    vec2 c=ctr+vec2(cos(t),sin(t*1.3+fi))*rad; vec2 c2=ctr+vec2(cos(t+.02*dirn),sin((t+.02*dirn)*1.3+fi))*rad; vec2 fw=normalize(c2-c);
    vec2 p=uv-c; vec2 q=vec2(dot(p,fw),dot(p,vec2(-fw.y,fw.x))); float sz=.75+.5*h1(vec2(fi,5.5)); q/=sz;
    if(dot(q,q)>.2) continue;
    q.y-=sin(q.x*10.-T*3.2+fi)*.02*smoothstep(.12,-.26,q.x);
    float body=(length(vec2((q.x-.03)/.2,q.y/(.064*(.5+.5*smoothstep(-.22,.08,q.x)))))-1.)*.06; float tl=max(abs(q.y)-(-.15-q.x)*.75-.004,max(q.x+.14,-q.x-.29+abs(q.y)*.5));
    float fin=min(length((q-vec2(.06,.07))*vec2(1.,1.7))-.035,length((q-vec2(.06,-.07))*vec2(1.,1.7))-.035);
    float d=min(body,min(tl,fin)); if(d>.012) continue;
    float sh=.62+q.y*3.+lb*.35-smoothstep(.0,-.25,q.x)*.1; vec3 fc=gp(q*1.3,fi+3.,sh); float spot=nz(q*11.+fi*5.);
    vec3 ac=mod(fi,2.)<.5?vec3(1.,.42,.15):vec3(.93,.2,.25); fc=mix(mix(vec3(1.,.95,.86),fc,.45),ac,smoothstep(.5,.54,spot)); 
    if(body>0.) fc=mix(fc,mix(ac,vec3(1.,.8,.6),.5+.5*sin(q.y*90.)),.8);
    vec3 st=mod(fi,2.)<.5?vec3(.2,.3,.9):vec3(.85,.2,.35);
    col=mix(col,fc,smoothstep(px/sz,-px/sz,d)); col=ink(col,st,d,.0065/sz); col=ink(col,st,body,.004/sz*step(d,-.001)+.0001);
    float eye=length(q-vec2(.17,.028))-.008; float eye2=length(q-vec2(.17,-.028))-.008; col=mix(col,vec3(.08,.06,.2),smoothstep(px,-px,min(eye,eye2))); }
  col=starsG(uv+3.,col,.22);
  col*=B*(1.-.22*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },

  flowers: { name: "Wildflowers", group: "Gouache", from: "Flowers on swaying stems, each petal its own stack of paint dabs.", scale: 0.6, src: GOU + `
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; float px=1.5/R.y; float lb=band(uv);
  vec3 col=paperC(uv,vec3(.085,.06,.15)); col=starsG(uv,col,.5);
  for(int i=0;i<7;i++){ float fi=float(i); float hsh=h1(vec2(fi,4.7)); vec2 bp=vec2((fi/6.-.5)*asp*.92+(hsh-.5)*.08,-.6);
    float hgt=.55+.42*h1(vec2(fi,2.3)); float sway=sin(T*.3+fi*1.9)*.05+sin(T*.17+fi)*.03;
    vec2 p=uv-bp; float ty=clamp(p.y/hgt,0.,1.); float sx=sway*ty*ty+sin(ty*3.+fi)*.03; float ds=abs(p.x-sx)-.005;
    vec3 stc=mix(vec3(.15,.55,.45),vec3(.2,.34,.9),step(.5,hsh));
    if(p.y>0.&&p.y<hgt) col=mix(col,stc,smoothstep(px,-px,ds));
    for(int k=0;k<2;k++){ float fk=float(k); float ly=hgt*(.3+.25*fk); float lx=sway*(ly/hgt)*(ly/hgt)+sin(ly/hgt*3.+fi)*.03; float sg=fk<.5?1.:-1.;
      vec2 q=uv-bp-vec2(lx,ly); float an=sg*(1.+sin(T*.4+fi+fk)*.08); float c=cos(an), s=sin(an); q=vec2(c*q.x-s*q.y,s*q.x+c*q.y); q.y-=.06;
      float d=leafD(q,.022,.06); if(d<.01){ vec3 lc=mix(gp(q*1.4,fi+fk+40.,.3+q.x*6.+lb*.4),vec3(.2,.7,.5),.55); col=mix(col,lc,smoothstep(px,-px,d)); col=ink(col,stc,d,.005); } }
    vec2 fc=bp+vec2(sway+sin(3.+fi)*.03,hgt); vec2 q=uv-fc; float r=length(q); float R0=.1+.055*h1(vec2(fi,7.1)); if(r>R0*1.5) continue;
    float np=5.+floor(h1(vec2(fi,9.))*3.); float sg=6.28318/np; float a=atan(q.y,q.x)+fi+sin(T*.2+fi)*.1; float pid=floor(a/sg+.5); float aa=a-pid*sg;
    vec2 pq=r*vec2(cos(aa),sin(aa)); float d=leafD(vec2(pq.y,pq.x-R0*.56),R0*.3,R0*.52);
    vec3 acc=mod(fi,3.)<.5?vec3(1.,.35,.5):mod(fi,3.)<1.5?vec3(1.,.6,.15):vec3(.45,.5,1.);
    if(d<.01){ vec3 pc=gp(vec2(pq.y*1.5,pq.x)+pid*.37,fi+pid,.45+pq.x/R0*.35+sin(pid*2.1)*.12+lb*.4); pc=mix(pc,acc,.38);
      pc=mix(pc,vec3(1.,.95,.8),smoothstep(.006,.002,abs(pq.y))*step(R0*.2,pq.x)*.5);
      col=mix(col,pc,smoothstep(px,-px,d)); col=ink(col,mix(vec3(.9,.25,.3),vec3(.2,.3,.9),step(.5,hsh)),d,.0055); }
    float dc=r-R0*.24; vec3 cc=gp(q*3.,fi+70.,.8+lb*.2); cc=mix(cc,vec3(1.,.8,.3),.5); cc=mix(cc,vec3(.5,.2,.5),step(.6,nz(q*90.))*.6);
    col=mix(col,cc,smoothstep(px,-px,dc)); col=ink(col,vec3(.55,.2,.45),dc,.005); }
  col*=B*(1.-.22*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },

  moths: { name: "Butterflies", group: "Gouache", from: "Butterflies drifting and flapping under a painted moon.", scale: 0.6, src: GOU + `
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; float px=1.5/R.y; float lb=band(uv);
  vec3 col=paperC(uv,vec3(.06,.07,.17)); col=starsG(uv,col,.6);
  vec2 mq=uv-vec2(.3*asp,.25); float md=length(mq)-.11; float md2=length(mq-vec2(.045,.03))-.095;
  if(md<.01){ vec3 mc=gp(mq*1.3,90.,.75+mq.x*1.5+lb*.3); mc=mix(mc,vec3(1.,.92,.6),.5); col=mix(col,mc,smoothstep(px,-px,max(md,-md2))); col=ink(col,vec3(.95,.5,.3),max(md,-md2),.006); }
  for(int i=0;i<6;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,6.3)); float t=T*(.05+.03*hh.x)+fi*2.1;
    vec2 c=vec2(sin(t*1.1+fi)*.42*asp+(hh.x-.5)*.2,sin(t*1.7+fi*2.)*.3+(hh.y-.5)*.2)+vec2(0.,sin(T*2.3+fi)*.012);
    float an=sin(t*.9+fi)*.6+(hh.x-.5); float ca=cos(an), sa=sin(an); vec2 p=uv-c; vec2 q=vec2(ca*p.x+sa*p.y,-sa*p.x+ca*p.y);
    float sz=.75+.6*h1(vec2(fi,1.1)); q/=sz; if(dot(q,q)>.05) continue;
    float flap=.25+.75*abs(cos(T*(2.6+hh.y*1.5)+fi*3.)); float sx=abs(q.x)/flap;
    vec2 u1=vec2(sx-.075,q.y-.035); float w1=length(u1*vec2(1.,1.25)+vec2(0.,-u1.x*.35))-.075;
    vec2 u2=vec2(sx-.055,q.y+.055); float w2=length(u2*vec2(1.2,1.))-.05;
    float wd=min(w1,w2); float bd=max(abs(q.x)-.009,abs(q.y)-.07)-.004;
    vec3 acc=mod(fi,3.)<.5?vec3(1.,.5,.15):mod(fi,3.)<1.5?vec3(.35,.6,1.):vec3(1.,.4,.7);
    vec3 st=mod(fi,2.)<.5?vec3(.9,.25,.3):vec3(.2,.3,.92);
    if(wd<.012){ vec3 wc=gp(vec2(sx,q.y)*1.5,fi+11.,.35+sx*4.+q.y*2.+lb*.4); wc=mix(wc,acc,.35);
      float e1=length(vec2(sx-.095,q.y-.05))-.02; wc=mix(wc,vec3(.12,.1,.3),smoothstep(.003,-.003,e1)); wc=mix(wc,vec3(1.,.95,.7),smoothstep(.003,-.003,e1+.011));
      float e2=length(vec2(sx-.06,q.y+.065))-.012; wc=mix(wc,vec3(1.,.95,.7),smoothstep(.003,-.003,e2));
      float vn=smoothstep(.05,.02,abs(fract(atan(q.y,sx)*3.)-.5))*smoothstep(.02,.05,sx); wc=mix(wc,st,vn*.3);
      col=mix(col,wc,smoothstep(px/sz,-px/sz,wd)); col=ink(col,st,wd,.006/sz); col=ink(col,st,w1,.0035/sz*step(wd,-.002)+.0001); }
    col=mix(col,vec3(.14,.1,.3),smoothstep(px/sz,-px/sz,bd));
    float ant=min(abs(abs(q.x)-(q.y-.07)*.5)-.002,1.)+step(q.y,.07)+step(.13,q.y); col=mix(col,vec3(.14,.1,.3),smoothstep(.002,0.,ant)); }
  col*=B*(1.-.22*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },

  hills: { name: "Painted hills", group: "Gouache", from: "A gouache landscape: rolling hills, a patchwork sun, lollipop trees and outlined clouds.", scale: 0.6, src: GOU + `
float hl(float x,float i){ return -.05-.11*i+sin(x*(1.6+i*.5)+i*2.3+1.)*(.07-.008*i)+sin(x*(3.7-i*.4)+i*5.)*.025; }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; float asp=R.x/R.y; float px=1.5/R.y; float lb=band(uv);
  vec3 col=paperC(uv,vec3(.07,.07,.2)); col=starsG(uv,col,.55);
  vec2 sq=uv-vec2(-.22*asp+sin(T*.02)*.05,.2); float sr=length(sq); float sa=atan(sq.y,sq.x)+T*.03;
  float sd=sr-.15; if(sd<.01){ float ring=floor(sr/.038); vec3 sc=gp(vec2(sa*.12*(ring+1.),ring*.1),50.+ring,.95-ring*.14+lb*.2); sc=mix(sc,vec3(1.,.75,.3),.45); col=mix(col,sc,smoothstep(px,-px,sd)); col=ink(col,vec3(.95,.35,.3),sd,.006); }
  float ry=pow(abs(cos(sa*6.)),30.)*smoothstep(.17,.19,sr)*smoothstep(.3,.22,sr); col=mix(col,vec3(1.,.72,.3),ry*.9);
  for(int i=0;i<4;i++){ float fi=float(i); vec2 hh=h2(vec2(fi,2.8)); vec2 c=vec2(mod(hh.x*asp*1.4+T*.012*(1.+hh.y)+asp*.7,asp*1.4)-asp*.7,.22+.2*hh.y); vec2 p=uv-c; float s=.7+.6*hh.x;
    float d=min(length(p*vec2(1.,1.6))-.07*s,min(length((p-vec2(.07,-.01)*s)*vec2(1.,1.5))-.055*s,length((p+vec2(.075,.012)*s)*vec2(1.,1.5))-.05*s)); d=max(d,-(p.y+.045*s));
    if(d<.01){ vec3 cc=gp(p*1.2,fi+30.,.55+p.y*4.+lb*.4); cc=mix(cc,vec3(.95,.9,1.),.5); col=mix(col,cc,smoothstep(px,-px,d)); col=ink(col,vec3(.4,.45,.95),d,.0055); } }
  for(int i=0;i<4;i++){ float fi=float(i); float x=uv.x+T*.004*(fi+1.); float h=hl(x,fi); float d=uv.y-h;
    if(i>0){ for(int k=-1;k<=1;k++){ float f=3.+fi*1.2; float cidx=floor(x*f)+float(k); if(h1(vec2(cidx,fi))<.45) continue; float bx=(cidx+.5+(h1(vec2(cidx,fi+3.))-.5)*.5)/f; float by=hl(bx,fi);
        float th=.05+.05*h1(vec2(cidx,fi+5.)); vec2 tp=vec2(x-bx,uv.y-by); float tr=abs(tp.x)-.004; if(tp.y>0.&&tp.y<th) col=mix(col,vec3(.5,.25,.4),smoothstep(px,-px,tr));
        float cd=length(tp-vec2(0.,th+.02))-(.028+.015*h1(vec2(cidx,9.))); if(cd<.01){ vec3 tc=gp(tp*2.,cidx+fi*7.,.4+tp.x*8.+tp.y*4.+lb*.4); tc=mix(tc,vec3(.25,.75,.55),.5); col=mix(col,tc,smoothstep(px,-px,cd)); col=ink(col,vec3(.12,.4,.5),cd,.005); } } }
    if(d<.01){ vec2 hp=vec2(x,uv.y)*vec2(.8,1.6); vec3 hc=gp(hp,fi*9.+60.,.7-fi*.14-d*-1.2*.0+smoothstep(0.,-.3,d)*-.25+lb*.4+sin(x*3.+fi)*.08);
      vec3 tint=fi<.5?vec3(.6,.5,.95):fi<1.5?vec3(.95,.5,.6):fi<2.5?vec3(.3,.7,.6):vec3(.25,.4,.8); hc=mix(hc,tint,.4);
      float stroke=smoothstep(.06,.02,abs(fract((uv.y-h)*22.+sin(x*8.)*.3)-.5))*step(d,-.02); hc=mix(hc,hc*1.25+.05,stroke*.25);
      col=mix(col,hc,smoothstep(px,-px,d)); col=ink(col,mix(vec3(.92,.3,.3),vec3(.2,.3,.9),mod(fi,2.)),d,.006); } }
  col*=B*(1.-.22*dot(uv,uv)); gl_FragColor=vec4(col,1.); }` },
};

window.OSBG_EXTRA = Object.assign({}, window.FX_GLASS, window.FX_LIGHT, window.FX_ANIME, window.FX_GOUACHE);

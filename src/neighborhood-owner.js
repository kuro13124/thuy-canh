import * as T from 'three';

export function shopOwner(root,x,z){
  const person=new T.Group(),head=new T.Group();
  person.position.set(x,0,z);person.rotation.y=Math.PI;root.add(person);person.add(head);
  head.position.y=1.61;
  const sphere=new T.SphereGeometry(1,22,14);
  const material=color=>new T.MeshStandardMaterial({color,roughness:.77});
  const skin=material(0xaf7654),warmSkin=material(0xa36749),hair=material(0x292320),shirt=material(0x6c888b);
  const apron=material(0x594769),seam=material(0x84728b),dark=material(0x2d3337),eye=material(0xeadbd0);
  function form(parent,finish,position,scale,angle=0){
    const mesh=new T.Mesh(sphere,finish);
    mesh.position.set(...position);mesh.scale.set(...scale);mesh.rotation.z=angle;
    mesh.castShadow=true;parent.add(mesh);return mesh;
  }
  function limb(finish,from,to,upper,lower){
    const start=new T.Vector3(...from),end=new T.Vector3(...to),axis=end.clone().sub(start);
    const mesh=new T.Mesh(new T.CylinderGeometry(lower,upper,axis.length(),15),finish);
    mesh.position.copy(start).lerp(end,.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
    mesh.castShadow=true;person.add(mesh);
  }
  form(person,dark,[0,.64,0],[.19,.36,.12]);
  form(person,shirt,[0,1.21,0],[.24,.29,.13]);
  form(person,skin,[0,1.46,.022],[.060,.085,.061]);
  form(person,apron,[0,1.10,.104],[.17,.252,.042]);
  const pocket=new T.Mesh(new T.PlaneGeometry(.163,.108),seam);
  pocket.position.set(0,1.075,.148);person.add(pocket);
  for(const side of [-1,1]){
    form(person,seam,[side*.112,1.35,.081],[.019,.14,.018],-side*.29);
    limb(shirt,[side*.178,1.391,-.008],[side*.261,1.227,.015],.081,.066);
    limb(skin,[side*.257,1.245,.017],[side*.275,1.085,.129],.056,.044);
    form(person,skin,[side*.271,1.091,.125],[.045,.045,.041]);
    limb(skin,[side*.271,1.086,.129],[side*.173,1.014,.301],.043,.030);
    form(person,skin,[side*.16,1.013,.318],[.034,.022,.046],side*.29);
    form(head,warmSkin,[side*.086,-.011,.007],[.016,.031,.023]);
    form(head,skin,[side*.037,.003,.071],[.037,.019,.025]);
    form(head,eye,[side*.036,.021,.082],[.017,.004,.006]);
    form(head,hair,[side*.035,.020,.088],[.006,.006,.002]);
    form(head,hair,[side*.037,.035,.080],[.022,.004,.007],-side*.10);
  }
  form(head,skin,[0,.008,0],[.087,.117,.080]);
  form(head,skin,[0,-.042,.023],[.059,.062,.065]);
  form(head,hair,[0,.081,-.016],[.089,.057,.081],.10);
  form(head,hair,[.013,.102,.027],[.076,.031,.051],.20);
  form(head,skin,[0,.002,.086],[.017,.019,.026]);
  form(head,warmSkin,[0,-.040,.079],[.021,.004,.007]);
  let time=0;
  return (dt,position)=>{
    time+=dt;
    head.rotation.y=T.MathUtils.clamp(Math.atan2(x-position.x,z-position.z),-.55,.55);
    head.rotation.x=.022*Math.sin(time*1.03);
  };
}

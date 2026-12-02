import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function fryTrunk() {
  // Axial stations run from the narrow peduncle to the small, upturned mouth.
  // Each station gives x, centre height, vertical radius and flank radius.
  const stations=[
    [-.29,.008,.002,.002],[-.26,.006,.020,.014],[-.19,.005,.025,.019],
    [-.10,.003,.049,.031],[.015,.001,.077,.048],[.11,.001,.099,.064],
    [.19,.003,.108,.072],[.255,.014,.093,.070],[.32,.027,.066,.054],
    [.375,.042,.035,.034],[.40,.053,.011,.014],[.409,.054,.001,.001],
  ];
  const position=[],color=[],indices=[],sides=24,rings=stations.length*2-1;
  const back=new THREE.Color(0x697060),flank=new THREE.Color(0xb2b2a0),belly=new THREE.Color(0xd4c6a8);
  const pigment=new THREE.Color(0x625b4e);
  for(let ring=0;ring<rings;ring++) {
    const left=stations[Math.floor(ring/2)],right=stations[Math.ceil(ring/2)];
    const [x,centre,h,w]=left.map((v,i)=>(v+right[i])*.5);
    for(let j=0;j<sides;j++) {
      const a=j*Math.PI*2/sides,up=Math.cos(a);
      position.push(x,centre+up*h,w*Math.sin(a));
      const tint=flank.clone().lerp(up>0?back:belly,Math.abs(up));
      // Diffuse melanophores along the back are already visible at birth.
      const fleck=(1+Math.cos(ring*3.62+j*5.31))*.5*Math.max(up,.08);
      const seam=.132+.073*(up+.12)**2;
      const gill=Math.exp(-(((x-seam)/.020)**2))*(1-THREE.MathUtils.smoothstep(Math.abs(up),.55,.91));
      const gut=Math.exp(-(((x-.078)/.078)**2)-(((up+.42)/.27)**2));
      const stripe=Math.exp(-(((up-.09)/.115)**2))*(1-THREE.MathUtils.smoothstep(x,.06,.16));
      tint.lerp(pigment,.38*gill+.24*gut+.16*stripe).multiplyScalar(1-.36*fleck);
      color.push(tint.r,tint.g,tint.b);
      if(ring===rings-1)continue;
      const a0=ring*sides+j,b=ring*sides+(j+1)%sides;
      indices.push(a0,b,a0+sides,b,b+sides,a0+sides);
    }
  }
  const skin=new THREE.BufferGeometry();
  skin.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  skin.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  skin.setIndex(indices);skin.computeVertexNormals();
  const parts=[skin];
  for(const side of [-1,1]){
    const globe=new THREE.SphereGeometry(1,20,10).rotateX(Math.PI/2),points=globe.attributes.position,tints=[];
    const iris=new THREE.Color(0xb4a87e),pupil=new THREE.Color(0x17201e);
    for(let i=0;i<points.count;i++){
      const depth=Math.abs(points.getZ(i));
      const tint=iris.clone().lerp(pupil,THREE.MathUtils.smoothstep(depth,.51,.72));
      tints.push(tint.r,tint.g,tint.b);
    }
    globe.deleteAttribute('uv');globe.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
    globe.scale(.039,.037,.015).translate(.257,.043,side*.063);parts.push(globe);
  }
  const geometry=mergeGeometries(parts);
  parts.forEach(part=>part.dispose());return geometry;
}

function fryFins() {
  const p=[],motion=[],tints=[],index=[],samples=13;
  const tissue=new THREE.Color(0xbeb9a0),ray=new THREE.Color(0x807d68);
  function panel(root,edge,flex) {
    const offset=p.length/3;
    for(let k=0;k<samples;k++) {
      const u=k/(samples-1),a=root(u),b=edge(u);
      for(const v of [0,.48,1]) {
        const x=a[0]+v*(b[0]-a[0]),y=a[1]+v*(b[1]-a[1]),z=a[2]+v*(b[2]-a[2]);
        p.push(x,y,z);motion.push(0,0,flex*v*v*(.78+.22*Math.sin(Math.PI*u)));
        const tint=tissue.clone().lerp(ray,k%2===0?.45:.08);
        tints.push(tint.r,tint.g,tint.b);
      }
      if(k===samples-1)continue;
      for(let j=0;j<2;j++){const n=offset+k*3+j;index.push(n,n+3,n+1,n+1,n+3,n+4);}
    }
  }
  panel(u=>[-.25,.007+.032*(.5-u),0],u=>[-.44-.061*Math.sin(Math.PI*u),.007+.152*(.5-u),0],.060);
  panel(u=>[-.14+u*.17,.037+u*.038,0],u=>[-.14+u*.17-.030*Math.sin(Math.PI*u),.037+u*.038+.058*Math.sin(Math.PI*u),0],.008);
  panel(u=>[-.10+u*.13,-.034-u*.030,0],u=>[-.10+u*.13-.023*Math.sin(Math.PI*u),-.034-u*.030-.036*Math.sin(Math.PI*u),0],.007);
  for(const side of [-1,1]){
    panel(u=>[.143-.014*u,.025-.035*u,side*.066],u=>[.143-.014*u-.074*Math.sin(Math.PI*u),.025-.035*u-.027*Math.sin(Math.PI*u),side*(.066+.034*Math.sin(Math.PI*u))],side*.008);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));geometry.setIndex(index);geometry.computeVertexNormals();
  geometry.morphTargetsRelative=true;geometry.morphAttributes.position=[new THREE.Float32BufferAttribute(motion,3)];
  return geometry;
}

export function frySchool() {
  const group=new THREE.Group(),fish=[];
  const body=fryTrunk(),fins=fryFins();
  const skin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.07});
  const membrane=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,
    transparent:true,opacity:.53,depthWrite:false,forceSinglePass:true,roughness:.64});
  for(let i=0;i<4;i++){
    const frame=new THREE.Group(),fin=new THREE.Mesh(fins,membrane);
    frame.add(new THREE.Mesh(body,skin),fin);
    frame.userData.pick='nursery';group.add(frame);fish.push({frame,fin});
  }
  return {group,fish};
}

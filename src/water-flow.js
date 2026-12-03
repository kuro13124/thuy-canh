import * as THREE from 'three';

const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;
const fullTurn=Math.PI*2;
const normalFlow=percent=>Number.isFinite(percent)?clamp(percent/100,0,1):1;

// Endpoints match the Y-up GLBs built by art/fresh/aquarium_equipment.py.
// A disconnected canister in the inspector is shown with a short pair of test
// hoses. Water only leaves their return nozzle; the lid ports stay connected.
function pipe(group,material,points,radius) {
  const path=new THREE.CatmullRomCurve3(points,false,'centripetal',.35);
  const geometry=new THREE.TubeGeometry(path,Math.max(12,points.length*5),radius,9,false);
  group.add(new THREE.Mesh(geometry,material));
}

function strainer(group,material,point,radius,height) {
  const ring=new THREE.TorusGeometry(radius,radius*.12,6,14),vane=new THREE.BoxGeometry(radius*.15,height,radius*.20);
  const rings=new THREE.InstancedMesh(ring,material,3),vanes=new THREE.InstancedMesh(vane,material,9);
  const piece=new THREE.Object3D();
  piece.rotation.x=Math.PI/2;
  [0,height*.46,height].forEach((dy,i)=>{
    piece.position.copy(point);piece.position.y-=dy;piece.updateMatrix();rings.setMatrixAt(i,piece.matrix);
  });
  piece.rotation.x=0;
  for(let i=0;i<9;i++){
    const a=i/9*fullTurn;
    piece.position.copy(point);piece.position.x+=radius*Math.cos(a);piece.position.z+=radius*Math.sin(a);
    piece.position.y-=height*.5;piece.rotation.y=-a;piece.updateMatrix();vanes.setMatrixAt(i,piece.matrix);
  }
  group.add(rings,vanes);
}

function overflowBox(group,material,end,surface,r) {
  // A surface skimmer supplies the sump's drain. Water enters through the comb.
  const width=r*9,depth=r*4.4,height=r*5.1,crest=surface-r*.34;
  const frame=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,15),unit=new THREE.Object3D();
  let index=0;
  function bar(x,y,z,w,h,d){
    unit.position.set(x,y,z);unit.scale.set(w,h,d);unit.updateMatrix();frame.setMatrixAt(index++,unit.matrix);
  }
  const front=end.z+depth*.5;
  bar(end.x,crest-height*.5,front,width,height,r*.36);
  bar(end.x,crest-height*.5,end.z-depth*.5,width,height,r*.36);
  for(const side of [-1,1])bar(end.x+side*width*.5,crest-height*.5,end.z,r*.36,height,depth);
  bar(end.x,crest-height,end.z,width,r*.36,depth);
  for(let i=0;i<10;i++)bar(end.x+width*(i/9-.5),crest+r*.40,front,r*.38,r*.82,r*.36);
  group.add(frame);
  return v(end.x,crest+r*.11,front+r*.16);
}

function plumbing(filter,tank,group,configuration) {
  const id=filter.item.id,scale=filter.group.scale.x;
  const world=(x,y,z)=>filter.group.localToWorld(v(x,y,z));
  const rubber=new THREE.MeshStandardMaterial({color:'#253d3d',roughness:.44,metalness:.09});
  const hose=new THREE.MeshStandardMaterial({color:'#527d70',roughness:.36,metalness:.08});
  let intake,outlet,air=false,width,dir=v(0,0,1),inletSlots=null;
  let surface=tank?.surface,reach;
  const fitting=configuration?.pipe;
  const radius=fitting?fitting.mm/2000:(id==='sump'?.0065:.006)*scale;
  const underwaterSpan=tank?Math.min(tank.size.x*.42,tank.size.z*.67):.082*scale;
  if(id==='internal'){
    intake=world(0,.099,.026);outlet=world(.018,.133,.035);width=.011*scale;
    if(!tank)surface=outlet.y+.011*scale;
    reach=underwaterSpan;
  }else if(id==='hangon'){
    intake=world(.047,.019,.064);outlet=world(-.019,.1044,.073);
    width=.084*scale;air=true;
    if(!tank)surface=outlet.y-.033*scale;
  }else if(id==='overhead'){
    // The pump feeds the tray's 17 spray ports. The separate gravity return
    // drains through a forward-facing spout at the far end of the media bed.
    intake=world(.127,.009,-.012);
    outlet=world(-.119,.042,.057);width=.014*scale;air=true;
    pipe(group,rubber,[world(-.119,.054,.027),world(-.119,.043,.027),world(-.119,.042,.044),outlet],.008*scale);
    inletSlots=Array.from({length:17},(_,i)=>world(-.120+i*.013,.1164,.0174));
    if(tank){
      const level=world(0,.0435,0).y,thickness=.0035*scale;
      const railGeometry=new THREE.BoxGeometry(tank.size.x+.018,thickness,.008*scale);
      for(const z of [-.035,.035]){
        const rail=new THREE.Mesh(railGeometry,rubber);
        rail.position.set(tank.centre.x,level-thickness*.5,world(0,0,z).z);group.add(rail);
      }
    }
    if(!tank)surface=outlet.y-.032*scale;
  }else{
    const sump=id==='sump',body=filter.base.size;
    const source=sump?world(-.128,.166,-.014):world(-.046,.305,-.016);
    const sink=sump?world(.121,.165,-.012):world(.046,.305,-.016);
    let suctionBend,returnBend,returnElbow;
    if(tank){
      const {size:s,max,centre,min}=tank;
      const tubeY=max.y+.040*s.y;
      const route=(port,right)=>{
        const x=right?max.x-.12*s.x:centre.x-.15*s.x;
        const z=min.z+s.z*(right?.20:.105);
        // Returns and canister dip tubes stay on the rim. The sump's floating
        // weir follows the surface; its flexible drain stays connected.
        const mount=sump&&!right?surface:tank.fullSurface??surface;
        const y=mount-(right?.052:sump?.029:.42)*s.y;
        const opening=v(x,y,z);
        const bend=v(x,y+Math.min(.023*s.y,.009),z);
        const backZ=min.z-(right?.12:.19)*s.z;
        // Both external filters sit in the service bay. Exit via its open
        // back before rising to the rim, clearing the stand's solid top.
        const elbowY=port.y+.055*s.y;
        const points=[port,v(port.x,elbowY,port.z),v(port.x,elbowY,backZ),v(port.x,tubeY-.05*s.y,backZ),v(port.x,tubeY,backZ),
          v(x,tubeY,backZ),v(x,tubeY,z),v(x,tubeY-.018*s.y,z),bend,opening];
        pipe(group,hose,points,radius);
        return opening;
      };
      suctionBend=route(source,false);returnBend=route(sink,true);
      returnElbow=returnBend.clone().add(v(-.035*s.x,.003*s.y,.013*s.z));
      dir=v(-.92,.055,.37).normalize();
    }else{
      // Keep the external filter's transparent media basket in view; the
      // adjacent vertical dip tubes show the aquarium end of the circuit.
      const half=body.x*scale/2,height=body.y*scale;
      const c=filter.base.box.getCenter(v()),top=filter.base.box.max.y;
      const rightX=c.x+half*1.49,leftX=c.x-half*1.52;
      const z=c.z+.012*scale;
      surface=top-height*.27;
      suctionBend=v(leftX,surface-height*(sump?.033:.22),z);
      returnBend=v(rightX,surface-height*.07,z);
      for(const [port,end] of [[source,suctionBend],[sink,returnBend]]){
        pipe(group,hose,[port,v(port.x,top+height*.085,port.z),v(end.x,top+height*.085,z),
          v(end.x,top+.033*height,z),end],radius);
      }
      dir=v(-.12,.025,1).normalize();
      returnElbow=returnBend.clone().add(v(0,0,.009*scale));
    }
    outlet=returnElbow.clone().addScaledVector(dir,radius*3.3);
    pipe(group,rubber,[returnBend.clone().add(v(0,radius,0)),returnBend,returnElbow,outlet],radius*1.12);
    if(sump){
      intake=overflowBox(group,rubber,suctionBend,surface,radius);
    }else{
      const intakeLen=radius*5;
      strainer(group,rubber,suctionBend,radius*1.42,intakeLen);
      intake=suctionBend.clone();intake.y-=intakeLen*.55;
    }
    width=radius*1.9;reach=underwaterSpan;
  }
  if(tank&&outlet.y>surface+.0002*scale)air=true;
  if(fitting&&tank&&fitting.part!=='straight'){
    const body=new THREE.MeshStandardMaterial({color:0x354047,roughness:.48});
    const tube=(r1,r2,length,at,axis)=>{
      const part=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,length,16),body);
      part.quaternion.setFromUnitVectors(v(0,1,0),axis);
      part.position.copy(at);group.add(part);
    };
    const place=outlet.clone().addScaledVector(dir,-radius*1.3);
    if(fitting.part==='reducer')tube(radius*1.4,radius*.8,radius*2.1,place,dir);
    else if(fitting.part==='cap')tube(radius*1.28,radius*1.28,radius*.55,outlet,dir);
    else{
      tube(radius*1.27,radius*1.27,radius*2.2,place,dir);
      if(fitting.part==='tee'||fitting.part==='elbow')tube(radius*1.09,radius*1.09,radius*2.2,place.clone().add(v(0,radius,0)),v(0,1,0));
      if(fitting.part==='valve'){
        const handle=new THREE.Mesh(new THREE.BoxGeometry(radius*3.7,radius*.48,radius*.8),
          new THREE.MeshStandardMaterial({color:0xac5439,roughness:.72}));
        handle.position.copy(place).add(v(0,radius*1.45,0));handle.rotation.y=fitting.open/100*Math.PI/2;group.add(handle);
      }
    }
  }
  // Not all five configurations need extra hoses.
  if(!group.children.some(o=>o.material===rubber))rubber.dispose();
  if(!group.children.some(o=>o.material===hose))hose.dispose();
  return {intake,outlet,dir,surface,width,reach:reach??underwaterSpan,air,inletSlots,scale,tank};
}

// A curved, transparent sheet with independently moving rivulets. Coordinates
// are generated in the vertex shader so the fall shortens as pump output drops.
function spillway(origin,width,landingY,projection,uniforms) {
  const depth=Math.max(.0001,origin.y-landingY);
  const geom=new THREE.PlaneGeometry(1,1,14,12);
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{...uniforms,span:{value:width},drop:{value:depth},forward:{value:projection}},
    vertexShader:`varying vec2 flowUV; varying vec3 worldPoint;
      uniform float phase,strength,span,drop,forward;
      void main(){float u=uv.x,t=1.-uv.y; flowUV=vec2(u,t);
        float w=(u-.5)*span*mix(.64,1.,strength)*(1.-.11*t);
        float fall=t*t; float crease=sin(u*46.-t*4.+phase*5.)*.55+sin(u*24.+phase*3.)*.45;
        vec3 p=vec3(w,-drop*fall,forward*t*(.30+.70*strength)+span*.025*crease*t);
        p.y+=span*.013*t*sin(phase*6.+u*32.);
        worldPoint=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);}`,
    fragmentShader:`varying vec2 flowUV;varying vec3 worldPoint;uniform float phase,strength;
      void main(){vec2 p=flowUV;
        float veins=.5+.5*sin(p.x*64.+sin(p.x*27.+p.y*7.-phase*4.5)*1.8+p.y*5.-phase*2.);
        float spec=pow(veins,5.);float breaks=.48+.52*smoothstep(-.8,.8,sin(p.y*25.-phase*13.+p.x*7.));
        float edge=pow(abs(2.*p.x-1.),12.);
        float glint=clamp(.18+spec*.67+edge*.40,0.,1.);
        vec3 c=mix(vec3(.14,.46,.46),vec3(.84,.96,.91),glint);
        float a=(.20+.29*spec*breaks+.44*edge)*min(1.,strength*3.);
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`});
  mat.forceSinglePass=true;
  const mesh=new THREE.Mesh(geom,mat);
  mesh.position.copy(origin);mesh.frustumCulled=false;mesh.renderOrder=5;return mesh;
}

function sprayBar(slots,scale,uniforms) {
  const positions=[],uvs=[],idx=[];
  for(const start of slots){
    const base=positions.length/3;
    for(let j=0;j<5;j++){
      const t=j/4;
      for(const side of [-1,1]){
        positions.push(start.x+side*scale*.00086,start.y-scale*(t*.003+t*t*.017),start.z+scale*t*.011);
        uvs.push(side*.5+.5,t);
      }
      if(j<4){const n=base+j*2;idx.push(n,n+1,n+2,n+2,n+1,n+3);}
    }
  }
  const geo=new THREE.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  const mat=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,uniforms,
    vertexShader:'varying vec2 s;void main(){s=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 s; uniform float phase,strength;
      void main(){float glint=.50+.40*sin(s.y*20.-phase*18.);
      gl_FragColor=vec4(.59,.89,.86,strength*(.38+.46*glint)*(1.-.28*abs(s.x*2.-1.)));
      #include <colorspace_fragment>
      }`});
  mat.forceSinglePass=true;
  const mesh=new THREE.Mesh(geo,mat);mesh.renderOrder=6;return mesh;
}

function surfaceWake(p,uniforms,projection) {
  // Offset towards the plume so the texture covers its downstream wake. Clip
  // in aquarium coordinates, including the curved front of the bow-front tank.
  const reach=p.reach,side=v(p.dir.z,0,-p.dir.x).normalize();
  const width=Math.max(.62*reach,p.width*1.58);
  const geometry=new THREE.PlaneGeometry(1,1);
  const t=p.tank;
  const bounds=t?new THREE.Vector4(t.min.x,t.max.x,t.min.z,t.max.z):new THREE.Vector4(-10,10,-10,10);
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{...uniforms,source:{value:p.outlet},heading:{value:p.dir},across:{value:side},area:{value:new THREE.Vector2(width,reach)},
      level:{value:p.surface+.00085*p.scale},fallArc:{value:projection},limits:{value:bounds},bow:{value:t?.bow??0},
      breadth:{value:p.air?p.width*.43:0},splash:{value:p.air?1:0},rippleAlpha:{value:t ? .25 : 1}},
    vertexShader:`varying vec2 offset;varying vec2 tankXZ;uniform vec3 source,heading,across;
      uniform vec2 area;uniform float level,fallArc,strength;
      void main(){offset=vec2((uv.x-.5)*2.*area.x,(uv.y-.27)*1.65*area.y);
        vec3 q=source+heading*(offset.y+fallArc*(.3+.7*strength))+across*offset.x;
        q.y=level;tankXZ=q.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    fragmentShader:`varying vec2 offset;varying vec2 tankXZ;uniform vec4 limits;uniform vec2 area;
      uniform float phase,strength,bow,breadth,splash,rippleAlpha;
      void main(){
        float xNorm=(tankXZ.x-limits.x)/(limits.y-limits.x)*2.-1.;
        if(tankXZ.x<limits.x||tankXZ.x>limits.y||tankXZ.y<limits.z||tankXZ.y>limits.w+bow*(1.-xNorm*xNorm))discard;
        float x=max(abs(offset.x)-breadth,0.);
        float radius=length(vec2(x,offset.y*.77));
        float spread=radius/area.y;
        float edge=(1.-smoothstep(.03,.79,spread))*(1.-smoothstep(.03,.42,-offset.y/area.y));
        edge*=1.-smoothstep(.72,1.,abs(offset.x)/area.x);
        float warp=.46*sin(offset.x/area.y*16.+phase*.9)+.25*sin(offset.y/area.y*20.-phase*.6);
        float wave=sin(spread*49.-phase*6.4+warp);
        float gleam=pow(max(0.,wave),5.);
        float shadow=pow(max(0.,-wave),3.);
        float foam=exp(-abs(offset.y)/(.023*area.y))*splash*(1.-smoothstep(breadth,breadth+.09*area.y,abs(offset.x)));
        float breakup=.63+.37*sin(offset.x/area.y*19.+warp)*cos(offset.y/area.y*14.-phase);
        float alpha=((gleam*.29+shadow*.10)*breakup*rippleAlpha+foam*.34)*edge*strength;
        vec3 c=mix(vec3(.16,.46,.46),vec3(.81,.95,.90),max(gleam,foam));
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`});
  material.forceSinglePass=true;
  const mesh=new THREE.Mesh(geometry,material);mesh.renderOrder=5;mesh.frustumCulled=false;return mesh;
}

function suspendedMotes(p,uniforms,projection) {
  const count=100,seed=[],positions=new Float32Array(count*3);
  let source=19371;
  const rand=()=>{source=(Math.imul(source,1664525)+1013904223)>>>0;return source/4294967296;};
  for(let i=0;i<count;i++)seed.push(rand(),rand(),rand(),i<17?0:i<64?1:2);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(positions,3));
  g.setAttribute('seed',new THREE.Float32BufferAttribute(seed,4));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{...uniforms,mouth:{value:p.outlet},strainer:{value:p.intake},heading:{value:p.dir},
      limits:{value:p.tank?new THREE.Vector4(p.tank.min.x,p.tank.max.x,p.tank.min.z,p.tank.max.z):new THREE.Vector4(-10,10,-10,10)},
      surface:{value:p.surface},width:{value:p.width},reach:{value:p.reach},fallArc:{value:projection},airborne:{value:p.air?1:0}},
    vertexShader:`attribute vec4 seed;varying float opacity;varying float isBubble;
      uniform vec3 mouth,strainer,heading;uniform vec4 limits;uniform float phase,strength,surface,width,reach,fallArc,airborne;
      void main(){float t=fract(seed.x+phase*(.53+.37*seed.y)),a=seed.z*6.2831853;
        vec3 side=normalize(vec3(heading.z,0.,-heading.x));vec3 origin=mouth;
        if(airborne>.5){origin+=heading*fallArc*(.30+.70*strength);origin.y=surface;}
        vec3 q;
        if(seed.w<.5){
          vec3 start=vec3(cos(a),-.32+seed.y*.72,sin(a));
          q=strainer+start*reach*.30*(1.-t*t);isBubble=0.;
          opacity=.43*pow(sin(t*3.14159),.65);
        }else{
          float spread=(width*.29+t*reach*.11)*(.35+.65*seed.y);
          if(airborne>.5){
            q=origin+heading*(reach*strength*.51*t)+side*(width*(seed.z-.5)+spread*.40*sin(a+5.*t));
            q.y-=reach*(.019+sin(t*3.14159)*(.065+.19*seed.y));
          }else{
            q=origin+heading*(t*reach*(.48+.52*strength))+side*(cos(a+t*2.5)*spread);
            q.y+=sin(a+t*3.)*spread*.67;q.y=min(q.y,surface-reach*.007);
          }
          isBubble=airborne>.5&&seed.w>1.5?1.:0.;
          opacity=(isBubble>.5?.75:.67)*smoothstep(0.,.06,t)*(1.-smoothstep(.56,1.,t));
        }
        opacity*=min(1.,strength*2.6);
        if(q.x<limits.x||q.x>limits.y||q.z<limits.z||q.z>limits.w||q.y>surface)opacity=0.;
        vec4 mv=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(reach/(-mv.z)*(1.1+3.5*seed.y)+.90+1.45*seed.z+isBubble*.70,1.3,5.2);}`,
    fragmentShader:`varying float opacity;varying float isBubble;
      void main(){vec2 p=gl_PointCoord-.5;float dist=length(p)*2.;
        float a=mix(1.-smoothstep(.18,1.,dist),smoothstep(.17,.7,dist)*(1.-smoothstep(.70,1.,dist)),isBubble);
        float shine=1.-smoothstep(.08,.6,length(p+vec2(.18,.21)));
        vec3 c=mix(vec3(.51,.74,.69),vec3(.96,1.,.95),.47+shine*.5);
        gl_FragColor=vec4(c,a*opacity);
        #include <colorspace_fragment>
      }`});
  const points=new THREE.Points(g,material);points.frustumCulled=false;points.renderOrder=6;
  return points;
}

function sumpWater(filter,uniforms){
  const scale=filter.group.scale.x,origin=filter.group.localToWorld(v(0,.004,0));
  const height=.093*scale,w=.258*scale,d=.126*scale;
  const volume=new THREE.Mesh(new THREE.BoxGeometry(w,height,d),new THREE.MeshBasicMaterial({
    color:0x589f96,transparent:true,opacity:.10,depthWrite:false,side:THREE.BackSide}));
  volume.position.copy(origin);volume.position.y+=height*.5;volume.renderOrder=2;
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms,
    vertexShader:'varying vec2 waterUV;void main(){waterUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 waterUV; uniform float phase,strength;
      void main(){float a=sin(waterUV.x*56.+sin(waterUV.y*29.+phase*2.)*.8-phase*3.);
        float reflections=pow(max(a,0.),5.)*strength*(.34+.66*pow(abs(2.*waterUV.x-1.),2.));
        gl_FragColor=vec4(mix(vec3(.25,.52,.49),vec3(.83,.94,.88),reflections),.13+.18*reflections);
        #include <colorspace_fragment>
      }`}));
  surface.rotation.x=-Math.PI/2;surface.position.y=height*.5;surface.renderOrder=3;volume.add(surface);
  return {volume,update(strength){
    // Back-drain stops at the overflow lip. In the sump only, the return
    // chamber can hold the reserve until the pump starts again.
    volume.scale.y=1+(1-Math.min(1,strength*2))*.23;
    volume.position.y=origin.y+height*.5*volume.scale.y;
  }};
}

export function createFilterFlow(filter,tank,initialPercent,configuration) {
  const group=new THREE.Group(),fixed=new THREE.Group(),water=new THREE.Group();
  group.name='Filter circuit';water.name='Moving water';group.add(fixed,water);
  const p=plumbing(filter,tank,fixed,configuration),strength={value:normalFlow(initialPercent)},phase={value:0};
  const uniforms={strength,phase},projection=p.air?Math.max(0,p.outlet.y-p.surface)*.57:0;
  const sump=filter.item.id==='sump'?sumpWater(filter,uniforms):null;
  if(sump){fixed.add(sump.volume);sump.update(strength.value);}
  let sheet;
  if(p.air&&p.outlet.y>p.surface){
    sheet=spillway(p.outlet,p.width,p.surface,projection,uniforms);
    sheet.rotation.y=Math.atan2(p.dir.x,p.dir.z);water.add(sheet);
  }
  if(p.inletSlots)water.add(sprayBar(p.inletSlots,p.scale,uniforms));
  water.add(surfaceWake(p,uniforms,projection),suspendedMotes(p,uniforms,projection));
  let target=strength.value;
  water.visible=target>0;
  return {group,fixed,outlet:p.outlet,direction:p.dir,reach:p.reach,strength,
    slide(dx){
      p.outlet.x+=dx;p.intake.x+=dx;
      if(sheet)sheet.position.x+=dx;
    },
    setPercent(value){target=normalFlow(value);},
    step(dt){
      strength.value=THREE.MathUtils.damp(strength.value,target,4.5,dt);
      if(Math.abs(strength.value-target)<.006)strength.value=target;
      water.visible=strength.value>.005;
      sump?.update(strength.value);
      if(water.visible)phase.value+=dt*(.23+.98*strength.value);
    }};
}

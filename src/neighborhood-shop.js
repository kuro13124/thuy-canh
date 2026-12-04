import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import aquariumBacks from './assets/town/aquarium-backs.webp';
import {bayPoint,bayShelfBase,counter,shopFront,shelfStep,shelfCell,shelfSpan,shelfSlot,fishTankDisplay,sectionColors} from './neighborhood-layout.js';
import {makeRock} from './hardscape.js';
import {sandPouch} from './studio-sand-tool.js';
import {socialProfile} from './fish-care.js';
import {displayModelId} from './nachat-fish.js';

const money=new Intl.NumberFormat('vi-VN');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {gap,base,height,depth,back:backZ,fill}=fishTankDisplay;
const tankZ=backZ+depth/2;
const tagY=-.005,tagZ=.404,tagHeight=.082;
const pickBottom=tagY-tagHeight/2,pickTop=base+height,pickFront=tagZ+.012;
function displayGlass(width){
  const face=new T.PlaneGeometry(width,height).translate(0,0,depth/2);
  const sides=[-1,1].map(side=>new T.PlaneGeometry(depth,height).rotateY(side*Math.PI/2).translate(side*width/2,0,0));
  return mergeGeometries([face,...sides]);
}
function shelfTile(bay,col,row,width,height,x,y,z){
  const tile=new T.PlaneGeometry(width,height).translate(x,y,z),uv=tile.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(col+.012+uv.getX(i)*.976)/bay.columns,(bay.rows-1-row+.012+uv.getY(i)*.976)/bay.rows);
  return tile;
}
export function shopDisplays(root,layout,createModel,release,captureFace){
  const planes=[],bays=[],leases=new Map();
  const paceModelLoading=Boolean(window.AquaSaveUnity?.sendView);
  let pendingSamples=[],nextModelLoad=0;
  const hitMaterial=new T.MeshBasicMaterial({visible:false,side:T.DoubleSide});
  const checkout=new T.Mesh(new T.PlaneGeometry(counter.width,1.92),hitMaterial);
  checkout.position.set(counter.x,.96,layout.counterZ-.41);
  root.add(checkout);planes.push(checkout);
  const clock={value:0},bubbles=[];
  const capture=new T.WebGLCubeRenderTarget(96,{generateMipmaps:false,minFilter:T.LinearFilter});
  const probe=new T.CubeCamera(.12,45,capture),reflectionMap={value:null},reflectionStrength={value:0};
  let probeZ=-Infinity,probeFace=6,nextCapture=0;
  const glass=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock,reflectionMap,reflectionStrength},
    userData:{unity:{mode:'glass',color:[.24,.46,.44],alpha:.115}},
    vertexShader:`varying vec3 pt;varying vec3 facing;varying float level;
      void main(){vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
        pt=world.xyz;level=position.y/${height}+.5;facing=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`uniform float clock,reflectionStrength;uniform samplerCube reflectionMap;varying vec3 pt;varying vec3 facing;varying float level;
      void main(){float grazing=pow(1.-abs(dot(normalize(cameraPosition-pt),normalize(facing))),3.);
        float ripple=.009*sin(pt.z*23.+clock*1.9)+.005*sin(pt.x*17.-clock*1.3);
        float rim=1.-smoothstep(.001,.009,abs(level-${fill.toFixed(2)}-ripple));
        vec3 reflected=reflect(normalize(pt-cameraPosition),normalize(facing));
        vec3 room=textureCube(reflectionMap,reflected).rgb;
        vec3 sheen=mix(vec3(.20,.39,.39),room,reflectionStrength);
        gl_FragColor=vec4(mix(sheen,vec3(.71,.85,.82),rim),.07+grazing*.28+rim*.34);
        #include <colorspace_fragment>
      }`});
  const windowStock=layout.bays.flatMap(b=>b.items);
  const windowFish=windowStock.find(i=>i.id==='cardinal');
  let windowModel=null,windowSchool=[],windowPlants=[];
  let alive=true,previousX=Infinity,previousZ=Infinity,elapsed=0;
  const underwater=new Image();
  underwater.onload=()=>{if(alive)for(const bay of bays)for(const sample of bay.samples)sample.draw();};
  underwater.src=aquariumBacks;
  for(const [bayIndex,spec] of layout.bays.entries()){
    const {columns,rows}=spec,step=shelfStep(spec),span=shelfSpan(spec),cell=shelfCell(spec);
    const fishBay=spec.section==='fish',aquatic=fishBay||spec.section==='plant',width=cell-gap;
    const geometry=fishBay?null:new T.PlaneGeometry(span,rows*step);
    const rack=new T.Group();root.add(rack);
    rack.position.set(spec.x,bayShelfBase,spec.z);rack.rotation.y=spec.angle;
    const pixels=208;
    const canvas=document.createElement('canvas');canvas.width=pixels*columns;canvas.height=220*rows;
    const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const backing=new T.MeshBasicMaterial({map});
    if(!fishBay){
      const back=new T.Mesh(geometry,backing);back.position.set(0,rows*step/2,-.32);rack.add(back);
    }
    c.fillStyle='#5a5144';c.fillRect(0,0,canvas.width,canvas.height);
    const tags=document.createElement('canvas');tags.width=canvas.width;tags.height=63*rows;
    const label=tags.getContext('2d');label.fillStyle=sectionColors[spec.section];label.fillRect(0,0,tags.width,tags.height);
    const panes=aquatic?new T.InstancedMesh(fishBay?displayGlass(width):new T.BoxGeometry(.78,height,.45),glass,spec.items.length):null;
    const tankHit=fishBay?new T.InstancedMesh(new T.BoxGeometry(width,pickTop-pickBottom,pickFront-backZ),hitMaterial,spec.items.length):null;
    const samples=[],backs=[],priceTags=[];
    spec.items.forEach((item,i)=>{
      const {col,row,x,y}=shelfSlot(spec,i);
      const lx=col*pixels,ly=row*63,top=row*220;
      label.fillStyle='#eee6ce';label.fillRect(lx+4,ly+4,pixels-8,55);
      label.fillStyle='#183d39';label.font='bold 22px Arial';label.fillText(item.name,lx+9,ly+26,pixels-18);
      label.fillStyle='#42685a';label.font='19px Arial';label.fillText(money.format(item.price)+' ₫',lx+9,ly+52);
      label.fillRect(lx,ly,2,63);
      const sample={item,x,y,i,rack,cell,step,image:null,live:false};samples.push(sample);
      function draw(){
        if(!alive)return;
        const g=c.createLinearGradient(0,top,0,top+220);
        g.addColorStop(0,aquatic?'#96cfcf':'#c0b9a7');g.addColorStop(.72,aquatic?'#548a90':'#a99b84');g.addColorStop(1,aquatic?'#b1a78b':'#7a6e5d');
        c.fillStyle=g;c.fillRect(lx,top,pixels,220);
        if(aquatic&&underwater.complete&&underwater.naturalWidth){
          const variant=(i+bayIndex)%4,w=underwater.naturalWidth/2,h=underwater.naturalHeight/2;
          c.fillStyle='#343a37';c.fillRect(lx,top,pixels,220);
          c.drawImage(underwater,variant%2*w,Math.floor(variant/2)*h,w,h,lx+3,top+43,pixels-6,174);
        }
        if(sample.image&&!sample.live){
          if(item.kind==='fish'){
            const style=socialProfile(item.id)?.style,count=style==='shoal'||style==='bottom'?5:style==='loose'?3:1;
            const w=count===1?107:count===3?66:44;
            for(let n=0;n<count;n++){
              const px=lx+pixels/2+(count===1?0:(n%3-1)*45),py=top+100+Math.sin(n*2.7)*18+(n>2?25:0);
              c.drawImage(sample.image,px-w/2,py-w*.40,w,w*.80);
            }
          }else c.drawImage(sample.image,lx+14,top+24,pixels-28,152);
        }
        if(!sample.live&&item.kind==='supply'){
          c.fillStyle='#d4c5a3';c.fillRect(lx+65,top+64,78,104);
          c.fillStyle='#567b6a';c.fillRect(lx+65,top+104,78,33);
        }
        map.needsUpdate=true;
      }
      sample.draw=draw;draw();
      if(item.kind!=='supply'){
        const path='fresh/thumbs/'+displayModelId(item,true)+'.webp',im=new Image();
        im.onload=()=>{if(alive){sample.image=im;draw();}};im.src=window.AQUASAVE_ASSETS?.[path]||'./'+path;
      }
      if(fishBay){
        const pictureHeight=height*fill-.042;
        backs.push(shelfTile(spec,col,row,width-.012,pictureHeight,x,y+base+.042+pictureHeight/2,backZ+.007));
        priceTags.push(shelfTile(spec,col,row,width*.83,tagHeight,x,y+tagY,tagZ));
        tankHit.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+(pickTop+pickBottom)/2,(pickFront+backZ)/2));
      }
      if(panes){
        panes.setMatrixAt(i,new T.Matrix4().makeTranslation(x,fishBay?y+base+height/2:y+.26,fishBay?tankZ:.02));
        const origin=fishBay?bayPoint(spec,x-width*.33,backZ+.066):bayPoint(spec,x-.25,-.04);
        for(let n=0;n<7;n++)bubbles.push(origin.x+Math.sin(n)*.012,y+bayShelfBase+(fishBay?base+.117:.165),origin.z,(n*.143+i*.31)%1);
      }
    });
    if(panes)rack.add(panes);
    const atlas=new T.CanvasTexture(tags);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
    const priceMaterial=new T.MeshBasicMaterial({map:atlas});
    if(fishBay){
      rack.add(new T.Mesh(mergeGeometries(backs),backing),new T.Mesh(mergeGeometries(priceTags),priceMaterial));
    }else{
      for(let row=0;row<rows;row++){
        const uv=new T.PlaneGeometry(span,.135),coords=uv.attributes.uv;
        for(let i=0;i<coords.count;i++)coords.setY(i,(coords.getY(i)+rows-1-row)/rows);
        const lip=new T.Mesh(uv,priceMaterial);
        lip.position.set(0,(rows-1-row)*step+.044,.410);rack.add(lip);
      }
    }
    const hit=tankHit??new T.Mesh(geometry,hitMaterial);
    if(!tankHit)hit.position.set(0,rows*step/2,.42);
    hit.userData.bay=spec;
    rack.add(hit);planes.push(hit);bays.push({spec,samples});
  }
  const bubblesGeometry=new T.BufferGeometry(),vertices=[],phases=[];
  for(let i=0;i<bubbles.length;i+=4){vertices.push(...bubbles.slice(i,i+3));phases.push(bubbles[i+3]);}
  bubblesGeometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  bubblesGeometry.setAttribute('phase',new T.Float32BufferAttribute(phases,1));
  const air=new T.Points(bubblesGeometry,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock},
    vertexShader:`uniform float clock;attribute float phase;varying float opacity;
      void main(){vec3 p=position;float f=fract(clock*.63+phase);p.y+=f*.30;p.z+=.009*sin(phase*19.+f*7.);
        vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;gl_PointSize=clamp(3.2/max(.2,-eye.z),1.,4.);
        opacity=smoothstep(0.,.1,f)*(1.-smoothstep(.81,1.,f))*(1.-smoothstep(2.,6.,-eye.z));}`,
    fragmentShader:`varying float opacity;void main(){float d=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(.79,.93,.95,opacity*(1.-smoothstep(.65,1.,d))*.67);
      #include <colorspace_fragment>
    }`}));
  root.add(air);
  function fit(sample,group,bounds){
    const size=bounds.getSize(V()),center=bounds.getCenter(V());
    const factor=Math.min(sample.cell*.79/Math.max(.01,size.x),(sample.step-.23)/Math.max(.01,size.y),.43/Math.max(.01,size.z));
    group.scale.setScalar(factor);
    group.position.set(sample.x-center.x*factor,sample.y+.10-bounds.min.y*factor,-center.z*factor);
    sample.rack.add(group);sample.live=true;sample.draw();
  }
  function load(sample){
    const {item}=sample;
    if(['supply','rock','substrate'].includes(item.kind)){
      let model;
      if(item.kind==='substrate')model=sandPouch(item,true);
      else if(item.kind==='rock')model=makeRock(item.id);
      else{
        const food=item.action==='buyFood',color=food?0xc49b60:0xc4c8b6;
        model=new T.Group();
        const geometry=food?new T.CylinderGeometry(.14,.14,.32,20):new T.BoxGeometry(.29,.38,.19);
        const pack=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.66}));
        const band=new T.Mesh(food?new T.CylinderGeometry(.142,.142,.11,20):new T.BoxGeometry(.293,.13,.194),new T.MeshStandardMaterial({color:0x467668}));
        model.add(pack,band);
        if(food){
          const lid=new T.Mesh(new T.CylinderGeometry(.148,.148,.045,20),new T.MeshStandardMaterial({color:0xe1ddd1}));
          lid.position.y=.17;model.add(lid);
        }
      }
      fit(sample,model,new T.Box3().setFromObject(model));
      return {dispose(){model.removeFromParent();release(model);}};
    }
    return createModel(item,model=>{
      if(item.kind!=='fish'){
        fit(sample,model.group,model.base.box);return;
      }
      const size=model.base.size,turnSpan=Math.hypot(size.x,size.z);
      const factor=Math.min((sample.cell-gap)*.76/turnSpan,height*.66/size.y,depth*.79/turnSpan);
      model.group.scale.setScalar(factor);
      model.group.position.set(sample.x,sample.y+base+height*.49,tankZ);
      sample.rack.add(model.group);sample.live=true;sample.draw();
      const style=socialProfile(item.id)?.style;
      const count=style==='shoal'||style==='bottom'?5:style==='loose'?3:1;
      const scale=count===5?.28:count===3?.38:.66;
      sample.fish=[];
      for(let n=0;n<count;n++){
        const fish=n===0?model.model:model.model.clone(true);
        if(n>0)model.group.add(fish);
        fish.scale.setScalar(scale);
        sample.fish.push(fish);
      }
    });
  }
  function step(position,dt){
    elapsed+=dt;clock.value=elapsed;air.visible=position.z>shopFront-.6;
    if(position.z>shopFront+.2&&elapsed>=nextCapture){
      if(probeFace===6&&Math.abs(position.z-probeZ)>6){
        probeZ=position.z;probe.position.set(0,1.48,probeZ);probeFace=0;
      }
      if(probeFace<6){
        // Capture the actual aisle a face at a time. Unbind the sampled target
        // while writing so the reflection remains valid on mobile WebGL.
        reflectionMap.value=null;reflectionStrength.value=0;
        captureFace(probe,probeFace++);nextCapture=elapsed+.12;
        if(probeFace===6){reflectionMap.value=capture.texture;reflectionStrength.value=1;}
      }
    }
    if(Math.abs(position.x-previousX)+Math.abs(position.z-previousZ)>.28){
      previousX=position.x;previousZ=position.z;
      const windowDistance=Math.hypot(position.x+2.23,position.z-shopFront-.49);
      if(windowFish&&windowDistance<11&&!windowModel){
        for(const [id,offset,height] of [['java_fern',-.47,.45],['anubias',.51,.30]]){
          const plant=windowStock.find(i=>i.id===id);if(!plant)continue;
          windowPlants.push(createModel(plant,m=>{
            const center=m.base.box.getCenter(V()),scale=Math.min(height/m.base.size.y,.54/m.base.size.x,.45/m.base.size.z);
            m.group.scale.setScalar(scale);
            m.group.position.set(-2.23+offset-center.x*scale,1.13-m.base.box.min.y*scale,shopFront+.51-center.z*scale);
            root.add(m.group);
          }));
        }
        windowModel=createModel(windowFish,m=>{
          m.group.position.set(-2.23,1.40,shopFront+.49);root.add(m.group);
          for(let i=0;i<8;i++){
            const fish=i===0?m.model:m.model.clone(true);
            fish.scale.setScalar(.10/m.base.size.x);if(i)m.group.add(fish);windowSchool.push(fish);
          }
        });
      }else if(windowDistance>12&&windowModel){
        windowModel.dispose();windowModel=null;windowSchool=[];
        for(const plant of windowPlants)plant.dispose();windowPlants=[];
      }
      const nearest=bays.map(b=>{
        const front=bayPoint(b.spec,0,1.2);
        return {b,d:Math.hypot(position.x-front.x,position.z-front.z)};
      }).filter(e=>position.z>shopFront-.6&&e.d<4.4).sort((a,b)=>a.d-b.d).slice(0,2);
      const wanted=new Set(nearest.flatMap(e=>e.b.samples));
      for(const [sample,model] of leases)if(!wanted.has(sample)){
        model.dispose();leases.delete(sample);sample.live=false;sample.draw();
      }
      if(paceModelLoading)pendingSamples=[...wanted].filter(sample=>!leases.has(sample));
      else for(const sample of wanted)if(!leases.has(sample))leases.set(sample,load(sample));
    }
    // The painted thumbnails are already visible while the nearby models load.
    if(pendingSamples.length&&elapsed>=nextModelLoad){
      const sample=pendingSamples.shift();
      leases.set(sample,load(sample));
      nextModelLoad=elapsed+.12;
    }
    if(windowSchool.length){
      windowModel.clock.value=elapsed;
      for(const plant of windowPlants)plant.clock.value=elapsed;
      windowSchool.forEach((fish,i)=>{
        const a=elapsed*.59+i*.16;
        fish.position.set(.44*Math.sin(a)+(i%3-1)*.115,.055*Math.sin(a*1.5+i),.095*Math.cos(a)+.043*(i%2));
        fish.rotation.y=Math.atan2(.095*Math.sin(a),.44*Math.cos(a));
      });
    }
    for(const [sample,model] of leases)if(sample.live&&sample.item.kind==='fish'){
      model.clock.value=elapsed+sample.i;
      const unit=model.group.scale.x,school=sample.fish.length>1;
      sample.fish.forEach((fish,n)=>{
        const turn=elapsed*.63+sample.i+n*.66;
        fish.position.set(((school?(n%3-1)*.145:0)+.072*Math.sin(turn))/unit,
          ((school?Math.floor(n/3)*.088-.034:0)+.012*Math.sin(turn*1.4))/unit,((school?(n%2-.5)*.11:0)+.033*Math.cos(turn))/unit);
        fish.rotation.y=Math.atan2(.033*Math.sin(turn),.072*Math.cos(turn));
      });
    }
  }
  return {step,pick(raycaster){
    const hit=raycaster.intersectObjects(planes,false)[0];
    if(!hit||hit.distance>3.8)return null;
    if(hit.object===checkout)return {checkout:true};
    const bay=hit.object.userData.bay;
    if(raycaster.ray.direction.x*Math.sin(bay.angle)+raycaster.ray.direction.z*Math.cos(bay.angle)>=0)return null;
    if(hit.instanceId!==undefined)return {id:bay.items[hit.instanceId].id};
    const col=Math.min(bay.columns-1,Math.floor(hit.uv.x*bay.columns));
    const row=Math.min(bay.rows-1,Math.floor((1-hit.uv.y)*bay.rows));
    return {id:bay.items[row*bay.columns+col]?.id};
  },dispose(){alive=false;reflectionMap.value=null;capture.dispose();windowModel?.dispose();for(const p of windowPlants)p.dispose();for(const model of leases.values())model.dispose();leases.clear();}};
}

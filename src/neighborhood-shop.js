import * as T from 'three';
import aquariumBacks from './assets/town/aquarium-backs.webp';
import {bayWidth,shelfX,shopFront} from './neighborhood-layout.js';
import {makeRock} from './hardscape.js';
import {sandPouch} from './studio-sand-tool.js';
import {socialProfile} from './fish-care.js';

const span=bayWidth-.12,cell=span/3,money=new Intl.NumberFormat('vi-VN');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function shopDisplays(root,layout,createModel,release,captureFace){
  const planes=[],bays=[],leases=new Map(),geometry=new T.PlaneGeometry(span,1.4);
  const hitMaterial=new T.MeshBasicMaterial({visible:false});
  const clock={value:0},bubbles=[];
  const capture=new T.WebGLCubeRenderTarget(96,{generateMipmaps:false,minFilter:T.LinearFilter});
  const probe=new T.CubeCamera(.12,45,capture),reflectionMap={value:null},reflectionStrength={value:0};
  let probeZ=-Infinity,probeFace=6,nextCapture=0;
  const glass=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock,reflectionMap,reflectionStrength},
    vertexShader:`varying vec3 pt;varying vec3 facing;varying float level;
      void main(){vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
        pt=world.xyz;level=position.y/.49+.5;facing=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`uniform float clock,reflectionStrength;uniform samplerCube reflectionMap;varying vec3 pt;varying vec3 facing;varying float level;
      void main(){float grazing=pow(1.-abs(dot(normalize(cameraPosition-pt),normalize(facing))),3.);
        float ripple=.009*sin(pt.z*23.+clock*1.9)+.005*sin(pt.x*17.-clock*1.3);
        float rim=1.-smoothstep(.001,.009,abs(level-.935-ripple));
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
  for(const spec of layout.bays){
    const rack=new T.Group();root.add(rack);
    rack.position.set(spec.side*(shelfX+.19),.425,spec.z);rack.rotation.y=-spec.side*Math.PI/2;
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=512;
    const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const back=new T.Mesh(geometry,new T.MeshBasicMaterial({map}));back.position.set(0,.7,-.32);rack.add(back);
    const tags=document.createElement('canvas');tags.width=768;tags.height=126;
    const label=tags.getContext('2d');label.fillStyle='#384442';label.fillRect(0,0,768,126);
    const panes=new T.InstancedMesh(new T.BoxGeometry(.78,.49,.45),glass,6);let paneCount=0;
    const samples=[];
    spec.items.forEach((item,i)=>{
      const col=i%3,row=Math.floor(i/3),x=(col-1)*cell,y=(1-row)*.70;
      const lx=col*256,ly=row*63,aquatic=['fish','plant'].includes(item.kind);
      label.fillStyle='#eee6ce';label.fillRect(lx+5,ly+3,244,57);
      label.fillStyle='#183d39';label.font='bold 22px Arial';label.fillText(item.name,lx+9,ly+26,231);
      label.fillStyle='#42685a';label.font='19px Arial';label.fillText(money.format(item.price)+' ₫',lx+9,ly+52);
      label.fillRect(lx,ly,2,63);
      const sample={item,x,y,i,rack,image:null,live:false};samples.push(sample);
      function draw(){
        if(!alive)return;
        const g=c.createLinearGradient(0,row*256,0,row*256+256);
        g.addColorStop(0,aquatic?'#96cfcf':'#c0b9a7');g.addColorStop(.72,aquatic?'#548a90':'#a99b84');g.addColorStop(1,aquatic?'#b1a78b':'#7a6e5d');
        c.fillStyle=g;c.fillRect(lx,row*256,256,256);
        if(aquatic&&underwater.complete&&underwater.naturalWidth){
          const variant=(i+layout.bays.indexOf(spec))%4,w=underwater.naturalWidth/2,h=underwater.naturalHeight/2;
          c.fillStyle='#343a37';c.fillRect(lx,row*256,256,256);
          c.drawImage(underwater,variant%2*w,Math.floor(variant/2)*h,w,h,lx+3,row*256+50,250,202);
        }
        if(sample.image&&!sample.live){
          if(item.kind==='fish'){
            const style=socialProfile(item.id)?.style,count=style==='shoal'||style==='bottom'?5:style==='loose'?3:1;
            const w=count===1?124:count===3?73:53;
            for(let n=0;n<count;n++){
              const px=lx+127+(count===1?0:(n%3-1)*56),py=row*256+120+Math.sin(n*2.7)*22+(n>2?31:0);
              c.drawImage(sample.image,px-w/2,py-w*.40,w,w*.80);
            }
          }else c.drawImage(sample.image,lx+17,row*256+28,222,177);
        }
        if(!sample.live&&item.kind==='supply'){
          c.fillStyle='#d4c5a3';c.fillRect(lx+80,row*256+78,96,119);
          c.fillStyle='#567b6a';c.fillRect(lx+80,row*256+122,96,40);
        }
        map.needsUpdate=true;
      }
      sample.draw=draw;draw();
      if(item.kind!=='supply'){
        const path='fresh/thumbs/'+(item.modelId??item.id)+'.webp',im=new Image();
        im.onload=()=>{if(alive){sample.image=im;draw();}};im.src=window.AQUASAVE_ASSETS?.[path]||'./'+path;
      }
      if(aquatic){
        panes.setMatrixAt(paneCount++,new T.Matrix4().makeTranslation(x,y+.26,.02));
        for(let n=0;n<7;n++)bubbles.push(spec.side*(shelfX+.23)+Math.sin(n)*.012,y+.59,spec.z+spec.side*x+.25*spec.side,(n*.143+i*.31)%1);
      }
    });
    panes.count=paneCount;rack.add(panes);
    const atlas=new T.CanvasTexture(tags);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
    for(let row=0;row<2;row++){
      const uv=new T.PlaneGeometry(span,.135),coords=uv.attributes.uv;
      for(let i=0;i<coords.count;i++)coords.setY(i,(coords.getY(i)+1-row)/2);
      const lip=new T.Mesh(uv,new T.MeshBasicMaterial({map:atlas}));
      lip.position.set(0,(1-row)*.70+.044,.410);rack.add(lip);
    }
    const hit=new T.Mesh(geometry,hitMaterial);hit.position.set(0,.70,.42);hit.userData.items=spec.items;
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
    const factor=Math.min(.62/Math.max(.01,size.x),.42/Math.max(.01,size.y),.43/Math.max(.01,size.z));
    group.scale.setScalar(factor);
    group.position.set(sample.x-center.x*factor,sample.y+.10-bounds.min.y*factor,-center.z*factor);
    if(sample.item.kind==='fish')group.position.y+=.08;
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
      fit(sample,model.group,model.base.box);
      if(item.kind!=='fish')return;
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
      const nearest=bays.map(b=>({b,d:Math.hypot(position.x-b.spec.side*shelfX,position.z-b.spec.z)}))
        .filter(e=>position.z>shopFront-.6&&e.d<4.4).sort((a,b)=>a.d-b.d).slice(0,2);
      const wanted=new Set(nearest.flatMap(e=>e.b.samples));
      for(const [sample,model] of leases)if(!wanted.has(sample)){
        model.dispose();leases.delete(sample);sample.live=false;sample.draw();
      }
      for(const sample of wanted)if(!leases.has(sample))leases.set(sample,load(sample));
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
    const col=Math.min(2,Math.floor(hit.uv.x*3)),row=hit.uv.y>.5?0:1;
    return hit.object.userData.items[row*3+col]?.id??null;
  },dispose(){alive=false;reflectionMap.value=null;capture.dispose();windowModel?.dispose();for(const p of windowPlants)p.dispose();for(const model of leases.values())model.dispose();leases.clear();}};
}

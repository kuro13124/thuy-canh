import {Frustum,Matrix4,Vector3} from 'three';

const position=new Vector3(),direction=new Vector3(),up=new Vector3();
const frustum=new Frustum(),clip=new Matrix4();
const lightPoint=new Vector3(),lightTarget=new Vector3();
let current=null,sequence=0;
const transparency='unity-render-through';
const displayInterval=12,sceneInterval=29;

function transparentPath(host){
  const path=[];
  for(let element=host;element;element=element.parentElement){
    element.classList.add(transparency);
    path.push(element);
  }
  return path;
}

function bytes64(array){
  const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
  if(bytes.toBase64)return bytes.toBase64();
  let text='';
  for(let start=0;start<bytes.length;start+=8192)text+=String.fromCharCode(...bytes.subarray(start,start+8192));
  return btoa(text);
}

function attributeData(attribute){
  if(!attribute)return '';
  if(attribute.array instanceof Float32Array&&!attribute.normalized)return bytes64(attribute.array);
  const floats=new Float32Array(attribute.count*attribute.itemSize);
  for(let i=0;i<attribute.count;i++){
    for(let c=0;c<attribute.itemSize;c++)floats[i*attribute.itemSize+c]=attribute.getComponent(i,c);
  }
  return bytes64(floats);
}

function imagePayload(texture){
  const image=texture.image;
  if(!image?.width||!image.height||texture.isDataTexture||texture.isCubeTexture||texture.isRenderTargetTexture)return '';
  const scale=Math.min(1,1024/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*scale));
  canvas.height=Math.max(1,Math.round(image.height*scale));
  const context=canvas.getContext('2d');
  if(!texture.flipY){context.translate(0,canvas.height);context.scale(1,-1);}
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const source=image.currentSrc||image.src||'';
  const opaquePhoto=texture.colorSpace&&(/^data:image\/jpeg[,;]/i.test(source)||/\.jpe?g(?:[?#]|$)/i.test(source));
  return canvas.toDataURL(opaquePhoto?'image/jpeg':'image/png',.9).split(',')[1];
}

function transform(node){
  return node.matrixWorld.elements.map(n=>Math.round(n*1e6)/1e6);
}

function captureCamera(camera,host){
  camera.updateMatrixWorld();
  camera.getWorldPosition(position);camera.getWorldDirection(direction);
  up.setFromMatrixColumn(camera.matrixWorld,1).normalize();
  const rect=host.getBoundingClientRect(),width=window.innerWidth,height=window.innerHeight;
  return [position.x,position.y,-position.z,direction.x,direction.y,-direction.z,up.x,up.y,-up.z,
    camera.fov,camera.near,camera.far,rect.left/width,1-rect.bottom/height,rect.width/width,rect.height/height];
}

function captureLights(scene){
  const points=[];
  let sun=[-.42,.78,.47,1,.94,.87],ambient=.55;
  scene.traverseVisible(light=>{
    if(light.isDirectionalLight){
      light.getWorldPosition(lightPoint);light.target.getWorldPosition(lightTarget);
      lightPoint.sub(lightTarget).normalize();
      const power=Math.min(1.2,light.intensity*.48),c=light.color;
      sun=[lightPoint.x,lightPoint.y,-lightPoint.z,c.r*power,c.g*power,c.b*power];
    }else if(light.isHemisphereLight){
      ambient=Math.max(.18,Math.min(.72,light.intensity*.66));
    }else if(light.isPointLight&&light.intensity>0){
      light.getWorldPosition(lightPoint);
      const d=lightPoint.distanceToSquared(position),range=light.distance||7;
      if(d>(range+1)**2)return;
      const c=light.color,power=Math.min(3,light.intensity*.23);
      points.push({d,v:[lightPoint.x,lightPoint.y,-lightPoint.z,range,c.r*power,c.g*power,c.b*power]});
    }
  });
  points.sort((a,b)=>a.d-b.d);
  return {sun,ambient,points:points.slice(0,4).flatMap(light=>light.v)};
}

function eligible(host,firstPerson){
  if(!host.isConnected||document.hidden)return false;
  const rect=host.getBoundingClientRect();
  if(rect.width<120||rect.height<100||rect.bottom<0||rect.top>window.innerHeight)return false;
  if(firstPerson)return !!host.closest('.immersive,.setup-workspace');
  return !!host.closest('dialog[open]');
}

export function unityRenderer(host,canvas,scene,camera,firstPerson){
  const native=window.AquaSaveUnity;
  if(!native?.send)return null;
  let epoch=0,last=0,lastView=0,ready=false,path=[],failed=false;
  let meshes=new Map(),textures=new Map(),draws=new Map(),styleIds=new Map();
  let stage;

  function conceal(){
    ready=false;canvas.classList.remove('unity-replaced-canvas');
    for(const element of path)element.classList.remove(transparency);
    path=[];
  }
  function reveal(){
    const parent=host.parentElement;
    if(ready&&path[1]===parent)return;
    conceal();path=transparentPath(host);ready=true;
    canvas.classList.add('unity-replaced-canvas');
    canvas.dataset.renderer='unity';
  }
  function send(packet){native.send(JSON.stringify({...packet,epoch}));}

  function textureId(texture){
    if(!texture||texture.isRenderTargetTexture||texture.isDataTexture||texture.isCubeTexture)return 0;
    const remembered=textures.get(texture.id);
    const id=texture.id+1;
    if(remembered?.version===texture.version)return remembered.present?id:0;
    // A shop's painted atlas may change several times while thumbnails load.
    if(remembered?.present&&performance.now()-remembered.at<260)return id;
    let data='';
    try{data=imagePayload(texture);}catch{}
    textures.set(texture.id,{version:texture.version,present:!!data,at:performance.now()});
    if(data)send({kind:'texture',id,data,repeat:texture.wrapS===1000,linear:!texture.colorSpace});
    return data?id:0;
  }

  function materialData(material,node){
    const hint=material.userData.unity;
    const base=hint?.color??(material.color?[material.color.r,material.color.g,material.color.b]:[.73,.86,.83]);
    const texture=material.map??material.uniforms?.skyPhoto?.value;
    const tiling=texture?[texture.repeat.x,texture.repeat.y,texture.offset.x,texture.offset.y]:[1,1,0,0];
    const mode=hint?.mode??(material.isMeshBasicMaterial||material.isLineBasicMaterial?'unlit':material.isShaderMaterial?'effect':'lit');
    const alpha=hint?.alpha??(material.isShaderMaterial&&material.transparent ? .16 : material.opacity);
    return {texture:textureId(texture),normal:textureId(material.normalMap),tiling,color:[...base,alpha],mode,cutoff:material.alphaTest??0,
      transparent:material.transparent===true,depth:material.depthWrite!==false,side:material.side,
      smooth:1-(material.roughness??.62),metal:material.metalness??0,
      vertexColor:material.vertexColors===true,instanceColor:!!node.instanceColor,motion:hint?.motion??[]};
  }

  function meshId(geometry,node){
    const positions=geometry.getAttribute('position');
    if(!positions)return 0;
    const grouped=Array.isArray(node.material)&&geometry.groups.length>0;
    const signature=[positions.version,geometry.index?.version,geometry.drawRange.start,geometry.drawRange.count].join('/');
    const id=2*(geometry.id+1)+Number(grouped);
    if(meshes.get(id)===signature)return id;
    const topology=node.isPoints?'points':node.isLineLoop?'loop':node.isLineSegments?'lines':node.isLine?'strip':'triangles';
    const index=geometry.index?Uint32Array.from(geometry.index.array):new Uint32Array();
    send({kind:'mesh',id,topology,position:attributeData(positions),normal:attributeData(geometry.getAttribute('normal')),
      uv:attributeData(geometry.getAttribute('uv')),colors:attributeData(geometry.getAttribute('color')),
      colorSize:geometry.getAttribute('color')?.itemSize??3,index:bytes64(index),
      start:geometry.drawRange.start,count:Number.isFinite(geometry.drawRange.count)?geometry.drawRange.count:-1,
      groups:grouped?geometry.groups.map(({start,count,materialIndex})=>({start,count,materialIndex})):[]});
    meshes.set(id,signature);
    return id;
  }

  function activate(){
    if(current===stage)return;
    current?.leave();current=stage;
    epoch=++sequence;meshes=new Map();textures=new Map();draws=new Map();styleIds=new Map();
    send({kind:'open'});last=0;lastView=0;
  }

  stage={
    tick(now){
      if(failed||!eligible(host,firstPerson)){
        if(current===stage)stage.leave();
        return false;
      }
      if(firstPerson&&current&&current!==stage&&current.modalVisible())return current.active;
      try{
        activate();
        if(native.sendView&&now-lastView>=displayInterval){
          lastView=now;
          native.sendView(JSON.stringify({epoch,cameraTime:now,camera:captureCamera(camera,host)}));
        }
        if(now-last>=sceneInterval&&native.pending()<4){
          last=now;
          const changes=[],present=new Set(),styles=new Map();
          scene.updateMatrixWorld(true);
          const lens=captureCamera(camera,host);
          frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
          scene.traverseVisible(node=>{
            if(!node.geometry||!node.material||node.isSkinnedMesh)return;
            if(node.isInstancedMesh&&!node.count)return;
            const list=Array.isArray(node.material)?node.material:[node.material];
            if(list.every(m=>m.visible===false||m.colorWrite===false||m.userData.unity?.hidden||m.map?.isRenderTargetTexture))return;
            const previous=draws.get(node.id);
            if(node.frustumCulled&&!frustum.intersectsObject(node)){
              // Keep uploaded objects available when the faster camera stream turns back.
              if(previous)present.add(node.id);
              return;
            }
            const mesh=meshId(node.geometry,node);
            if(!mesh)return;
            present.add(node.id);
            const descriptors=list.map(material=>{
              const id=2*material.id+Number(!!node.instanceColor);
              if(!styles.has(id)){
                const data=materialData(material,node),signature=JSON.stringify(data);
                if(!styleIds.has(signature))styleIds.set(signature,styleIds.size+1);
                styles.set(id,{...data,key:styleIds.get(signature)});
              }
              return styles.get(id);
            });
            const styleKey=descriptors.map(style=>style.key).join('|');
            const matrix=node.matrixWorld.elements,count=node.isInstancedMesh?node.count:0;
            const instances=node.isInstancedMesh?node.instanceMatrix.version:-1;
            const colors=node.instanceColor?.version,order=node.renderOrder;
            if(previous&&previous.mesh===mesh&&previous.styleKey===styleKey&&previous.count===count&&
              previous.instances===instances&&previous.colors===colors&&previous.order===order&&
              matrix.every((value,index)=>Math.abs(value-previous.matrix[index])<1e-6))return;
            const pose=transform(node);
            draws.set(node.id,{mesh,styleKey,matrix:pose,count,instances,colors,order});
            changes.push({id:node.id,mesh,materials:descriptors,matrix:pose,count,order,
              instances:count?bytes64(node.instanceMatrix.array.subarray(0,count*16)):'',
              colors:count&&node.instanceColor?bytes64(node.instanceColor.array.subarray(0,count*3)):''});
          });
          const removed=[];
          for(const id of draws.keys())if(!present.has(id)){removed.push(id);draws.delete(id);}
          const background=scene.background?.isColor?scene.background:null;
          const fog=scene.fog;
          send({kind:'frame',changes,removed,camera:lens,cameraTime:now,...captureLights(scene),
            background:background?[background.r,background.g,background.b]:[.12,.22,.30],
            fog:fog?[fog.color.r,fog.color.g,fog.color.b,fog.density??0]:[]});
        }
        if(native.visibleEpoch()===epoch)reveal();
        return ready;
      }catch(error){
        failed=true;stage.leave();console.warn('Unity 3D:',error);return false;
      }
    },
    modalVisible(){return !firstPerson&&eligible(host,false);},
    get active(){return ready;},
    leave(){
      if(current!==stage)return;
      current=null;conceal();delete canvas.dataset.renderer;
      try{send({kind:'close'});}catch{}
    }
  };
  return stage;
}

import {Box3,BoxGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial,PlaneGeometry,Vector3} from 'three';
import {excludeFixtureLight} from './fixture-visuals.js';

// The water simulation uses aquarium-local coordinates. Move this room and its
// overview target together to put the unmodified, animated aquarium on the floor.
export function studioRoomScene({width=3.35,depth=2.65}={}){
  const group=new Group();group.name='Phòng đặt hồ';
  const height=2.8;
  const oak=new MeshStandardMaterial({color:0xb99e84,emissive:0x524237,emissiveIntensity:.16,roughness:.82});
  oak.onBeforeCompile=s=>{
    s.uniforms.roomWindowX={value:-width*.19};s.uniforms.roomWindowZ={value:depth*.20};
    s.vertexShader='varying vec2 boardXY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboardXY=position.xy;');
    s.fragmentShader='uniform float roomWindowX;uniform float roomWindowZ;varying vec2 boardXY;\nfloat boardHash(vec2 xy){return fract(sin(dot(xy,vec2(91.37,15.91)))*4158.583);}\n'+
      s.fragmentShader.replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'vec2 p=boardXY+vec2(3.11,2.73);',
        'float row=floor(p.y/.165);float lx=p.x/1.04+boardHash(vec2(row,4.2));',
        'vec2 board=vec2(floor(lx),row);float variant=boardHash(board);',
        'float ry=fract(p.y/.165);float u=fract(lx);',
        'float joint=min(min(ry,1.-ry)*.165,min(u,1.-u)*1.04);',
        'float groove=smoothstep(0.,max(.0018,fwidth(joint)),joint);',
        'float phase=ry*38.+sin(u*7.+variant*31.)*.9+sin(u*18.+row)*.28;',
        'float grain=sin(phase)*.028+sin(phase*3.23+variant)*.012;',
        'float fine=boardHash(floor(p*1100.))*.018;',
        'diffuseColor.rgb*=mix(.73, .89+.14*variant+grain+fine, groove);',
        // The footprint of daylight from the rear window stays fixed as the player walks.
        'vec2 pane=vec2(boardXY.x-roomWindowX-.34*(roomWindowZ-boardXY.y),boardXY.y-roomWindowZ);',
        'float light=(1.-smoothstep(.70,.88,abs(pane.x)))*(1.-smoothstep(.43,.62,abs(pane.y)));',
        'float crossbar=smoothstep(.008,.052,abs(pane.x))*smoothstep(.008,.054,abs(pane.y-.15));',
        'diffuseColor.rgb*=1.+light*(.13+.52*crossbar)*vec3(1.,.90,.70);',
      ].join('\n'));
  };
  oak.customProgramCacheKey=()=>'studio-oak-plank';
  excludeFixtureLight(oak);
  const ground=new Mesh(new PlaneGeometry(width*3,depth*3),oak);
  ground.rotation.x=-Math.PI*.5;ground.receiveShadow=true;group.add(ground);
  const plaster=new MeshStandardMaterial({color:0xe8e5da,emissive:0x807e71,emissiveIntensity:.28,roughness:.98});
  plaster.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 wallXY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwallXY=position.xy;');
    s.fragmentShader='varying vec2 wallXY;\n'+s.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'float wallY=wallXY.y+1.4;float edge=1.-exp(-15.*max(0.,wallY));',
      'float plasterTone=.90+.10*edge+.016*sin(wallXY.x*2.4+wallY*1.8);',
      'diffuseColor.rgb*=plasterTone;'
    ].join('\n'));
  };
  plaster.customProgramCacheKey=()=>'studio-plaster';excludeFixtureLight(plaster);
  const trim=new MeshStandardMaterial({color:0xbcb8a9,roughness:.78});
  const cap=new MeshStandardMaterial({color:0xe5e0ce,roughness:.70});
  excludeFixtureLight(trim);excludeFixtureLight(cap);
  function wall(span,x,z,angle){
    const wallGroup=new Group();wallGroup.position.set(x,0,z);wallGroup.rotation.y=angle;
    // Front-facing interior planes allow the orbit camera to see through
    // the near wall, while the opposite wall stays behind the aquarium.
    function plane(h,y,inset,material){
      const panel=new Mesh(new PlaneGeometry(span,h),material);
      panel.position.set(0,y,inset);panel.receiveShadow=true;wallGroup.add(panel);
    }
    plane(height,height/2,0,plaster);plane(.071,.0355,.006,trim);plane(.008,.075,.009,cap);
    group.add(wallGroup);return wallGroup;
  }
  const back=wall(width,0,-depth/2,0),front=wall(width,0,depth/2,Math.PI);
  wall(depth,-width/2,0,Math.PI/2);wall(depth,width/2,0,-Math.PI/2);
  // Fixed architectural elements give the player human-scale reference points.
  function finish(color,roughness,metalness=0){
    const material=new MeshStandardMaterial({color,roughness,metalness});
    excludeFixtureLight(material);return material;
  }
  function joinery(parent,size,point,material){
    const part=new Mesh(new BoxGeometry(...size),material);
    part.position.set(...point);parent.add(part);return part;
  }
  const timber=finish(0x9d7755,.62),enamel=finish(0xe5e2d5,.68),bronze=finish(0x654f3c,.35,.55);
  const doorX=-width*.21;
  joinery(front,[.90,2.085,.025],[doorX,1.043,.022],bronze);
  joinery(front,[.862,2.047,.032],[doorX,1.035,.047],timber);
  for(const sign of [-1,1])joinery(front,[.052,2.125,.066],[doorX+sign*.47,1.0625,.045],enamel);
  joinery(front,[.991,.052,.066],[doorX,2.13,.045],enamel);
  const handleX=doorX-.334;
  joinery(front,[.045,.127,.012],[handleX,1.014,.07],bronze);
  const knob=new Mesh(new CylinderGeometry(.012,.012,.041,12),bronze);
  knob.rotation.x=Math.PI/2;knob.position.set(handleX,1.033,.094);front.add(knob);
  joinery(front,[.114,.017,.022],[handleX+.047,1.033,.110],bronze);
  for(const h of [.24,1.71])joinery(front,[.015,.065,.011],[doorX+.427,h,.071],bronze);
  joinery(front,[.081,.116,.014],[doorX-.68,1.14,.019],enamel);
  joinery(front,[.041,.055,.008],[doorX-.68,1.145,.032],cap);

  const glazing=new MeshStandardMaterial({color:0xdae8dd,emissive:0xd8e7d6,emissiveIntensity:.47,roughness:.5});
  glazing.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 glazingUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nglazingUV=uv;');
    shader.fragmentShader='varying vec2 glazingUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>','float y=glazingUV.y;float x=glazingUV.x;',
      'float ridge=.24+.025*sin(x*7.)+.017*sin(x*21.+.7);',
      'vec3 sky=mix(vec3(.94,.98,.90),vec3(.62,.82,.89),smoothstep(.22,1.,y));',
      'diffuseColor.rgb*=mix(vec3(.47,.60,.46)+.04*sin(x*11.),sky,smoothstep(ridge-.045,ridge+.045,y));'
    ].join('\n'));
  };
  glazing.customProgramCacheKey=()=>'studio-window-sky';
  excludeFixtureLight(glazing);
  const wx=-width*.19,wy=1.62,ww=Math.min(1.62,width*.41),wh=.93;
  const pane=new Mesh(new PlaneGeometry(ww,wh),glazing);
  pane.position.set(wx,wy,.014);back.add(pane);
  for(const side of [-1,1]){
    joinery(back,[.045,wh+.077,.073],[wx+side*(ww+.034)/2,wy,.040],enamel);
    joinery(back,[ww+.077,.040,.073],[wx,wy+side*(wh+.032)/2,.040],enamel);
  }
  joinery(back,[.023,wh,.046],[wx,wy,.043],enamel);
  joinery(back,[ww,.017,.04],[wx,wy+.17,.045],enamel);
  joinery(back,[ww+.145,.035,.148],[wx,wy-wh/2-.045,.078],timber);
  const ceiling=new Mesh(new PlaneGeometry(width,depth),enamel);
  ceiling.rotation.x=Math.PI/2;ceiling.position.y=height;group.add(ceiling);
  const overview=new Box3(new Vector3(-.53,-.10,-.19),new Vector3(.53,1.07,.19));
  return {group,setPosition(point,floor){
    const x=Number.isFinite(point?.x)?point.x:.5,z=Number.isFinite(point?.z)?point.z:.5;
    group.position.set((.5-x)*.61,floor-.0001,(.5-z)*.55);
    group.updateMatrixWorld(true);
    return overview.clone().translate(group.position);
  }};
}

export function photoRoom(host){
  const wall=document.createElement('div');
  wall.style.cssText='position:absolute;inset:0;overflow:hidden;background:linear-gradient(110deg,#aca99e,#deddd1 56%,#cecdc1);pointer-events:none;';
  const boards=document.createElement('div');
  boards.style.cssText='position:absolute;left:-40%;width:180%;top:56%;height:100%;transform-origin:50% 0;transform:perspective(380px) rotateX(52deg);background-color:#a98866;background-image:repeating-linear-gradient(0deg,#685948 0px,#ceb99a 1px,transparent 2px,transparent 24px),repeating-linear-gradient(90deg,transparent 0,transparent 128px,#806d56 129px,transparent 131px),repeating-linear-gradient(2deg,#c1a58545 0px,#ac90742a 2px,transparent 5px,transparent 10px);';
  const skirting=document.createElement('div');
  skirting.style.cssText='position:absolute;top:54%;height:2%;left:0;right:0;background:linear-gradient(#e4dfd2 0%,#c6c3b6 27%,#aaa89d);';
  wall.append(boards,skirting);host.prepend(wall);
}

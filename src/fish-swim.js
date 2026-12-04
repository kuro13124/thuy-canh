import {MathUtils} from 'three';
import {foodFallRate,shoalHeight} from './fish-care.js';
import {nachatStockById} from './nachat-stock.js';

const clamp=MathUtils.clamp;
const middleSizes={goldfish:1,swordtail:.9,guppy:.64,neon:.62,cardinal:.64,ember:.59,rummy:.68,
  harlequin:.65,platy:.72,zebra:.67,angelfish:.96,discus:1.13,datnoid:1.17,snakehead:1.2,
  white_cloud:.64,black_skirt:.72,chili_rasbora:.47,bronze_cory:.71,dwarf_gourami:.83,bolivian_ram:.83,black_neon:.63,odessa_barb:.78,oscar:1.16,kuhli:1.03,bristlenose:.86,clown_loach:.95};
const bottomFish=new Set(['cory_panda','bronze_cory','bolivian_ram','kuhli','bristlenose','clown_loach']);
const twilightFish=new Set(['kuhli','bristlenose','clown_loach']);
const gentleWater=new Set(['betta','pearl_gourami','honey_gourami']);
const streamFish=new Set(['zebra','white_cloud','odessa_barb','roseline','rainbowfish']);
const shoalOffsets=[[-.95,.06],[-.15,.42],[.84,.22],[-.48,-.29],[.51,-.19],[1.53,-.10],[-1.54,.31]];
export function rockClearance(t,x,y,z,length,bodyHeight) {
  if(!t.obstacles?.length)return y;
  const bellyGap=Math.max(.001,bodyHeight*length*.64);
  let floor=y;
  for(const rock of t.obstacles){
    const roof=rock.top+bellyGap;
    if(y>=roof)continue;
    // Reserve space for the fish's nose/tail even while it banks through a
    // turn. The approach ramp begins before the body overlaps the rock.
    const solid=rock.radius+length*.56,ramp=Math.max(length*.70,rock.radius*.62),range=solid+ramp;
    const rx=x-rock.x,rz=z-rock.z;
    if(Math.abs(rx)>=range||Math.abs(rz)>=range)continue;
    const distance=Math.hypot(rx,rz);
    if(distance>=range)continue;
    floor=Math.max(floor,MathUtils.lerp(roof,y,MathUtils.smoothstep(distance,solid,range)));
  }
  return Math.min(floor,t.surface-bellyGap);
}

export function swim(f,i,t,time,feeding,flow,ecology,decor,bedHeight) {
  if(!f.base)return;
  const lowOxygen=clamp((40-(ecology?.water?.oxygen??100))/36,0,1);
  const fresh=f.lastSwimTime===undefined,dt=Math.max(0,time-(f.lastSwimTime??time));
  const resting=ecology?.husbandry?.lightOn===false&&!twilightFish.has(f.item.id);
  const specimen=ecology?.fishLife?.fish[i];
  // Light changes how fast a fish follows its path, preserving its depth and phase.
  const targetRest=Number(resting);
  f.restFraction??=targetRest;
  f.restFraction+=(targetRest-f.restFraction)*-Math.expm1(-dt*.5);
  const thermal=ecology?.workshop?.thermalLoad?.[f.item.id]||0;
  const activity=(1-lowOxygen*.44)*(1-.62*f.restFraction)*(specimen?.stress||specimen?.temperatureIssue ? .72 : 1)*(1-.0045*thermal);
  f.lastSwimTime=time;f.swimDelay=(f.swimDelay??0)+dt*(1-activity);
  time-=f.swimDelay;
  const b=t.size,phase=i*2.39996;
  const stock=nachatStockById[f.item.id];
  const size=stock?clamp(.49+stock.adultCm*.027,.55,1.15):middleSizes[f.item.id]||.81;
  let length=Math.min(b.x*.265,b.y*.405)*size*(specimen?.scale??1);
  const halfW=Math.max(.001,(b.x-length)*.45),halfD=Math.max(.001,b.z*.40-length*.28);
  const w=.35+(i%7)*.018,angle=time*w+phase-.72,depth=angle*.83+phase*.54;
  let x=t.centre.x+Math.sin(angle)*halfW,z=t.centre.z+b.z*.07+Math.cos(depth)*halfD*.82;
  const nearBed=bottomFish.has(f.item.id)||stock?.layer==='bottom';
  const layer=nearBed?.12:stock?.layer==='surface'?.86:clamp(.58+Math.sin(phase+.32)*.17,.38,.80);
  let y=t.floor+(t.surface-t.floor)*(layer+.048*Math.sin(time*.58+phase));
  let dx=Math.cos(angle)*halfW*w,dz=-Math.sin(depth)*halfD*.83*w;
  if(f.shoalSlot>=0) {
    const slot=f.shoalSlot%shoalOffsets.length,phaseOffset=Math.floor(f.shoalSlot/shoalOffsets.length)*1.78;
    const own=[x,y,z,dx,dz];
    const turn=time*.35+phaseOffset+f.schoolPhase,offset=shoalOffsets[slot];
    x=t.centre.x+Math.sin(turn)*halfW*.52+offset[0]*Math.min(length,b.x*.15)*.80;
    const height=t.surface-t.floor;
    y=t.floor+height*shoalHeight(f.item.id,turn,offset[1],length/height);
    z=t.centre.z+b.z*.10+Math.cos(turn*.78)*halfD*.32+Math.sin(slot*2.17)*length*.22;
    dx=Math.cos(turn)*halfW*.182;dz=-Math.sin(turn*.78)*halfD*.087;
    const strength=f.socialStrength;
    x=MathUtils.lerp(own[0],x,strength);y=MathUtils.lerp(own[1],y,strength);z=MathUtils.lerp(own[2],z,strength);
    dx=MathUtils.lerp(own[3],dx,strength);dz=MathUtils.lerp(own[4],dz,strength);
  }else if(f.territorial){
    x=t.centre.x+(x-t.centre.x)*.34+Math.sin(phase+.85)*halfW*.53;
    z=t.centre.z+(z-t.centre.z)*.45+Math.cos(phase)*halfD*.24;
  }
  if(flow?.strength.value>.01){
    const mx=x-flow.outlet.x,my=y-flow.outlet.y,mz=z-flow.outlet.z;
    const heading=flow.direction,along=mx*heading.x+my*heading.y+mz*heading.z;
    const radial=Math.hypot(mx-along*heading.x,my-along*heading.y,mz-along*heading.z);
    const nearby=flow.strength.value*clamp(1-radial/(flow.reach*.85),0,1)
      *clamp(1-Math.abs(along-flow.reach*.43)/flow.reach,0,1);
    if(gentleWater.has(f.item.id)){
      y-=b.y*.13*nearby;
      x=clamp(x+Math.sign(mx)*b.x*.09*nearby,t.centre.x-halfW,t.centre.x+halfW);
    }else if(streamFish.has(f.item.id)){
      dx=MathUtils.lerp(dx,-heading.x*b.x*.22,nearby);
      dz=MathUtils.lerp(dz,-heading.z*b.z*.28,nearby);
    }
  }
  if(!bottomFish.has(f.item.id))y=MathUtils.lerp(y,t.surface-b.y*.09,lowOxygen*.83);
  if(feeding>=0&&feeding<9) {
    const floorFeeder=bottomFish.has(f.item.id);
    const mode=ecology?.welfare?.lastMeal?.mode,fall=foodFallRate(mode,floorFeeder?1:0);
    const sink=t.surface-t.size.y*(.065+feeding*fall);
    const cue=floorFeeder?Math.max(0,feeding-(fall>.2?1.6:3.2)):feeding;
    const follows=floorFeeder&&mode==='floating'?.30:1;
    const blend=Math.min(cue/1.8,(9-feeding)/1.6,1)*.88*follows;
    const highest=t.floor+(t.surface-t.floor)*(floorFeeder?.18:f.item.id==='goldfish'?.73:1);
    const targetY=Math.min(sink,highest);
    const foodX=t.centre.x+Math.cos(phase)*b.x*.10,foodZ=t.centre.z+Math.sin(phase)*b.z*.10;
    dx=dx*(1-blend)+(foodX-x)*blend;dz=dz*(1-blend)+(foodZ-z)*blend;
    x+=(foodX-x)*blend;y+=(targetY-y)*blend;z+=(foodZ-z)*blend;
  }
  if(decor)y=decor.keepAdultOutside(x,y,z,length);
  y=clamp(y,bedHeight(t,x,z)+f.base.size.y*length*.63,t.surface-f.base.size.y*length*.55);
  const posture=decor?.lifePose(f,i,time,length,x,y,z,dx,dz);
  if(posture)({x,y,z,dx,dz,length}=posture);
  y=rockClearance(t,x,y,z,length,f.base.size.y);
  const carrying=ecology?.breeding?.stage==='pregnant'&&ecology.breeding.motherIndex===i;
  f.model.scale.set(1,carrying?1.09:1,carrying?1.15:1);
  const rotation=f.group.rotation;
  const targetYaw=Math.atan2(-dz,dx),deltaYaw=targetYaw-rotation.y;
  const turn=Math.atan2(Math.sin(deltaYaw),Math.cos(deltaYaw));
  const follow=1-Math.exp(-dt*5.4),forwardSpeed=Math.hypot(dx,dz);
  const climb=(y-f.group.position.y)/Math.max(dt,.001);
  const noseUp=clamp(Math.atan2(climb,forwardSpeed+length*.1)+(posture?.slope??0),-.34,.28);
  const bank=clamp(turn*.25,-.14,.14);
  rotation.set(fresh?0:rotation.x+(bank-rotation.x)*follow,
    fresh?targetYaw:rotation.y+turn*follow,fresh?0:rotation.z+(noseUp-rotation.z)*follow,'YXZ');
  f.group.scale.setScalar(length);f.group.position.set(x,y,z);
  const tempo=clamp(.66+forwardSpeed/length*.68,.66,1.46)*(feeding>=0&&feeding<9?1.22:1);
  f.clock.value=fresh?phase:f.clock.value+dt*activity*tempo;
}

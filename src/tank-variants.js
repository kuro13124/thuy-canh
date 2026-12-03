const profiles=[
  ['tank_cube30','Hồ 30 lập phương',30,30,30,175000,1,5,false,false],
  ['tank_shallow45','Hồ 45 thấp',45,27,20,245000,1,5,false,false],
  ['tank_clear60','Hồ 60 kính siêu trong',60,30,36,475000,2,10,true,false],
  ['tank_braced90','Hồ 90 có kiềng',90,45,45,640000,3,20,false,true],
  ['tank_clear120','Hồ 120 kính siêu trong có kiềng',120,50,50,1150000,3,30,true,true],
];
export const tankVariants=profiles.map(([id,name,width,depth,height,price,tier,capacity,clear,braced])=>({
  id,name,kind:'tank',studioOnly:true,color:'blue',modelId:'tank_long',width,depth,height,price,tier,capacity,clear,braced,
  litres:Math.round(width*depth*height/1000),
  description:`${width} × ${depth} × ${height} cm · ${clear?'Kính siêu trong ở mặt ngắm':'Kính thường'} · ${braced?'Có kiềng trên':'Không kiềng'}.`
}));
export const tankVariantsById=Object.freeze(Object.fromEntries(tankVariants.map(tank=>[tank.id,tank])));

// Source IDs match Nachat's CC0 download manifest. The lengths, prices and
// temperature ranges below are simulation parameters for the new stock.
const replacements={
  guppy:'guppy',swordtail:'swordtail',neon:'neontetra',cardinal:'cardinal',cory_panda:'pandacory',
  pearl_gourami:'pearlgourami',angelfish:'angelfish',cherry_barb:'cherrybarb',white_cloud:'akahire',
  ram:'germanram',oscar:'oscar',clown_loach:'clownloach',tiger_barb:'sumatra',zebra:'zebradanio',
  dwarf_gourami:'dwarfgourami',molly:'blackmolly',discus:'discus_turq',rummy:'ramynose',platy:'platy'
};

// source ID, shop name, taxon, price, color, tank tier, adult size, temperature,
// water layer, social behaviour, and any extra note displayed at the counter.
const additions=[
  ['hatchet','Cá rìu cẩm thạch','Carnegiella strigata',35000,'slate',2,4,23,28,'surface','shoal','Bơi ngay dưới mặt nước. Hồ cần nắp kín vì cá hay nhảy.'],
  ['apisto','Cá hoàng đế mào','Apistogramma cacatuoides',75000,'orange',2,8,23,28,'bottom','pair','Ưa hang và cây che. Cá giữ lãnh thổ khi ghép cặp.'],
  ['congotetra','Cá tetra Congo','Phenacogrammus interruptus',48000,'blue',2,9,23,27,'middle','shoal','Cá trưởng thành cần khoảng bơi thoáng.'],
  ['neonrainbow','Cá cầu vồng neon','Melanotaenia praecox',42000,'blue',2,8,23,28,'middle','shoal','Vảy lam ánh kim và vây màu cam đỏ.'],
  ['otocinclus','Cá Otto','Otocinclus sp.',29000,'slate',1,4,22,27,'bottom','bottom','Cá nhỏ gặm màng tảo trên lá và đá. Hợp hồ đã ổn định.'],
  ['penguintetra','Cá tetra chim cánh cụt','Thayeria boehlkei',18000,'slate',2,6,23,28,'middle','shoal','Sọc đen kéo dài xuống thùy dưới của đuôi.'],
  ['abeny','Cá nóc da beo tí hon','Carinotetraodon travancoricus',45000,'gold',2,3,23,28,'middle','territory','Cá nóc nước ngọt. Ưa thức ăn động vật nhỏ, có thể cắn vây cá khác.'],
  ['electricyellow','Cá hoàng tử vàng Malawi','Labidochromis caeruleus',55000,'gold',3,12,23,27,'middle','territory','Ưa nước cứng, kiềm và bố cục có nhiều khe đá.'],
  ['sterbai','Cá chuột Sterba','Hoplisoma sterbai',39000,'slate',2,6,24,28,'bottom','bottom','Vây ngực ánh cam. Tìm thức ăn trên đáy cát.'],
  ['espei','Cá tam giác Espei','Trigonostigma espei',20000,'orange',1,3.5,23,28,'middle','shoal','Thân cam đồng và mảng đen hình lưỡi rìu.'],
  ['glowlight','Cá tetra đèn đỏ','Hemigrammus erythrozonus',18000,'orange',1,4,23,28,'middle','shoal','Sọc cam mảnh dọc thân trong.'],
  ['discus_blue','Cá đĩa Lam Kim Cương','Symphysodon sp.',145000,'blue',3,18,27,30,'middle','loose','Biến thể cá đĩa màu xanh lam. Ưa nước ấm ổn định.'],
  ['discus_red','Cá đĩa Đỏ Dưa Hấu','Symphysodon sp.',145000,'orange',3,18,27,30,'middle','loose','Biến thể cá đĩa màu đỏ cam. Ưa nước ấm ổn định.'],
  ['azumanishiki','Cá vàng Azuma Nishiki','Carassius auratus',75000,'orange',2,16,18,24,'middle','social','Cá vàng hoa văn tam sắc, đầu có bướu mềm.'],
  ['shubunkin','Cá vàng Shubunkin','Carassius auratus',45000,'blue',3,23,18,24,'middle','social','Cá thân dài, hoa văn tam sắc. Cần nhiều chỗ bơi.'],
  ['oranda','Cá vàng Oranda','Carassius auratus',85000,'gold',2,17,18,24,'middle','social','Cá vàng đầu lân, đuôi kép.'],
  ['comet','Cá vàng Sao Chổi','Carassius auratus',42000,'orange',3,23,18,24,'middle','social','Cá vàng thân thon, đuôi đơn dài. Cần chỗ bơi rộng.'],
  ['ranchu','Cá vàng Ranchu','Carassius auratus',95000,'orange',2,15,18,24,'middle','social','Lưng cong, không có vây lưng. Ưa dòng chảy nhẹ.'],
  ['ryukin','Cá vàng Ryukin','Carassius auratus',75000,'orange',2,17,18,24,'middle','social','Gù vai cao và đuôi kép.'],
  ['wakin','Cá vàng Wakin','Carassius auratus',50000,'orange',3,22,18,24,'middle','social','Cá vàng thân dài với đuôi kép ngắn.'],
  ['miyuki','Cá Medaka Miyuki','Oryzias latipes',28000,'blue',1,4,18,26,'surface','shoal','Biến thể cá gạo có dải ánh kim trên lưng.'],
  ['youkihi','Cá Medaka Youkihi','Oryzias latipes',24000,'orange',1,4,18,26,'surface','shoal','Biến thể cá gạo màu cam đậm.'],
  ['medaka','Cá Medaka Himedaka','Oryzias latipes',18000,'gold',1,4,18,26,'surface','shoal','Cá gạo màu vàng cam, thường bơi sát mặt nước.'],
  ['garra','Cá bác sĩ Garra','Garra rufa',32000,'slate',2,13,22,28,'bottom','bottom','Cá đáy thích bám và gặm màng sinh học trên đá.'],
  ['baratanago','Cá đắng Rosy','Rhodeus ocellatus',28000,'blue',2,7,18,25,'middle','shoal','Thân dẹt, cá trống lên màu hồng khi vào mùa sinh sản.'],
  ['yaritanago','Cá đắng Yaritanago','Tanakia lanceolata',30000,'slate',2,9,18,25,'middle','shoal','Cá nước mát với thân bạc và các vệt màu ở vây.'],
  ['shimadojou','Cá chạch sọc Nhật','Cobitis sp.',34000,'slate',2,10,18,24,'bottom','bottom','Chạch đáy có dãy đốm sẫm. Dùng nền cát mịn.'],
  ['kamatsuka','Cá gudgeon Kamatsuka','Pseudogobio esocinus',33000,'slate',3,18,18,24,'bottom','bottom','Cá đáy thân thon, tìm mồi trên nền cát và ưa nước giàu oxy.'],
  ['donko','Cá bống ngủ Donko','Odontobutis obscura',49000,'slate',3,20,18,24,'bottom','hunter','Cá săn mồi phục kích. Nuôi riêng nếu có cá nhỏ.'],
  ['kawamutsu','Cá suối Kawamutsu','Nipponocypris temminckii',33000,'slate',3,17,18,25,'middle','shoal','Cá suối bơi khỏe với sọc tối dọc thân.'],
  ['oyanirami','Cá rô suối Oyanirami','Coreoperca kawamebari',58000,'orange',3,14,18,25,'middle','hunter','Cá rô nước ngọt giữ chỗ trú và có thể ăn cá nhỏ.'],
  ['oikawa_male','Cá suối Oikawa trống','Opsariichthys platypus',39000,'blue',3,17,18,25,'middle','shoal','Dáng cá trống lên màu xanh và cam vào mùa sinh sản.'],
  ['oikawa_female','Cá suối Oikawa mái','Opsariichthys platypus',33000,'slate',3,15,18,25,'middle','shoal','Dáng cá mái với thân bạc. Thường gặp theo nhóm ở dòng nước mát.'],
  ['motsugo','Cá gudgeon Motsugo','Pseudorasbora parva',23000,'slate',2,10,18,25,'middle','shoal','Cá nhỏ nước mát với sọc xám dọc thân.'],
  ['yoshinobori','Cá bống suối Yoshinobori','Rhinogobius sp.',34000,'slate',2,7,19,25,'bottom','territory','Sống sát đáy và giữ chỗ quanh đá hoặc khe hang.'],
  ['dojou','Cá chạch thời tiết','Misgurnus anguillicaudatus',36000,'gold',3,24,16,24,'bottom','bottom','Chạch nước mát, đào nền mềm và hay ẩn dưới cát.']
];

export const nachatStock=additions.map(([id,name,latin,price,color,minTier,adultCm,minTemp,maxTemp,layer,social,description])=>
  Object.freeze({id,name,latin,kind:'fish',price,color,minTier,studioOnly:true,description,adultCm,minTemp,maxTemp,layer,social}));
export const nachatStockById=Object.freeze(Object.fromEntries(nachatStock.map(item=>[item.id,item])));
export const nachatSourceIds=Object.freeze({...replacements,...Object.fromEntries(additions.map(([id])=>[id,id]))});

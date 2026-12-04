import {lamps} from './lighting.js';
import {tankVariants} from './tank-variants.js';
import {nachatStock} from './nachat-stock.js';

// Prices, tank tiers and stocking limits are game values, denominated in VND.
const fish = [
  ['goldfish','Cá vàng đuôi quạt','Carassius auratus',50000,'Thân tròn, vảy ánh kim và đuôi kép xòe như cánh quạt.','gold'],
  ['swordtail','Cá đuôi kiếm đỏ','Xiphophorus hellerii',15000,'Cá đẻ con màu đỏ cam. Cá trống có tia dưới vây đuôi kéo dài thành kiếm, cá mái có đuôi ngắn.','orange'],
  ['datnoid','Cá hổ vàng','Datnioides pulcher',180000,'Thân vàng đồng, các vạch đen rộng và vây lưng nhiều gai.','gold',2],
  ['guppy','Cá bảy màu','Poecilia reticulata',12000,'Cá đẻ con. Cá trống nhỏ và có đuôi nhiều màu, cá mái có bụng tròn hơn.','blue'],
  ['platy','Cá mún','Xiphophorus maculatus',10000,'Thân ngắn, phần bụng đầy và chiếc đuôi tròn.','orange'],
  ['molly','Cá bình tích đen','Poecilia sphenops',15000,'Dáng chắc, mõm hơi hướng lên và thân đen ánh nhẹ.','slate'],
  ['betta','Cá betta','Betta splendens',40000,'Betta trống vây dài, thân ánh kim. Loài này thích vùng nước chảy nhẹ và giữ lãnh thổ.','blue'],
  ['angelfish','Cá thần tiên','Pterophyllum scalare',45000,'Thân bạc cao, vây lưng và vây hậu môn nhọn, hai vây bụng dạng sợi.','slate'],
  ['discus','Cá đĩa','Symphysodon sp.',120000,'Thân dẹt hình đĩa với các đường hoa văn chạy dọc hai sườn.','orange',2],
  ['neon','Cá neon xanh','Paracheirodon innesi',10000,'Sọc xanh óng chạy dọc thân, mảng đỏ nằm ở nửa sau.','blue'],
  ['cardinal','Cá neon vua','Paracheirodon axelrodi',18000,'Dải xanh sáng phía trên dải đỏ kéo dài gần trọn thân.','blue'],
  ['ember','Cá tetra lửa','Hyphessobrycon amandae',10000,'Một loài tetra nhỏ, thân mảnh màu hổ phách và vây mỏng.','orange'],
  ['rummy','Cá sóc đầu đỏ','Petitella bleheri',18000,'Đầu đỏ, thân bạc và vây đuôi có khoang đen trắng.','slate'],
  ['harlequin','Cá tam giác','Trigonostigma heteromorpha',15000,'Mảng đen hình nêm nổi bật ở nửa sau của thân màu đồng.','orange'],
  ['zebra','Cá ngựa vằn','Danio rerio',10000,'Thân thon dài, có các sọc xanh sẫm nằm ngang.','blue'],
  ['snakehead','Cá lóc đồng','Channa striata',65000,'Đầu rộng hơi dẹp, thân ô liu loang vân và vây lưng dài.','slate',2],
  ['tiger_barb','Cá tứ vân','Puntigrus tetrazona',15000,'Bốn vạch sẫm trên thân vàng, các vây điểm sắc cam.','gold'],
  ['cherry_barb','Cá diếc anh đào','Pethia titteya',18000,'Thân cá trống đỏ anh đào, có vệt đậm mảnh dọc sườn.','orange'],
  ['roseline','Cá hồng mi Ấn Độ','Sahyadria denisonii',65000,'Sọc đỏ và đen trên thân bạc, chóp đuôi điểm vàng và đen.','slate',2],
  ['rainbowfish','Cá cầu vồng Boesemani','Melanotaenia boesemani',60000,'Nửa trước ánh xanh, nửa sau chuyển sang màu cam.','blue'],
  ['pearl_gourami','Cá sặc trân châu','Trichopodus leerii',35000,'Thân phủ đốm ngọc, có một vạch sẫm dọc sườn và hai vây bụng dài.','slate'],
  ['honey_gourami','Cá sặc mật ong','Trichogaster chuna',25000,'Dáng nhỏ, màu mật ong cùng cặp vây bụng mảnh.','gold'],
  ['ram','Cá phượng hoàng','Mikrogeophagus ramirezi',45000,'Thân ánh lam, mắt đỏ và vây lưng nhô cao ở phía trước.','blue'],
  ['kribensis','Cá hoàng kim bụng tím','Pelvicachromis pulcher',45000,'Thân có sọc ngang, phần bụng ánh tím và vây viền màu.','orange'],
  ['oscar','Cá tai tượng da beo','Astronotus ocellatus',85000,'Thân khỏe với hoa văn cam loang trên nền sẫm và đốm mắt gần đuôi.','orange',2],
  ['kuhli','Cá chạch Kuhli','Pangio kuhlii',25000,'Thân dài như dải lụa với các khoang vàng và nâu sẫm.','gold'],
  ['clown_loach','Cá chạch hề','Chromobotia macracanthus',75000,'Cá đáy thân cam, ba dải đen rộng và đôi râu bên miệng.','orange',2],
  ['cory_panda','Cá chuột panda','Hoplisoma panda',25000,'Thân sáng, mảng đen quanh mắt, trên vây lưng và ở cuống đuôi.','slate'],
  ['bristlenose','Cá tỳ bà râu','Ancistrus sp.',35000,'Thân giáp thấp, miệng hút và các nhánh râu ở đầu cá trống.','slate'],
  ['glass_catfish','Cá trê kính','Kryptopterus vitreolus',40000,'Thân gần trong suốt, thấy đường xương sống và đôi râu dài.','slate'],
  ['white_cloud','Cá mây trắng','Tanichthys albonubes',12000,'Sọc sáng dọc thân màu ô liu, cuống đuôi có đốm sẫm và vây điểm đỏ.','gold'],
  ['black_skirt','Cá tetra váy đen','Gymnocorymbus ternetzi',18000,'Hai vạch than trên vai bạc và vây hậu môn dài, sẫm như tà váy.','slate'],
  ['chili_rasbora','Cá trâm ớt','Boraras brigittae',16000,'Loài cá tí hon có dải sẫm hình mũi mác giữa sườn đỏ rực.','orange'],
  ['bronze_cory','Cá chuột đồng','Osteogaster aenea',22000,'Hai hàng tấm giáp ánh đồng xanh bảo vệ sườn. Cá dùng râu quanh miệng để dò nền.','gold'],
  ['dwarf_gourami','Cá sặc gấm','Trichogaster lalius',38000,'Cá trống có những vệt xanh ngọc xen đỏ và đôi vây bụng dài dạng sợi.','blue'],
  ['bolivian_ram','Cá phượng hoàng Bolivia','Mikrogeophagus altispinosus',55000,'Thân vàng cát với vạch sẫm qua mắt, đốm đen giữa sườn và vây viền đỏ.','gold'],
  ['black_neon','Cá neon đen','Hyphessobrycon herbertaxelrodi',15000,'Sọc sáng ánh lục nằm trên dải đen rộng. Nửa trên mống mắt có màu cam đỏ.','slate'],
  ['odessa_barb','Cá diếc Odessa','Pethia padamya',28000,'Cá trống có dải đỏ hồng từ đầu đến cuống đuôi. Vây vàng nhạt điểm đốm đen.','orange'],
].map(([id,name,latin,price,description,color,minTier=1])=>({id,kind:'fish',name,latin,price,description,color,minTier}));

const tanks = [
  ['tank','Hồ kính lập phương',200000,1,6,'Hồ vuông không viền, nền cát sáng, đi cùng kệ vuông vừa đáy.'],
  ['tank_long','Hồ suối dài',360000,2,12,'Hồ dài và thấp cho đàn cá bơi ngang, có kệ đỡ suốt chiều dài.'],
  ['tank_bow','Hồ kính cong',520000,3,18,'Mặt kính uốn cong, khoang nước sâu và kệ ôm theo đường cong đáy hồ.'],
].map(([id,name,price,tier,capacity,description])=>({id,kind:'tank',name,price,tier,capacity,description,color:'blue'}));

const plants = [
  ['anubias','Ráy nana','Anubias barteri var. nana',20000,'Cụm lá dày màu xanh đậm mọc từ thân rễ.'],
  ['java_fern','Dương xỉ Java','Microsorum pteropus',30000,'Tán lá dài, đầu nhọn, bề mặt gợn nhẹ.'],
  ['java_moss','Rêu Java','Taxiphyllum barbieri',12000,'Các nhánh rêu nhỏ đan thành đệm xanh thấp.'],
  ['amazon_sword','Lưỡi mác Amazon','Echinodorus grisebachii',30000,'Lá hình mũi mác vươn thành bụi lớn từ gốc.'],
  ['vallisneria','Cỏ lươn','Vallisneria spiralis',10000,'Lá dài như dải ruy băng vươn từ nền hồ.'],
  ['cryptocoryne','Tiêu thảo nâu','Cryptocoryne wendtii',22000,'Bụi lá nâu xanh với mép gợn sóng.'],
  ['rotala','Vảy ốc','Rotala rotundifolia',18000,'Từng thân mảnh mang các tầng lá nhỏ và ngọn hồng.'],
  ['ludwigia','Diệp tài hồng','Ludwigia repens',22000,'Lá bầu dục đối nhau, sắc đỏ đồng ở phần ngọn.'],
  ['bacopa','Lệ nhi','Bacopa caroliniana',16000,'Lá xanh mọng, mọc thành cặp trên các thân thẳng.'],
  ['buce','Buce lá gợn','Bucephalandra sp.',45000,'Lá nhỏ màu xanh sẫm, mép uốn lượn, mọc sát thân rễ.'],
].map(([id,name,latin,price,description])=>({id,kind:'plant',name,latin,price,description,color:'green'}));

const filters = [
  ['internal','Lọc chìm',25000,1,2,'Bơm và giỏ vật liệu đặt trong thân lọc ngập nước.'],
  ['hangon','Lọc treo',50000,2,4,'Hộp lọc treo ở thành hồ với máng trả nước và ống hút.'],
  ['canister','Lọc thùng',85000,4,6,'Thùng kín nối hai đường ống, bên trong có giỏ chứa vật liệu.'],
  ['overhead','Lọc tràn trên',70000,3,5,'Khay lọc trên miệng hồ dẫn nước qua các ngăn vật liệu.'],
  ['sump','Lọc tràn dưới',140000,5,8,'Bể lọc phụ dưới hồ, chia vách cho nước đi qua từng ngăn.'],
].map(([id,name,price,mediaSlots,capacityBonus,description])=>({id,kind:'filter',name,price,mediaSlots,capacityBonus,description,color:'slate'}));

const matrix = {id:'matrix',kind:'media',name:'Vật liệu lọc Matrix',price:15000,color:'slate',
  description:'Một phần đá xốp cho vi sinh bám. Mỗi phần chiếm một ngăn Matrix trong bộ lọc đang lắp.'};

export const catalog=Object.freeze([...tanks,...tankVariants,...fish,...nachatStock,...plants,...filters,matrix,...lamps].map(Object.freeze));
export const itemsById=Object.freeze(Object.fromEntries(catalog.map(item=>[item.id,item])));
export const groupNames=Object.freeze({tank:'Hồ cá',fish:'Cá nước ngọt',plant:'Cây thủy sinh',filter:'Bộ lọc',media:'Vật liệu lọc',lamp:'Đèn hồ'});

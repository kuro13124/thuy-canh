export const tankFilmFaces=Object.freeze({
  back:{label:'Mặt sau',bit:1},
  left:{label:'Mặt trái',bit:2},
  right:{label:'Mặt phải',bit:4},
  front:{label:'Mặt trước',bit:8},
  bottom:{label:'Đáy hồ',bit:16}
});

export function tankFilmBit(face){
  return Object.hasOwn(tankFilmFaces,face)?tankFilmFaces[face].bit:0;
}

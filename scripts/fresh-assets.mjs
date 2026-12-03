import {catalog} from '../src/catalog.js';
import {standDesigns,standsByTank,tankSetImage} from '../src/stand-specs.js';
import {hardscapeItems} from '../src/studio-hardscape.js';

export const modelIds=[...new Set(catalog.map(item=>item.modelId??item.id)),...Object.values(standsByTank),'supply_food_small','supply_food_large'];
const thumbnails=[...Object.keys(standDesigns),...hardscapeItems.map(item=>item.id)];
export const assetPaths=[...modelIds.flatMap(id=>[`fresh/models/${id}.glb`,`fresh/thumbs/${id}.webp`]),...Object.keys(standsByTank).map(tankSetImage),...thumbnails.map(id=>`fresh/thumbs/${id}.webp`)];
export const assetMime=file=>file.endsWith('.glb')?'model/gltf-binary':'image/webp';

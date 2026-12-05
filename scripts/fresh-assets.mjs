import {catalog} from '../src/catalog.js';
import {standDesigns,standsByTank,tankSetImage} from '../src/stand-specs.js';
import {hardscapeItems} from '../src/studio-hardscape.js';
import {nachatFishModels} from '../src/nachat-fish.js';
import {nachatStockById} from '../src/nachat-stock.js';

export const modelIds=[...new Set(catalog.filter(item=>!Object.hasOwn(nachatStockById,item.id)).map(item=>item.modelId??item.id)),...Object.values(standsByTank),'supply_food_small','supply_food_large'];
const thumbnails=[...Object.keys(standDesigns),...hardscapeItems.map(item=>item.id)];
export const assetPaths=[...modelIds.flatMap(id=>[`fresh/models/${id}.glb`,`fresh/thumbs/${id}.webp`]),...Object.keys(standsByTank).map(tankSetImage),...thumbnails.map(id=>`fresh/thumbs/${id}.webp`)];
export const studioAssetPaths=[...assetPaths,'fresh/models/tevy_apartment_v2.glb',...Object.values(nachatFishModels).flatMap(id=>[`fresh/models/${id}.glb`,`fresh/thumbs/${id}.webp`])];
export const assetMime=file=>file.endsWith('.glb')?'model/gltf-binary':'image/webp';

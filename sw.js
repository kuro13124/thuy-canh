const prefix = `AquaSave:${self.registration.scope}:`;
const cacheName = `${prefix}90b25daa89fb39af`;
const files = ['index.html', 'manifest.webmanifest', 'app-icon-192.png', 'app-icon-512.png', 'apple-touch-icon.png', "fresh/models/tank.glb","fresh/thumbs/tank.webp","fresh/models/tank_long.glb","fresh/thumbs/tank_long.webp","fresh/models/tank_bow.glb","fresh/thumbs/tank_bow.webp","fresh/models/goldfish.glb","fresh/thumbs/goldfish.webp","fresh/models/swordtail.glb","fresh/thumbs/swordtail.webp","fresh/models/datnoid.glb","fresh/thumbs/datnoid.webp","fresh/models/guppy.glb","fresh/thumbs/guppy.webp","fresh/models/platy.glb","fresh/thumbs/platy.webp","fresh/models/molly.glb","fresh/thumbs/molly.webp","fresh/models/betta.glb","fresh/thumbs/betta.webp","fresh/models/angelfish.glb","fresh/thumbs/angelfish.webp","fresh/models/discus.glb","fresh/thumbs/discus.webp","fresh/models/neon.glb","fresh/thumbs/neon.webp","fresh/models/cardinal.glb","fresh/thumbs/cardinal.webp","fresh/models/ember.glb","fresh/thumbs/ember.webp","fresh/models/rummy.glb","fresh/thumbs/rummy.webp","fresh/models/harlequin.glb","fresh/thumbs/harlequin.webp","fresh/models/zebra.glb","fresh/thumbs/zebra.webp","fresh/models/snakehead.glb","fresh/thumbs/snakehead.webp","fresh/models/tiger_barb.glb","fresh/thumbs/tiger_barb.webp","fresh/models/cherry_barb.glb","fresh/thumbs/cherry_barb.webp","fresh/models/roseline.glb","fresh/thumbs/roseline.webp","fresh/models/rainbowfish.glb","fresh/thumbs/rainbowfish.webp","fresh/models/pearl_gourami.glb","fresh/thumbs/pearl_gourami.webp","fresh/models/honey_gourami.glb","fresh/thumbs/honey_gourami.webp","fresh/models/ram.glb","fresh/thumbs/ram.webp","fresh/models/kribensis.glb","fresh/thumbs/kribensis.webp","fresh/models/oscar.glb","fresh/thumbs/oscar.webp","fresh/models/kuhli.glb","fresh/thumbs/kuhli.webp","fresh/models/clown_loach.glb","fresh/thumbs/clown_loach.webp","fresh/models/cory_panda.glb","fresh/thumbs/cory_panda.webp","fresh/models/bristlenose.glb","fresh/thumbs/bristlenose.webp","fresh/models/glass_catfish.glb","fresh/thumbs/glass_catfish.webp","fresh/models/white_cloud.glb","fresh/thumbs/white_cloud.webp","fresh/models/black_skirt.glb","fresh/thumbs/black_skirt.webp","fresh/models/chili_rasbora.glb","fresh/thumbs/chili_rasbora.webp","fresh/models/bronze_cory.glb","fresh/thumbs/bronze_cory.webp","fresh/models/dwarf_gourami.glb","fresh/thumbs/dwarf_gourami.webp","fresh/models/bolivian_ram.glb","fresh/thumbs/bolivian_ram.webp","fresh/models/black_neon.glb","fresh/thumbs/black_neon.webp","fresh/models/odessa_barb.glb","fresh/thumbs/odessa_barb.webp","fresh/models/anubias.glb","fresh/thumbs/anubias.webp","fresh/models/java_fern.glb","fresh/thumbs/java_fern.webp","fresh/models/java_moss.glb","fresh/thumbs/java_moss.webp","fresh/models/amazon_sword.glb","fresh/thumbs/amazon_sword.webp","fresh/models/vallisneria.glb","fresh/thumbs/vallisneria.webp","fresh/models/cryptocoryne.glb","fresh/thumbs/cryptocoryne.webp","fresh/models/rotala.glb","fresh/thumbs/rotala.webp","fresh/models/ludwigia.glb","fresh/thumbs/ludwigia.webp","fresh/models/bacopa.glb","fresh/thumbs/bacopa.webp","fresh/models/buce.glb","fresh/thumbs/buce.webp","fresh/models/internal.glb","fresh/thumbs/internal.webp","fresh/models/hangon.glb","fresh/thumbs/hangon.webp","fresh/models/canister.glb","fresh/thumbs/canister.webp","fresh/models/overhead.glb","fresh/thumbs/overhead.webp","fresh/models/sump.glb","fresh/thumbs/sump.webp","fresh/models/matrix.glb","fresh/thumbs/matrix.webp","fresh/models/lamp_clip.glb","fresh/thumbs/lamp_clip.webp","fresh/models/lamp_bar.glb","fresh/thumbs/lamp_bar.webp","fresh/models/lamp_planted.glb","fresh/thumbs/lamp_planted.webp","fresh/models/stand_cube.glb","fresh/thumbs/stand_cube.webp","fresh/models/stand_long.glb","fresh/thumbs/stand_long.webp","fresh/models/stand_bow.glb","fresh/thumbs/stand_bow.webp","fresh/models/supply_food_small.glb","fresh/thumbs/supply_food_small.webp","fresh/models/supply_food_large.glb","fresh/thumbs/supply_food_large.webp","fresh/sets/tank.webp","fresh/sets/tank_long.webp","fresh/sets/tank_bow.webp","fresh/thumbs/stand_nano_post.webp","fresh/thumbs/stand_cube_cane.webp","fresh/thumbs/stand_low_forge.webp","fresh/thumbs/stand_clear_oak.webp","fresh/thumbs/stand_stream_steel.webp","fresh/thumbs/stand_bow_walnut.webp","fresh/thumbs/stand_matte94.webp","fresh/thumbs/stand_slat96.webp","fresh/thumbs/stand_alloy124.webp","fresh/thumbs/stand_walnut126.webp","fresh/thumbs/sand_pale.webp","fresh/thumbs/sand_pale_5kg.webp","fresh/thumbs/sand_pale_10kg.webp","fresh/thumbs/sand_dark.webp","fresh/thumbs/sand_dark_5kg.webp","fresh/thumbs/sand_dark_10kg.webp","fresh/thumbs/rock_slate.webp","fresh/thumbs/rock_river.webp"];
const urls = files.map(file => new URL(file, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(urls.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const obsolete = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
    await Promise.all(obsolete.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const address = url.href === self.registration.scope ? urls[0] : url.href;
  if (!urls.includes(address)) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(cacheName)).match(address);
    return cached ?? fetch(event.request);
  })());
});

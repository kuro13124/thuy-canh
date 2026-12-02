# Freshwater fish assets

The catalog contains 38 individually textured glTF 2.0 meshes and matching 512 × 320 transparent WebP previews rendered in Cycles. Total mesh payload is 22.87 MiB, averaging 616.2 KiB per fish.

## Runtime

Each mesh faces +X with +Y up and +Z broadside, and spans −0.5 to +0.5 along X. Scale each specimen instance to its game size. The hull, paired fins, eyes and belly can be inspected from any angle. The application animates vertex position along the fish axis.

Skin and fin membranes use separate PBR primitives. The membranes blend translucent tissue with more opaque supporting rays. Each textured surface includes base color, tangent-space normals and a packed metallic/roughness map. The glass catfish also has translucent body tissue and an interior axial skeleton. Every map is embedded in its GLB.

Body sections and eye placement follow landmarks traced from original AI-generated species studies. Pigment is projected onto the flank, with separate surface response on eyes, gill covers and scales. The modeled fins have their own membrane artwork.

## Review

Blender 5.2.3 LTS game-profile mesh checks passed for every species. The packed glTF bounds, primitive counts, embedded images, surface normals, UVs, exported triangle counts and thumbnail alpha were checked independently. The mesh audit allows intentional mirrored/stacked UV islands and the swimming pivot at mid-body. The staging folder contains per-fish topology reports and random-color/wireframe reviews from the front, rear and three-quarter views.

| ID | Species | Mesh (KiB) | Triangles | Primitives | Height × thickness | WebP (KiB) |
|---|---|---:|---:|---:|---:|---:|
| goldfish | Carassius auratus | 661.7 | 10,928 | 2 | 0.517 × 0.294 | 47.9 |
| swordtail | Xiphophorus hellerii | 631.5 | 10,320 | 2 | 0.251 × 0.193 | 19.0 |
| datnoid | Datnioides pulcher | 758.5 | 11,714 | 2 | 0.499 × 0.265 | 48.0 |
| guppy | Poecilia reticulata | 611.8 | 9,120 | 2 | 0.372 × 0.224 | 47.4 |
| platy | Xiphophorus maculatus | 555.1 | 9,120 | 2 | 0.431 × 0.272 | 26.8 |
| molly | Poecilia sphenops | 542.3 | 9,120 | 2 | 0.421 × 0.276 | 26.8 |
| betta | Betta splendens | 609.5 | 8,756 | 2 | 0.481 × 0.246 | 69.4 |
| angelfish | Pterophyllum scalare | 611.0 | 8,756 | 2 | 1.032 × 0.223 | 29.8 |
| discus | Symphysodon sp. | 681.3 | 9,120 | 2 | 0.731 × 0.257 | 41.0 |
| neon | Paracheirodon innesi | 590.5 | 9,816 | 2 | 0.331 × 0.246 | 30.0 |
| cardinal | Paracheirodon axelrodi | 587.8 | 9,816 | 2 | 0.329 × 0.237 | 30.3 |
| ember | Hyphessobrycon amandae | 579.6 | 9,816 | 2 | 0.356 × 0.248 | 28.9 |
| rummy | Petitella bleheri | 580.7 | 9,816 | 2 | 0.346 × 0.230 | 29.0 |
| harlequin | Trigonostigma heteromorpha | 577.9 | 9,120 | 2 | 0.419 × 0.232 | 31.5 |
| zebra | Danio rerio | 560.9 | 9,120 | 2 | 0.319 × 0.208 | 28.2 |
| snakehead | Channa striata | 592.0 | 9,120 | 2 | 0.239 × 0.292 | 27.3 |
| tiger_barb | Puntigrus tetrazona | 596.4 | 9,120 | 2 | 0.532 × 0.269 | 37.7 |
| cherry_barb | Pethia titteya | 582.1 | 9,120 | 2 | 0.385 × 0.245 | 29.6 |
| roseline | Sahyadria denisonii | 566.7 | 9,120 | 2 | 0.335 × 0.221 | 26.8 |
| rainbowfish | Melanotaenia boesemani | 619.5 | 9,816 | 2 | 0.427 × 0.256 | 36.0 |
| pearl_gourami | Trichopodus leerii | 645.8 | 8,756 | 2 | 0.625 × 0.261 | 47.5 |
| honey_gourami | Trichogaster chuna | 605.2 | 8,756 | 2 | 0.557 × 0.264 | 42.8 |
| ram | Mikrogeophagus ramirezi | 628.8 | 9,408 | 2 | 0.499 × 0.263 | 50.1 |
| kribensis | Pelvicachromis pulcher | 604.4 | 9,408 | 2 | 0.412 × 0.254 | 40.7 |
| oscar | Astronotus ocellatus | 627.1 | 9,408 | 2 | 0.497 × 0.315 | 42.3 |
| kuhli | Pangio kuhlii | 551.0 | 10,044 | 2 | 0.163 × 0.170 | 15.6 |
| clown_loach | Chromobotia macracanthus | 574.9 | 9,736 | 2 | 0.429 × 0.369 | 25.9 |
| cory_panda | Hoplisoma panda | 599.3 | 10,432 | 2 | 0.458 × 0.419 | 28.3 |
| bristlenose | Ancistrus sp. | 688.2 | 12,588 | 2 | 0.378 × 0.529 | 33.6 |
| glass_catfish | Kryptopterus vitreolus | 658.6 | 14,202 | 4 | 0.226 × 0.192 | 34.6 |
| white_cloud | Tanichthys albonubes | 633.0 | 9,120 | 2 | 0.311 × 0.208 | 28.4 |
| black_skirt | Gymnocorymbus ternetzi | 634.6 | 9,816 | 2 | 0.484 × 0.250 | 45.8 |
| chili_rasbora | Boraras brigittae | 607.4 | 9,120 | 2 | 0.301 × 0.207 | 25.3 |
| bronze_cory | Osteogaster aenea | 650.5 | 10,740 | 2 | 0.360 × 0.434 | 33.3 |
| dwarf_gourami | Trichogaster lalius | 681.7 | 8,756 | 2 | 0.546 × 0.244 | 62.7 |
| bolivian_ram | Mikrogeophagus altispinosus | 629.8 | 9,408 | 2 | 0.406 × 0.251 | 46.6 |
| black_neon | Hyphessobrycon herbertaxelrodi | 657.8 | 9,816 | 2 | 0.365 × 0.227 | 32.3 |
| odessa_barb | Pethia padamya | 639.8 | 9,428 | 2 | 0.379 × 0.263 | 33.4 |

## Rebuild

From the project root on Windows, using Python with NumPy, Pillow and OpenCV installed, and a Blender installation with glTF export. The optional trailing species IDs restrict a rebuild to those specimens.

```powershell
$stage = Join-Path $env:TEMP 'AquaFreshModels'
python art/fresh/paint.py "$stage"
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art/fresh/build.py -- "$stage" "$env:USERPROFILE/.agents/skills"
python art/fresh/verify.py "$stage"
```

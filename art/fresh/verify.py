"""Verify the shipped freshwater meshes and publish a catalog proof and release statistics."""
import argparse
import json
from pathlib import Path
import re
import struct
from PIL import Image,ImageDraw,ImageFont
from species import FISH


HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]


def catalog_names():
    source=(ROOT/'src/catalog.js').read_text(encoding='utf8').split('const tanks')[0]
    rows=re.findall(r"\['([a-z_]+)','([^']+)','([^']+)'",source)
    assert set(row[0] for row in rows)==set(FISH)
    return {key:(label,latin) for key,label,latin in rows}


def read_mesh(file):
    raw=file.read_bytes()
    assert struct.unpack_from('<4sII',raw)==(b'glTF',2,len(raw))
    length,tag=struct.unpack_from('<I4s',raw,12)
    assert tag==b'JSON'
    info=json.loads(raw[20:20+length])
    assert all('bufferView' in im and 'uri' not in im for im in info['images'])
    assert 'uri' not in info['buffers'][0] and len(info['meshes'])==1
    primitives=info['meshes'][0]['primitives']
    tris=0
    xmin,xmax=0,0
    for p in primitives:
        assert p.get('mode',4)==4 and {'POSITION','NORMAL','TEXCOORD_0'}<=p['attributes'].keys()
        tris+=info['accessors'][p['indices']]['count']//3
        pos=info['accessors'][p['attributes']['POSITION']]
        xmin=min(xmin,pos['min'][0]);xmax=max(xmax,pos['max'][0])
    assert abs(xmin+.50)<1e-5 and abs(xmax-.50)<1e-5
    surfaces=[m for m in info['materials'] if 'AxialBone' not in m['name']]
    for mat in surfaces:
        assert 'normalTexture' in mat and 'baseColorTexture' in mat['pbrMetallicRoughness'], (file.name,mat['name'])
        assert 'metallicRoughnessTexture' in mat['pbrMetallicRoughness'], (file.name,mat['name'])
    membrane=next(m for m in surfaces if m['name'].endswith('RayMembrane'))
    assert membrane.get('alphaMode')=='BLEND', file.name
    return len(raw),tris,len(primitives)


def font(size,bold=False):
    for path in ([r'C:/Windows/Fonts/segoeuib.ttf','DejaVuSans-Bold.ttf'] if bold else
                 [r'C:/Windows/Fonts/segoeui.ttf','DejaVuSans.ttf']):
        try:return ImageFont.truetype(path,size)
        except OSError:pass
    return ImageFont.load_default()


def sheets(names,stage,assets,out):
    sw,sh=260,171
    rows=(len(names)+4)//5
    poster=Image.new('RGB',(sw*5,sh*rows),'#162d35')
    canvas=ImageDraw.Draw(poster)
    title,latin=font(15,True),font(12)
    topo={k:Image.new('RGB',(5*300,rows*122),'#1b2024') for k in ['random','wire']}
    for i,(spec,(vi,lat)) in enumerate(names.items()):
        x,y=i%5*sw,i//5*sh
        bg='#172f37' if (i+i//5)%2==0 else '#1a343c'
        canvas.rectangle((x,y,x+sw-1,y+sh-1),fill=bg)
        im=Image.open(assets/'thumbs'/(spec+'.webp')).convert('RGBA')
        # Scale the largest fish to the cell, retaining the alpha channel.
        im=im.crop(im.getchannel('A').getbbox())
        im.thumbnail((239,113),Image.Resampling.LANCZOS)
        poster.paste(im,(x+(sw-im.width)//2,y+8+(113-im.height)//2),im)
        canvas.text((x+12,y+126),vi,font=title,fill='#f1efdc')
        canvas.text((x+12,y+148),lat,font=latin,fill='#a8c6c6')
        for mode,layout in topo.items():
            review=Image.open(stage/(spec+'-'+mode+'.png')).convert('RGBA')
            review.thumbnail((296,100),Image.Resampling.LANCZOS)
            tx,ty=i%5*300,i//5*122
            layout.paste(review,(tx+(300-review.width)//2,ty),review)
            ImageDraw.Draw(layout).text((tx+9,ty+101),spec,font=latin,fill='white')
    poster.save(out/'fish-catalog.webp',quality=92,method=6)
    for mode,layout in topo.items():
        layout.save(stage/('all-'+mode+'.webp'),quality=90)


def main(stage,assets,out):
    names=catalog_names()
    rows=[]
    for spec in names:
        report=json.loads((stage/(spec+'-qa.json')).read_text())
        assert report['key']==spec and report['qa']['pass'] and not report['qa']['errors'],spec
        assert all('UV overlap' in w or 'not resting on ground' in w for w in report['qa']['warnings']),spec
        size,count,calls=read_mesh(assets/'models'/(spec+'.glb'))
        thumb=Image.open(assets/'thumbs'/(spec+'.webp'))
        assert thumb.mode=='RGBA' and thumb.size==(512,320) and thumb.getchannel('A').getextrema()==(0,255)
        assert abs(report['dimensions_y_up'][0]-1)<1e-5 and size==report['model_bytes']
        assert count==report['stats']['total_tris'] and calls==(4 if spec=='glass_catfish' else 2),spec
        rows.append((spec,size,count,calls,report['dimensions_y_up'],report['thumbnail_bytes']))
    out.mkdir(parents=True,exist_ok=True)
    sheets(names,stage,assets,out)
    total=sum(row[1] for row in rows)
    lines=[
        '# Freshwater fish assets','',
        f'The catalog contains {len(rows)} individually textured glTF 2.0 meshes and matching 512 × 320 transparent WebP previews rendered in Cycles. Total mesh payload is {total/1048576:.2f} MiB, averaging {total/len(rows)/1024:.1f} KiB per fish.','',
        '## Runtime','',
        'Each mesh faces +X with +Y up and +Z broadside, and spans −0.5 to +0.5 along X. Scale each specimen instance to its game size. The hull, paired fins, eyes and belly can be inspected from any angle. The application animates vertex position along the fish axis.','',
        'Skin and fin membranes use separate PBR primitives. The membranes blend translucent tissue with more opaque supporting rays. Each textured surface includes base color, tangent-space normals and a packed metallic/roughness map. The glass catfish also has translucent body tissue and an interior axial skeleton. Every map is embedded in its GLB.','',
        'Body sections and eye placement follow landmarks traced from original AI-generated species studies. Pigment is projected onto the flank, with separate surface response on eyes, gill covers and scales. The modeled fins have their own membrane artwork.','',
        '## Review','',
        'Blender 5.2.3 LTS game-profile mesh checks passed for every species. The packed glTF bounds, primitive counts, embedded images, surface normals, UVs, exported triangle counts and thumbnail alpha were checked independently. The mesh audit allows intentional mirrored/stacked UV islands and the swimming pivot at mid-body. The staging folder contains per-fish topology reports and random-color/wireframe reviews from the front, rear and three-quarter views.','',
        '| ID | Species | Mesh (KiB) | Triangles | Primitives | Height × thickness | WebP (KiB) |',
        '|---|---|---:|---:|---:|---:|---:|',
    ]
    for key,b,tris,draws,dims,thumb in rows:
        lines.append(f'| {key} | {names[key][1]} | {b/1024:.1f} | {tris:,} | {draws} | {dims[1]:.3f} × {dims[2]:.3f} | {thumb/1024:.1f} |')
    lines.extend(['','## Rebuild','','From the project root on Windows, using Python with NumPy, Pillow and OpenCV installed, and a Blender installation with glTF export. The optional trailing species IDs restrict a rebuild to those specimens.','','```powershell',
                  "$stage = Join-Path $env:TEMP 'AquaFreshModels'",
                  'python art/fresh/paint.py "$stage"',
                  "& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art/fresh/build.py -- \"$stage\" \"$env:USERPROFILE/.agents/skills\"",
                  'python art/fresh/verify.py "$stage"','```',''])
    (out/'FISH-QA.md').write_text('\n'.join(lines),encoding='utf8')
    print(f'Verified {len(rows)} fish, {total:,} GLB bytes, {sum(r[2] for r in rows):,} triangles.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('stage',type=Path)
    parser.add_argument('--assets',type=Path,default=ROOT/'public/fresh')
    parser.add_argument('--out',type=Path,default=HERE)
    args=parser.parse_args()
    main(args.stage,args.assets,args.out)

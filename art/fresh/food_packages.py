"""Build the two labeled fish food packages in metres, with embedded PBR textures."""
from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import trimesh
from trimesh.visual.material import PBRMaterial

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/fresh/models'
FONT = Path('C:/Windows/Fonts')

def lettering(size, bold=False):
    return ImageFont.truetype(str(FONT / ('segoeuib.ttf' if bold else 'segoeui.ttf')), size)

def label(large):
    width, height = 1024, 640
    bg = (227, 221, 193) if large else (30, 74, 66)
    ink = (29, 65, 57) if large else (244, 230, 194)
    accent = (168, 84, 49) if large else (196, 141, 90)
    image = Image.new('RGB', (width,height), bg)
    d = ImageDraw.Draw(image)
    def center(y, text, size, bold=False, color=ink):
        d.text((width//2,y), text, fill=color, anchor='mm', font=lettering(size,bold))
    for y in [82, 87, 498, 503]:
        d.line((0,y,width,y),fill=accent,width=2)
    center(123,'T H Ủ Y   C Ả N H',22,True)
    # Engraved silhouette of a freshwater fish in side view.
    d.polygon([(412,253),(386,219),(387,279),(414,259)],fill=accent)
    d.polygon([(418,249),(452,217),(491,203),(538,208),(566,224),(598,246),(610,254),(599,264),(550,283),(488,286),(445,273)],fill=accent)
    d.polygon([(468,220),(490,182),(527,205),(546,217)],fill=accent)
    d.polygon([(489,279),(523,303),(537,283)],fill=accent)
    d.ellipse((568,236,578,246),fill=bg)
    d.arc((516,221,566,275),-82,66,fill=bg,width=3)
    for x in range(446,524,12):d.arc((x,235,x+20,260),-55,55,fill=bg,width=2)
    center(349,'THỨC ĂN',54,True)
    center(405,'CÁ NƯỚC NGỌT',28)
    center(465,'36 MUỖNG' if large else '12 MUỖNG',27,True,accent)
    # The reverse has storage instructions, a lot marking and printed barcode.
    for x in (85, 940):
        for j,t in enumerate(['THỨC ĂN CÁ','Đậy kín sau khi mở.','Bảo quản khô mát.']):
            d.text((x,215+j*25),t,anchor='mm',font=lettering(14,j==0),fill=ink)
        for j in range(48):
            if (j*37%11)<6:d.rectangle((x-48+j*2,315,x-48+j*2+1,349),fill=ink)
    return image

def shell(rows, material, pouch=False, flutes=0):
    segments=192 if flutes else 72
    verts=[]; uv=[]; faces=[]
    for j,(y,rx,rz,v) in enumerate(rows):
        for i in range(segments+1):
            a=(i/segments-.5)*math.tau
            sx,cz=math.sin(a),math.cos(a)
            if pouch:
                sx=math.copysign(abs(sx)**.60,sx)
                cz=math.copysign(abs(cz)**.70,cz)
            groove=1+.013*math.cos(flutes*a) if flutes else 1
            verts.append([rx*sx*groove,y,rz*cz*groove])
            uv.append([i/segments,v])
        if j:
            for i in range(segments):
                lo=(j-1)*(segments+1)+i
                hi=lo+segments+1
                faces.extend([(lo,lo+1,hi),(lo+1,hi+1,hi)])
    mesh=trimesh.Trimesh(vertices=verts,faces=faces,process=False)
    mesh.visual=trimesh.visual.texture.TextureVisuals(uv=np.asarray(uv),material=material)
    return mesh

def build(large):
    sc=trimesh.Scene()
    def solid(name,color,rough):
        return PBRMaterial(name=name,baseColorFactor=[*color,255],roughnessFactor=rough,metallicFactor=.03,doubleSided=True)
    printmat=PBRMaterial(name='Printed label',baseColorTexture=label(large),roughnessFactor=.65,metallicFactor=.04,doubleSided=True)
    if large:
        body=solid('Amber polymer',(112,67,35),.27)
        cap=solid('Ribbed deep green cap',(28,63,52),.55)
        def rings(p):return [(y,r,r,0) for y,r in p]
        sc.add_geometry(shell(rings([(0,.00001),(.0003,.041),(.003,.045),(.008,.047),(.095,.047),(.103,.046),(.108,.040),(.110,.036),(.117,.036),(.118,.00001)]),body),node_name='Amber jar')
        sc.add_geometry(shell([(.014,.0472,.0472,0),(.092,.0472,.0472,1)],printmat),node_name='Paper label')
        sc.add_geometry(shell(rings([(.110,.036),(.111,.040),(.114,.0405),(.115,.041),(.132,.041),(.134,.039),(.135,.036),(.135,.00001)]),cap,flutes=64),node_name='Knurled screw lid')
    else:
        sc.add_geometry(shell([(0,.00001,.00001,0),(.001,.043,.009,.01),(.008,.052,.018,.068),(.022,.054,.021,.18),(.082,.055,.018,.69),(.101,.053,.009,.855),(.106,.053,.002,.90),(.119,.053,.001,.999),(.120,.00001,.00001,1)],printmat,pouch=True),node_name='Gusset pouch')
        seam=solid('Heat seal',(37,74,64),.46)
        for y in (.108,.110,.116):
            sc.add_geometry(shell([(y,.0532,.002,0),(y+.0011,.0532,.002,1)],seam,pouch=True),node_name='Seal '+str(y))
    key='supply_food_large' if large else 'supply_food_small'
    sc.export(str(OUT/(key+'.glb')))
if __name__=='__main__':
    build(False)
    build(True)

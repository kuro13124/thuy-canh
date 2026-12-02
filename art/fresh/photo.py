"""UV projection of the original freshwater flank studies onto the 3D specimens.

Coordinates are in half-size image pixels. Body, orbit and paired membrane coordinates
are independent so that the three-dimensional fins and eyes track their own surfaces.
"""
from functools import lru_cache
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from flank_landmarks import LAYOUT, layout, studies


@lru_cache(maxsize=1)
def original():
    return np.asarray(Image.open(Path(__file__).with_name('priority-flanks.png')).convert('RGB'))


def has_study(kind):
    return kind in LAYOUT or kind in studies()


@lru_cache(maxsize=3)
def specimen_image(kind):
    if kind in LAYOUT:
        return original()
    return np.asarray(Image.open(Path(__file__).with_name('flanks')/(kind+'.webp')).convert('RGB'))


def scale_for(kind):
    return 2 if kind in LAYOUT else 1


# Visible paired fins in the side studies are painted separately onto the 3D
# membranes. The outlines below are in percent of the individual study.
EXPOSED_PECTORALS = {
    'molly': [(74,57),(71,55),(64,52),(62,53),(63,62),(65,70),(70,67),(74,60)],
    'snakehead': [(71,58),(69,52),(64,49),(61,50),(59,57),(60,70),(62,76),(67,74),(70,67)],
    'oscar': [(71,59),(68,53),(61,45),(58,43),(56,45),(55,54),(55,65),(58,73),(63,75),(68,70)],
}


@lru_cache(maxsize=3)
def skin_source(kind):
    image=specimen_image(kind).copy()
    spec=layout(kind)
    scale=scale_for(kind)
    cx,cy,rx,ry=spec['eye']
    mask=np.zeros(image.shape[:2],np.uint8)
    cv2.ellipse(mask,(round(scale*cx),round(scale*cy)),(max(1,round(scale*rx*1.10)),max(1,round(scale*ry*1.10))),0,0,360,255,-1)
    image=cv2.inpaint(image,mask,max(3,round(2.4*scale)),cv2.INPAINT_TELEA)
    if kind in EXPOSED_PECTORALS:
        h,w=image.shape[:2]
        contour=np.array(EXPOSED_PECTORALS[kind])*[w*.01,h*.01]
        shift=(0,-round(.19*h))
    elif spec.get('pectoral') and spec.get('shift'):
        contour=np.array(spec['pectoral'])*scale
        shift=tuple(round(d*scale) for d in spec['shift'])
    else:
        return image
    mask[:]=0
    cv2.fillPoly(mask,[np.rint(contour).astype(np.int32)],255)
    mix=cv2.GaussianBlur(mask,(0,0),2.4*scale).astype(np.float32)[:,:,None]/255
    dx,dy=shift
    moved=np.roll(image,(-dy,-dx),axis=(0,1))
    return np.asarray(image*(1-mix)+moved*mix,dtype=np.uint8)


def pixels(image,x,y,scale):
    return cv2.remap(image,(x*scale).astype(np.float32),(y*scale).astype(np.float32),cv2.INTER_LINEAR).astype(np.float32)


@lru_cache(maxsize=3)
def microrelief(kind):
    level=cv2.cvtColor(skin_source(kind),cv2.COLOR_RGB2GRAY).astype(np.float32)
    return np.clip((level-cv2.GaussianBlur(level,(0,0),4.3))*.014,-.36,.36)


def flank(kind,u,a):
    spec=layout(kind)
    x=np.interp(u,spec['u'],spec['x'])
    top=np.interp(u,spec['u'],spec['top'])
    bottom=np.interp(u,spec['u'],spec['bottom'])
    middle=(top+bottom)/2
    scale=scale_for(kind)
    # A plate records an orthographic side. At the exact dorsal or ventral
    # silhouette it includes fins and neutral backdrop. Extend interior pigment
    # over those small pole caps and let the curved mesh supply their shading.
    sn=np.sin(a)
    cap=np.minimum(2.7/scale,(bottom-top)*.065)
    y=middle-sn*((bottom-top)/2-cap)
    color=pixels(skin_source(kind),x,y,scale)
    relief=pixels(microrelief(kind),x,y,scale)
    return color,relief


def eye(kind,u,a):
    cx,cy,rx,ry=layout(kind)['eye']
    radial=np.sin(np.pi*u)
    colors=pixels(specimen_image(kind),cx+rx*radial*np.cos(a),cy-ry*radial*np.sin(a),scale_for(kind))
    # The source plate has a fixed studio catchlight. Clear only the pupil,
    # preserving the species' iris fibers and letting its cornea reflect the tank.
    core=np.clip((.57-radial)/.15,0,1)
    core*=core*(3-2*core)
    pupil=np.array([13,20,21]) + 5*radial[...,None]
    return colors*(1-core[...,None])+pupil*core[...,None]


def membrane(kind,part,u,v):
    roots,border=LAYOUT[kind]['pectoral_fin' if part=='pectoral' else part]
    coords=np.array(border)
    t=np.linspace(0,1,len(coords))
    x=np.interp(u,[0,1],[p[0] for p in roots])*(1-v)+v*np.interp(u,t,coords[:,0])
    y=np.interp(u,[0,1],[p[1] for p in roots])*(1-v)+v*np.interp(u,t,coords[:,1])
    return pixels(original(),x,y,2)


@lru_cache(maxsize=3)
def silhouette(kind):
    """Trace color/luminance boundaries against the neutral background of the study."""
    raw=specimen_image(kind)
    border=np.concatenate([raw[:2].reshape(-1,3),raw[-2:].reshape(-1,3),
                           raw[:,:2].reshape(-1,3),raw[:,-2:].reshape(-1,3)],axis=0)
    backdrop=np.median(border,axis=0)
    distance=np.max(np.abs(raw.astype(np.float32)-backdrop),axis=-1)
    mask=np.uint8(distance>8)
    return cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))


@lru_cache(maxsize=27)
def tail_border(kind):
    from math import sin,cos
    spec=layout(kind)
    mask=silhouette(kind); height,width=mask.shape
    cx=spec['x'][0];top=spec['top'][0];bottom=spec['bottom'][0];cy=.5*(top+bottom)
    angles=np.linspace(-1.40,1.40,113)
    pts=[]
    for theta in angles:
        dx,dy=-cos(theta),sin(theta)
        outside=0
        extent=0
        for dist in np.arange(1,1.95*cx,.6):
            px=round(cx+dx*dist);py=round(cy+dy*dist)
            if not 0<=px<width or not 0<=py<height:break
            if mask[py,px]:
                extent=dist;outside=0
            else:
                outside+=1
                if outside>5:break
        # Staying just inside the silhouette keeps the neutral backdrop out of the atlas.
        extent=max(0,extent-1.5)
        pts.append([cx+extent*dx,cy+extent*dy])
    return np.asarray(pts)


def generic_tail(kind,u,v):
    spec=layout(kind);outline=tail_border(kind)
    t=np.linspace(0,1,len(outline))
    edge_x=np.interp(u,t,outline[:,0]);edge_y=np.interp(u,t,outline[:,1])
    base_y=np.interp(u,[0,1],[spec['top'][0],spec['bottom'][0]])
    return pixels(specimen_image(kind),spec['x'][0]*(1-v)+v*edge_x,base_y*(1-v)+v*edge_y,1)


# Specific studies have colored or filamented median fins. Each polygon runs
# from its caudal root along the free rim to its forward root, in image percent.
MEDIAN_FINS={
    'guppy':{'dorsal':[(42,34),(42,24),(41,16),(48,12),(56,14),(62,18),(67,26),(68,32)]},
    'betta':{'dorsal':[(47,34),(37,29),(20,17),(31,12),(42,7),(54,6),(63,12),(68,22),(70,32)],
             'anal':[(46,52),(39,74),(36,89),(48,94),(61,89),(72,78),(81,66),(84,54)]},
    'angelfish':{'dorsal':[(40,35),(35,22),(20,12),(9,3),(28,7),(45,14),(63,20),(76,25)],
                 'anal':[(46,55),(37,75),(28,91),(42,78),(62,65),(73,57)]},
    'discus':{'dorsal':[(17,34),(12,23),(20,16),(33,8),(46,4),(58,6),(70,14),(80,26)],
              'anal':[(18,57),(11,68),(22,81),(39,90),(51,93),(65,88),(77,73),(83,67)]},
    'rainbowfish':{'dorsal':[(18,38),(23,26),(30,17),(40,8),(47,7),(49,13),(51,17)],
                   'anal':[(20,60),(22,72),(31,83),(40,91),(51,89),(55,83),(56,79)]},
    'ram':{'dorsal':[(25,42),(27,27),(22,15),(37,20),(50,16),(61,12),(68,6),(73,21),(75,30)]},
    'pearl_gourami':{'dorsal':[(24,27),(17,20),(16,12),(25,6),(39,5),(53,11),(61,17)],
                     'anal':[(24,55),(19,65),(14,73),(28,77),(42,75),(56,70),(69,64),(71,58)]},
    'tiger_barb':{'dorsal':[(35,32),(36,20),(41,8),(45,3),(52,8),(58,16),(62,24)]},
    'cory_panda':{'dorsal':[(41,35),(42,20),(45,7),(50,2),(55,10),(60,22),(62,28)]},
    'bristlenose':{'dorsal':[(29,36),(30,23),(35,9),(41,4),(49,11),(55,23),(58,34)]},
    'oscar':{'dorsal':[(21,27),(20,13),(25,7),(44,6),(59,9),(67,15),(68,20)]},
    'snakehead':{'dorsal':[(15,28),(16,15),(25,9),(37,6),(48,7),(60,13),(67,20)]},
    'roseline':{'dorsal':[(46,30),(52,23),(52,7),(54,9),(60,18),(65,28)]},
    'platy':{'dorsal':[(37,36),(36,24),(39,13),(44,4),(48,4),(52,13),(57,24)]},
    'molly':{'dorsal':[(33,30),(34,22),(36,13),(40,5),(44,3),(48,6),(58,23)]},
    'harlequin':{'dorsal':[(43,37),(45,26),(44,8),(47,10),(54,20),(61,33)]},
    'ember':{'dorsal':[(47,34),(45,22),(37,2),(44,8),(53,22),(60,32)]},
    'cherry_barb':{'dorsal':[(37,36),(37,23),(40,11),(45,4),(49,8),(59,25),(64,30)]},
    'clown_loach':{'dorsal':[(40,36),(39,23),(39,8),(42,2),(46,9),(52,26),(55,29)]},
    'honey_gourami':{'dorsal':[(18,26),(17,16),(22,8),(36,3),(52,5),(62,14),(70,18)],
                     'anal':[(27,48),(19,59),(21,69),(35,76),(53,75),(67,65),(69,58)]},
    'kribensis':{'dorsal':[(22,31),(18,15),(13,8),(31,5),(50,4),(67,7),(76,16)]},
}


def median_membrane(kind,part,u,v):
    drawn=layout(kind).get('median',{}).get(part)
    if drawn:
        outline=np.asarray(drawn)
        t=np.linspace(0,1,len(outline))
        edge_x=np.interp(u,t,outline[:,0]);edge_y=np.interp(u,t,outline[:,1])
        px=np.interp(u,[0,1],outline[[0,-1],0])*(1-v)+edge_x*v
        py=np.interp(u,[0,1],outline[[0,-1],1])*(1-v)+edge_y*v
        return pixels(specimen_image(kind),px,py,1)
    outline=np.array(EXPOSED_PECTORALS[kind] if part=='pectoral' else MEDIAN_FINS[kind][part])
    t=np.linspace(0,1,len(outline))
    w,h=specimen_image(kind).shape[1::-1]
    edge_x=np.interp(u,t,outline[:,0]);edge_y=np.interp(u,t,outline[:,1])
    px=(np.interp(u,[0,1],outline[[0,-1],0])*(1-v)+edge_x*v)*w/100
    py=(np.interp(u,[0,1],outline[[0,-1],1])*(1-v)+edge_y*v)*h/100
    return pixels(specimen_image(kind),px,py,1)

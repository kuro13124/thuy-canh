"""Bake UV pigment and fine surface relief for submerged leaves and porous pumice."""
import argparse
import hashlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

# sRGB measurements for the lamina and its central vein.
PALETTES={
    "anubias":((38,87,43),(123,151,77)), "java_fern":((47,110,43),(119,157,69)),
    "java_moss":((52,101,39),(129,149,74)), "amazon_sword":((69,132,47),(166,179,91)),
    "vallisneria":((65,121,57),(158,177,90)), "cryptocoryne":((102,93,51),(152,136,83)),
    "rotala":((176,103,67),(219,147,103)), "ludwigia":((151,68,49),(199,116,82)),
    "bacopa":((97,143,65),(164,180,96)), "buce":((42,91,75),(120,155,116))}


def save_normal(height, path, amount):
    gy,gx=np.gradient(height)
    vec=np.stack((-gx*amount,gy*amount,np.ones_like(gx)),axis=-1)
    vec/=np.linalg.norm(vec,axis=-1)[...,None]
    Image.fromarray(np.uint8(np.clip((vec*.5+.5)*255,0,255))).save(path)


def leaves(folder):
    for ix,(kind,(rgb,vein)) in enumerate(PALETTES.items()):
        rng=np.random.default_rng(ix+733)
        size=256
        y,x=np.mgrid[0:size,0:size]
        t=1-y/(size-1)
        u=(x/(size-1)-.5)*2
        coarse=Image.fromarray(np.uint8(rng.uniform(0,255,(24,24)))).resize((size,size),Image.Resampling.BICUBIC)
        mott=(np.asarray(coarse)/255-.5)
        parallel=kind in ("vallisneria","amazon_sword")
        longitudinal=np.abs(u)*5+np.sin(t*6+u)*.12
        diagonal=t*(11+ix%3)-np.abs(u)**.8*(1.4+.65*t)-mott*.14
        v=np.maximum(0,np.cos((longitudinal if parallel else diagonal)*np.pi*2))**16
        branches=np.clip(v*(1-np.abs(u))*.45,0,1)
        rib=np.exp(-(u/(.018+.014*(1-t)))**2)
        minor=np.maximum(0,np.cos((1.6*diagonal+u*2.3+mott*.23)*2*np.pi))**8
        inside=(.95-.17*np.abs(u)+.11*t+.19*mott+rng.normal(0,.018,t.shape))
        if kind=="cryptocoryne":
            inside+=.10*np.sin(diagonal*2*np.pi)*np.cos(u*7)
        color=np.array(rgb)[None,None,:]*inside[...,None]
        mix=(rib*.7+branches*.4+minor*.05)[...,None]
        color=color*(1-mix)+np.array(vein)*mix
        if kind in ("ludwigia","rotala"):
            color[:,:,0]+=t*15
            color[:,:,1]+=(1-t)*18
        if kind=="buce":
            color+=np.where(rng.uniform(0,1,t.shape)>.976,20,0)[...,None]
        Image.fromarray(np.uint8(np.clip(color,0,255))).save(folder/(kind+".png"))
        save_normal(rib*3+branches*3+minor*.20+mott*.8,folder/(kind+"-relief.png"),.8)


def pumice(folder):
    n=384
    rng=np.random.default_rng(1058)
    y,x=np.mgrid[0:n,0:n]
    height=np.zeros((n,n),float)
    # Nest pits of different scales with a bright irregular mineral lip.
    for count,lo,hi,amp in [(62,5,12,1),(270,1.4,5,.62),(630,.5,1.8,.3)]:
        for j in range(count):
            cx,cy=rng.uniform(0,n,2)
            a=rng.uniform(lo,hi)
            b=a*rng.uniform(.45,1.03)
            angle=rng.uniform(0,6.283)
            reach=int(a*1.6+2)
            xx=np.arange(int(cx)-reach,int(cx)+reach+1)
            yy=np.arange(int(cy)-reach,int(cy)+reach+1)
            Y,X=np.meshgrid(yy-cy,xx-cx,indexing="ij")
            q=((X*np.cos(angle)+Y*np.sin(angle))/a)**2+((Y*np.cos(angle)-X*np.sin(angle))/b)**2
            shape=-np.exp(-q*2)*amp+np.exp(-((q-.9)/.35)**2)*amp*.26
            height[np.ix_(yy%n,xx%n)]+=shape
    grain=rng.normal(0,.09,(n,n))
    coarse=np.asarray(Image.fromarray(np.uint8(rng.uniform(0,255,(18,18)))).resize((n,n),Image.Resampling.BICUBIC))/255
    bright=height*96+grain*44+(coarse-.5)*47
    color=np.stack([np.clip(c+bright,0,255) for c in (165,160,143)],axis=-1)
    Image.fromarray(np.uint8(color)).save(folder/"matrix.png")
    save_normal(height+grain*.27,folder/"matrix-relief.png",4)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("folder",type=Path)
    f=p.parse_args().folder
    f.mkdir(parents=True,exist_ok=True)
    leaves(f)
    pumice(f)

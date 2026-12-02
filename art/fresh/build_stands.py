"""Aquarium-specific furniture, in metres. Rebuild with background Blender.

blender -b --factory-startup -P art/fresh/build_stands.py -- <temporary QA directory>
All three models open toward Blender -Y (glTF +Z). The lowest foot is z=0.
TankSeat and ServiceShelf markers are the mount and service-tray levels.
"""
import json
import math
import struct
import sys
import zlib
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build_props import PROJECT, tank
from prop_geometry import Mesh, empty

ASSETS = PROJECT / 'public' / 'fresh'
# width, corner-to-back depth, top contact, usable shelf height, front bulge
SPECS = {
    'stand_cube': ('tank', .397, .397, .46, .055, 0.),
    'stand_long': ('tank_long', .779, .329, .42, .056, 0.),
    'stand_bow': ('tank_bow', .854, .424, .49, .064, .090)
}
WOOD = {
    'stand_cube': ('WhiteOak', (164, 124, 78), 26),
    'stand_long': ('Walnut', (130, 85, 54), 82),
    'stand_bow': ('Teak', (145, 98, 60), 128)
}


def woodgrain(path, color, seed):
    """A tileable quarter-sawn veneer with stretched latewood and fine pores."""
    rng = np.random.default_rng(seed)
    n = 384
    y, x = np.mgrid[:n, :n] / n
    tau = math.tau
    warped = y + .014*np.sin(tau*x + 1.3*np.sin(tau*y)) + .004*np.sin(3*tau*x+4*y)
    bands = np.sin(tau*(16*warped + .35*np.sin(tau*warped*4)))
    rings = np.exp(-((bands+.82)/.18)**2)
    pores = ((np.sin(tau*(105*warped + .12*np.sin(tau*x)))+.8)/1.8)**4
    coarse = np.interp(np.arange(n), np.linspace(0,n,36), rng.uniform(-.042,.042,36))
    grain = 1 + .068*bands - .10*rings + coarse[:,None] - .032*pores + rng.normal(0,.019,(n,n))
    image = np.uint8(np.clip(grain[:,:,None]*np.array(color),0,255))
    def chunk(name, data):
        return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data)&0xffffffff)
    rows=b''.join(b'\0'+row.tobytes() for row in image)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(rows,9))+chunk(b'IEND',b''))


def material(name,color,roughness,metallic=0,texture=None):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=roughness
    p.inputs['Metallic'].default_value=metallic
    if texture:
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str(texture))
        tex.image.pack()
        m.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
    return m


class Stand(Mesh):
    def __init__(self,kind,qa):
        super().__init__()
        finish,color,seed=WOOD[kind]
        path=qa/('T_'+finish+'_BC.png')
        woodgrain(path,color,seed)
        self.wood=material('M_'+finish,(.31,.19,.10),.46,texture=path)
        self.steel=material('M_PowdercoatedGraphite',(.060,.072,.074),.39,.42)
        self.grain='x'
        self.offset=0

    def face(self,ids,mat,smooth=False,uv=None):
        if mat==self.wood:
            pts=[Vector(self.v[i]) for i in ids]
            normal=(pts[1]-pts[0]).cross(pts[-1]-pts[0])
            omit=max(range(3),key=lambda k:abs(normal[k]))
            axes=[i for i in range(3) if i!=omit]
            grain_axis='xyz'.index(self.grain)
            if grain_axis in axes:
                axes.remove(grain_axis)
                axes.insert(0,grain_axis)
            uv=[(p[axes[0]]/.64+self.offset,p[axes[1]]/.34+self.offset*.63) for p in pts]
        super().face(ids,mat,smooth,uv)

    def part(self,co,dims,mat,grain='x',radius=.0014):
        self.grain=grain
        self.offset=(self.offset+.139)%1
        x,y,z=co
        a,b,c=[s/2 for s in dims]
        r=min(radius,a*.22,b*.22,c*.22)
        outline=[(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]
        bevel=r*.5
        self.rings([[(x+u*sx,y+v*sy,z+dz) for u,v in outline] for dz,sx,sy in
            [(-c,1-bevel/a,1-bevel/b),(-c+bevel,1,1),(c-bevel,1,1),(c,1-bevel/a,1-bevel/b)]],mat,False)

    def deck(self,w,d,curve,top,thickness,mat):
        """Perimeter follows the front glass, including the bow's quadratic arc."""
        if not curve:
            self.part((0,0,top-thickness/2),(w,d,thickness),mat,radius=.0027)
            return
        self.grain='x'
        a,b=w/2,d/2
        outline=[(-a+w*i/24,-b-curve*(1-(2*i/24-1)**2)) for i in range(25)] + [(a,b),(-a,b)]
        edge=.0012
        self.rings([[(x*sx,y*sy,top+dz) for x,y in outline] for dz,sx,sy in
            [(-thickness,1-edge/a,1-edge/b),(-thickness+edge,1,1),(-edge,1,1),(0,1-edge/a,1-edge/b)]],mat,False)

    def apron(self,x0,x1,a,b,curve,z0,z1,mat):
        """A shallow drawer front lies tangent to the deck profile."""
        self.grain='x'
        count=8 if curve else 1
        rows=[]
        for i in range(count+1):
            x=x0+(x1-x0)*i/count
            front=-b-curve*(1-(x/a)**2)
            rows.append([(x,front-.001,z0+.001),(x,front+.001,z0),(x,front+.013,z0),
                         (x,front+.013,z1),(x,front+.001,z1),(x,front-.001,z1-.001)])
        self.rings(rows,mat,False)

    def make(self,kind):
        _,w,d,h,shelf,bow=SPECS[kind]
        a,b=w/2,d/2
        wide=kind!='stand_cube'
        curve=bool(bow)
        self.deck(w,d,bow,h,.022 if not curve else .026,self.wood)
        # An inset kick plate leaves a short shadow line above the bearing feet.
        shelf_t=.017 if wide else .014
        shelf_w=w-.012
        self.deck(shelf_w,d-.014,bow*.86,shelf,shelf_t,self.wood)
        foot_w=.050 if curve else .039
        for sign in (-1,1):
            for side in (-1,1):
                self.part((sign*(a-.031),side*(b-.031),.5*(shelf-shelf_t)+.001),
                    (foot_w,foot_w,shelf-shelf_t+.002),self.steel,radius=.0024)
        z0=shelf-.003
        z1=h-.020
        post=.027 if wide else .023
        frame_mat=self.steel if kind=='stand_long' else self.wood
        for sign in (-1,1):
            x=sign*(a-.019)
            for side in (-1,1):
                self.part((x,side*(b-.021),(z0+z1)/2),
                    (post,post,z1-z0),frame_mat,'z',radius=.0021)
            # Slatted end cheeks ventilate the service area. Keep the front entirely open.
            count=3 if kind=='stand_cube' else 4 if curve else 2
            for i in range(count):
                y=(2*(i+1)/(count+1)-1)*(b-.025)
                self.part((x,y,(z0+z1)/2),(.014,.026 if wide else .034,z1-z0),
                    self.wood,'z',radius=.0019)
            # Inset apron ends continue around the cabinet under the supporting board.
            self.part((sign*(a-.017),.002,h-.042),(.019,d-.027,.057),frame_mat,'y')
        # The rear cross rail stiffens the carcass, leaving room for hoses below it.
        self.part((0,b-.0187,h-.046),(w-.032,.019,.047),frame_mat)
        self.part((0,b-.021,shelf+.012),(w-.024,.015,.028),frame_mat)
        # Cube has one compact tool drawer; wide carcasses have two independent drawers.
        n=2 if wide else 1
        low=h-(.077 if curve else .069)
        for i in range(n):
            x0=-a+.011+i*(w-.022)/n+.0017
            x1=-a+.011+(i+1)*(w-.022)/n-.0017
            self.apron(x0,x1,a,b-.008,bow*.97,low,h-.024 if not curve else h-.028,self.wood)
            # Slim folded pull with two fixing returns and clearance for fingertips.
            xc=(x0+x1)/2
            front=-(b-.008)-bow*.97*(1-(xc/a)**2)
            grip=.058 if not wide else .079
            z=h-.043 if not curve else h-.048
            for side in (-1,1):
                self.part((xc+side*(grip/2-.004),front-.006,z),(.006,.014,.004),self.steel,radius=.0008)
            self.part((xc,front-.0128,z),(grip,.005,.006),self.steel,radius=.0012)
        # Distinct lower rail on the wider steel framed stand.
        if kind=='stand_long':
            self.part((0,-b+.018,shelf-.0129),(w-.048,.017,.018),self.steel)
        obj=self.object('SM_'+''.join(word.title() for word in kind.split('_')))
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
        return obj


def photo(objects,path,tank_mesh=None):
    """Orthographic product image; return sensor-space tank bounds for the photo compositor."""
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.samples=160 if tank_mesh else 20
    sc.cycles.use_denoising=True
    sc.cycles.max_bounces=4
    sc.cycles.transparent_max_bounces=12
    sc.render.resolution_x=sc.render.resolution_y=512
    sc.render.resolution_percentage=100
    sc.render.film_transparent=True
    sc.render.image_settings.file_format='WEBP'
    sc.render.image_settings.color_mode='RGBA'
    sc.render.image_settings.quality=95
    sc.view_settings.view_transform='AgX'
    if not sc.world: sc.world=bpy.data.worlds.new('FurnitureStudio')
    sc.world.use_nodes=True
    bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs['Color'].default_value=(.76,.84,.92,1)
    bg.inputs['Strength'].default_value=.55
    view=Vector((.63,-1.84,.53 if tank_mesh else .73)).normalized()
    rot=(-view).to_track_quat('-Z','Y')
    right,up=rot@Vector((1,0,0)),rot@Vector((0,1,0))
    for old in list(sc.objects):
        if old.type in ('CAMERA','LIGHT'):
            bpy.data.objects.remove(old,do_unlink=True)
    points=[obj.matrix_world@v.co for obj in objects for v in obj.data.vertices]
    def bounds(pts):
        xs=[p.dot(right) for p in pts];ys=[p.dot(up) for p in pts]
        return min(xs),max(xs),min(ys),max(ys)
    x0,x1,y0,y1=bounds(points)
    center=right*(x1+x0)/2+up*(y1+y0)/2
    camera=bpy.data.cameras.new('OrthographicFurniture')
    camera.type='ORTHO'
    camera.ortho_scale=max(x1-x0,y1-y0)/.92
    cam=bpy.data.objects.new('ProductCamera',camera);sc.collection.objects.link(cam)
    cam.location=center+view*3;cam.rotation_euler=rot.to_euler();sc.camera=cam
    for name,co,energy,size,color in [
        ('WarmKey',(-.77,-1.0,1.6),97,1.0,(1.,.91,.80)),
        ('CoolFill',(1.1,-.74,.9),52,.95,(.78,.91,1.)),
        ('EdgeSoftbox',(.42,1.18,1.54),115,.92,(.87,.96,1.))]:
        light=bpy.data.lights.new(name,'AREA');light.shape='DISK'
        light.energy=energy;light.size=size;light.color=color
        obj=bpy.data.objects.new(name,light);sc.collection.objects.link(obj)
        obj.location=co;obj.rotation_euler=(center-obj.location).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=str(path)
    assert bpy.ops.render.render(write_still=True)=={'FINISHED'}
    if tank_mesh:
        tx0,tx1,ty0,ty1=bounds([tank_mesh.matrix_world@v.co for v in tank_mesh.data.vertices])
        scale=camera.ortho_scale
        return [round(float(n),4) for n in (.5+(tx0-(x0+x1)/2)/scale,.5-(ty1-(y0+y1)/2)/scale,
                 .5+(tx1-(x0+x1)/2)/scale,.5-(ty0-(y0+y1)/2)/scale)]


def main():
    assert bpy.app.background and not bpy.data.filepath
    from build_props import LIBRARY
    for name in ('blender-asset-qa','blender-game-optimization','blender-scene-setup'):
        sys.path.insert(0,str(LIBRARY/name/'scripts'))
    import qa_check,review_shots,mesh_stats,scene_audit
    args=sys.argv[sys.argv.index('--')+1:]
    qa=Path(args[0]);qa.mkdir(parents=True,exist_ok=True)
    (ASSETS/'sets').mkdir(exist_ok=True)
    for kind in args[1:] or SPECS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc=bpy.context.scene;sc.unit_settings.system='METRIC'
        tank_id,_,_,height,shelf,_=SPECS[kind]
        obj=Stand(kind,qa).make(kind)
        components=[obj,empty('TankSeat',(0,0,height)),empty('ServiceShelf',(0,0,shelf))]
        collection=bpy.data.collections.new('ASSET_'+kind);sc.collection.children.link(collection)
        for item in components:
            for parent in list(item.users_collection): parent.objects.unlink(item)
            collection.objects.link(item);item.select_set(True)
        bpy.context.view_layer.objects.active=obj;bpy.context.view_layer.update()
        report=qa_check.run(objects=[obj.name],profile='game',eps=.000001,tol=.001,uv=False)
        report['budget']=mesh_stats.run(objects=[obj.name],budget='mobile')
        report['audit']=scene_audit.run(objects=[obj.name])
        report['size_m']=list(obj.dimensions)
        print('STAND_QA',kind,report['pass'],report['errors'],report['warnings'],flush=True)
        (qa/(kind+'.json')).write_text(json.dumps(report,indent=2,default=str),encoding='utf8')
        assert report['pass'],report['errors']
        assert bpy.ops.export_scene.gltf(filepath=str(ASSETS/'models'/(kind+'.glb')),
            use_selection=True,export_format='GLB',export_yup=True,export_animations=False,
            export_image_format='JPEG',export_image_quality=90)=={'FINISHED'}
        photo([obj],ASSETS/'thumbs'/(kind+'.webp'))
        for mode in ('solid','wire'):
            review_shots.run(objects=[obj.name],out=str(qa/(kind+'-'+mode+'.png')),
                views=['front','three_quarter','top'],mode=mode,res=256)
        tank_obj=tank(tank_id)[0]
        tank_obj.location.z=height
        bpy.context.view_layer.update()
        report['photo_tank_ltrb']=photo([obj,tank_obj],ASSETS/'sets'/(tank_id+'.webp'),tank_obj)
        (qa/(kind+'.json')).write_text(json.dumps(report,indent=2,default=str),encoding='utf8')
        print('STAND_PHOTO',kind,report['photo_tank_ltrb'],flush=True)


if __name__=='__main__':
    main()

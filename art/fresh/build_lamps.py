"""Three rim-mounted freshwater aquarium lamps, authored in metres, rim plane z=0.

Build in background Blender with --factory-startup -P art/fresh/build_lamps.py
-- <temporary QA directory> [lamp_clip | lamp_bar | lamp_planted ...].
The model's exported +Z points toward the front pane and +Y points up.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build_props import LIBRARY, PROJECT, photograph
from prop_geometry import Mesh

cos, sin, pi = math.cos, math.sin, math.pi


def surface(name, metal, roughness, glow=0):
    material = bpy.data.materials.new(name)
    bsdf = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    color = material.node_tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'LampFinish'
    material.node_tree.links.new(color.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = roughness
    if glow:
        bsdf.inputs['Emission Color'].default_value = (.87, .91, 1., 1.)
        bsdf.inputs['Emission Strength'].default_value = glow
    return material


class Lamp(Mesh):
    """Pack different finishes into a vertex palette to share three PBR primitives."""
    def __init__(self):
        super().__init__()
        metal = surface('M_LampAlloy', 1, .32)
        paint = surface('M_LampHousing', 0, .35)
        lens = surface('M_LampEmitter', 0, .28, .36)
        self.silver = (metal, (.59, .66, .71))
        self.brass = (metal, (.64, .37, .15))
        self.graphite = (paint, (.057, .075, .088))
        self.rubber = (paint, (.021, .029, .033))
        self.white = (paint, (.64, .68, .67))
        self.teal = (paint, (.024, .26, .245))
        self.light = (lens, (.79, .87, .87))
        self.warm = (lens, (.96, .66, .35))
        self.cool = (lens, (.36, .66, .91))
        self.colors = []

    def face(self, ids, finish, smooth=False, uv=None):
        material, rgb = finish
        super().face(ids, material, smooth, uv)
        self.colors.append(rgb)

    def finish(self, kind):
        obj = self.object('SM_' + ''.join(word.title() for word in kind.split('_')))
        data = obj.data
        shades = data.color_attributes.new(name='LampFinish', type='BYTE_COLOR', domain='CORNER')
        for face, color in zip(data.polygons, self.colors):
            for index in face.loop_indices:
                shades.data[index].color = (*color, 1)
        # Solid PBR vertex surfaces have no UV texture set.
        data.uv_layers.remove(data.uv_layers.active)
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts)>4])
        bm.to_mesh(data)
        bm.free()
        collection = bpy.data.collections.new('ASSET_'+kind)
        bpy.context.scene.collection.children.link(collection)
        for old in list(obj.users_collection):
            old.objects.unlink(obj)
        collection.objects.link(obj)
        data.update()
        return obj

    def section(self, x0, x1, profile, finish):
        self.rings([[(x,y,z) for y,z in profile] for x in (x0,x1)], finish, False)

    def disc(self, center, radius, thickness, finish, axis=(0,0,1), n=16):
        from mathutils import Vector
        c, d = Vector(center), Vector(axis).normalized()
        self.tube([c-d*thickness/2,c+d*thickness/2], radius, finish, n)

    def oval(self, center, rings, finishes, segments=28):
        """Lathe a low-profile elliptical head with an authored finish at each band."""
        x,y,z = center
        faces = []
        for dz,rx,ry in rings:
            faces.append([self.pt((x+rx*cos(i*2*pi/segments), y+ry*sin(i*2*pi/segments), z+dz))
                          for i in range(segments)])
        for j in range(len(faces)-1):
            for i in range(segments):
                k=(i+1)%segments
                self.face([faces[j][i],faces[j][k],faces[j+1][k],faces[j+1][i]], finishes[j], True)
        self.face(list(reversed(faces[0])),finishes[0])
        self.face(faces[-1],finishes[-1])


def clip(m):
    # Bent saddle sits astride the rear pane, a knurled screw pushes a rubber jaw inwards.
    clip_plane=[(-.015,-.038),(-.008,-.038),(-.006,0),(.006,0),(.008,-.043),
                (.019,-.043),(.020,.007),(.015,.013),(-.011,.013),(-.016,.008)]
    m.section(-.022,.022,clip_plane,m.graphite)
    m.disc((0,.023,-.022),.0045,.029,m.silver,(0,1,0),12)
    m.disc((0,.032,-.022),.011,.010,m.rubber,(0,1,0),18)
    m.disc((0,.037,-.022),.006,.0025,m.teal,(0,1,0),16)
    m.box((0,.004,.017),(.025,.023,.019),m.teal,.004)
    # A gooseneck arches forwards over the water. Three ribbed collet rings secure each end.
    points=[(0,.004,.019),(0,.005,.048),(0,.005,.092),(0,.003,.125),
            (0,-.005,.148),(0,-.021,.163),(0,-.042,.169),(0,-.067,.169),(0,-.086,.168)]
    m.tube(points,.0057,m.silver,14)
    for z in (.027,.030,.033):
        m.disc((0,.004,z),.0075,.0017,m.graphite,n=14)
    m.oval((0,-.117,.168),[(-.005,.034,.048),(-.004,.038,.053),(-.001,.040,.056),
                             (.003,.039,.054),(.007,.035,.050),(.011,.018,.027)],
           [m.light,m.teal,m.silver,m.white,m.white],32)
    m.disc((0,-.108,.1791),.0055,.0018,m.teal,n=16)
    # Low-voltage lead hugs the back of the clamp and falls clear of the glass.
    lead=[(.010,.013,.009),(.017,.021,.003),(.021,.023,-.008),(.023,.025,-.028),(.029,.034,-.047)]
    m.tube(lead,.0021,m.rubber,8)


def rim_shoe(m,x,depth,finish):
    # Horizontal slot under each foot receives the side pane. It is extruded along tank depth.
    # A tiny slant on the underside keeps the contact edge legible at catalogue scale.
    cross=[(-.010,-.009),(-.005,-.010),(-.004,0),(.004,0),(.005,-.010),(.010,-.009),
           (.012,.004),(.009,.008),(-.009,.008),(-.012,.004)]
    m.rings([[(x+u,y,z) for u,z in cross] for y in (-depth/2,depth/2)],finish,False)


def heatsink(m,width,depth,height,top,finish,fins):
    # Extrude the entire finned aluminium section in one piece.
    d=depth/2
    bottom=top-height
    floor=top-.0035
    p=[(-d+.003,bottom),(d-.003,bottom),(d,bottom+.002),(d-.001,floor)]
    for i in range(fins):
        y=(d-.004)-i*(depth-.012)/max(1,fins-1)
        p.extend([(y+.0007,floor),(y+.00045,top),(y-.00065,top),(y-.00115,floor)])
    p.extend([(-d+.001,floor),(-d,bottom+.002)])
    m.section(-width/2,width/2,p,finish)


def daylight_bar(m):
    for s in (-1,1):
        x=s*.20
        rim_shoe(m,x,.054,m.graphite)
        for y in (-.016,.016):
            m.tube([(x,y,.005),(x,y,.036),(s*.196,y,.045),
                    (s*.184,y,.050),(s*.156,y,.050)],.0027,m.silver,10)
    heatsink(m,.379,.052,.013,.058,m.silver,7)
    for s in (-1,1):
        m.box((s*.189,0,.050),(.010,.054,.0148),m.graphite,.003)
    m.box((0,-.0004,.0451),(.365,.037,.0026),m.light,.001)
    # Thin teal power switch is visible on the end when the fixture is viewed from the room.
    m.disc((.1943,.0005,.052),.0036,.0011,m.teal,(1,0,0),14)
    m.tube([(-.190,.015,.052),(-.199,.021,.052),(-.204,.029,.039),(-.212,.043,.021)],
           .0019,m.rubber,8)


def planted(m):
    for s in (-1,1):
        x=s*.28
        rim_shoe(m,x,.103,m.graphite)
        # Two folded blade brackets on each end instead of a bulky plastic arch.
        for y in (-.040,.040):
            xy=[(s*.267,.005),(s*.283,.005),(s*.282,.048),(s*.266,.105),
                (s*.247,.129),(s*.223,.129),(s*.223,.118),(s*.240,.117),
                (s*.254,.099),(s*.267,.049)]
            m.rings([[(u,depth,z) for u,z in xy] for depth in (y-.0033,y+.0033)],m.silver,False)
    heatsink(m,.478,.118,.021,.137,m.graphite,15)
    for s in (-1,1):
        m.box((s*.240,0,.126),(.014,.121,.023),m.rubber,.005)
    # Recessed prismatic optical strips with separate spectral channels.
    for j,finish in enumerate([m.light,m.cool,m.light,m.warm,m.light]):
        y=(j-2)*.019
        m.box((0,y,.116),(.461,.014,.0028),finish,.0009)
    m.box((.015,-.058,.124),(.407,.003,.0036),m.teal,.0006)
    # Round end-cap dial, a stepped spindle and a tiny status lens.
    m.disc((.249,.010,.126),.009,.008,m.graphite,(1,0,0),18)
    m.disc((.253,.010,.126),.006,.002,m.teal,(1,0,0),14)
    m.disc((.2476,-.021,.127),.0024,.0018,m.light,(1,0,0),12)
    m.tube([(-.244,.019,.126),(-.255,.022,.126),(-.267,.032,.119),
            (-.278,.043,.098),(-.281,.054,.078)],.0025,m.rubber,9)


BUILDERS={'lamp_clip':clip, 'lamp_bar':daylight_bar, 'lamp_planted':planted}


def main():
    args=sys.argv[sys.argv.index('--')+1:]
    qa_dir=Path(args[0]);qa_dir.mkdir(parents=True,exist_ok=True)
    import qa_check,review_shots,mesh_stats,scene_audit
    for kind in args[1:] or BUILDERS:
        assert bpy.app.background and not bpy.data.filepath
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.unit_settings.system='METRIC'
        lamp=Lamp()
        BUILDERS[kind](lamp)
        obj=lamp.finish(kind)
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        bpy.context.view_layer.update()
        report=qa_check.run(objects=[obj.name],profile='game',eps=.000001,tol=.001,uv=False)
        report['scene']=scene_audit.run(objects=[obj.name])
        report['budget']=mesh_stats.run(objects=[obj.name],budget='mobile')
        report['size_m']=[round(n,4) for n in obj.dimensions]
        (qa_dir/(kind+'.json')).write_text(json.dumps(report,indent=2,default=str),encoding='utf8')
        print('LAMP_QA',kind,report['pass'],report['errors'],report['warnings'],flush=True)
        assets=PROJECT/'public'/'fresh'
        assert report['pass'], report['errors']
        assert bpy.ops.export_scene.gltf(filepath=str(assets/'models'/(kind+'.glb')),
            use_selection=True,export_format='GLB',export_yup=True,export_animations=False,
            export_vertex_color='ACTIVE')=={'FINISHED'}
        photograph(obj,kind,assets/'thumbs'/(kind+'.webp'))
        for mode in ('solid','wire'):
            review_shots.run(objects=[obj.name],out=str(qa_dir/(kind+'-'+mode+'.png')),
                             views=['front','three_quarter','top'],mode=mode,res=300)


if __name__=='__main__':
    main()

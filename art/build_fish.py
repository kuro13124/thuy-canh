"""Build original reef fish assets in an isolated Blender background process.

Generate the atlases first with fish_atlas.py (system Python, Pillow and NumPy).
Then call Blender with -b --factory-startup -P art/build_fish.py -- ATLAS_DIR OUT_DIR.
Pass the blender skills directory as the third argument to generate QA review sheets.
"""
import json
import sys
from math import cos, sin, pi, sqrt
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fish_atlas import REGIONS, SIZE, shape


def curve(points, u):
    """Catmull-Rom spline for a softly rounded fin outline."""
    t = max(0, min(1, u))*(len(points)-1)
    j = min(len(points)-2, int(t))
    t -= j
    a,b,c,d = [Vector(points[max(0,min(i,len(points)-1))]) for i in (j-1,j,j+1,j+2)]
    return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)


class FishMesh:
    def __init__(self, kind):
        self.kind = kind
        self.vertices = []
        self.faces = []
        self.uvs = []

    def surface(self, region, rings, sections, point, longitudinal=lambda u: u):
        # A closed ellipsoid topology. Seam and poles share geometric vertices,
        # while UVs are attached to face corners so each side retains its paint.
        x0,y0,x1,y1 = REGIONS[region]
        rows = []
        for i in range(rings+1):
            pole = i in (0,rings)
            ring = []
            for j in range(1 if pole else sections):
                ring.append(len(self.vertices))
                self.vertices.append(tuple(point(longitudinal(i/rings),j/sections)))
            rows.append(ring)
        for i in range(rings):
            for j in range(sections):
                corners = [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
                if i == 0:
                    corners.pop(0)
                if i == rings-1:
                    corners.pop(2)
                ids, uvs = [], []
                for k,l in corners:
                    pole = k in (0,rings)
                    ids.append(rows[k][0 if pole else l%sections])
                    u, v = longitudinal(k/rings), (j+.5)/sections if pole else l/sections
                    uvs.append(((x0+.5+u*(x1-x0))/SIZE,1-(y0+.5+v*(y1-y0))/SIZE))
                self.faces.append(ids)
                self.uvs.append(uvs)

    def body(self):
        def body_point(t, v):
            # Interpolate at regular U to keep painted stripes at their designed X.
            h,w,center = shape(t,self.kind,np.interp)
            return (-.35+.84*t, w*cos(2*pi*v), center+h*sin(2*pi*v))
        self.surface("skin",48,36,body_point,longitudinal=lambda u: (1-cos(pi*u))*.5)

    def fin(self, label, base, edge, depth, axis, sections=12):
        def fin_point(u,v):
            span = (1-cos(v*2*pi))*.5
            a = Vector(base(u))
            b = Vector(edge(u))
            return a.lerp(b,span) + Vector(axis)*(depth*sin(v*2*pi)*sin(pi*u)**.6)
        self.surface(label,24,sections,fin_point)

    def tail(self):
        tips = {
            "clownfish": [(-.278,.035),(-.409,.109),(-.49,.094),(-.513,.035),(-.512,-.035),(-.48,-.096),(-.405,-.099),(-.278,-.034)],
            "tang": [(-.278,.036),(-.398,.071),(-.511,.148),(-.488,.074),(-.462,.0),(-.488,-.072),(-.505,-.14),(-.398,-.075),(-.278,-.034)],
            "butterfly": [(-.278,.035),(-.433,.093),(-.499,.098),(-.509,.027),(-.510,-.034),(-.482,-.097),(-.416,-.083),(-.278,-.034)],
        }[self.kind]
        pts = [(x,0,z) for x,z in tips]
        self.fin("tail",lambda u: Vector(pts[0]).lerp(Vector(pts[-1]),u),lambda u: curve(pts,u),.018,(0,1,0))

    def back_fin(self, top):
        extra = {
            "clownfish": [0,.045,.066,.051,.029,.038,.060,.070,.053,.021,0],
            "tang": [0,.11,.10,.078,.071,.066,.057,.047,.037,.018,0],
            "butterfly": [0,.108,.127,.124,.098,.076,.06,.057,.038,.020,0],
        }[self.kind]
        if not top:
            extra = [v*k for v,k in zip(extra,[.8,.82,.91,.86,.72,.68,.53,.45,.37,.31,.2])]
        start,end = (-.295,.285) if top else (-.286,.13)
        sign = 1 if top else -1
        def base(u):
            x = start+(end-start)*u
            h,_,c = shape((x+.35)/.84,self.kind,np.interp)
            return Vector((x,0,c+sign*(h-.031)))
        pts = []
        for j,ext in enumerate(extra):
            u = j/(len(extra)-1)
            pos = base(u)
            if j not in (0,len(extra)-1):
                pos.x -= .030*sin(pi*u)**.65
                pos.z += sign*(ext+.031)
            pts.append(pos)
        self.fin("dorsal" if top else "anal",base,lambda u: curve(pts,u),.015,(0,1,0))

    def pectoral(self, sign):
        posx = .145 if self.kind=="clownfish" else .148
        h,w,c = shape((posx+.35)/.84,self.kind,np.interp)
        def root(u):
            z = .007-.069*u
            surface = w*sqrt(max(.05,1-((z-c)/h)**2))
            return Vector((posx+.018*u,sign*(surface-.014),z))
        pts = [root(0),(.073,sign*(w+.036),.004),(.004,sign*(w+.075),-.042),
               (-.017,sign*(w+.089),-.069),(.004,sign*(w+.077),-.102),
               (.053,sign*(w+.055),-.111),(.098,sign*(w+.024),-.087),root(1)]
        self.fin("pectoral",root,lambda u: curve(pts,u),.011,(0,sign,0))

    def pelvic(self, side):
        def root(u):
            x=.166-.072*u
            h,w,c=shape((x+.35)/.84,self.kind,np.interp)
            y=.044+.008*u
            return Vector((x,side*y,c-h*sqrt(1-(y/w)**2)+.014))
        depth = root(.5).z
        pts=[root(0),(.137,side*.059,depth-.040),(.086,side*.073,depth-.071),
             (.044,side*.078,depth-.082),(.047,side*.073,depth-.062),
             (.065,side*.063,depth-.026),root(1)]
        self.fin("anal",root,lambda u: curve(pts,u),.0065,(0,side,0))

    def eye(self, side):
        t = {"clownfish":.85,"tang":.831,"butterfly":.788}[self.kind]
        rx = {"clownfish":.041,"tang":.036,"butterfly":.030}[self.kind]
        h,w,c = shape(t,self.kind,np.interp)
        z = {"clownfish":.054,"tang":.062,"butterfly":.069}[self.kind]
        root = Vector((-.35+.84*t,side*(w*sqrt(1-((z-c)/h)**2)-.006),z))
        n = Vector((.29,side*.94,.12)).normalized()
        horiz = Vector((.94,-side*.29,0)).normalized()
        up = Vector((0,0,1))
        up = (up-up.dot(n)*n).normalized()
        def orb(u,v):
            a = 2*pi*v
            p = pi*u
            return root + rx*(horiz*cos(a)+1.06*up*sin(a))*sin(p) - n*(.020*cos(p))
        self.surface("eye",12,20,orb)

    def make(self, texture):
        self.body()
        self.tail()
        self.back_fin(True)
        self.back_fin(False)
        for side in (-1,1):
            self.pectoral(side)
            self.pelvic(side)
            self.eye(side)
        name = "SM_"+self.kind.capitalize()
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices,[],self.faces)
        data.update()
        uv_layer = data.uv_layers.new(name="Atlas")
        for poly, uvs in zip(data.polygons,self.uvs):
            poly.use_smooth = True
            for idx,uv in zip(poly.loop_indices,uvs):
                uv_layer.uv[idx].vector = uv
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bm.to_mesh(data)
        bm.free()
        mat = bpy.data.materials.new("M_"+self.kind.capitalize())
        bsdf = next(n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
        bsdf.inputs['Roughness'].default_value=.43
        bsdf.inputs['IOR'].default_value=1.40
        image = bpy.data.images.load(str(texture))
        image.colorspace_settings.name = 'sRGB'
        image.pack()
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        node.image=image
        mat.node_tree.links.new(node.outputs['Color'],bsdf.inputs['Base Color'])
        data.materials.append(mat)
        bucket = bpy.data.collections.new("ASSET_"+self.kind.capitalize())
        bpy.context.scene.collection.children.link(bucket)
        obj = bpy.data.objects.new(name,data)
        bucket.objects.link(obj)
        bpy.context.view_layer.update()
        return obj


def render_cutout(obj, file):
    scene = bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.samples=32
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=4
    scene.render.resolution_x=768
    scene.render.resolution_y=496
    scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGBA"
    scene.view_settings.view_transform="Khronos PBR Neutral"
    if scene.world is None:
        scene.world=bpy.data.worlds.new("StudioWorld")
    bg = next(n for n in scene.world.node_tree.nodes if n.type=="BACKGROUND")
    bg.inputs["Color"].default_value=(.65,.77,.91,1)
    bg.inputs["Strength"].default_value=.48
    target=Vector((-.010,0,.01))
    cam=bpy.data.cameras.new("CatalogueCamera")
    cam.type="ORTHO"
    cam_obj=bpy.data.objects.new("CatalogueCamera",cam)
    scene.collection.objects.link(cam_obj)
    cam_obj.location=(.60,-2.2,.26)
    rotation=(target-cam_obj.location).to_track_quat("-Z","Y")
    cam_obj.rotation_euler=rotation.to_euler()
    right, up = rotation@Vector((1,0,0)), rotation@Vector((0,1,0))
    x = [v.co.dot(right) for v in obj.data.vertices]
    y = [v.co.dot(up) for v in obj.data.vertices]
    center_x, center_y = (max(x)+min(x))*.5, (max(y)+min(y))*.5
    cam_obj.location += right*(center_x-target.dot(right)) + up*(center_y-target.dot(up))
    aspect = scene.render.resolution_x/scene.render.resolution_y
    cam.ortho_scale=max((max(x)-min(x))/.93,(max(y)-min(y))*aspect/.89)
    scene.camera=cam_obj
    helpers=[cam_obj]
    for name,loc,energy,size,color in [
        ("Key",(.6,-1.25,1.5),68,1.8,(1.0,.95,.85)),
        ("Flank",(-1.0,-.9,.25),23,1.15,(.80,.92,1.0)),
        ("Rim",(-.4,1.0,.96),76,1.2,(.81,.90,1.0)),
    ]:
        light=bpy.data.lights.new("Studio"+name,"AREA")
        light.energy,light.shape,light.size,light.color=energy,"DISK",size,color
        holder=bpy.data.objects.new("Studio"+name,light)
        scene.collection.objects.link(holder)
        holder.location=loc
        holder.rotation_euler=(target-holder.location).to_track_quat("-Z","Y").to_euler()
        helpers.append(holder)
    scene.render.filepath=str(file)
    assert bpy.ops.render.render(write_still=True)=={'FINISHED'}
    for helper in helpers:
        bpy.data.objects.remove(helper,do_unlink=True)


def main():
    args = sys.argv[sys.argv.index("--")+1:]
    atlases,out=map(lambda p: Path(p).resolve(),args[:2])
    out.mkdir(exist_ok=True,parents=True)
    skills = Path(args[2]).resolve() if len(args)>2 else None
    if skills:
        for skill in ("blender-scene-setup","blender-game-optimization","blender-asset-qa"):
            sys.path.insert(0,str(skills/skill/"scripts"))
        import scene_audit, mesh_stats, qa_check, review_shots
    # This script runs in a fresh background process and never operates on a live scene.
    assert bpy.app.background and not bpy.data.filepath
    for ob in list(bpy.context.scene.objects):
        bpy.data.objects.remove(ob,do_unlink=True)
    if skills:
        scene_audit.run()
    reports={}
    fishes=[]
    for species in ("clownfish","tang","butterfly"):
        obj=FishMesh(species).make(atlases/f"T_{species}_BC.png")
        fishes.append((species,obj))
        if skills:
            names=[obj.name]
            qa=qa_check.run(objects=names,profile="game",eps=.00008)
            reports[species]={"qa":qa,"stats":mesh_stats.run(objects=names,budget="web"),"audit":scene_audit.run(objects=names),"dimensions_blender":list(obj.dimensions)}
            print("QA",species,qa["errors"],qa["warnings"],flush=True)
        for other in bpy.context.selected_objects:
            other.select_set(False)
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        path=out/(species+".glb")
        assert bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",use_selection=True,export_yup=True,export_animations=False)=={'FINISHED'}
        assert path.stat().st_size>10000
        obj.select_set(False)
    if skills:
        (atlases/"qa.json").write_text(json.dumps(reports,default=str,indent=2))
    for species,obj in fishes:
        for _,other in fishes:
            other.hide_render=(other!=obj)
        render_cutout(obj,out/(species+".png"))
        if skills:
            for mode in ("random","wire"):
                review_shots.run(objects=[obj.name],out=str(atlases/f"{species}_{mode}.png"),views=["front","three_quarter","back"],mode=mode,res=200)


if __name__=="__main__":
    main()

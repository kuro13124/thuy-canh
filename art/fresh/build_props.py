"""Build, export, check and photograph the nineteen aquarium props in headless Blender.

First run prop_textures.py with a temporary atlas directory. Then run Blender with
-b --factory-startup -P build_props.py -- <atlas directory> [asset IDs ...].
"""
import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
PROJECT=HERE.parents[1]
sys.path.insert(0,str(HERE))
from aquarium_equipment import tank, minerals, build_filter
from aquatic_plants import build as plant
from prop_geometry import fuse_mouldings

PLANTS="anubias java_fern java_moss amazon_sword vallisneria cryptocoryne rotala ludwigia bacopa buce".split()
TANKS="tank tank_long tank_bow".split()
FILTERS="internal hangon canister overhead sump".split()
ALL=TANKS+PLANTS+FILTERS+["matrix"]
LIBRARY=Path(os.environ.get("AQUASAVE_BLENDER_SKILLS",Path.home()/".agents"/"skills"))
for skill in ("blender-core","blender-asset-qa","blender-game-optimization","blender-scene-setup"):
    sys.path.insert(0,str(LIBRARY/skill/"scripts"))


def photograph(obj,kind,destination):
    sc=bpy.context.scene
    sc.render.engine="CYCLES"
    sc.cycles.samples=18 if kind in TANKS else 12
    sc.cycles.use_denoising=True
    sc.cycles.max_bounces=4
    sc.cycles.transparent_max_bounces=12
    sc.render.resolution_x=sc.render.resolution_y=512
    sc.render.resolution_percentage=100
    sc.render.film_transparent=True
    sc.render.image_settings.file_format="WEBP"
    sc.render.image_settings.color_mode="RGBA"
    sc.render.image_settings.quality=94
    sc.view_settings.view_transform="AgX"
    if not sc.world:
        sc.world=bpy.data.worlds.new("Studio white")
    sc.world.use_nodes=True
    bg=sc.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value=(.73,.83,.90,1)
    bg.inputs["Strength"].default_value=.53
    if kind in TANKS:
        view=Vector((.88,-1.68,.73))
    elif kind in PLANTS:
        view=Vector((.58,-1.7,.67))
    else:
        view=Vector((.72,-1.76,1.02 if kind=="matrix" else .70))
    camera=bpy.data.cameras.new("Orthographic preview")
    camera.type="ORTHO"
    cam=bpy.data.objects.new("Catalogue view",camera)
    sc.collection.objects.link(cam)
    rot=(-view).to_track_quat("-Z","Y")
    right,up=rot@Vector((1,0,0)),rot@Vector((0,1,0))
    xyz=[v.co for v in obj.data.vertices]
    x=[v.dot(right) for v in xyz]
    y=[v.dot(up) for v in xyz]
    center=right*(min(x)+max(x))*.5+up*(min(y)+max(y))*.5
    cam.location=center+view*2
    cam.rotation_euler=rot.to_euler()
    camera.ortho_scale=max(max(x)-min(x),max(y)-min(y))/.88
    sc.camera=cam
    for name,loc,energy,size,color in [
        ("Diffused key",(.63,-1.05,1.65),78,1.22,(1,.94,.81)),
        ("Broad fill",(-1.04,-.81,.60),37,1.0,(.80,.91,1)),
        ("Rim softbox",(-.55,1.06,1.19),96,1.1,(.90,.97,1))]:
        l=bpy.data.lights.new(name,"AREA")
        l.energy=energy
        l.shape="DISK"
        l.size=size
        l.color=color
        o=bpy.data.objects.new(name,l)
        sc.collection.objects.link(o)
        o.location=loc
        o.rotation_euler=(center-o.location).to_track_quat("-Z","Y").to_euler()
    sc.render.filepath=str(destination)
    assert bpy.ops.render.render(write_still=True)=={"FINISHED"}


def main():
    args=sys.argv[sys.argv.index("--")+1:]
    tex=Path(args[0]).resolve()
    ids=args[1:] or ALL
    assert bpy.app.background and not bpy.data.filepath
    base=PROJECT/"public"/"fresh"
    models,thumbs=base/"models",base/"thumbs"
    models.mkdir(parents=True,exist_ok=True)
    thumbs.mkdir(parents=True,exist_ok=True)
    import qa_check
    qa_dir=tex/"qa"
    qa_dir.mkdir(exist_ok=True)
    for kind in ids:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene=bpy.context.scene
        scene.unit_settings.system="METRIC"
        if kind in TANKS:
            objs=tank(kind)
        elif kind in FILTERS:
            objs=build_filter(kind)
            fuse_mouldings(objs[0])
        elif kind in PLANTS:
            objs=plant(kind,tex)
        elif kind=="matrix":
            objs=minerals(tex)
        else:
            raise ValueError(kind)
        body=objs[0]
        for obj in objs:
            obj.select_set(True)
        bpy.context.view_layer.objects.active=body
        body.data.validate(verbose=False)
        bpy.context.view_layer.update()
        assert bpy.ops.export_scene.gltf(filepath=str(models/(kind+".glb")),export_format="GLB",use_selection=True,
            export_yup=True,export_extras=True,export_animations=False,export_tangents=False,export_image_format="AUTO")=={"FINISHED"}
        photograph(body,kind,thumbs/(kind+".webp"))
        print("PROP_RENDER",kind,flush=True)
        qa=qa_check.run(objects=[body.name],profile="game",eps=.000002,tol=.001,uv=True)
        qa["dimensions_m"]=[round(x,5) for x in body.dimensions]
        (qa_dir/(kind+".json")).write_text(json.dumps(qa,indent=2,default=str),encoding="utf8")
        print("PROP_QA",kind,qa["pass"],qa["errors"],flush=True)


if __name__=="__main__":
    main()

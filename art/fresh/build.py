"""Run in factory-startup background Blender. Arguments after --: staging_dir skills_dir [species...]."""
import json
import os
from pathlib import Path
import sys
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE))
from model import FreshFish
from species import FISH


def photograph(obj,out):
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=4
    scene.cycles.transparent_max_bounces=8
    scene.render.resolution_x=512
    scene.render.resolution_y=320
    scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format='WEBP'
    scene.render.image_settings.color_mode='RGBA'
    scene.render.image_settings.quality=94
    scene.view_settings.view_transform='Khronos PBR Neutral'
    scene.view_settings.exposure=-.38
    bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs['Color'].default_value=(.61,.74,.81,1)
    bg.inputs['Strength'].default_value=.40
    target=Vector((0,0,0))
    camera=bpy.data.cameras.new('CatalogueCamera');camera.type='ORTHO'
    rig=bpy.data.objects.new('CatalogueCamera',camera);scene.collection.objects.link(rig)
    rig.location=(.71,-2.4,.19)
    rotation=(target-rig.location).to_track_quat('-Z','Y')
    rig.rotation_euler=rotation.to_euler()
    right,up=rotation@Vector((1,0,0)),rotation@Vector((0,1,0))
    px=[p.co.dot(right) for p in obj.data.vertices];py=[p.co.dot(up) for p in obj.data.vertices]
    rig.location+=right*((max(px)+min(px))/2)+up*((max(py)+min(py))/2)
    camera.ortho_scale=max((max(px)-min(px))/.94,(max(py)-min(py))*1.6/.89)
    scene.camera=rig;helpers=[rig]
    for title,loc,power,size,color in [
        ('Window',(.58,-.91,1.4),65,1.22,(1,.96,.90)),
        ('Softbox',(-.75,-1.14,.06),15,1.45,(.81,.91,1)),
        ('Edge',(-.58,.86,1.14),62,1.28,(.84,.93,1)),
    ]:
        light=bpy.data.lights.new(title,'AREA');light.energy=power;light.shape='DISK'
        light.size=size;light.color=color
        o=bpy.data.objects.new('LD_'+title,light);scene.collection.objects.link(o)
        o.location=loc;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
        helpers.append(o)
    scene.render.filepath=str(out)
    assert bpy.ops.render.render(write_still=True)=={'FINISHED'}
    for helper in helpers:bpy.data.objects.remove(helper,do_unlink=True)


def main():
    args=sys.argv[sys.argv.index('--')+1:]
    stage,skills=map(lambda p:Path(p).resolve(),args[:2])
    assets=Path(os.environ.get('AQUASAVE_FISH_ASSETS',ROOT/'public/fresh')).resolve()
    for skill in ['blender-scene-setup','blender-game-optimization','blender-asset-qa']:
        sys.path.insert(0,str(skills/skill/'scripts'))
    import scene_audit,mesh_stats,qa_check,review_shots
    assert bpy.app.background and not bpy.data.filepath
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1
    for o in list(scene.objects):bpy.data.objects.remove(o,do_unlink=True)
    scene_audit.run()
    for key in args[2:] or list(FISH):
        f=FreshFish(key)
        obj=f.make(stage)
        names=[obj.name];obj.select_set(True);bpy.context.view_layer.objects.active=obj
        qa=qa_check.run(objects=names,profile='game',eps=.000045)
        audit=scene_audit.run(objects=names)
        stats=mesh_stats.run(objects=names,budget='web')
        dims=list(obj.dimensions)
        print('QA',key,qa['pass'],qa['errors'],qa['warnings'],flush=True)
        mpath=assets/'models'/(key+'.glb')
        tpath=assets/'thumbs'/(key+'.webp')
        mpath.parent.mkdir(parents=True,exist_ok=True);tpath.parent.mkdir(parents=True,exist_ok=True)
        assert bpy.ops.export_scene.gltf(filepath=str(mpath),export_format='GLB',use_selection=True,export_yup=True,
                        export_animations=False,export_tangents=False,export_image_format='AUTO')=={'FINISHED'}
        photograph(obj,tpath)
        for mode in ['random','wire']:
            review_shots.run(objects=names,out=str(stage/f'{key}-{mode}.png'),views=['front','three_quarter','back'],mode=mode,res=144)
        report={'key':key,'blender':bpy.app.version_string,'model_bytes':mpath.stat().st_size,'thumbnail_bytes':tpath.stat().st_size,
                'dimensions_y_up':[round(dims[i],5) for i in [0,2,1]],'qa':qa,'stats':stats,'audit':audit}
        (stage/(key+'-qa.json')).write_text(json.dumps(report,indent=2,default=str),encoding='utf8')
        bpy.data.objects.remove(obj,do_unlink=True);bpy.data.orphans_purge(do_recursive=True)
        print('READY',key,report['model_bytes'],flush=True)


if __name__=='__main__':main()

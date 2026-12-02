"""Shared, meter-based indexed mesh parts and physically based glTF materials."""
import bpy
import math
from mathutils import Vector
from math import sin, cos, pi

V = Vector


def mat(name, rgb, rough=.43, metal=0., alpha=1., image=None, normal=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*rgb, alpha)
    m.use_backface_culling = False
    ns = m.node_tree.nodes
    p = ns.get("Principled BSDF")
    for key, value in {"Base Color": (*rgb,1), "Roughness":rough, "Metallic":metal, "Alpha":alpha}.items():
        p.inputs[key].default_value = value
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    if image:
        n = ns.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(str(image), check_existing=True)
        m.node_tree.links.new(n.outputs["Color"],p.inputs["Base Color"])
    if normal:
        n = ns.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(str(normal), check_existing=True)
        n.image.colorspace_settings.name = "Non-Color"
        b = ns.new("ShaderNodeNormalMap")
        b.inputs["Strength"].default_value = .65
        m.node_tree.links.new(n.outputs["Color"],b.inputs["Color"])
        m.node_tree.links.new(b.outputs["Normal"],p.inputs["Normal"])
    return m


class Mesh:
    def __init__(self):
        self.v,self.faces,self.materials,self.indices,self.uv,self.smooth=[],[],[],[],[],[]

    def pt(self,p):
        idx=len(self.v)
        self.v.append(tuple(p))
        return idx

    def face(self, ids, m, smooth=False, uv=None):
        if m not in self.materials:
            self.materials.append(m)
        self.faces.append(ids)
        self.indices.append(self.materials.index(m))
        self.smooth.append(smooth)
        # Reusable trim faces receive a local planar projection even on fused-colour parts.
        if uv is None:
            n=len(ids)
            uv=[(.5+.49*cos(k*2*pi/n),.5+.49*sin(k*2*pi/n)) for k in range(n)]
        self.uv.append(uv)

    def rings(self, rings, m, smooth=True, close=True):
        ids=[[self.pt(p) for p in ring] for ring in rings]
        n=len(ids[0])
        for j in range(len(ids)-1):
            for i in range(n):
                k=(i+1)%n
                self.face([ids[j][i],ids[j][k],ids[j+1][k],ids[j+1][i]],m,smooth)
        if close:
            self.face(list(reversed(ids[0])),m)
            self.face(ids[-1],m)

    def tube(self, pts, radius, m, n=8, close=True):
        pp=[V(tuple(p)) for p in pts]
        rr=[radius]*len(pp) if isinstance(radius,(int,float)) else radius
        rings=[]
        first=(pp[1]-pp[0]).normalized()
        axis=first.cross(V((0,0,1)) if abs(first.z)<.85 else V((1,0,0))).normalized()
        for j,p in enumerate(pp):
            t=(pp[min(j+1,len(pp)-1)]-pp[max(j-1,0)]).normalized()
            axis=(axis-t*t.dot(axis)).normalized()
            side=t.cross(axis).normalized()
            rings.append([p+rr[j]*(axis*cos(k*2*pi/n)+side*sin(k*2*pi/n)) for k in range(n)])
        self.rings(rings,m,True,close)

    def box(self, center, dims, m, r=0.):
        x,y,z=center
        w,d,h=dims
        a,b,c=w/2,d/2,h/2
        r=min(r,a*.7,b*.7,c*.8)
        if r:
            outline=[]
            for u,v,ang in [(a-r,b-r,0),(-a+r,b-r,90),(-a+r,-b+r,180),(a-r,-b+r,270)]:
                for k in range(4):
                    phi=math.radians(ang+30*k)
                    outline.append((u+r*cos(phi),v+r*sin(phi)))
            bevel=r*.24
            rings=[[(x+u*scaleX,y+v*scaleY,z+zz) for u,v in outline] for zz,scaleX,scaleY in
                   [(-c,1-bevel/a,1-bevel/b),(-c+bevel,1,1),(c-bevel,1,1),(c,1-bevel/a,1-bevel/b)]]
        else:
            rings=[[(x+u*a,y+v*b,z+q*c) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]] for q in (-1,1)]
        self.rings(rings,m,False)

    def ball(self, center, dims, m, n=16, rows=8, warp=None):
        c=V(center)
        rings=[]
        for j in range(1,rows):
            ph=j*pi/rows
            row=[]
            for i in range(n):
                a=i*2*pi/n
                u=V((sin(ph)*cos(a),sin(ph)*sin(a),-cos(ph)))
                w=warp(u) if warp else 1
                row.append(self.pt(c+V(tuple(u[k]*dims[k]*w for k in range(3)))))
            rings.append(row)
        bot=self.pt(c+V((0,0,-dims[2]*(warp(V((0,0,-1))) if warp else 1))))
        top=self.pt(c+V((0,0,dims[2]*(warp(V((0,0,1))) if warp else 1))))
        for i in range(n):
            k=(i+1)%n
            a,b=i/n,(i+1)/n
            self.face([bot,rings[0][k],rings[0][i]],m,True,[((a+b)/2,0),(b,1/rows),(a,1/rows)])
            for j in range(len(rings)-1):
                v1,v2=(j+1)/rows,(j+2)/rows
                self.face([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]],m,True,[(a,v1),(b,v1),(b,v2),(a,v2)])
            self.face([rings[-1][i],rings[-1][k],top],m,True,[(a,1-1/rows),(b,1-1/rows),((a+b)/2,1)])

    def object(self,name):
        d=bpy.data.meshes.new(name)
        d.from_pydata(self.v,[],self.faces)
        d.update()
        for m in self.materials:
            d.materials.append(m)
        uv=d.uv_layers.new(name="SurfaceUV")
        for f,idx,shade,tex in zip(d.polygons,self.indices,self.smooth,self.uv):
            f.material_index=idx
            f.use_smooth=shade
            for i,coord in zip(f.loop_indices,tex):
                uv.data[i].uv=coord
        o=bpy.data.objects.new(name,d)
        bpy.context.collection.objects.link(o)
        return o


def empty(name, p, props=None):
    o=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(o)
    o.location=p
    o.empty_display_size=.01
    for k,v in (props or {}).items():
        o[k]=v
    return o


def fuse_mouldings(obj):
    """Resolve intersecting solid CAD components, keeping the assigned surface materials."""
    import bmesh
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.intersect_boolean(operation='UNION',solver='EXACT',use_self=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    # Tessellate while the boolean's thin bridges still separate holes in a planar face.
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000025)
    bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.000018)
    for face in list(bm.faces):
        if face.is_valid and face.calc_area()<1e-10:
            edge=min(face.edges,key=lambda e:e.calc_length())
            a,b=edge.verts
            bmesh.ops.pointmerge(bm,verts=[a,b],merge_co=(a.co+b.co)*.5)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    uv=bm.loops.layers.uv.verify()
    for f in bm.faces:
        for k,loop in enumerate(f.loops):
            a=k*2*pi/len(f.loops)
            loop[uv].uv=(.5+.49*cos(a),.5+.49*sin(a))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()

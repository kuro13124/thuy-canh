"""Build anatomically varied game meshes from the longitudinal sections and fin plans."""
from pathlib import Path
from math import cos, sin, sqrt, pi, exp, asin
import sys
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build_fish import FishMesh, curve
from species import FISH, section, axis_x, axial_fraction, orbit_landmarks, reference_frame, spine_y
from flank_landmarks import LAYOUT,layout
from paint import BLADE_RECT,REGIONS,SIZE


TAILS={
    'fork':[(.66,.95),(.99,1.00),(.82,.48),(.64,0),(.82,-.48),(.99,-1.00),(.67,-.95)],
    'deepfork':[(.67,.87),(1,1.10),(.77,.48),(.54,0),(.80,-.52),(1,-1.10),(.68,-.85)],
    'round':[(.54,.79),(.84,.97),(.97,.54),(1,.0),(.97,-.54),(.84,-.96),(.54,-.79)],
    'paddle':[(.59,.85),(.93,.93),(1,.52),(1,-.06),(.97,-.60),(.92,-.88),(.54,-.76)],
    'delta':[(.61,.86),(.92,1.04),(1,.68),(.99,.10),(1,-.58),(.92,-.99),(.55,-.78)],
    'veil':[(.33,.82),(.70,1.11),(.94,.94),(1,.52),(.98,.12),(1,-.31),(.91,-.79),(.71,-1.08),(.35,-.94)],
    'double':[(.40,.78),(.72,.96),(.97,.91),(.93,.60),(.75,.24),(.66,0),(.79,-.34),(1,-.91),(.77,-1.03),(.42,-.80)],
    'sword':[(.30,.86),(.54,.95),(.60,.52),(.58,.05),(.56,-.47),(.52,-.74),(.36,-.77),(.20,-.58)],
    'lyre':[(.59,.73),(.97,1.08),(.91,.59),(.78,.17),(.78,-.24),(.93,-.75),(1,-1.13),(.60,-.79)],
    'spade':[(.54,.75),(.78,.78),(.90,.47),(1,0),(.90,-.47),(.78,-.78),(.54,-.75)],
}
EDGES={
    'drop':[0,.57,.83,1,.96,.62,0],
    'fan':[0,.39,.64,.86,.95,.76,0],
    'sail':[0,.52,.75,.92,.99,.85,0],
    'point':[0,.42,.59,.76,1,.51,0],
    'skirt':[0,.55,.76,.83,.81,.66,0],
    'spines':[0,.66,.77,.68,.75,.85,.92,.97,0],
    'spine':[0,.38,.56,.71,1,.43,0],
    'veil':[0,.75,.96,1,.93,.68,0],
    'pennant':[0,.28,.67,1,.81,.46,0],
    'rod':[0,.42,.72,1,.87,.51,0],
    'curtain':[0,.38,.55,.72,.91,1,.94,.47,0],
}


def material(name, maps, alpha=1.0, rim=False, silver=False, membrane=False):
    mat=bpy.data.materials.new('M_'+name)
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    shader=next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value=.52
    # The fish is immersed in water. A lower effective index avoids the
    # air/glass-sized white reflection sitting across the dark corneal pupil.
    shader.inputs['IOR'].default_value=1.16
    # Fin shells have physical front and back faces. Each camera ray should
    # see one colored membrane, even while viewing the fish from behind.
    mat.use_backface_culling=True
    if alpha<1 or membrane:
        shader.inputs['Alpha'].default_value=alpha
        mat.surface_render_method='BLENDED'
    if maps:
        color=nodes.new('ShaderNodeTexImage');color.image=maps[2 if membrane else 0]
        links.new(color.outputs['Color'],shader.inputs['Base Color'])
        if membrane:links.new(color.outputs['Alpha'],shader.inputs['Alpha'])
        normal=nodes.new('ShaderNodeTexImage');normal.image=maps[1]
        nmap=nodes.new('ShaderNodeNormalMap')
        nmap.inputs['Strength'].default_value=.61 if rim else .78
        links.new(normal.outputs['Color'],nmap.inputs['Color'])
        links.new(nmap.outputs['Normal'],shader.inputs['Normal'])
        packed=nodes.new('ShaderNodeTexImage');packed.image=maps[3]
        channels=nodes.new('ShaderNodeSeparateColor');channels.mode='RGB'
        links.new(packed.outputs['Color'],channels.inputs['Color'])
        links.new(channels.outputs['Green'],shader.inputs['Roughness'])
        links.new(channels.outputs['Blue'],shader.inputs['Metallic'])
    else:
        shader.inputs['Base Color'].default_value=(.55,.57,.46,1)
    return mat


class FreshFish(FishMesh):
    def __init__(self, kind):
        super().__init__(kind)
        self.spec=FISH[kind]
        et,level,rx,ry=orbit_landmarks(self.spec)
        height,_,_,mid=section(self.spec,et)
        self.orbit=(self.axis(et),mid+level*height,rx,ry)
        self.slot=0
        self.indices=[]

    def surface(self, *args, **kwargs):
        prev=len(self.faces)
        super().surface(*args,**kwargs)
        self.indices.extend([self.slot]*(len(self.faces)-prev))

    def axis(self,t):
        return axis_x(self.spec,t)

    def reference_point(self,p):
        x,datum,scale=reference_frame(self.spec)
        return Vector((.5+(p[0]-x)*scale,0,(datum-p[1])*scale))

    def body_point(self,t,v):
        sp=self.spec
        top,low,w,z=section(sp,t)
        a=2*pi*v; ca,sa=cos(a),sin(a)
        zp=z+(top if sa>=0 else low)*sa
        broad=sp.trunk in ('cat','pleco','snake','loach')
        side=1 if ca>=0 else -1
        # The caudal muscle narrows into a blade. The belly is rounder and
        # the shoulder pinches in toward the nape above a full operculum.
        exponent=.74 if broad and t>.53 else 1.16 if sa>0 else .89
        half=w*abs(ca)**exponent
        half*=1-.18*max(sa,0)**2+.08*exp(-((sa+.23)/.36)**2)*sin(pi*t)**2
        if broad:
            half*=1+.20*max(sa,0)*exp(-((t-.83)/.22)**2)
        x=self.axis(t)
        ex,ez,rx,ry=self.orbit
        socket=sqrt(((x-ex)/rx)**2+((zp-ez)/ry)**2)
        half+=w*.082*exp(-((socket-1.02)/.31)**2)*abs(ca)
        gill=.717+.102*(sa-.12)**2-.045*sa
        half+=w*(.082*exp(-((t-gill-.019)/.036)**2)-.047*exp(-((t-gill+.014)/.020)**2))*abs(ca)**2
        if t>.86 and self.kind not in ('goldfish','swordtail'):
            jaw=.22 if sp.trunk=='live' else -.33 if broad else -.10
            rel=sa-jaw
            mouth=(exp(-((rel-.21)/.17)**2)+.88*exp(-((rel+.21)/.21)**2)-.58*exp(-(rel/.13)**2))
            x+=min(.0075,sp.depth*.055)*exp(-((t-.981)/.043)**2)*mouth
        return Vector((x,spine_y(self.kind,t)+side*half,zp))

    def side_point(self,x,z,side):
        t=axial_fraction(self.spec,x)
        top,low,_,mid=section(self.spec,t)
        level=max(-.996,min(.996,(z-mid)/max(.00001,top if z>=mid else low)))
        v=asin(level)/(2*pi)
        return self.body_point(t,v if side==1 else .5-v)

    def snout_surface(self,y,z,xmin):
        # Intersect a forward ray with the snout at the lip's exact lateral
        # position. The commissures remain attached even close to the pole.
        lo,hi=xmin,.5
        for _ in range(15):
            x=(lo+hi)*.5
            t=axial_fraction(self.spec,x)
            h,_,_,mid=section(self.spec,t)
            if abs(z-mid)<h and abs(self.side_point(x,z,1).y)>=abs(y):
                lo=x
            else:
                hi=x
        return Vector((lo,y,z))

    def mouth(self):
        # Traced corners and center of the closed mouth in each lateral plate.
        plans={'goldfish':((491.5,135.8),(498,134),.0046),
               'swordtail':((540.6,302.4),(546,298),.0021),
               'datnoid':((521,535),(552,516),.0082)}
        if self.kind not in plans:
            return
        corner,front,radius=plans[self.kind]
        corner,front=self.reference_point(corner),self.reference_point(front)
        half_span=abs(self.side_point(corner.x,corner.z,1).y)
        self.slot=0
        for upper in (-1,1):
            def lip(u,v):
                reach=sin(pi*u)
                side=-1 if u<.5 else 1
                q=corner.lerp(front,reach)
                if self.kind in ('goldfish','swordtail'):
                    angle=pi*(u-.5)
                    y=half_span*sin(angle)
                    r=radius*reach**.72
                    corner_gap=.33 if self.kind=='swordtail' else .15
                    z=q.z+radius*(.85*reach**2-.50*(1-reach))+upper*(radius*corner_gap+.70*r)
                    pos=self.snout_surface(y,z,corner.x-.045)
                    outward=Vector((1,.59*sin(angle),0)).normalized()
                    pos+=outward*(r*(.27+.69*cos(v*2*pi))-radius*.34*(1-reach)**2)
                    pos.z+=r*.56*sin(v*2*pi)
                    return pos
                pos=self.side_point(q.x,q.z,side)
                outward=Vector((reach**3,side*(1-reach**3),0)).normalized()
                r=radius*reach**.66
                pos+=outward*(r*(.38+.75*cos(v*2*pi)))
                pos.z+=upper*(radius*.15+r*.71)+r*.64*sin(2*pi*v)
                return pos
            start=len(self.uvs)
            self.surface('skin',24,10,lip)
            x0,y0,x1,y1=REGIONS['skin']
            for face in self.uvs[start:]:
                for i,(px,py) in enumerate(face):
                    u=(px*SIZE-x0-.5)/(x1-x0)
                    v=((1-py)*SIZE-y0-.5)/(y1-y0)
                    s=.932+.057*sin(pi*u)
                    a=.48+upper*.025+v*.028
                    face[i]=((x0+.5+s*(x1-x0))/SIZE,1-(y0+.5+a*(y1-y0))/SIZE)

    def fin_panel(self,region,root,edge,thick,axis=(0,1,0),wave=0,rows=23):
        self.slot=1
        lateral=Vector(axis)
        rays=18 if region=='tail' else 12 if region=='pectoral' else 16
        def meshpoint(u,v):
            f=(1-cos(2*pi*v))*.5
            shell=sin(pi*u)**.65
            ray=cos(2*pi*rays*u)
            scallop=1-(.014 if region=='tail' else .019)*(.5-.5*ray)*shell
            base,tip=Vector(root(u)),Vector(edge(u))
            span=tip-base
            # Rays are fixed at the insertion. The thinner distal membrane
            # bends back under drag and flutes between the stiffer supports.
            bow=wave*shell*(2.1*sin(pi*f)*sin(2*pi*u+.43)+f**1.35*(sin(5*pi*u+.7*f)+.34*ray))
            thickness=thick*shell*sin(v*2*pi)*(.78+.22*ray)*(1-.69*f)
            q=base+span*(f*scallop)+lateral*(bow+thickness)
            q.x-=.060*span.length*sin(pi*f)*shell
            return q
        self.surface(region,rows,12,meshpoint)

    def tail(self):
        sp=self.spec
        uroot=.071
        top,low,_,cz=section(sp,uroot)
        base_x=self.axis(uroot)
        base_y=spine_y(self.kind,uroot)
        for side in ([-1,1] if sp.tail=='double' else [0]):
            base=lambda u: Vector((base_x,base_y+side*.010,cz+.77*top*(1-u)-.77*low*u))
            points=[base(0)]
            for k,(fl,zz) in enumerate(TAILS[sp.tail]):
                x=base_x-(base_x+.5)*fl
                y=base_y+side*(.012+.075*fl*(.70+.3*abs(zz)))
                points.append((x,y,cz+sp.tail_height*zz))
            points.append(base(1))
            border=layout(self.kind).get('caudal_outline')
            if self.kind in LAYOUT:
                _,border=LAYOUT[self.kind]['tail']
            if border:
                points=[base(0)]
                for px in border[1:-1]:
                    p=self.reference_point(px)
                    reach=max(0,(base_x-p.x)/(base_x+.5))
                    if sp.tail=='double':
                        p.y=side*(.013+.102*reach**1.45)
                        p.z+=side*(.011*reach)
                        p.x+=side*.010*reach
                    points.append(p)
                points.append(base(1))
            wave=.012 if sp.tail in ['veil','double','delta'] else .005
            thickness=.0084 if self.kind in ('clown_loach','datnoid') else .0055
            self.fin_panel('tail',base,lambda u: curve(points,u),thickness,wave=wave,rows=38)
        if sp.tail=='sword':
            # The male's lower caudal rays extend from the lower lobe, forming a tapering blade.
            def blade(u,v):
                root=Vector((base_x,.001,cz-.65*low))
                lower_lobe=self.reference_point((194,315))
                tip=self.reference_point((37,349))
                center=curve([root,lower_lobe,tip],u)
                center.y+=.0045*sin(pi*u)
                radius=.010*sin(pi*u)**.63*(1.45-.79*u)
                return center+Vector((0,.30*radius*cos(2*pi*v),radius*sin(2*pi*v)))
            previous=len(self.uvs)
            self.surface('tail',15,10,blade)
            ox,oy,ox1,oy1=REGIONS['tail'];nx,ny,nx1,ny1=BLADE_RECT
            for face in self.uvs[previous:]:
                for i,(s,t) in enumerate(face):
                    fu=(s*SIZE-.5-ox)/(ox1-ox)
                    fv=((1-t)*SIZE-.5-oy)/(oy1-oy)
                    face[i]=((nx+.5+fu*(nx1-nx))/SIZE,1-(ny+.5+fv*(ny1-ny))/SIZE)

    def axial_fin(self,plan,dorsal):
        rear,front,height,shape=plan
        s=1 if dorsal else -1
        traced=LAYOUT[self.kind]['dorsal'] if dorsal and plan==self.spec.dorsal and self.kind in LAYOUT else None
        if plan==(self.spec.dorsal if dorsal else self.spec.anal):
            outline=layout(self.kind).get('median',{}).get('dorsal' if dorsal else 'anal')
            if outline:
                traced=([outline[0],outline[-1]],outline)
        if traced:
            rear,front=[axial_fraction(self.spec,self.reference_point(p).x) for p in traced[0]]
        def root(u):
            t=rear+(front-rear)*u
            top,low,_,cz=section(self.spec,t)
            inner=.16*(top if dorsal else low)
            return Vector((self.axis(t),spine_y(self.kind,t),cz+s*((top if dorsal else low)-inner)))
        heights=EDGES[shape]
        if shape=='rod':
            pts=[root(0),root(.25)+Vector((-.093,0,-.046)),root(.5)+Vector((-.151,0,-.065)),
                 root(.65)+Vector((-.139,0,-.065)),root(.82)+Vector((-.073,0,-.03)),root(1)]
        else:
            pts=[]
            sweep={'pennant':.72,'spine':.27,'point':.5,'veil':.67,'drop':.43}.get(shape,.26)
            for i,h in enumerate(heights):
                u=i/(len(heights)-1)
                p=root(u)
                hz=(height+self.spec.depth*.15)*h
                p.z+=s*hz
                p.x-=sweep*hz
                pts.append(p)
        if traced:
            pts=[root(0)]+[self.reference_point(p) for p in traced[1][1:-1]]+[root(1)]
        def edge(u):
            q=curve(pts,u)
            if shape=='spines' and u>.30:
                q.z+=s*height*.092*(.5+.5*cos(2*pi*u*13))*sin(pi*u)
            if self.kind=='datnoid' and dorsal and .35<u<.94:
                fan=sin(pi*(u-.35)/.59)**.7
                q.z+=fan*(.022+.010*cos(2*pi*(u-.39)/.064))
            if shape in ['veil','skirt']:
                q.z+=s*height*(.037 if shape=='veil' else .018)*sin(31*pi*u)*sin(pi*u)
            return q
        self.fin_panel('dorsal' if dorsal else 'anal',root,edge,.0046,
                       wave=.009 if shape=='veil' else .0038,rows=42 if shape=='spines' else 30)
        if dorsal and self.kind=='datnoid':
            for i in range(9):
                u=.39+.064*i
                rootpoint=root(u)
                rim=edge(u)+Vector((-.010,0,.014*sin(pi*u)**.65))
                self.tube([rootpoint,rootpoint.lerp(rim,.68),rim],.0032,'dorsal')

    def paired(self,side,pelvic=False):
        sp=self.spec
        bottom=sp.trunk in ['cat','pleco','loach','eel']
        if pelvic:
            if self.kind in ['angelfish','pearl_gourami','honey_gourami','dwarf_gourami','betta']:
                t=.67; top,low,w,cz=section(sp,t)
                start=Vector((self.axis(t),side*.39*w+spine_y(self.kind,t),cz-low*.84))
                length={'angelfish':.326,'betta':.170,'pearl_gourami':.321,'honey_gourami':.259,'dwarf_gourami':.294}[self.kind]
                direction=Vector((-.30*length,side*.026,-length))
                if 'gourami' in self.kind:direction=Vector((-.64*length,side*.048,-.76*length))
                self.tube([start,start+direction*.36+Vector((.011,0,0)),start+direction*.73,
                           start+direction+Vector((.017,0,-.009))],
                          .009 if self.kind=='angelfish' else .007,'anal')
                return
            t=.46 if sp.trunk in ['live','torpedo','tetra','rasbora','barb'] else .57
            top,low,w,cz=section(sp,t)
            root_y=.37*w
            def base(u):
                k=t+.036-.075*u
                _,b,wi,z=section(sp,k)
                return Vector((self.axis(k),side*root_y+spine_y(self.kind,k),z-b*sqrt(max(.16,1-(root_y/wi)**2))+.009))
            start,end=base(0),base(1)
            length=.025 if self.kind=='kuhli' else .085 if bottom else .072
            tip=start+Vector((-length,side*(.061 if bottom else .029),-(.020 if bottom else .063)))
            pts=[start,start.lerp(tip,.6),tip,tip.lerp(end,.4)+Vector((-.009,0,0)),end]
            self.fin_panel('anal',base,lambda u:curve(pts,u),.0038,(0,side,0),rows=15)
        else:
            t=.70 if not bottom else .68
            top,low,w,cz=section(sp,t)
            def base(u):
                z=cz+top*.065-low*.27*u
                y=w*sqrt(max(.05,1-((z-cz)/(top if z>=cz else low))**2))
                return Vector((self.axis(t)+.013*u,side*(y-.011)+spine_y(self.kind,t),z))
            start,end=base(0),base(1)
            length=.105 if sp.trunk in ['tetra','rasbora','torpedo'] else .144
            spread=.055 if not bottom else .104
            if self.kind=='kuhli':length,spread=.050,.026
            drop=.042 if not bottom else .022
            pts=[start,start+Vector((-.42*length,side*.41*spread,-.02*drop)),
                 start+Vector((-.94*length,side*spread,-.67*drop)),
                 start+Vector((-length,side*.95*spread,-1.35*drop)),
                 start+Vector((-.66*length,side*.59*spread,-1.65*drop)),end]
            if self.kind in LAYOUT:
                insertion,border=LAYOUT[self.kind]['pectoral_fin']
                roots=[self.reference_point(p) for p in insertion]
                def base(u):
                    p=roots[0].lerp(roots[1],u)
                    q=self.side_point(p.x,p.z,side)
                    q.y-=side*.004
                    return q
                pts=[base(0)]
                for i,pixel in enumerate(border[1:-1],1):
                    p=self.reference_point(pixel)
                    extension=sin(pi*i/(len(border)-1))**.7
                    flank=self.side_point(p.x,p.z,side)
                    p.y=side*(max(abs(flank.y),abs(base(.5).y))+.032*extension)
                    pts.append(p)
                pts.append(base(1))
            self.fin_panel('pectoral',base,lambda u:curve(pts,u),.0037,(0,side,0),wave=.0037,rows=22)

    def tube(self,points,radius,region='pectoral',slot=1):
        self.slot=slot
        points=[Vector(p) for p in points]
        def at(u,v):
            p=curve(points,u)
            tangent=(curve(points,min(1,u+.012))-curve(points,max(0,u-.012))).normalized()
            guide=Vector((0,0,1)) if abs(tangent.z)<.85 else Vector((0,1,0))
            right=tangent.cross(guide).normalized()
            up=tangent.cross(right).normalized()
            width=radius*(sin(pi*u)**.51)*(1.32-.84*u)
            return p+width*(right*cos(2*pi*v)+up*sin(2*pi*v))
        self.surface(region,12,7,at)

    def sensory_parts(self):
        sp=self.spec; k=self.kind
        if k in ['cory_panda','bronze_cory','bristlenose']:
            self.axial_fin((.14,.24,.029,'spine'),True)
        if k in ['neon','cardinal','rummy','ember','black_neon']:
            self.axial_fin((.12,.22,.023,'drop'),True)
        if k=='black_skirt':
            self.axial_fin((.073,.14,.024,'drop'),True)
        if k=='rainbowfish':
            self.axial_fin((.46,.65,.062,'point'),True)
        if k in ['cory_panda','bronze_cory','kuhli','clown_loach','glass_catfish','bristlenose','odessa_barb']:
            for side in [-1,1]:
                count={'bristlenose':6,'kuhli':3,'bronze_cory':3,'odessa_barb':1}.get(k,2)
                for j in range(count):
                    t=(.77+j*.036 if k=='bristlenose' else .957-.021*j)
                    a=(.62+.04*j if k=='bristlenose' else -.28-.16*j)
                    top,low,w,z=section(sp,t)
                    start=Vector((self.axis(t),spine_y(k,t)+side*(w*sqrt(1-a*a)-.004),
                                  z+(top if a>0 else low)*a))
                    if k=='bristlenose':
                        end=start+Vector((.017+.003*j,side*(.008+.003*j),.050-.004*j))
                    elif k=='glass_catfish':
                        end=start+Vector((.12-j*.03,side*(.06+.019*j),.08-.105*j))
                    elif k=='odessa_barb':
                        end=start+Vector((-.012,side*.013,-.016))
                    else:
                        end=start+Vector((.039-.064*j,side*(.029+.007*j),-.030-.007*j))
                    mid=start.lerp(end,.52)+Vector((.009,0,.012))
                    self.tube([start,mid,end],.0039 if k!='bristlenose' else .0056)
                    if k=='bristlenose' and j%2==0:
                        self.tube([mid,mid.lerp(end,.5)+Vector((-.008,side*.006,0)),end+Vector((-.014,side*.008,-.007))],.0037)
        if k=='glass_catfish':
            s=lambda t: Vector((self.axis(t),0,section(sp,t)[3]+.12*sp.depth))
            self.tube([s(.045),s(.33),s(.62),s(.84)],.005,'pectoral',slot=2)
            for j in range(14):
                t=.17+.036*j; top,lo,w,z=section(sp,t)
                for side in (-1,1):
                    p=s(t)
                    self.tube([p+Vector((0,side*.0011,0)),p+Vector((-.015,side*w*.41,-lo*.33)),
                               p+Vector((-.036,side*w*.20,-lo*.76))],.0023,'pectoral',slot=2)

    def eye(self,side):
        x,z,rx,ry=self.orbit
        if self.kind in ('neon','cardinal','betta','kuhli'):
            rx*=.87
            ry*=.87
        pivot=self.side_point(x,z,side)
        # Sclera sits within the skull. Keep the cornea spherical even where
        # the surrounding brow rolls inward toward the crown of the head.
        dx=self.side_point(x+rx*.10,z,side)-self.side_point(x-rx*.10,z,side)
        dz=self.side_point(x,z+ry*.10,side)-self.side_point(x,z-ry*.10,side)
        normal=dz.cross(dx).normalized()*side
        normal=Vector((max(-.35,min(.48,normal.x)),side*max(.76,abs(normal.y)),max(-.24,min(.50,normal.z)))).normalized()
        right=(Vector((1,0,0))-normal*normal.x).normalized()
        up=right.cross(normal)*side
        pivot-=normal*(min(rx,ry)*.053)
        def orbit(u,v):
            a=2*pi*v; radial=sin(pi*u)
            tangent=right*(rx*radial*cos(a))+up*(ry*radial*sin(a))
            point=pivot+tangent
            shell=self.side_point(point.x,point.z,side)
            inside=max(0,(point-shell).dot(normal))
            point-=normal*inside*radial**3
            return point-normal*(.54*cos(pi*u)+.026)*min(rx,ry)
        self.slot=0
        self.surface('eye',12,24,orbit)

    def make(self,folder):
        self.slot=3 if self.kind=='glass_catfish' else 0
        self.surface('skin',58,36,self.body_point,longitudinal=lambda u:.5*(1-cos(pi*u)))
        self.mouth()
        self.tail()
        self.axial_fin(self.spec.dorsal,True);self.axial_fin(self.spec.anal,False)
        for side in (-1,1):
            self.paired(side);self.paired(side,True);self.eye(side)
        self.sensory_parts()
        name='SM_'+''.join(x.title() for x in self.kind.split('_'))
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices,[],self.faces);mesh.update()
        uv=mesh.uv_layers.new(name='GillAtlas')
        for poly,uvs,idx in zip(mesh.polygons,self.uvs,self.indices):
            poly.use_smooth=True
            poly.material_index=idx
            for loop,coord in zip(poly.loop_indices,uvs):uv.uv[loop].vector=coord
        bm=bmesh.new();bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(mesh);bm.free()
        maps=[]
        for suffix,space in [('color.jpg','sRGB'),('normal.png','Non-Color'),('fin.png','sRGB'),('mr.png','Non-Color')]:
            image=bpy.data.images.load(str(folder/(self.kind+'_'+suffix)))
            image.colorspace_settings.name=space;image.pack();maps.append(image)
        silver=self.kind in ['betta','neon','cardinal','rainbowfish','discus','guppy','pearl_gourami','ram',
                             'bronze_cory','black_skirt','white_cloud','odessa_barb','dwarf_gourami','black_neon']
        mesh.materials.append(material(self.kind+'_Skin',maps,silver=silver))
        mesh.materials.append(material(self.kind+'_RayMembrane',maps,rim=True,silver=silver,membrane=True))
        if self.kind=='glass_catfish':
            mesh.materials.append(material('GlassCatfish_AxialBone',None))
            mesh.materials.append(material('GlassCatfish_TranslucentTissue',maps,alpha=.30))
        bucket=bpy.data.collections.new('ASSET_'+name[3:]);bpy.context.scene.collection.children.link(bucket)
        obj=bpy.data.objects.new(name,mesh);bucket.objects.link(obj)
        bpy.context.view_layer.update()
        # A common exact span makes the renderer's species-scale and tail motion predictable.
        xmin=min(p.co.x for p in mesh.vertices);xmax=max(p.co.x for p in mesh.vertices)
        mid=(xmin+xmax)*.5; scale=1/(xmax-xmin)
        for p in mesh.vertices:
            p.co.x-=mid;p.co*=scale
        mesh.update();bpy.context.view_layer.update()
        return obj

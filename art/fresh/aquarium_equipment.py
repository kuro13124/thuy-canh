"""Open aquarium glass shells, freshwater filtration hardware and porous filter media."""
import math
import random
from math import sin, cos, pi
from prop_geometry import V, Mesh, empty, mat


def shell(mesh, path, low, high, thickness, material):
    """Closed curved wall strip, including exposed end caps and polished upper edge."""
    half=thickness/2
    pts=[V((a,b,0)) for a,b in path]
    edges=[]
    for i,p in enumerate(pts):
        t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        normal=V((-t.y,t.x,0))*half
        edges.append([p+normal+V((0,0,low)),p-normal+V((0,0,low)),
                      p-normal+V((0,0,high)),p+normal+V((0,0,high))])
    mesh.rings([list(reversed(row)) for row in edges],material,False)


def tank(kind):
    mesh=Mesh()
    w,h,d={"tank":(.38,.38,.38),"tank_long":(.76,.32,.31),"tank_bow":(.83,.48,.40)}[kind]
    th=.006
    # Alpha-blended dielectric glass remains cheap and readable through both walls on mobile.
    glass=mat("Polished low iron glass",(.49,.82,.78),.09,.02,.115)
    edge=mat("Glass cross section",(.083,.32,.29),.16,.12,.74)
    seal=mat("Clear silicone seam",(.15,.31,.29),.29,0,.56)
    clearbase=mat("Bottom glass",(.28,.53,.52),.19,.05,.30)
    trim=mat("Anodised aquarium trim",(.026,.045,.048),.33,.42)
    rail=mat("Satin rim highlight",(.082,.115,.110),.28,.54)
    a,b=(w-th)/2,(d-th)/2
    bow=.09 if kind=="tank_bow" else 0
    steps=30 if bow else 1
    front=[(-a+2*a*i/steps,-b-bow*(1-(-1+2*i/steps)**2)) for i in range(steps+1)]
    dark_rim=kind=="tank_bow"
    plan=[V((x,y,0)) for x,y in front+[(a,b),(-a,b)]]
    inward=[]
    for i,p in enumerate(plan):
        prev=(p-plan[i-1]).normalized()
        nex=(plan[(i+1)%len(plan)]-p).normalized()
        normal1=V((-prev.y,prev.x,0))
        normal2=V((-nex.y,nex.x,0))
        bisector=(normal1+normal2).normalized()
        inward.append(bisector/bisector.dot(normal1))
    # One continuous mitred extrusion carries the material changes and moulded edge profiles.
    # Shared seams eliminate coincident faces at glass corners and stepped trim boundaries.
    half=th/2
    if dark_rim:
        levels=[(0,half+.0025,trim),(.014,half+.0025,rail),(.016,half+.0025,trim),
                (.018,half+.0025,trim),(.018,half,glass),(h-.018,half,trim),
                (h-.018,half+.0025,trim),(h-.016,half+.0025,rail),
                (h-.014,half+.0025,trim),(h+.001,half+.0025,trim)]
    elif kind=="tank_long":
        levels=[(0,half+.001,trim),(.007,half+.001,trim),(.007,half,glass),
                (h-.0012,half,edge),(h,half,edge)]
    else:
        levels=[(0,half,edge),(th,half,glass),(h-.0012,half,edge),(h,half,edge)]
    # Cross section around the hollow wall, with material belonging to the next segment.
    profile=[(-radius,z,m) for z,radius,m in levels]
    profile+=[(levels[-1][1],levels[-1][0],levels[-2][2])]
    for idx in range(len(levels)-2,-1,-1):
        z,radius,_=levels[idx]
        profile.append((radius,z,levels[max(0,idx-1)][2]))
    ringids=[[mesh.pt(p+n*r+V((0,0,z))) for p,n in zip(plan,inward)] for r,z,_ in profile]
    for j,(_,_,m) in enumerate(profile):
        k=(j+1)%len(profile)
        for i in range(len(plan)):
            v=(i+1)%len(plan)
            mesh.face([ringids[j][i],ringids[j][v],ringids[k][v],ringids[k][i]],m)
    inset=half+.0001
    rings=[[p+n*inset+V((0,0,z)) for p,n in zip(plan,inward)] for z in (.001,th)]
    mesh.rings(rings,clearbase,False)
    for x in (-a,a):
        for y in (-b,b):
            mesh.tube([(x,y,th),(x,y,h-.001)],.00175,seal,8)
    if dark_rim:
        for x in (-w*.25,w*.25):
            frontY=-b-bow*(1-(x/a)**2)
            mesh.box((x,(frontY+b)/2,h-.006),(.016,b-frontY,.012),trim,.002)
    o=mesh.object(kind)
    return [o,empty("InteriorMin",(-w/2+th,d/2-th,th)),
            empty("InteriorMax",(w/2-th,-d/2+th,h-th))]


def minerals(tex):
    mesh=Mesh()
    rng=random.Random(82374)
    stone=mat("Porous mineral aggregate",(.45,.42,.33),.87,
              image=tex/"matrix.png",normal=tex/"matrix-relief.png")
    # Coarse angular lobes deform each stone independently. Embedded texture adds fine pits.
    for level,rows,cols in [(0,4,5),(1,3,4),(2,2,2)]:
        for j in range(rows):
            for i in range(cols):
                x=(i-(cols-1)*.5)*.0115+rng.uniform(-.002,.002)
                y=(j-(rows-1)*.5)*.0108+rng.uniform(-.0013,.0013)
                rx,ry,rz=[rng.uniform(.0055,.0085) for _ in range(3)]
                z=rz+.0078*level
                waves=[(V((rng.uniform(-1,1),rng.uniform(-1,1),rng.uniform(-1,1))).normalized(),
                         rng.uniform(2,5),rng.uniform(0,6)) for _ in range(4)]
                pits=[(V((rng.uniform(-1,1),rng.uniform(-1,1),rng.uniform(-1,1))).normalized(),
                       rng.uniform(.033,.064)) for _ in range(10)]
                def warp(v):
                    wobble=sum(.052*sin(v.dot(axis)*f+p) for axis,f,p in waves)
                    chips=sum(.12*math.exp(-(1-v.dot(q))/r) for q,r in pits)
                    return 1+wobble-chips
                mesh.ball((x,y,z),(rx,ry,rz),stone,18,11,warp)
    # Bottom alignment is exact regardless of the random lobes.
    zmin=min(p[2] for p in mesh.v)
    mesh.v=[(x,y,z-zmin) for x,y,z in mesh.v]
    return [mesh.object("matrix")]


def gear_mats():
    return {k:mat(n,c,r,m,a) for k,n,c,r,m,a in [
        ("abs","Graphite injection-moulded ABS",(.032,.050,.054),.37,.12,1),
        ("dark","EPDM gaskets and sponge",(.011,.018,.017),.78,0,1),
        ("ridge","Polished moulded edges",(.10,.14,.14),.34,.23,1),
        ("green","Translucent olive hose",(.078,.21,.12),.29,.12,.84),
        ("glass","Smoked inspection panel",(.31,.51,.48),.18,.04,.22),
        ("steel","Brushed stainless steel",(.43,.49,.48),.28,.8,1),
        ("accent","Terracotta lever",(.39,.112,.044),.37,.20,1),
        ("basket","Removable pale polymer basket",(.35,.39,.33),.51,.09,1),
        ("blue","Coarse blue filter foam",(.038,.113,.158),.93,0,1),
        ("rubber","Flexible suction rubber",(.029,.032,.031),.60,0,1)
    ]}


def basket(mesh, center, size, m, mid_rail=.68):
    x,y,z=center
    w,d,h=size
    # A true unobstructed cavity with a floor, perimeter rim, and open latticed walls.
    t=max(.0008,min(w,d)*.027)
    mesh.box((x,y,z+t/2),(w,d,t),m["basket"],t*.25)
    for zz in (z+t*1.5,z+h*mid_rail,z+h):
        sections=[]
        for width_offset,height_offset in [(t*.62,-t*.65),(t*.62,t*.65),
                                           (-t*.62,t*.65),(-t*.62,-t*.65)]:
            sections.append([mesh.pt((x+sx*(w*.5+width_offset),y+sy*(d*.5+width_offset),
                                      zz+height_offset)) for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)]])
        for row in range(4):
            nxt=(row+1)%4
            for j in range(4):
                k=(j+1)%4
                mesh.face([sections[row][j],sections[row][k],sections[nxt][k],sections[nxt][j]],m["basket"])
    for side in (-1,1):
        for j in range(10):
            xx=x+w*(j/9-.5)
            mesh.box((xx,y+side*d/2,z+h/2),(t*.72,t,h),m["basket"])
        for j in range(1,6):
            yy=y+d*(j/6-.5)
            mesh.box((x+side*w/2,yy,z+h/2),(t,t*.72,h),m["basket"])
    return empty("MediaSocket",(x,y,z+t),{"mediaWidth":w-3*t,"mediaHeight":h-2*t,"mediaDepth":d-3*t})


def basket_guides(mesh,center,w,d,z_base,z_basket,m):
    # Two fixed runners support the removable basket on the filtration bay floor.
    x,y=center
    for s in (-1,1):
        mesh.box((x+s*w*.36,y,(z_base+z_basket)/2),
                 (.004,d*.88,z_basket-z_base+.0007),m["dark"],.0008)


def housing(mesh,x,y,z,w,d,h,m,r=.003,clear_front=True):
    t=max(.0014,min(w,d)*.04)
    mesh.box((x,y,z+t/2),(w,d,t),m["abs"],r)
    mesh.box((x,y+d/2-t/2,z+h/2),(w,t,h),m["abs"],r)
    for s in (-1,1):
        mesh.box((x+s*(w-t)/2,y,z+h/2),(t,d,h),m["abs"],r)
    if clear_front:
        mesh.box((x,y-d/2,z+h*.5),(w-2*t,t*.52,h-.5*t),m["glass"],r)
    # Front gasket and beveled service-panel rails surround the clear inspection area.
    for s in (-1,1):
        mesh.box((x+s*(w-t)/2,y-d/2,z+h/2),(t*1.15,t*1.3,h),m["ridge"],r)
    mesh.box((x,y-d/2,z+h-t/2),(w,t*1.5,t),m["ridge"],r)


def hose(mesh,pts,r,m):
    # A rounded quadratic transition replaces every abrupt right-angle elbow.
    pp=[V(a) for a in pts]
    path=[pp[0]]
    for a,b,c in zip(pp,pp[1:],pp[2:]):
        d=min((a-b).length,(b-c).length,r*3.1)*.42
        aa=b+(a-b).normalized()*d
        cc=b+(c-b).normalized()*d
        for i in range(6):
            f=i/5
            path.append(aa*(1-f)**2+2*b*(1-f)*f+cc*f*f)
    path.append(pp[-1])
    mesh.tube(path,r,m,16)


def collar(mesh,p,axis,r,l,m):
    p=V(p)
    a=V(axis).normalized()
    mesh.tube([p-a*l*.5,p+a*l*.5],r,m,20)


def intake(mesh,p,r,h,m):
    x,y,z=p
    for j in range(13):
        a=j*2*pi/13
        px=x+r*cos(a)
        py=y+r*sin(a)
        mesh.tube([(px,py,z),(px,py,z+h)],r*.094,m["abs"],5)
    for z1 in (z,z+h*.46,z+h):
        collar(mesh,(x,y,z1),(0,0,1),r*1.07,r*.23,m["ridge"])


def impeller(mesh,p,r,m):
    center=V(p)
    mesh.ball(center,(r*.24,r*.24,r*.22),m["ridge"],12,6)
    for i in range(6):
        a=i*2*pi/6
        pts=[center+V((r*t*cos(a+.52*t),r*t*sin(a+.52*t),r*.03*t)) for t in (.1,.5,.9)]
        mesh.tube(pts,[r*.14,r*.15,r*.11],m["blue"],6)
    collar(mesh,center,(0,0,1),r*.15,r*.64,m["steel"])


def screw(mesh,p,m):
    x,y,z=p
    collar(mesh,p,(0,-1,0),.002,.0014,m["steel"])
    mesh.box((x,y-.0008,z),(.0025,.0002,.0005),m["dark"])


def line_slots(mesh,c,w,h,num,m):
    x,y,z=c
    for j in range(num):
        mesh.box((x,y,z+h*(j/max(1,num-1)-.5)),(w,.0015,h/(num*2.8)),m,.0004)


def build_filter(kind):
    mesh=Mesh()
    m=gear_mats()
    if kind=="internal":
        housing(mesh,0,0,.002,.058,.046,.085,m)
        sock=basket(mesh,(0,-.001,.006),(.049,.036,.068),m,mid_rail=.52)
        basket_guides(mesh,(0,-.001),.049,.036,.003,.006,m)
        mesh.box((0,0,.099),(.063,.049,.031),m["abs"],.006)
        mesh.box((0,0,.116),(.058,.046,.006),m["ridge"],.002)
        x,y,z=.018,-.007,.112
        hose(mesh,[(x,y,z),(x,y,.133),(x,-.032,.133)],.006,m["abs"])
        collar(mesh,(x,-.032,.133),(0,-1,0),.007,.004,m["ridge"])
        collar(mesh,(x,-.0342,.133),(0,-1,0),.005,.0004,m["dark"])
        line_slots(mesh,(0,-.026,.101),.033,.012,5,m["ridge"])
        for x in (-.018,.018):
            for z in (.020,.081):
                mesh.ball((x,.027,z),(.012,.006,.012),m["rubber"],14,7)
        impeller(mesh,(-.016,-.001,.118),.009,m)
    elif kind=="hangon":
        housing(mesh,0,.008,.023,.140,.068,.107,m,.004)
        sock=basket(mesh,(-.018,.008,.028),(.084,.050,.069),m)
        basket_guides(mesh,(-.018,.008),.084,.050,.025,.028,m)
        mesh.box((0,.012,.133),(.146,.069,.009),m["abs"],.004)
        mesh.box((-.015,.007,.139),(.070,.042,.004),m["ridge"],.001)
        mesh.box((.046,.008,.079),(.027,.043,.089),m["dark"],.003)
        for j in range(9):
            mesh.box((.046,-.0138,.046+j*.007),(.025,.002,.002),m["ridge"])
        # Waterfall weir bends forward and down over the aquarium rim.
        for h,y1,y2 in [(.111,-.024,-.043),(.107,-.042,-.060),(.102,-.059,-.072)]:
            mesh.box((-.019,(y1+y2)/2,h),(.087,abs(y2-y1)+.003,.005),m["ridge"],.0018)
        hose(mesh,[(.047,.008,.104),(.047,.008,.147),(.047,-.064,.147),(.047,-.064,.040)],.0065,m["green"])
        for zz in (.046,.083,.118):
            collar(mesh,(.047,-.064,zz),(0,0,1),.0077,.003,m["abs"])
        intake(mesh,(.047,-.064,0.002),.009,.037,m)
        impeller(mesh,(.045,-.004,.137),.011,m)
    elif kind=="canister":
        h=.225
        # Curved three-quarter housing with smoked forward inspection sector.
        rz=.078
        z0=.013
        def arc(a,b,num):
            return [(rz*cos(a+(b-a)*j/num),rz*sin(a+(b-a)*j/num)) for j in range(num+1)]
        shell(mesh,arc(-.78,pi+.78,34),z0,h,.004,m["abs"])
        shell(mesh,arc(pi+.78,2*pi-.78,18),z0,h,.003,m["glass"])
        for z,l,radius,finish in [(.009,.015,.0812,"abs"),(.025,.009,.0825,"ridge"),
                                 (.208,.010,.0825,"ridge"),(.222,.019,.0812,"abs"),(.246,.033,.076,"abs")]:
            collar(mesh,(0,0,z),(0,0,1),radius,l,m[finish])
        sock=basket(mesh,(0,-.009,.031),(.094,.084,.126),m)
        basket_guides(mesh,(0,-.009),.094,.084,.026,.031,m)
        for i in range(14):
            a=i*2*pi/14
            if sin(a)<-.65:
                continue
            x,y=.077*cos(a),.077*sin(a)
            mesh.tube([(x,y,.035),(x,y,.201)],.00175,m["ridge"],6)
        for x in (-.071,.071):
            mesh.box((x,0,.211),(.018,.030,.051),m["abs"],.004)
            mesh.box((x*1.04,-.003,.21),(.013,.036,.029),m["accent"],.004)
        for x,sign in [(-.026,-1),(.026,1)]:
            hose(mesh,[(x,0,.259),(x,0,.283),(x+sign*.020,.016,.305)],.009,m["green"])
            for zz in (.263,.274):
                collar(mesh,(x,0,zz),(0,0,1),.012,.006,m["ridge"])
        impeller(mesh,(0,-.033,.261),.012,m)
    elif kind=="overhead":
        housing(mesh,0,0,.051,.290,.086,.062,m,.004)
        sock=basket(mesh,(-.035,0,.056),(.125,.063,.046),m)
        basket_guides(mesh,(-.035,0),.125,.063,.052,.056,m)
        mesh.box((0,.022,.116),(.298,.051,.008),m["abs"],.003)
        for x in (-.11,.11):
            mesh.box((x,0,.048),(.023,.110,.009),m["rubber"],.002)
        # Removable perforated spray bar and its evenly spaced outlets.
        hose(mesh,[(-.128,-.013,.119),(.116,-.013,.119),(.116,-.013,.077)],.0045,m["green"])
        for x in (-.105,.086):
            mesh.box((x,.001,.118),(.008,.029,.005),m["abs"],.001)
        for j in range(17):
            x=-.120+j*.013
            collar(mesh,(x,-.0167,.117),(0,-.7,-.7),.0013,.0018,m["dark"])
        hose(mesh,[(.106,.012,.072),(.127,.012,.072),(.127,.012,.015)],.0075,m["abs"])
        intake(mesh,(.127,.012,.001),.0077,.019,m)
        impeller(mesh,(.101,-.003,.058),.012,m)
        mesh.box((.082,.008,.058),(.051,.063,.006),m["dark"],.001)
        for j in range(9):
            mesh.box((.062+j*.005,.008,.083),(.002,.058,.049),m["blue"],.0008)
    else:
        w,d,h=.265,.132,.136
        mesh.box((0,0,.003),(w,d,.006),m["ridge"],.001)
        for side in (-1,1):
            mesh.box((0,side*d/2,h/2),(w,.0028,h),m["glass"])
            mesh.box((side*w/2,0,h/2),(.0028,d,h),m["glass"])
            for zz in (.006,h):
                mesh.box((0,side*d/2,zz),(w,.004,.004),m["ridge"])
                mesh.box((side*w/2,0,zz),(.004,d,.004),m["ridge"])
        for xx,zz in [(-.063,.060),(-.048,.078),(.049,.06),(.062,.079)]:
            mesh.box((xx,0,zz),(.0028,d-.004,.103),m["glass"])
        sock=basket(mesh,(.000,-.002,.014),(.084,.104,.081),m)
        basket_guides(mesh,(0,-.002),.084,.104,.005,.014,m)
        mesh.box((-.092,0,.011),(.063,.098,.009),m["dark"],.001)
        for j in range(10):
            mesh.box((-.118+j*.0058,0,.057),(.0045,.096,.085),m["blue"],.0013)
        mesh.box((.098,.001,.027),(.046,.056,.046),m["abs"],.006)
        hose(mesh,[(.098,.002,.040),(.098,.002,.149),(.121,.012,.165)],.0065,m["green"])
        hose(mesh,[(-.105,.005,.084),(-.105,.005,.152),(-.128,.014,.166)],.0075,m["abs"])
        impeller(mesh,(.097,-.013,.052),.012,m)
    return [mesh.object(kind),sock]

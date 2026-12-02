"""Ten submerged freshwater plant habits, with authored leaf blades and rhizomes."""
import math
import random
from math import sin, cos, pi
from prop_geometry import Mesh, V, mat


def direction(a):
    return V((cos(a),sin(a),0))


UP=V((0,0,1))


def blade(mesh, base, a, length, width, rise, crown, m, rng, kind):
    forward=direction(a)
    side=direction(a+pi/2)
    shape={
        "anubias":(.69,.72,.043), "java_fern":(.90,.91,.052),
        "amazon_sword":(.85,1.,.023), "cryptocoryne":(.81,.95,.09),
        "vallisneria":(.28,1.1,.025), "buce":(.64,.86,.104),
        "rotala":(.78,1.04,.01),"ludwigia":(.69,.76,.018),
        "bacopa":(.44,1.48,.018),"java_moss":(.85,.81,.02),
    }
    power,bias,ruffle=shape[kind]
    phases=[rng.uniform(0,2*pi) for _ in range(3)]
    bends=rng.uniform(-.16,.16)
    twist=rng.uniform(-.75,.75)
    if kind=="vallisneria":
        twist=rng.uniform(-2.4,2.4)
        bends=rng.uniform(-.37,.37)
    n=3 if kind=="java_moss" else 13 if length>=.035 else 7
    svals=[-1,-.52,0,.52,1] if n>=10 else [-1,0,1]
    ids=[]
    uv=[]
    for j in range(n+1):
        t=j/n
        center=base+length*(forward*(t*(1-rise*rise)**.5)+UP*(rise*t+crown*sin(t*pi))+side*bends*t*t)
        w=(sin(pi*t**bias)**power)*width/2
        row=[]
        tex=[]
        for s in ([0] if j==0 or j==n else svals):
            wav=sin(6.4*pi*t+phases[0]+(.8 if s>0 else 0))
            # Cross section is cambered about the midrib, with a rolling leaf edge.
            lean=.25*sin(phases[2])+twist*(.12+.88*t)
            cross=side*cos(lean)+UP*sin(lean)
            normal=(UP*cos(lean)-side*sin(lean)-forward*rise*.6).normalized()
            p=center+cross*s*w*(1+ruffle*wav)+normal*w*(.16*(1-abs(s))-.18*s*s+ruffle*1.8*wav*abs(s))
            row.append(mesh.pt(p))
            tex.append(((s+1)*.5,t))
        ids.append(row)
        uv.append(tex)
    for j in range(n):
        r,q=ids[j],ids[j+1]
        for k in range(len(svals)-1):
            if j==0:
                cell=[(j,0),(j+1,k+1),(j+1,k)]
            elif j+1==n:
                cell=[(j,k),(j,k+1),(j+1,0)]
            else:
                cell=[(j,k),(j,k+1),(j+1,k+1),(j+1,k)]
            cell.reverse()
            mesh.face([ids[h][k] for h,k in cell],m,True,[uv[h][k] for h,k in cell])


def root(mesh, foot, a, radius, m, rng):
    end=foot+direction(a)*radius
    end.z=.0010+rng.uniform(0,.001)
    mid=foot.lerp(end,.52)+direction(a+.8)*radius*.19
    mid.z=max(.0018,foot.z*.27)
    mesh.tube([foot,mid,end],[.00115,.00063,.00029],m,5)


def broad(mesh, kind, leaf, stem, roots, rng):
    # count, stem up, blade length, full width, blade incline, root radius
    count,stalk,L,W,incline,R={
        "anubias":(14,.038,.080,.041,.38,.040),
        "java_fern":(21,.018,.139,.022,.68,.037),
        "amazon_sword":(22,.052,.163,.040,.66,.026),
        "vallisneria":(30,.006,.238,.013,.85,.038),
        "cryptocoryne":(20,.043,.106,.032,.43,.026),
        "buce":(21,.017,.048,.020,.38,.033)
    }[kind]
    creeping=kind in ("anubias","java_fern","buce")
    if creeping:
        w={"anubias":.093,"java_fern":.072,"buce":.074}[kind]
        rh=[V((w*(i/8-.5),.004*sin(i*.8),.012+.003*cos(i))) for i in range(9)]
        mesh.tube(rh,[.003,.004,.005,.0045,.006,.005,.0048,.0032,.002],stem,10)
    for i in range(count):
        a=i*2.399963+rng.uniform(-.32,.32)
        if creeping:
            p=rh[i%len(rh)].copy()
        else:
            p=direction(a)*rng.uniform(.002,.013)
            p.z=.008
            if kind=="vallisneria":
                p+=direction((i%3)*2.08)*.022
        natural=rng.uniform(.74,1.17)
        height=stalk*natural*rng.uniform(.52,1.18)
        out=stalk*rng.uniform(.3,.98)
        s=p+UP*height+direction(a)*out
        bend=p.lerp(s,.54)+UP*height*.11
        rad=max(.0009,W*.06)
        mesh.tube([p,bend,s],[rad,rad*.70,rad*.51],stem,7)
        rise=max(.09,min(.97,incline+rng.uniform(-.18,.16)))
        blade(mesh,s,a,L*natural,W*rng.uniform(.80,1.21),rise,rng.uniform(.09,.22),leaf,rng,kind)
        if i%2==0:
            root(mesh,p,a+.4,R*rng.uniform(.50,1),roots,rng)


def stems(mesh,kind,leaf,stem,roots,rng):
    n,h,levels,L,W={"rotala":(10,.166,11,.027,.0048),
                    "ludwigia":(7,.155,8,.040,.020),
                    "bacopa":(8,.130,9,.022,.013)}[kind]
    for i in range(n):
        a=i*2.399+rng.uniform(-.36,.36)
        foot=direction(a)*rng.uniform(.004,.030)
        foot.z=.003
        H=h*rng.uniform(.6,1.24)
        dx=direction(a)*rng.uniform(.016,.046)
        def at(t):
            return foot+UP*(H*t)+dx*(t*t)+direction(a+1.5)*(.008*(sin(t*4+i)-sin(i)))
        path=[at(j/levels) for j in range(levels+1)]
        mesh.tube(path,[.0019-.00115*j/levels for j in range(levels+1)],stem,8)
        root(mesh,foot,a,.016,roots,rng)
        for j in range(1,levels+1):
            t=j/levels
            spread=rng.uniform(.80,1.16)*(1-.5*t**5)
            # Rotala, Ludwigia and Bacopa carry opposing decussate pairs.
            ang=a+j*pi/2+.36*sin(j*.4+i)
            for off in (0,pi):
                blade(mesh,at(t),ang+off,L*spread,W*spread*rng.uniform(.88,1.12),
                      min(.91,.09+.43*t+rng.uniform(-.09,.17)),.065,leaf,rng,kind)


def moss(mesh, leaf, stem, roots, rng):
    for i in range(29):
        a=i*2.399+rng.uniform(-.43,.43)
        r=.043*(i/29)**.5
        start=direction(a)*r+UP*rng.uniform(.002,.008)
        length=rng.uniform(.019,.050)
        b=a+rng.uniform(-.8,.8)
        main=[start+direction(b)*length*(j/5)+UP*(.004+.017*sin(j/5*2.4)+.012*(j/5)) for j in range(6)]
        mesh.tube(main,[.0009,.0008,.00065,.00062,.00052,.00032],stem,5)
        for j in range(1,6):
            for sign in (-1,1):
                c=b+sign*rng.uniform(.56,1.18)
                size=length*(.37-.14*j/5)*rng.uniform(.72,1.25)
                end=main[j]+direction(c)*size+UP*size*rng.uniform(.1,.8)
                mesh.tube([main[j],end],[.00055,.00027],stem,4)
                for k in range(2):
                    p=main[j].lerp(end,(k+1)/2)
                    for q in (-1,1):
                        blade(mesh,p,c+q*.63,rng.uniform(.0033,.0058),.0018,.48,.045,leaf,rng,"java_moss")


def build(kind, tex):
    rng=random.Random(371+sum(ord(a) for a in kind))
    mesh=Mesh()
    m=mat("Leaf | "+kind,(.15,.33,.10),.37 if kind in ("buce","anubias","bacopa") else .48,
          image=tex/(kind+".png"),normal=tex/(kind+"-relief.png"))
    m.node_tree.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value=.29
    stem_color=(.21,.078,.035) if kind in ("ludwigia","rotala") else (.071,.112,.035) if kind in ("buce","cryptocoryne","java_moss") else (.125,.204,.053)
    stem=mat("Petiole and axes",stem_color,.48)
    roots=mat("Anchoring roots",(.13,.09,.043),.74)
    if kind in ("rotala","ludwigia","bacopa"):
        stems(mesh,kind,m,stem,roots,rng)
    elif kind=="java_moss":
        moss(mesh,m,stem,roots,rng)
    else:
        broad(mesh,kind,m,stem,roots,rng)
    return [mesh.object(kind)]

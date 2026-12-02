"""Paint original, mirrored flank patterns and ray membranes into a 1K UV atlas."""
from pathlib import Path
import sys
import zlib
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fish_atlas import REGIONS, SIZE, smooth, mask, mix
from species import FISH, section

PI=np.pi
BLADE_RECT=(550,866,1000,1004)


def fields(x,z,seed):
    """A repeatable field of pigment clusters on the fish surface."""
    rng=np.random.default_rng(seed)
    out=np.zeros_like(x)
    for freq,amp in [(3.7,.43),(6.6,.24),(10.7,.16),(17.7,.11),(33.1,.06)]:
        a,b=rng.uniform(-1,1,2)
        out+=amp*np.sin((a*x+b*z)*freq*2*PI+rng.uniform(0,2*PI))*np.cos((b*x-a*z)*freq*PI+rng.uniform(0,2*PI))
    return out


def ell(x,y,cx,cy,rx,ry):
    return np.sqrt(((x-cx)/rx)**2+((y-cy)/ry)**2)


def stipple(u,y,warp,rx,ry,cut=.28):
    row=y*ry+warp*.47
    col=u*rx+.5*(np.floor(row)%2)+warp*.72
    r=np.sqrt((((col+.5)%1-.5)*1.12)**2+(((row+.5)%1-.5))**2)
    return mask(r,cut+.045*warp,.036)


def markings(kind,col,u,y,sn,warp,c):
    def paint(tint,alpha):
        nonlocal col
        col=mix(col,tint,np.clip(alpha,0,1))
    def bar(center,width,lean=0,strength=1,color='343536',soft=.015):
        dist=abs(u-center-lean*y-.012*warp)
        paint(color,strength*mask(dist,width,soft))
    def strip(line,width,color,strength=1,soft=.015,extent=1):
        paint(color,strength*mask(abs(y-line),width,soft)*extent)
    def spot(x0,y0,rx,ry,color,strength=1):
        paint(color,strength*mask(ell(u,y,x0,y0,rx,ry)+.075*warp,1,.11))
    flank=smooth((.82-u)/.12)*smooth((u-.03)/.10)
    if kind=='goldfish':
        # Sarasa fantail. Irregular pearly white body and flame-red scale islands.
        islands=.40*np.sin(18*u+2.2*y)+.46*np.cos(13*u-3.0*y)+warp*.37
        white=smooth((islands-.16)/.40)
        paint('f4e8d0',white*.90)
        paint('e5561a',.66*smooth((.08-islands)/.45))
        paint('ffc25d',.38*smooth((.15-abs(y+.36))/.20)*flank)
        paint('fb9a2c',.37*smooth((u-.89)/.09))
    elif kind=='swordtail':
        strip(.11+.06*np.sin(3*u),.081,'c94424',.63,extent=flank)
        strip(.26+.04*np.sin(3*u),.024,'e9ac65',.57,extent=flank)
        paint('fb6740',.62*smooth((u-.28)/.38)*smooth((.87-u)/.18))
    elif kind=='datnoid':
        for x,w,s in [(.063,.028,.004),(.245,.073,-.027),(.508,.070,-.056),(.765,.054,-.070)]:
            bar(x,w*(1+.14*sn),s,.97,'302c25',.009)
        paint('7e6e3d',.22*smooth((u-.88)/.11))
    elif kind=='guppy':
        paint('238987',.78*flank)
        for x,y0,rx,ry,tint in [(.15,.18,.083,.60,'f6933d'),(.30,-.31,.10,.49,'ed8a41'),(.48,.34,.12,.43,'e5ae60'),(.58,-.14,.10,.45,'527fba')]:
            spot(x,y0,rx,ry,tint)
        paint('263c4a',.87*stipple(u,y,warp,15,3.2,.20)*flank)
        spot(.36,.19,.057,.34,'344453')
    elif kind=='platy':
        paint('d34f24',.59*smooth((.72-u)/.46))
        paint('303332',.91*smooth((.18-u+.02*warp)/.14))
    elif kind=='molly':
        paint('292f32',.43+.28*smooth((warp+.1)/.5))
        paint('64716e',.21*stipple(u,y,warp,24,4.4,.16))
    elif kind=='betta':
        paint('226f8d',.75*flank)
        paint('234b64',.56*smooth((u-.75)/.17))
        paint('c9433d',.80*smooth((-y-.22+warp*.27)/.59))
        islands=stipple(u,y,warp,31,5.2,.31)
        paint('77c6c4',.63*islands*flank)
        paint('3d99c1',.52*mask(abs(y-.4-.25*warp),.36,.19)*flank)
    elif kind=='angelfish':
        for x,w,s in [(.11,.046,.007),(.38,.052,.022),(.62,.054,.036),(.84,.046,.037)]:
            bar(x,w,s,.91,'40464a',.015)
        paint('ddc49c',.4*smooth(sn-.1)*smooth((u-.58)/.37))
    elif kind=='discus':
        wave=np.sin(PI*(9*y+3.1*np.sin(PI*(4.5*u+.62*y))+1.6*warp))
        paint('b26941',.85)
        paint('61c1b4',.94*mask(abs(wave),.62,.09))
        for x in [.17,.31,.45,.59,.73,.84]:bar(x,.017,.017,.27,'365a54',.022)
        paint('d5995c',.53*smooth((u-.79)/.13))
    elif kind in ['neon','cardinal']:
        bottom=smooth((.12-y)/.13)*smooth((y+.92)/.24)
        limit=.58 if kind=='neon' else .84
        paint('d4403d',.98*bottom*smooth((limit-u)/.075))
        line=.14+.055*np.cos(5*u)+.095*u
        extent=smooth((u-.025)/.06)*smooth((.885-u)/.055)
        strip(line+.027,.126,'22546e',.85,extent=extent)
        strip(line,.084,'42ccdd',1,extent=extent)
        strip(line+.032,.031,'96e9e1',.91,.013,extent)
    elif kind=='ember':
        paint('e97b32',.65*flank)
        strip(.08,.063,'bd703c',.36,extent=flank)
        paint('f5a951',.32*stipple(u,y,warp,27,6,.26)*flank)
    elif kind=='rummy':
        paint('c23f39',.96*smooth((u-.70+.052*warp)/.086))
        strip(.06,.049,'83918a',.63,extent=flank)
    elif kind=='harlequin':
        # The posterior wedge broadens sharply toward the anterior vertical edge.
        breadth=.085+.76*smooth((u-.04)/.50)
        wedge=mask(abs(y+.08),breadth,.035)*smooth((.61-u-.035*y)/.028)*smooth((u-.035)/.05)
        paint('34303d',.94*wedge)
        paint('d58c68',.34*smooth((u-.65)/.25))
    elif kind=='zebra':
        extent=smooth((.78-u)/.11)
        for stripe in [-.63,-.28,.08,.43,.73]:
            strip(stripe*(.39+.67*np.sin(PI*u))+.12*u+.028*np.sin(7*u),.068,'47577a',.98,.018,extent)
    elif kind=='tiger_barb':
        for a,b,d in [(.09,.044,.013),(.37,.063,-.009),(.63,.069,.038),(.838,.037,.022)]:
            bar(a,b,d,.94,'333c38')
        paint('c0613e',.86*smooth((u-.89)/.085))
    elif kind=='cherry_barb':
        strip(.02+.09*np.cos(5*u),.095,'733e39',.92,.034,smooth((.89-u)/.04))
        strip(.18+.09*np.cos(5*u),.040,'e4bd8b',.66,extent=flank)
        paint('ba5946',.36*smooth((.25-y)/.62))
    elif kind=='roseline':
        line=.06+.08*u-.028*np.sin(4*u)
        strip(line,.130,'353f42',.97,extent=smooth((.985-u)/.056))
        strip(line+.19,.11,'e44d47',.97,extent=smooth((u-.39)/.10)*smooth((.985-u)/.026))
        strip(line+.21,.045,'dfc783',.67,extent=smooth((.47-u)/.10))
    elif kind=='rainbowfish':
        # In Boeseman's rainbowfish the front half is blue, the back half amber.
        paint('edaa47',.94*smooth((.58-u+.012*warp)/.19))
        paint('668bb8',.82*smooth((u-.44)/.20)*smooth((.91-u)/.15))
        for x in [.44,.52,.60,.68]:bar(x,.013,.003,.30,'4d6979',.018)
        for height in [-.38,-.06,.25,.52]:strip(height,.02,'e0cab4',.36,extent=flank)
    elif kind=='pearl_gourami':
        paint('dacdaf',.95*stipple(u,y,warp,23,5.1,.23)*smooth((.93-u)/.13))
        strip(.025+.095*np.cos(3*u),.072,'47443c',.92,extent=smooth((.88-u)/.10))
        paint('c77c53',.65*smooth((-y-.35)/.44)*smooth((u-.47)/.26))
    elif kind=='honey_gourami':
        paint('ebb342',.72*flank)
        paint('434c50',.85*smooth((-y+.03+.60*(u-.63))/.55)*smooth((u-.47)/.24))
        strip(.17,.04,'aa7c44',.33,extent=flank)
    elif kind=='ram':
        paint('e8bd5e',.80*smooth((u-.48)/.32))
        paint('c77876',.78*mask(ell(u,y,.51,-.45,.18,.45),1,.18))
        spot(.44,.20,.09,.45,'343e3e')
        bar(.81,.033,-.028,.92,'354447')
        paint('69cdd0',.91*stipple(u,y,warp,18,4.0,.23)*flank)
    elif kind=='kribensis':
        strip(.14+.09*u,.16,'4e453e',.91,extent=smooth((.96-u)/.12))
        paint('ac5667',.90*mask(ell(u,y,.54,-.53,.24,.55),1,.19))
        strip(.50,.038,'d8b171',.55,extent=flank)
    elif kind=='oscar':
        labyrinth=np.sin(19*u+2.0*np.sin(8.4*y+14*u)+4*warp)+.60*np.sin(8*y-27*u+2*warp)
        paint('d17d44',.90*mask(abs(labyrinth),.45,.16)*flank)
        spot(.12,.22,.065,.29,'d89853');spot(.12,.22,.041,.20,'393e35')
    elif kind=='kuhli':
        for j in range(12):
            where=(j+.72)/13.4
            width=.022+.004*np.sin(j*2.1)+.009*smooth(sn+.05)
            bar(where,width,.018*np.sin(j*1.8),.98*smooth((y+.9+.25*np.sin(j))/.27),'443331',.005)
    elif kind=='clown_loach':
        for a,b,d in [(.155,.090,.055),(.46,.080,-.065),(.79,.061,.047)]:
            bar(a,b,d,.97,'373735',.012)
        paint('d58c61',.40*smooth((u-.91)/.09))
    elif kind=='cory_panda':
        bar(.81,.075,-.025,.98,'404349')
        spot(.12,.055,.104,.68,'3e4346')
        paint('484b4a',.81*smooth((y-.47)/.36)*mask(abs(u-.59),.093,.018))
    elif kind=='bristlenose':
        paint('b6ad80',.83*stipple(u,y,warp,19,3.8,.19))
        stripes=abs(((u*15.2+abs(y)*1.8+.5)%1)-.5)
        paint('383e34',.43*mask(stripes,.06,.024)*flank)
    elif kind=='snakehead':
        marbling=np.sin(44*u+4.0*y+3*np.sin(6*y+8*u))+.59*np.sin(55*u-4*y)+warp
        paint('4a5041',.78*smooth((marbling+.05)/.61)*smooth((y+.80)/.54))
        paint('b0a587',.63*smooth((-y-.14+warp*.60)/.59))
        strip(-.20+.10*np.sin(8*u),.049,'706c55',.39,extent=flank)
    elif kind=='glass_catfish':
        strip(.09+.04*u,.047,'e7e1c9',.78,.025)
        rib=abs(((u*33+.72*y+.5)%1)-.5)
        paint('d8dbcb',.54*mask(rib,.092,.035)*flank)
        paint('a8a289',.62*mask(ell(u,y,.73,-.27,.10,.52),1,.20))
    return col


def body(kind,u,a):
    sp=FISH[kind]
    top,lower,_,ridge=section(sp,u)
    sn=np.sin(a)
    z=ridge+sn*np.where(sn>=0,top,lower)
    y=z/sp.depth
    back,side,belly,_,_=sp.colors.split()
    col=mix(belly,side,smooth((sn+.96)/.76))
    col=mix(col,back,.91*smooth((sn-.10)/.90))
    seed=zlib.crc32(kind.encode())
    warp=fields(u,z,seed)
    col=markings(kind,col,u,y,sn,warp,sp)
    # Overlapping cycloid scale plates: soft central nacre, shadowed crescent and fine rim.
    scales= {'goldfish':(25,6),'guppy':(30,4.6),'discus':(48,11),'angelfish':(41,8),
             'betta':(32,5.5),'oscar':(42,8),'datnoid':(55,9),'snakehead':(45,6.5),
             'bristlenose':(24,2.7),'cory_panda':(23,2.4),'bronze_cory':(24,2.5),
             'odessa_barb':(25,5),'black_skirt':(31,7),'dwarf_gourami':(36,7)}.get(kind,(35,5.8))
    nx,ny=scales
    # Individual scales point caudally. Their partly overlapping rims are staggered
    # in the dorso-ventral direction, with a gentle curvature toward the peduncle.
    column=u*nx+.34*y*y+.21*warp+.25*sn*np.sin(PI*u)
    xx=column%1
    yy=((y*ny+.5*(np.floor(column)%2)+.13*np.cos(PI*u)+.08*warp+.5)%1)-.5
    ridge_line=xx-(.26+1.16*yy**2)
    visible=smooth((.76-u)/.085)*smooth((u-.055)/.09)*(.43+.57*np.abs(np.cos(a)))
    if kind in ['kuhli','glass_catfish','clown_loach']:visible*=.06
    if kind in ('cory_panda','bronze_cory'):visible*=.52
    rim=mask(abs(ridge_line-.065),.043,.025)
    notch=mask(abs(ridge_line),.047,.029)
    shimmer=mask(ell(xx,yy,.50,.10,.26,.21),1,.32)
    irid='9bddcf' if kind in ['betta','rainbowfish','neon','cardinal','ram','guppy'] else 'efe1bb'
    pigment=.66+.34*np.sin(18*u+2.1*y+warp)*np.cos(8.2*y-21*u)
    col=mix(col,'453f36',visible*notch*.21)
    col=mix(col,irid,visible*(rim*.17+shimmer*.14)*pigment)
    freckle=(.5+.5*np.cos(737*u+29*y)*np.sin(59*y-223*u))**6
    col=mix(col,'5d5b50',.18*freckle*(.6+.4*smooth(sn)))
    col=np.clip(col*(1+(.16*warp+.014*np.sin(925*u+77*y)))[...,None],0,255)
    # Skin folds, opercular rim and mouth opening follow their actual 3D positions.
    gill=.716+.092*(y-.10)**2-.035*y
    extent=smooth((.60-y)/.20)*smooth((y+.76)/.24)*np.abs(np.cos(a))
    col=mix(col,'494942',.55*mask(abs(u-gill),.0031,.0031)*extent)
    col=mix(col,'e4d4ac',.32*mask(abs(u-gill+.010),.004,.0035)*extent)
    col=mix(col,'534d42',.23*mask(abs(u-gill+.024),.004,.003)*extent)
    at_head=u>.70
    mouth_y=PROFILES_MOUTH[sp.trunk] + .114*np.exp(-((u-.903)/.064)**2)
    col=mix(col,'39332e',.86*mask(abs(y-mouth_y),.018,.012)*smooth((u-(.844 if kind=='snakehead' else .91))/.050))
    nostril=ell(u,y,.925,.16+PROFILES_MOUTH[sp.trunk],.006,.024)
    col=mix(col,'514d40',.68*mask(nostril,1,.2)*at_head)
    operculum=mask(ell(u,y,.77,-.045,.063,.43),1,.28)
    col=mix(col,'e0c495',.08*operculum*extent)
    lower_jaw=-.57+.56*smooth((u-.76)/.21)
    col=mix(col,'867b64',.24*mask(abs(y-lower_jaw),.014,.013)*smooth((u-.75)/.04)*smooth((.925-u)/.06))
    height=visible*(.28*shimmer-.14*notch+.14*rim)+.12*warp
    from photo import flank,has_study
    if has_study(kind):
        projected,relief=flank(kind,u,a)
        if kind=='glass_catfish':
            col=.55*col+.45*projected
            height=.58*height+.42*relief
        else:
            # Keep the specimen's pigments. Plate rims and pores create local
            # relief independently of black stripes, saddle patches and dapples.
            col=projected.astype(np.float64)
            height=.66*relief+.68*height
    # Small variations wrap continuously across the back and belly. The two
    # flanks have slightly different melanophore fields around the same markings.
    stagger=warp*np.cos(a)
    col*= (1+.030*stagger+.012*visible*(shimmer-notch))[...,None]
    col+=visible[...,None]*shimmer[...,None]*np.array([.3,1.0,1.9])
    if kind in ['goldfish','datnoid','snakehead','oscar','discus','angelfish','rainbowfish','roseline','tiger_barb']:
        midline=.09+.065*np.sin(PI*(u-.15))+.018*np.cos(9*u)
        if kind in ['oscar','discus','angelfish']:
            midline+=.20*smooth((u-.39)/.08)
        pores=mask(abs((u*nx+.5)%1-.5),.102,.043)*mask(abs(y-midline),.025,.012)
        pores*=visible
        col*= (1-.15*pores)[...,None]
        height-=.22*pores
    roughness=.49+.078*warp+.055*stagger+.10*visible*notch-.15*visible*shimmer
    metallic=np.zeros_like(roughness)
    if kind in ['betta','neon','cardinal','rainbowfish','discus','guppy','pearl_gourami','ram',
                'bronze_cory','black_skirt','white_cloud','odessa_barb','dwarf_gourami','black_neon']:
        cyan=np.clip((col[...,2]+col[...,1]-2*col[...,0]+48)/175,0,1)
        metallic=visible*(.025+.086*cyan+.07*shimmer)
        roughness-=.092*cyan*visible
    return col,height,np.clip(roughness,.26,.70),metallic


PROFILES_MOUTH={'egg':-.16,'live':.13,'perch':-.14,'labyrinth':.05,'angel':-.10,
                'disc':-.10,'tetra':.02,'torpedo':-.02,'rasbora':.00,'barb':-.09,
                'dwarf':-.01,'eel':-.16,'loach':-.36,'cat':-.42,'pleco':-.42,'glass':.03,'snake':-.16}


def membranes(kind,part,u,a):
    sp=FISH[kind]
    v=(1-np.cos(a))*.5
    caudal=part=='tail'
    _,_,_,root,margin=sp.colors.split()
    col=mix(root,margin,.18+.67*v)
    if kind in ['goldfish','betta','guppy']:
        if kind=='goldfish':
            col=mix('d77531','efe2bf',smooth((v-.40+.28*np.sin(6*u+3*v))/.53))
        if kind=='betta':
            col=mix('2b6084','c3484e',smooth((v-.25+.31*np.sin(13*u))/.60))
            col=mix(col,'4b87a7',.73*smooth((v-.88+.055*np.sin(26*u))/.11))
        if kind=='guppy':
            col=mix('649d99','e5a04f',smooth((v-.14)/.53))
            dots=stipple(u,v,.22*np.sin(10*u+3*v),15,6.5,.26)
            col=mix(col,'374653',.87*dots*smooth((v-.075)/.15))
            col=mix(col,'c56042',.80*smooth((v-.78)/.14))
    elif kind=='swordtail':
        col=mix(col,'e9bb5a',.82*smooth((u-.61)/.25)*int(caudal))
        col=mix(col,'414342',.93*smooth((u-.88)/.06)*int(caudal))
    elif kind=='platy':
        col=mix(col,'363836',.92*smooth((v-.10)/.30))
    elif kind=='molly':
        col=mix(col,'303637',.65*stipple(u,v,.3*np.sin(9*u+4*v),12,5,.25))
    elif kind=='discus':
        col=mix(col,'58acaa',.8*mask(abs(np.sin(28*u+5*v+2.1*np.sin(5*v))),.52,.12))
    elif kind=='rummy' and caudal:
        bands=np.minimum(abs(u-.24),np.minimum(abs(u-.50),abs(u-.76)))
        col=mix('e2ddd0','343840',mask(bands,.072,.015)*smooth((v-.27)/.15))
    elif kind=='zebra':
        col=mix(col,'4a617f',.79*mask(abs(np.sin(4*PI*u+.2*v)),.45,.08))
    elif kind=='roseline':
        if caudal:
            lobes=smooth((abs(u-.5)-.10)/.16)
            col=mix(col,'323e40',lobes*mask(abs(v-.60),.14,.045))
            col=mix(col,'e8c457',lobes*mask(abs(v-.83),.107,.025))
        elif part=='dorsal':col=mix(col,'d76a52',smooth((u-.52)/.2)*v)
    elif kind in ['cory_panda','tiger_barb'] and part=='dorsal':
        col=mix(col,'353c3c',.94*smooth((v-.10)/.25))
        if kind=='tiger_barb':col=mix(col,'db6846',smooth((v-.82)/.1))
    elif kind in ['pearl_gourami','bristlenose']:
        col=mix(col,'d4c3a0',.74*stipple(u,v,.2*np.sin(5*u),18,6,.19))
    elif kind in ['datnoid','clown_loach']:
        col=mix(col,'424038',.36*mask(abs(u-.30),.060,.024)*smooth((.58-v)/.52))
    elif kind in ['ram','kribensis']:
        col=mix(col,'d99461',.85*mask(abs(v-.91),.056,.012))
        if part in ['dorsal','tail']:
            for p in [.26,.41,.55]:col=mix(col,'4b4940',.79*mask(ell(u,v,p,.67,.037,.092),1,.16))
    elif kind=='white_cloud' and part in ['dorsal','anal']:
        col=mix(col,'aa4a36',.88*smooth((v-.52)/.24))
        col=mix(col,'f0d991',.93*smooth((v-.84)/.10))
    elif kind=='black_skirt' and part in ['dorsal','anal']:
        col=mix(col,'30353b',.90-.24*v)
    elif kind=='chili_rasbora' and part in ['dorsal','anal']:
        col=mix(col,'86392c',.85*mask(abs(u-.68),.12,.05))
        col=mix(col,'db5437',.91*mask(abs(u-.82),.063,.024))
    elif kind=='dwarf_gourami' and part in ['dorsal','anal','tail']:
        spots=stipple(u,v,.32*np.sin(12*u),17,5.8,.25)
        col=mix(col,'68bbb8',.79*spots)
        col=mix(col,'ce5845',.84*smooth((v-.86)/.11))
    elif kind=='bolivian_ram' and part in ['dorsal','anal','tail']:
        col=mix(col,'c64d43',.95*mask(abs(v-.89),.068,.028))
        if part=='dorsal':
            col=mix(col,'3b4142',.94*smooth((u-.68)/.12)*smooth((v-.27)/.32))
    elif kind=='odessa_barb' and part in ['dorsal','anal','pectoral']:
        col=mix(col,'484c41',.86*stipple(u,v,.12*np.sin(6*u),8,3.6,.18))
        col=mix(col,'57564a',.78*smooth((v-.84)/.11))
    count=18 if caudal else (31 if part=='dorsal' and kind=='snakehead' else 17) if part in ['dorsal','anal'] else 12
    phase=u*count+.21*np.sin(5*u+2*v)*v + .16*np.sin(14*u)*v
    # Soft rays divide toward the free edge. The stiff anterior dorsal spines
    # of perch-like fish keep a single taper, with thinner membrane between.
    split=smooth((v-.32-.08*np.cos(19*u))/.49)
    if part=='dorsal' and kind in ['datnoid','oscar','ram','bristlenose','cory_panda']:
        split*=1-smooth((u-.60)/.18)
    fork=.245*split
    d=abs((phase+.5)%1-.5)
    d1=abs((phase-fork+.5)%1-.5)
    d2=abs((phase+fork+.5)%1-.5)
    rays=np.maximum(mask(d1,.112-.065*v,.042),mask(d2,.105-.070*v,.038))
    col=mix(col,'e6d8b5',.34*np.clip(rays,0,1))
    col=mix(col,'54574e',.14*mask(abs(d-.16),.031,.025))
    mottles=fields(u,v*.24,zlib.crc32((kind+part).encode()))
    col=np.clip(col*(1+.105*mottles[...,None]),0,255)
    height=.78*rays*(.92-.40*v)
    organic=None
    if kind in ['goldfish','swordtail','datnoid'] and part in ['dorsal','tail','pectoral']:
        from photo import membrane
        organic=membrane(kind,part,u,v)
    elif part=='tail':
        from photo import has_study,generic_tail
        if has_study(kind):
            organic=generic_tail(kind,u,v)
    else:
        from photo import EXPOSED_PECTORALS,MEDIAN_FINS,has_study,median_membrane
        from flank_landmarks import layout
        traced=part in MEDIAN_FINS.get(kind,{}) or part in layout(kind).get('median',{}) or (part=='pectoral' and kind in EXPOSED_PECTORALS)
        if traced and has_study(kind):
            organic=median_membrane(kind,part,u,v)
    if organic is not None:
        # Unmix the neutral gray backing present in the original side studies.
        # Neutral transparent membrane transmits the background more than a
        # heavily pigmented spot or fin ray. This prevents fog-gray fin sheets.
        backdrop=np.array([123.,123.,123.])
        density=np.max(abs(organic-backdrop),axis=-1)/124
        alpha=.15+.64*smooth((density-.03)/.88)+.28*rays+.15*(1-v)**2
        alpha=np.clip(alpha,.12,.97)
        dye=backdrop+(organic-backdrop)/np.maximum(alpha,.36)[...,None]
        col=.95*np.clip(dye,0,255)+.05*col
    else:
        tinted=kind in ['goldfish','betta','guppy','platy','swordtail','oscar','datnoid','ram',
                        'black_skirt','dwarf_gourami','bolivian_ram','chili_rasbora','white_cloud']
        body_dye=(.40 if tinted else .24)*(.60 if part=='pectoral' else 1.)
        alpha=.13+body_dye+.17*(1-v)**1.5+.39*rays+.034*mottles
        col=mix(col,'d0c8b5',.11*(1-rays)*v)
    fade=1-.44*smooth((v-.93)/.07)*(1-rays)
    alpha=np.clip(alpha*fade,.08,.97)
    rough=.51+.09*mottles-.17*rays+.05*v
    return col,height,rough,alpha


def iris(kind,u,a):
    from photo import eye,has_study
    if has_study(kind):
        return eye(kind,u,a),np.zeros_like(u)
    r=np.sin(PI*u)
    x,z=r*np.cos(a),r*np.sin(a)
    ring='cb754e' if kind in ['ram','discus','rummy'] else 'b8a772' if kind not in ['betta','molly'] else '938c78'
    col=mix('4c4c44',ring,mask(r,.86,.035))
    fibers=(.5+.5*np.sin(54*a+1.9*np.sin(9*a)))
    col=mix(col,'ddd4af',.27*fibers*mask(r,.84)*smooth((r-.43)/.18))
    pupil=ell(x,z,.035,.015,.65,.678)
    col=mix(col,'252e32',mask(pupil,1,.022))
    col=mix(col,'a6c8c6',.83*mask(ell(x,z,.32,.39,.119,.085),1,.22))
    col=mix(col,'f9f7dd',.92*mask(ell(x,z,.34,.405,.055,.041),1,.14))
    return col,np.zeros_like(u)


def paint_species(kind,destination):
    from PIL import Image
    atlas=np.empty((SIZE,SIZE,3),np.uint8); atlas[:]=(130,135,115)
    membranes_rgba=np.zeros((SIZE,SIZE,4),np.uint8)
    relief=np.zeros((SIZE,SIZE),np.float32)
    packed_pbr=np.zeros((SIZE,SIZE,3),np.uint8)
    packed_pbr[...,0]=255
    packed_pbr[...,1]=128
    for part,(x0,y0,x1,y1) in REGIONS.items():
        x,y=np.meshgrid(np.arange(x0-5,x1+6),np.arange(y0-5,y1+6))
        u=np.clip((x-x0)/(x1-x0),0,1)
        angle=2*PI*np.clip((y-y0)/(y1-y0),0,1)
        metal=0.
        if part=='skin':
            color,h,roughness,metal=body(kind,u,angle)
        elif part=='eye':
            color,h=iris(kind,u,angle)
            roughness=.155+.105*smooth((np.sin(PI*u)-.63)/.36)
        else:
            color,h,roughness,transparency=membranes(kind,part,u,angle)
        atlas[y,x]=np.clip(color,0,255).astype(np.uint8)
        relief[y,x]=h
        packed_pbr[y,x,1]=np.rint(255*np.clip(roughness,0,1)).astype(np.uint8)
        packed_pbr[y,x,2]=np.rint(255*np.clip(metal,0,1)).astype(np.uint8)
        if part not in ['skin','eye']:
            membranes_rgba[y,x,:3]=atlas[y,x]
            membranes_rgba[y,x,3]=np.rint(255*transparency).astype(np.uint8)
            atlas[y,x]=(133,132,112)
    Image.fromarray(atlas).save(destination/(kind+'_color.jpg'),quality=88,subsampling=1,optimize=True)
    if kind=='swordtail':
        # The elongated lower caudal rays carry their own black and yellow band.
        x0,y0,x1,y1=BLADE_RECT
        gx,gy=np.meshgrid(np.arange(x0-4,x1+5),np.arange(y0-4,y1+5))
        along=np.clip((gx-x0)/(x1-x0),0,1)
        cross=np.sin(2*PI*(gy-y0)/(y1-y0))
        sword=mix('251e15','e6a028',smooth((cross+.28)/.48))
        sword=mix(sword,'d75c24',.85*(1-along)**1.8)
        membranes_rgba[gy,gx,:3]=np.uint8(sword)
        membranes_rgba[gy,gx,3]=np.uint8(239)
    fins=Image.fromarray(membranes_rgba).resize((512,512),Image.Resampling.LANCZOS)
    # A single indexed RGBA palette trades away most hues or alpha levels.
    # Preserve the ray/inter-ray difference through smartphone texture filtering.
    fin_pixels=np.asarray(fins)
    fin_pixels=(np.rint(fin_pixels/4)*4).clip(0,255).astype(np.uint8)
    Image.fromarray(fin_pixels).save(destination/(kind+'_fin.png'),optimize=True)
    pbr=Image.fromarray(packed_pbr).resize((256,256),Image.Resampling.BOX)
    pbr.save(destination/(kind+'_mr.png'),optimize=True)
    # Half-resolution normal map carries real relief in the moving tank light.
    rough=np.asarray(Image.fromarray(relief).resize((512,512),Image.Resampling.LANCZOS))
    dv,du=np.gradient(rough)
    x=-1.55*du; y=1.55*dv; z=np.ones_like(x)
    length=np.sqrt(x*x+y*y+z*z)
    m=np.stack([x/length,y/length,z/length],axis=-1)
    packed=Image.fromarray(np.rint((m*.5+.5)*255).astype(np.uint8)).quantize(96,dither=Image.Dither.NONE)
    packed.save(destination/(kind+'_normal.png'),optimize=True)


if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
    with ProcessPoolExecutor(max_workers=3) as workers:
        for _ in workers.map(paint_species,sys.argv[2:] or list(FISH),[out]*len(FISH)):pass

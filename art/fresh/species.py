"""Shape and pigment studies, measured in fractions of the model's total length.

Longitudinal body coordinates run from caudal peduncle (0) to snout (1).
The caudal fin's trailing edge is at world X=-0.5 and the snout at X=+0.5.
"""
from dataclasses import dataclass
from functools import lru_cache
from flank_landmarks import layout
import numpy as np


@dataclass(frozen=True)
class Specimen:
    trunk: str
    depth: float
    width: float
    tail_length: float
    tail_height: float
    tail: str
    dorsal: tuple
    anal: tuple
    eye: tuple
    colors: str


def fish(shape, h, w, caudal_length, caudal_height, caudal, dorsal, anal, eye, palette):
    return Specimen(shape,h,w,caudal_length,caudal_height,caudal,dorsal,anal,eye,palette)


# Dorsal and anal entries are (back insertion, front insertion, fin height, edge style).
# The eye entries are (longitudinal position, elevation relative to body, orbit radius).
FISH = {
    'goldfish': fish('egg',.215,.124,.39,.181,'double',(.20,.73,.113,'sail'),(.06,.34,.078,'fan'),(.84,.18,.038),'bc421c f7a32f f8e7bd f4a649 f8e6ac'),
    'swordtail': fish('live',.105,.055,.42,.105,'sword',(.33,.69,.102,'drop'),(.29,.53,.042,'rod'),(.85,.26,.030),'a34223 eb6b35 f5b66c e97a35 a14f26'),
    'datnoid': fish('perch',.192,.086,.18,.123,'round',(.08,.78,.087,'spines'),(.09,.46,.081,'fan'),(.83,.34,.032),'89713f d9ae50 e9d397 a9874b 4b4231'),
    'guppy': fish('live',.086,.057,.36,.184,'delta',(.22,.62,.10,'veil'),(.33,.57,.029,'rod'),(.84,.23,.032),'415d56 65b6ab e0dcc0 e36536 2f797c'),
    'platy': fish('live',.142,.079,.215,.113,'paddle',(.32,.69,.084,'drop'),(.31,.52,.049,'fan'),(.85,.28,.034),'d35c29 f99c42 ffce8c e6753a 443a35'),
    'molly': fish('live',.158,.081,.197,.133,'lyre',(.28,.73,.113,'sail'),(.29,.53,.041,'rod'),(.82,.27,.032),'353f43 404743 555851 444b46 393f43'),
    'betta': fish('labyrinth',.115,.066,.395,.209,'veil',(.23,.66,.133,'veil'),(.075,.72,.161,'veil'),(.84,.28,.035),'313e56 237c87 a04548 315ea0 c95446'),
    'angelfish': fish('angel',.228,.058,.183,.138,'paddle',(.09,.75,.235,'pennant'),(.10,.68,.220,'pennant'),(.83,.18,.031),'7c8c8a c6d1c4 e8e0cc 9eaab0 515465'),
    'discus': fish('disc',.271,.073,.154,.112,'round',(.08,.84,.069,'skirt'),(.09,.79,.060,'skirt'),(.83,.15,.030),'6a7974 64baaf bcc7ae a96746 6bc5b8'),
    'neon': fish('tetra',.103,.064,.192,.106,'fork',(.35,.63,.060,'point'),(.16,.46,.069,'skirt'),(.84,.19,.035),'505f6e 9cb5b2 d5d9d0 9aa9a0 a8b8b8'),
    'cardinal': fish('tetra',.106,.060,.194,.109,'fork',(.32,.62,.066,'point'),(.13,.47,.062,'skirt'),(.84,.22,.036),'35475c 87b9bd e2aba0 9aa6a4 aabab4'),
    'ember': fish('tetra',.116,.065,.205,.115,'fork',(.36,.67,.071,'point'),(.18,.48,.066,'fan'),(.83,.19,.035),'ac5a33 e38c4d edbb73 e89b5e 8d594d'),
    'rummy': fish('torpedo',.095,.059,.2,.111,'fork',(.36,.6,.081,'point'),(.13,.46,.054,'skirt'),(.85,.22,.031),'79877e c3c9b2 e1dfc5 d0cfc0 5a5a5a'),
    'harlequin': fish('rasbora',.138,.062,.185,.123,'fork',(.34,.63,.095,'point'),(.18,.46,.054,'fan'),(.84,.20,.033),'a67453 e5a278 f1d1ab d98c62 866957'),
    'zebra': fish('torpedo',.081,.049,.19,.099,'fork',(.24,.46,.086,'drop'),(.17,.50,.066,'skirt'),(.85,.25,.028),'68766b d7ba72 e9ddac b7ab77 5d7193'),
    'snakehead': fish('snake',.082,.082,.155,.085,'round',(.07,.79,.057,'skirt'),(.08,.56,.043,'skirt'),(.84,.37,.024),'4f5843 828267 c3b59a 717560 4e5b4d'),
    'tiger_barb': fish('barb',.170,.078,.185,.139,'fork',(.31,.66,.101,'point'),(.17,.42,.065,'point'),(.84,.26,.036),'a07f3d e1b868 f4db9d df8b53 c25838'),
    'cherry_barb': fish('torpedo',.110,.066,.19,.109,'fork',(.35,.64,.084,'point'),(.18,.43,.055,'point'),(.84,.23,.032),'9a5341 dc7659 edb294 d47a62 a4543e'),
    'roseline': fish('torpedo',.092,.055,.194,.118,'deepfork',(.39,.66,.088,'point'),(.16,.38,.052,'point'),(.86,.20,.028),'698176 c1c5ad e3dfc8 aeb5a1 e2c767'),
    'rainbowfish': fish('barb',.157,.072,.188,.128,'deepfork',(.13,.43,.078,'sail'),(.12,.53,.067,'skirt'),(.83,.26,.032),'5a7979 78acb2 e4c58d d0a263 db9f57'),
    'pearl_gourami': fish('labyrinth',.176,.073,.177,.112,'lyre',(.18,.60,.108,'sail'),(.10,.73,.108,'skirt'),(.84,.23,.029),'696e55 918d61 d8b078 b8926e ba7851'),
    'honey_gourami': fish('labyrinth',.177,.074,.176,.109,'round',(.18,.67,.075,'sail'),(.13,.71,.078,'skirt'),(.84,.25,.030),'ab8037 e5aa45 e9bd6a e3b653 d59c48'),
    'ram': fish('dwarf',.171,.073,.193,.125,'round',(.10,.76,.105,'spines'),(.12,.50,.068,'fan'),(.81,.23,.033),'8d9573 d5bc69 e6bb8d d5af75 c08250'),
    'kribensis': fish('dwarf',.126,.069,.210,.126,'spade',(.13,.75,.078,'spines'),(.12,.49,.077,'point'),(.84,.23,.030),'8a895f b7ae83 d6c49c ba965e a39872'),
    'oscar': fish('perch',.177,.095,.185,.141,'round',(.10,.77,.060,'spines'),(.11,.48,.059,'fan'),(.81,.31,.035),'4b5044 575c4a 8d8871 5c5c48 936d44'),
    'kuhli': fish('eel',.044,.042,.12,.051,'round',(.24,.41,.031,'drop'),(.095,.24,.028,'fan'),(.913,.22,.017),'aa6538 efb76c f2d197 bd935e a77e50'),
    'clown_loach': fish('loach',.129,.074,.185,.118,'deepfork',(.31,.59,.095,'point'),(.16,.39,.056,'fan'),(.82,.34,.029),'b98742 e3b36b ebc888 e49766 c8644b'),
    'cory_panda': fish('cat',.150,.090,.19,.102,'fork',(.39,.70,.121,'spine'),(.15,.37,.043,'point'),(.795,.39,.032),'9e9580 d7cbb8 e5d8bd b7afa1 6b675e'),
    'bristlenose': fish('pleco',.077,.130,.168,.105,'lyre',(.29,.66,.139,'sail'),(.13,.33,.043,'point'),(.76,.63,.022),'4c4e40 686548 958a65 726f52 978a60'),
    'glass_catfish': fish('glass',.089,.041,.165,.098,'fork',(.66,.705,.011,'point'),(.075,.75,.069,'skirt'),(.86,.21,.028),'739a9e abc0bc c4cfc2 9ebcba abc1bb'),
    'white_cloud': fish('torpedo',.084,.048,.202,.086,'fork',(.24,.45,.078,'drop'),(.22,.41,.055,'fan'),(.86,.21,.029),'726e48 a49f70 cbcab2 db694a e6cf9b'),
    'black_skirt': fish('tetra',.189,.072,.181,.120,'deepfork',(.39,.60,.108,'point'),(.08,.57,.108,'curtain'),(.83,.21,.033),'636b70 b1bab6 d5d1bf 686f71 41474a'),
    'chili_rasbora': fish('rasbora',.093,.049,.207,.105,'deepfork',(.33,.55,.096,'point'),(.18,.39,.058,'point'),(.84,.22,.037),'914632 e56642 f0b28e d27d56 8e5144'),
    'bronze_cory': fish('cat',.157,.109,.190,.128,'fork',(.40,.69,.122,'spine'),(.17,.34,.046,'point'),(.79,.41,.031),'716e48 9b826b c3a585 b58e72 877c60'),
    'dwarf_gourami': fish('labyrinth',.197,.070,.146,.123,'round',(.07,.75,.074,'sail'),(.10,.72,.100,'skirt'),(.83,.23,.030),'6f8587 e36c48 c4aa83 629fa3 b95541'),
    'bolivian_ram': fish('dwarf',.143,.077,.218,.125,'lyre',(.10,.78,.106,'spines'),(.14,.48,.071,'point'),(.81,.26,.030),'8b896c c2b284 d9c598 baaa82 d66a52'),
    'black_neon': fish('tetra',.108,.057,.192,.111,'deepfork',(.37,.60,.093,'point'),(.14,.47,.060,'skirt'),(.85,.25,.034),'748277 b3b7a9 d3d4c5 a6b4ab bebbb1'),
    'odessa_barb': fish('barb',.142,.073,.221,.132,'deepfork',(.34,.64,.099,'point'),(.20,.43,.067,'point'),(.83,.23,.031),'797b59 b9b997 d1c7ae b9ae76 a09365'),
}

# Width of the muscle mass between caudal peduncle and skull, in body half-widths.
SECTIONS = (0,.10,.25,.43,.61,.76,.88,1)
GIRTH = {
    'egg': (0.38, 0.52, 0.86, 1.07, 1.14, 1.06, 1, 0.89),
    'live': (0.41, 0.53, 0.78, 0.99, 1.12, 1.09, 0.98, 0.78),
    'perch': (0.48, 0.58, 0.87, 1.0, 1.12, 1.16, 1.11, 0.98),
    'labyrinth': (0.4, 0.55, 0.79, 0.98, 1.1, 1.13, 1.03, 0.78),
    'angel': (0.39, 0.55, 0.8, 1.02, 1.12, 1.05, 0.88, 0.68),
    'disc': (0.42, 0.58, 0.87, 1.08, 1.13, 1.06, 0.91, 0.65),
    'tetra': (0.43, 0.51, 0.72, 0.96, 1.11, 1.17, 1.05, 0.7),
    'torpedo': (0.43, 0.59, 0.83, 1.0, 1.11, 1.1, 0.92, 0.64),
    'rasbora': (0.43, 0.58, 0.8, 1.0, 1.11, 1.05, 0.88, 0.59),
    'barb': (0.4, 0.57, 0.81, 1.02, 1.11, 1.08, 0.91, 0.62),
    'dwarf': (0.43, 0.59, 0.85, 1.01, 1.14, 1.12, 0.99, 0.72),
    'eel': (0.87, 1.17, 1.1, 1.02, 1.05, 1.14, 1.19, 0.89),
    'loach': (0.45, 0.52, 0.79, 0.99, 1.14, 1.14, 1.0, 0.68),
    'cat': (0.49, 0.56, 0.83, 1.08, 1.22, 1.24, 1.12, 0.82),
    'pleco': (0.43, 0.46, 0.6, 0.82, 1.17, 1.39, 1.38, 1.12),
    'glass': (0.45, 0.49, 0.59, 0.7, 0.89, 1.2, 1.28, 0.81),
    'snake': (0.56, 0.65, 0.79, 0.9, 1.06, 1.26, 1.29, 1.06),
}

KIND_BY_SPEC = {spec:kind for kind,spec in FISH.items()}
SAMPLES = np.linspace(0,1,257)


@lru_cache(maxsize=None)
def contour(spec):
    # The same lateral landmarks guide both the skin pigment and the actual hull.
    # Vertical landmarks are traced at a visible flank, slightly inside the outline.
    ref=layout(KIND_BY_SPEC[spec])
    u=np.asarray(ref['u'])
    x=np.asarray(ref['x'])
    px_per_length=(x[-1]-x[0])/(1-spec.tail_length)
    def smooth_series(values):
        samples=np.interp(SAMPLES,u,values)
        return np.convolve(np.pad(samples,(3,3),mode='edge'),[.04,.10,.20,.32,.20,.10,.04],mode='valid')
    top=smooth_series(ref['top'])
    belly=smooth_series(ref['bottom'])
    mid=(top+belly)*.5
    datum=np.interp(.51,SAMPLES,mid)
    smooth_cap=lambda d:np.sqrt(1-(1-np.clip(d,0,1))**2)
    cap=smooth_cap(SAMPLES/.040)*smooth_cap((1-SAMPLES)/.029)
    radius=(belly-top)*.5/px_per_length*cap
    width=spec.width*np.interp(SAMPLES,SECTIONS,GIRTH[spec.trunk])
    width*=np.interp(SAMPLES,[0,.08,.25,.53,.72,.86,.95,1],[.49,.65,.87,1,1,.94,.77,.55])
    width*=smooth_cap(SAMPLES/.085)*smooth_cap((1-SAMPLES)/.079)
    if KIND_BY_SPEC[spec] in ('goldfish','swordtail'):
        # The cheek carries the eye above the jaw. Ahead of it the mouth and
        # buccal chamber narrow quickly while the forehead stays rounded.
        transition=np.clip((SAMPLES-.74)/.225,0,1)
        width*=1-.62*transition**2*(3-2*transition)

    world_x=-.5+spec.tail_length+(np.interp(SAMPLES,u,x)-x[0])/px_per_length
    return world_x,radius,width,(datum-mid)/px_per_length


def section(spec,u):
    _,r,w,z=contour(spec)
    depth=np.interp(u,SAMPLES,r)
    return depth,depth,np.interp(u,SAMPLES,w),np.interp(u,SAMPLES,z)


def axis_x(spec,u):
    return np.interp(u,SAMPLES,contour(spec)[0])


def axial_fraction(spec,x):
    return np.interp(x,contour(spec)[0],SAMPLES)


@lru_cache(maxsize=None)
def reference_frame(spec):
    ref=layout(KIND_BY_SPEC[spec])
    scale=(1-spec.tail_length)/(ref['x'][-1]-ref['x'][0])
    mid=(np.array(ref['top'])+np.array(ref['bottom']))*.5
    datum=np.interp(.51,ref['u'],mid)
    return ref['x'][-1],datum,scale


@lru_cache(maxsize=None)
def orbit_landmarks(spec):
    ref=layout(KIND_BY_SPEC[spec])
    cx,cy,rx,ry=ref['eye']
    t=np.interp(cx,ref['x'],ref['u'])
    upper=np.interp(t,ref['u'],ref['top'])
    lower=np.interp(t,ref['u'],ref['bottom'])
    level=np.clip((upper+lower-2*cy)/max(1,lower-upper),-.78,.81)
    scale=(1-spec.tail_length)/(ref['x'][-1]-ref['x'][0])
    return t,level,rx*scale,ry*scale


def spine_y(kind,u):
    return .045*np.sin(2*np.pi*(u-.1))*(1-.5*u) if kind=='kuhli' else 0

"""Generate the base-color atlas used by each reef fish. Run with NumPy and Pillow."""
from pathlib import Path

import numpy as np

SIZE = 1024
PI = np.pi
REGIONS = {
    "skin": (6, 6, 1018, 506),
    "tail": (6, 520, 250, 840),
    "dorsal": (264, 520, 506, 840),
    "anal": (520, 520, 762, 840),
    "pectoral": (776, 520, 1018, 840),
    "eye": (6, 854, 1018, 1018),
}


def smooth(v):
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


def mask(distance, size, fade=0.003):
    return smooth((size + fade - distance) / (2 * fade))


def rgb(hex_color):
    return np.frombuffer(bytes.fromhex(hex_color),dtype=np.uint8).astype(float)


def mix(a, b, t):
    if isinstance(a, str):
        a = rgb(a)
    if isinstance(b, str):
        b = rgb(b)
    t = np.asarray(t)[..., None]
    return a * (1-t) + b*t


def shape(u, kind, linear):
    width, height = {"clownfish": (.115,.180), "tang": (.104,.182), "butterfly": (.092,.215)}[kind]
    taper = np.sqrt(np.maximum(0, 1-(2*u-1)**2))
    fractions = [0,.05,.15,.28,.48,.68,.82,.92,1]
    height_curve = {
        "clownfish": [.50,.47,.71,.89,1.0,1.06,1.02,.89,.76],
        "tang":      [.52,.45,.72,.99,1.08,1.04,.94,.78,.58],
        "butterfly": [.91,.75,.95,1.13,1.21,1.02,.76,.38,.23],
    }[kind]
    # The pole widths control the rounding of the snout and caudal peduncle.
    depth_curve = [.50,.42,.62,.82,.99,1.11,1.24,1.20,.93]
    center = {
        "clownfish": [0,0,0,.004,.008,.010,.008,-.003,-.009],
        "tang":      [0,0,0,.006,.012,.012,.002,-.016,-.023],
        "butterfly": [0,0,.002,.014,.019,.010,-.003,-.008,-.012],
    }[kind]
    return height*taper*linear(u, fractions, height_curve), width*taper*linear(u, fractions, depth_curve), linear(u, fractions, center)


def skin(kind, u, ang):
    h, _, center = shape(u, kind, np.interp)
    sn = np.sin(ang)
    cs = np.abs(np.cos(ang))
    z = sn*h + center
    if kind == "clownfish":
        col = mix("ff9a29", "ed5615", smooth(.53+.49*sn))
        col = mix(col, "f77818", .44*cs)
        for middle, width in [
            (.093+.025*sn, .025+.007*cs),
            (.402+.040*sn+.052*np.exp(-((sn-.10)/.38)**2), .046+.022*cs),
            (.715-.044*sn-.017*sn**2, .047+.014*cs),
        ]:
            dist = np.abs(u-middle)
            col = mix(col, "332827", mask(dist,width+.014))
            col = mix(col, mix("fffae4","e3e9dd",smooth(-sn-.2)), mask(dist,width))
        col = mix(col,"ffcb61", .13*mask(np.abs(u-.91), .065)*smooth(-sn+.08))
    elif kind == "tang":
        col = mix("527fff","2460c6",smooth(.26+.42*sn))
        # The royal blue tang's dark palette marking leaves a framed cobalt oval.
        line = .048+.062*np.sin(PI*np.clip((u-.04)/.9,0,1))
        band = mask(abs(z-line), .024+.015*(1-u))
        lower = -.011+.11*(u-.22)**2
        loop = np.sqrt(((u-.34)/.254)**2 + ((z-.047)/.068)**2)
        paddle = mask(abs(loop-.83), .20, .03)*smooth((.615-u)/.06)
        tail_link = mask(abs(z-lower), .016)*smooth((.27-u)/.07)
        col = mix(col, "172d61", np.maximum.reduce([band,paddle,tail_link]))
        col = mix(col, "386dd2", .34*smooth((-z-.035)/.08))
        col = mix(col, "ffce35", mask(abs(z), .010+.043*(.13-u)) * smooth((.16-u)/.08))
    else:
        col = mix("ffe993","ffca22",smooth(.58+.38*sn))
        col = mix(col, "fff3d3", .83*smooth((u-.60)/.31))
        # Chevron scale rows and a false eyespot near the rear dorsal margin.
        chevron = 12.2*u + 6.6*abs(z+.012) + .25*np.cos(3.5*u)
        lines = mask(abs((chevron+.5)%1-.5), .065,.035)
        col = mix(col, "d59c3b", .42*lines*smooth((u-.12)/.12)*smooth((.78-u)/.11))
        band_dist = abs(u-(.797-.26*z))
        col = mix(col, "fff7cb", mask(band_dist,.053))
        col = mix(col, "332e35", mask(band_dist,.035))
        loc = np.sqrt(((u-.23)/.061)**2+((z-.114)/.047)**2)
        col = mix(col,"fff5bc",mask(loc,1.09,.04))
        col = mix(col,"302b35",mask(loc,.85,.04))
    # Subtle, staggered rows of curved living scales on the mid-body.
    row = (z+.3)*97
    tile = ((u*48 + (np.floor(row)%2)*.5)%1)-.5
    arch = .28+.90*tile*tile
    line = mask(abs((row%1)-arch),.053,.041)
    col = mix(col,"ffe5b3",.100*line*cs*smooth((.74-u)/.12)*smooth((u-.11)/.13))
    # A softly drawn operculum, ending before the belly and above the pectoral fin.
    gill = .676+.065*(z/.16)**2+.022*z/.16
    col = mix(col,"714324",.26*mask(abs(u-gill),.0025,.0025)*smooth((.077-z)/.032)*smooth((z+.100)/.028))
    # Mouth curves into the tip, crossing the front view.
    mouth_z = -.012- .15*np.maximum(1-u,0) + .01*np.exp(-((u-.911)/.026)**2)
    col = mix(col,"684329",.80*mask(abs(z-mouth_z),.0026,.0015)*smooth((u-.902)/.034))
    nostril = np.sqrt(((u-.937)/.009)**2+((z-.024)/.0038)**2)
    col = mix(col,"473b34",.62*mask(nostril,.90,.18))
    return col


def fin(kind, part, u, ang):
    v = (1-np.cos(ang))*.5
    if kind == "clownfish":
        col = mix("f28b32","f67e23",v)
        col = mix(col,"352b2a",smooth((v-.70)/.065))
        col = mix(col,"f9f0cb",smooth((v-.90)/.04))
    elif kind == "tang" and part in ("dorsal","anal"):
        col = mix("3477db","344482",v)
        col = mix(col,"192e58",smooth((v-.72)/.15))
        col = mix(col,"60a8e9",smooth((v-.94)/.035))
    else:
        col = mix("e8ae32","fada4a",v)
        if kind == "tang" and part == "tail":
            col = mix(col,"223355",smooth((abs(u-.5)-.36)/.10)*smooth((v-.19)/.23))
        if kind == "butterfly":
            col = mix(col,"fff2ad",smooth((v-.64)/.15))
            col = mix(col,"d69125",.75*mask(abs(v-.85),.021,.009))
    phase = u*(19 if part in ("dorsal","anal") else 15) + .12*np.sin(PI*v)
    ray = mask(abs((phase+.5)%1-.5),.066,.044)
    col = mix(col,"ffeab3",.31*ray*smooth((.91-v)/.14)*smooth((v+.10)/.25))
    return col


def eye(u, ang):
    r = np.sin(PI*u)
    x,z = r*np.cos(ang),r*np.sin(ang)
    iris = mix("f7c66c","926034",.5+.5*z)
    col = mix("362b2c",iris,mask(r,.87,.025))
    sparkle = .5+.5*np.sin(ang*32+.4*np.sin(ang*6))
    col = mix(col,"ffe79c",.22*sparkle*mask(r,.82)*smooth((r-.55)/.11))
    col = mix(col,"15212c",mask(np.sqrt(((x-.055)/.65)**2+(z/.704)**2),1,.024))
    col = mix(col,"fffdf5",.96*mask(np.sqrt((x-.32)**2+(z-.38)**2),.113,.018))
    col = mix(col,"c3dbe0",.67*mask(np.sqrt((x+.17)**2+(z+.23)**2),.043,.012))
    return col


def build(kind, path):
    from PIL import Image
    atlas = np.empty((SIZE,SIZE,3),dtype=np.uint8)
    atlas[:] = (220,156,76)
    for part,(x0,y0,x1,y1) in REGIONS.items():
        edges = 5
        x,y = np.meshgrid(np.arange(x0-edges,x1+edges+1),np.arange(y0-edges,y1+edges+1))
        u = np.clip((x-x0)/(x1-x0),0,1)
        a = np.clip((y-y0)/(y1-y0),0,1)*2*PI
        val = skin(kind,u,a) if part=="skin" else eye(u,a) if part=="eye" else fin(kind,part,u,a)
        atlas[y,x] = np.clip(np.round(val),0,255).astype(np.uint8)
    Image.fromarray(atlas).save(path,optimize=True)


if __name__=="__main__":
    import sys
    out = Path(sys.argv[1])
    out.mkdir(exist_ok=True,parents=True)
    for species in ("clownfish","tang","butterfly"):
        build(species,out/f"T_{species}_BC.png")

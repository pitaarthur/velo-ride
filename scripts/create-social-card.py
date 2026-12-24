"""Generate the VeloRide social preview with Pillow. Run from any directory."""
from pathlib import Path
import math
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'social-card.png'
OUT.parent.mkdir(exist_ok=True)
S = 2
im = Image.new('RGB', (1200 * S, 630 * S))
draw = ImageDraw.Draw(im)

for y in range(630 * S):
    for x in range(1200 * S):
        t = x / (1200 * S)
        im.putpixel((x, y), (int(13 + 10*t), int(27 + 19*t), int(35 + 20*t)))

def point(x, y):
    return (round(x*S), round(y*S))

def line(points, color, width=1):
    draw.line([point(x, y) for x, y in points], fill=color, width=round(width*S), joint='curve')

def terrain(x, y):
    return (1.15*math.sin(x/112 + y/153) + .72*math.cos(y/69 - x/95)
            + .38*math.sin(x/49 + y/81) + .16*math.cos(x/25 - y/36))

# Marching squares produces the contour lines in the illustrated map.
step = 8
for level_index in range(-23, 24):
    level = level_index * .105
    color = '#34535a' if level_index % 5 == 0 else '#263f47'
    for y in range(0, 630, step):
        for x in range(480, 1200, step):
            corners = [(x,y), (x+step,y), (x+step,y+step), (x,y+step)]
            values = [terrain(a,b) for a,b in corners]
            cuts = []
            for i in range(4):
                j = (i+1)%4
                if (values[i] < level) != (values[j] < level):
                    t = (level-values[i])/(values[j]-values[i])
                    cuts.append(tuple(corners[i][k]+t*(corners[j][k]-corners[i][k]) for k in range(2)))
            for i in range(0, len(cuts)-1, 2):
                line(cuts[i:i+2], color)

# Fade the map into the text area.
overlay = Image.new('RGBA', im.size)
od = ImageDraw.Draw(overlay)
for x in range(480*S, 760*S):
    alpha = int(245 * (1-(x-480*S)/(280*S))**2)
    od.line([(x,0),(x,630*S)], fill=(13,27,35,alpha))
im = Image.alpha_composite(im.convert('RGBA'), overlay)
draw = ImageDraw.Draw(im)

anchors = [(752,564),(796,510),(782,458),(849,420),(920,416),(947,362),
           (906,324),(884,282),(945,250),(1018,229),(1044,185),(1034,134),(1100,83)]
curve = []
for i in range(len(anchors)-1):
    p0,p1,p2,p3 = [anchors[max(0,min(len(anchors)-1,j))] for j in (i-1,i,i+1,i+2)]
    for n in range(24):
        t=n/24
        curve.append(tuple(.5*((2*p1[k])+(-p0[k]+p2[k])*t+
            (2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+
            (-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t*t*t) for k in range(2)))
curve.append(anchors[-1])
line(curve, '#101d23', 12)
line(curve, '#ffda16', 5)
for x,y in (anchors[0], anchors[-1]):
    draw.ellipse([point(x-9,y-9),point(x+9,y+9)], fill='#ffda16', outline='#14252f', width=3*S)

def font(size, bold=False):
    path = Path('C:/Windows/Fonts') / ('arialbd.ttf' if bold else 'arial.ttf')
    return ImageFont.truetype(str(path) if path.exists() else ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'), size*S)

def label(x,y,txt,size,color,bold=False):
    draw.text(point(x,y), txt, font=font(size,bold), fill=color, stroke_width=0)

label(68,68,'VELO RIDE',24,'#ffda16',True)
line([(70,116),(150,116)], '#ffda16', 3)
label(64,175,'VeloRide',88,'#f3f7f5',True)
label(69,287,'3D Ride Replay',41,'#ffda16',True)
label(71,365,'GPS routes  /  Cycling simulator',23,'#a9c0c4')
label(71,545,'RIDE  /  EXPLORE  /  REPLAY',16,'#83a1a8',True)
im.convert('RGB').resize((1200,630), Image.Resampling.LANCZOS).save(OUT, optimize=True)
print(OUT)

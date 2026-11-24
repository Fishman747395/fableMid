# The cars of the streets (traffic, parked cars, the police) as 3D models, built from code in Blender (tools/blender/kit.py):
#   python3 tools/blender/traffic.py           (needs `pip install bpy`; writes assets/models/car-<type>.glb)
#   python3 tools/blender/traffic.py taxi      (only the types named)
# Original designs of our own, one per car type of the game (CARS in shared/config/vehicles.js):
#   sedan: a three-box family saloon;  taxi: the sedan with a roof sign;  police: the sedan as the city police's cruiser
#   (a sky-blue stripe, a white roof, a push bar, a light bar whose two lamps flash in turn);  sport: a fastback coupe;
#   super: a long-nosed front-engined GT with a wing;  truck: a short-nosed lorry with a cab and a flat bed;
#   armor: an armoured van with slit windows and a ram bumper;
#   amb: the ambulance (a truck on a call: `svc` in the snapshot) — a cab and a tall box, a red band, our own medical mark (a red
#   diamond with a white pulse line), a light bar;  fire: the fire engine — a red cab and body, shuttered lockers, a ladder on
#   the roof, a hose reel, a light bar;  bus: a twelve-metre city bus — one long box, a band of windows, three glass doors on
#   its right, a destination board over the windscreen, a red skirt under the game's paint (Warsaw's buses are yellow and
#   red: the traffic paints this one yellow, shared/config/core.js DRIVERS.bus), big wheels.
# The size of the game's cars (CARS: 4.6 × 2.0 m, the truck and the van 5.4 m; wheels of 0.38 m at z ±(len/2 − 0.85)),
# so what one sees is what collides. No skeleton: rigid parts — the body, the two front wheels (each its own: they steer) and
# the rear axle (both rear wheels in one part: they turn together about one axis) — client/views.js CarView spins and steers
# them. The paint keeps a material of its own (the game paints each car its colour and burns it black); the police lamps are
# parts of their own (they flash). Everything else is one material of vertex colours: a car is 5 draw calls, a police car 7.
# Sizes in metres (k = 1); the model looks along -Y, its right is -X.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402  (it brings bpy, and with it mathutils)

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'models')
WHEEL_R = 0.38  # m: as client/views.js spins the wheels (speed / 0.38)
TRACK = 0.8  # m: the wheels' x — the tyre's outer face a few cm out of the flank, under the arch's lip (at the box cars' 0.95
# the whole tyre stood outside the body, as on a cart)
TRACK_LONG = 0.87  # (the truck and the van are wider)
TYRE_W = 0.26  # m
DETAIL = 0.8  # of the segments round the round shapes: ~3–4.5k triangles a car, dozens on screen downtown
TYPES = ('sedan', 'taxi', 'police', 'sport', 'super', 'truck', 'armor', 'amb', 'fire', 'bus')
BUS = {'len': 12.0, 'half': 1.25, 'tall': 3.0, 'wheel': 0.5, 'track': 1.02, 'axle': 3.78}  # m (CARS.bus: 12 m; its axles 0.63 of it apart)
LONG = ('truck', 'armor', 'amb', 'fire')  # 5.4 m long; the rest 4.6


def materials():
    return {
        'paint': kit.mat('paint', 0x3C6E9E, 0.35),  # (kept by name: the game paints it)
        'window': kit.mat('window', 0x1E2A36, 0.15),
        'black': kit.mat('black', 0x151618, 0.7),
        'trim': kit.mat('trim', 0x2A2C30, 0.5),
        'chrome': kit.mat('chrome', 0xB8BEC6, 0.25),
        'rubber': kit.mat('rubber', 0x1C1C1E, 0.9),
        'rim': kit.mat('rim', 0xA9AFB8, 0.3),
        'hub': kit.mat('hub', 0x3A3D44, 0.5),
        'light': kit.mat('light', 0xF4F2E6, 0.2),
        'tail': kit.mat('tail', 0xC0141C, 0.3),
        'amber': kit.mat('amber', 0xE89A1A, 0.3),
        'white': kit.mat('white', 0xEDEDEA, 0.5),
        'plate': kit.mat('plate', 0xE6E4D8, 0.5),
        'patch': kit.mat('patch', 0x4FA3E0, 0.4),  # (the city police's own sky blue)
        'check': kit.mat('check', 0x202020, 0.5),
        'wood': kit.mat('wood', 0x6E5236, 0.8),
        'steel': kit.mat('steel', 0x5E636B, 0.45),
        'red': kit.mat('red', 0xFF2A2A, 0.3),  # (the police lamps: the game swaps these for flashing ones)
        'blue': kit.mat('blue', 0x2A55FF, 0.3),
        'mark': kit.mat('mark', 0xD32F2F, 0.5),  # (the ambulance's band and mark)
        'red2': kit.mat('red2', 0x8E1B1B, 0.6),  # (the fire engine's hose)
    }


def sec(y, z, rx, ry):
    """A section across the car (-Y is the nose): its middle at height z, half its width rx, half its height ry."""
    return ((0, y, z), rx, ry)


def axles(kind):
    y = BUS['axle'] if kind == 'bus' else 1.85 if kind in LONG else 1.45
    return -y, y  # front, rear


def track(kind):
    return BUS['track'] if kind == 'bus' else TRACK_LONG if kind in LONG else TRACK


def wheel_r(kind):
    return BUS['wheel'] if kind == 'bus' else WHEEL_R


# ---------- the parts every car has
def wheels(b, kind):
    yf, yr = axles(kind)
    R = wheel_r(kind)
    for part, y, sides in (('wheel_FL', yf, (1,)), ('wheel_FR', yf, (-1,)), ('wheel_R', yr, (1, -1))):
        for s in sides:
            x, h = s * track(kind), TYRE_W / 2
            b.loft(part, 'rubber', [((x - h, y, R), 0.3, 0.3), ((x - h + 0.03, y, R), R, R),
                                    ((x + h - 0.03, y, R), R, R), ((x + h, y, R), 0.3, 0.3)], n=20)
            face = x + s * (h + 0.01)
            # the rim: a dark well, a bright dish just out of the tyre's face, a hub
            b.loft(part, 'hub', [((face - s * 0.012, y, R), 0.25, 0.25), ((face - s * 0.004, y, R), 0.25, 0.25)], n=14)
            b.loft(part, 'rim', [((face - s * 0.01, y, R), 0.27, 0.27), ((face + s * 0.006, y, R), 0.27, 0.27)], n=16,
                   arc=(0, 360), shell=0.06)
            for k in range(5 if kind != 'truck' else 6):
                a = k * 2 * math.pi / (5 if kind != 'truck' else 6)
                b.seg(part, 'rim', (face, y, R), (face, y + 0.22 * math.cos(a), R + 0.22 * math.sin(a)), 0.06, 0.02, up=(1, 0, 0))
            b.ball(part, 'rim', (face + s * 0.004, y, R), 0.065, 0.45, 1.0, 1.0, n=8, rings=4)


def arches(b, kind, flare=1.0):
    """Round the top of each wheel: a dark well in the flank (the wheel sits in it, not on it) and a lip of paint over the
    tyre, standing a little out of the flank (flare: how far, 0.93 a family car .. 1.04 a wide sports car)."""
    t, R = track(kind), wheel_r(kind)
    out = t + TYRE_W / 2 + 0.01 + (flare - 0.935) * 0.3
    for y in axles(kind):
        for s in (1, -1):
            b.loft('body', 'black', [((s * (t - 0.12), y, R), R + 0.065, R + 0.065), ((s * (t + 0.085), y, R), R + 0.065, R + 0.065)],
                   n=14, arc=(-14, 194), shell=0.07)
            r = R + 0.1
            b.loft('body', 'paint', [((s * (t - 0.1), y, R), r, r), ((s * out, y, R), r - 0.012, r - 0.012)], n=14, arc=(-10, 190), shell=0.04)


def lamps(b, yf, yr, zf, zr, wf=0.9, wr=0.9, xf=0.55, xr=0.6):
    for s in (1, -1):
        # headlights swept round the corners, an amber indicator below; tail lights wrapping the rear corners
        b.seg('body', 'light', (s * (xf - 0.2), yf, zf), (s * (xf + 0.2) * wf, yf + 0.08, zf + 0.01), 0.1, 0.06)
        b.seg('body', 'amber', (s * (xf + 0.12), yf + 0.02, zf - 0.1), (s * (xf + 0.25) * wf, yf + 0.08, zf - 0.1), 0.05, 0.04)
        b.seg('body', 'tail', (s * (xr - 0.2), yr, zr), (s * (xr + 0.22) * wr, yr - 0.08, zr), 0.12, 0.06)


def bumpers(b, yf, yr, z=0.42, w=0.88, m='trim'):
    b.seg('body', m, (-w, yf, z), (w, yf, z), 0.16, 0.14, up=(0, -1, 0))
    b.seg('body', m, (-w, yr, z), (w, yr, z), 0.16, 0.14, up=(0, -1, 0))
    b.seg('body', 'plate', (-0.2, yf - 0.075, z + 0.02), (0.2, yf - 0.075, z + 0.02), 0.11, 0.01, up=(0, -1, 0))
    b.seg('body', 'plate', (-0.2, yr + 0.075, z + 0.1), (0.2, yr + 0.075, z + 0.1), 0.11, 0.01, up=(0, -1, 0))


def sills(b, kind, z=0.36, x=0.84):
    yf, yr = axles(kind)
    for s in (1, -1):
        b.seg('body', 'black', (s * x, yf + 0.5, z), (s * x, yr - 0.5, z), 0.08, 0.1)


def mirrors(b, y, z, x=0.8):
    """Door mirrors: big and simple (a small one on a thin stalk reads as an aerial in the game)."""
    for s in (1, -1):
        b.seg('body', 'black', (s * (x - 0.08), y, z - 0.03), (s * (x + 0.07), y + 0.02, z - 0.01), 0.07, 0.05)
        b.seg('body', 'paint', (s * (x + 0.04), y + 0.03, z + 0.02), (s * (x + 0.2), y + 0.06, z + 0.03), 0.07, 0.12, 0.05, 0.1)


def doors(b, ys, z0, z1, x):
    """The seams of the doors (thin dark lines down the flank) and a handle on each."""
    for s in (1, -1):
        for y in ys:
            b.seg('body', 'black', (s * x, y, z0), (s * x, y, z1), 0.012, 0.012)
        for y0, y1 in zip(ys, ys[1:]):
            b.seg('body', 'chrome', (s * (x + 0.005), y1 - 0.2, z1 - 0.06), (s * (x + 0.005), y1 - 0.08, z1 - 0.06), 0.03, 0.02)


def cabin(b, glass, roof, square=2.6, roof_m='paint'):
    """A glass house over the body and a roof plate over its top (the same as the hypercar's canopy)."""
    b.loft('body', 'window', glass, n=20, square=square)
    b.loft('body', roof_m, roof, n=10, arc=(36, 144), shell=0.03, square=square)


# ---------- the cars
def saloon(b, kind):
    """The sedan (and the taxi, the police cruiser on it): hood, cabin, boot."""
    tub = [sec(-2.32, 0.56, 0.8, 0.13), sec(-2.24, 0.6, 0.86, 0.23), sec(-1.95, 0.66, 0.88, 0.3), sec(-1.1, 0.7, 0.88, 0.33),
           sec(0.0, 0.71, 0.89, 0.34), sec(1.1, 0.72, 0.89, 0.34), sec(1.9, 0.72, 0.88, 0.32), sec(2.22, 0.68, 0.85, 0.26),
           sec(2.32, 0.63, 0.8, 0.16)]
    b.loft('body', 'paint', tub, n=24, square=3.6)
    arches(b, kind, flare=0.935)
    glass = [sec(-1.05, 1.0, 0.8, 0.02), sec(-0.6, 1.17, 0.79, 0.28), sec(-0.2, 1.2, 0.77, 0.36), sec(0.7, 1.2, 0.76, 0.36),
             sec(1.1, 1.12, 0.75, 0.24), sec(1.45, 1.03, 0.74, 0.02)]
    roof = [sec(-0.27, 1.2, 0.774, 0.364), sec(0.75, 1.198, 0.765, 0.362)]
    cabin(b, glass, roof, roof_m='white' if kind == 'police' else 'paint')
    for s in (1, -1):  # the pillars between the windows
        b.seg('body', 'paint' if kind != 'police' else 'white', (s * 0.79, 0.25, 1.04), (s * 0.7, 0.25, 1.47), 0.08, 0.03)  # (leaning in with the glass)
    lamps(b, -2.27, 2.29, 0.72, 0.8)
    b.seg('body', 'black', (-0.36, -2.31, 0.66), (0.36, -2.31, 0.66), 0.12, 0.03, up=(0, -1, 0))  # the grille
    bumpers(b, -2.33, 2.33)
    sills(b, kind)
    mirrors(b, -0.85, 1.05)
    doors(b, [-0.95, 0.25, 1.2], 0.45, 1.0, 0.895)
    if kind == 'taxi':
        # the roof sign: a white box with a band of checks, on two feet
        b.seg('body', 'white', (0, 0.15, 1.55), (0, 0.15, 1.78), 0.62, 0.24, 0.56, 0.2)
        for i in range(-4, 5):
            b.seg('body', 'check' if i % 2 else 'white', (i * 0.065, 0.02, 1.63), (i * 0.065, 0.02, 1.69), 0.065, 0.012)
    if kind == 'police':
        for s in (1, -1):  # the stripe down the flanks
            b.seg('body', 'patch', (s * 0.905, -2.0, 0.8), (s * 0.905, 2.05, 0.8), 0.03, 0.13)
        # the push bar in front of the grille
        for s in (1, -1):
            b.seg('body', 'black', (s * 0.3, -2.42, 0.4), (s * 0.3, -2.42, 0.85), 0.06, 0.06)
        b.seg('body', 'black', (-0.36, -2.43, 0.62), (0.36, -2.43, 0.62), 0.05, 0.05)
        b.seg('body', 'black', (-0.36, -2.43, 0.82), (0.36, -2.43, 0.82), 0.05, 0.05)
        # the light bar: a black base across the roof, the two lamps are parts of their own
        b.seg('body', 'black', (-0.62, 0.1, 1.56), (0.62, 0.1, 1.56), 0.28, 0.06)
        b.seg('siren_r', 'red', (0.04, 0.1, 1.63), (0.58, 0.1, 1.63), 0.24, 0.12)
        b.seg('siren_b', 'blue', (-0.04, 0.1, 1.63), (-0.58, 0.1, 1.63), 0.24, 0.12)


def coupe(b, kind):
    """The sport fastback: a long bonnet, a low cabin sloping to a ducktail."""
    tub = [sec(-2.32, 0.5, 0.78, 0.1), sec(-2.22, 0.55, 0.86, 0.2), sec(-1.85, 0.6, 0.9, 0.26), sec(-0.9, 0.64, 0.9, 0.3),
           sec(0.3, 0.66, 0.9, 0.31), sec(1.3, 0.68, 0.92, 0.32), sec(2.0, 0.7, 0.9, 0.3), sec(2.27, 0.68, 0.84, 0.24),
           sec(2.33, 0.66, 0.78, 0.14)]
    b.loft('body', 'paint', tub, n=24, square=3.4)
    arches(b, kind, flare=1.02)
    glass = [sec(-0.85, 0.92, 0.76, 0.02), sec(-0.45, 1.04, 0.74, 0.18), sec(0.05, 1.07, 0.72, 0.24), sec(0.65, 1.04, 0.7, 0.2),
             sec(1.35, 0.98, 0.66, 0.08), sec(1.8, 0.96, 0.6, 0.02)]
    roof = [sec(-0.12, 1.068, 0.724, 0.244), sec(0.7, 1.04, 0.704, 0.204)]
    cabin(b, glass, roof, square=2.4)
    lamps(b, -2.27, 2.3, 0.64, 0.8, xf=0.52, xr=0.55)
    b.seg('body', 'black', (-0.5, -2.31, 0.5), (0.5, -2.31, 0.5), 0.14, 0.04, up=(0, -1, 0))  # the intake
    bumpers(b, -2.33, 2.34, z=0.38)
    sills(b, kind, z=0.33)
    mirrors(b, -0.7, 0.95)
    doors(b, [-0.8, 0.55], 0.42, 0.92, 0.905)
    b.seg('body', 'black', (-0.7, 2.25, 0.99), (0.7, 2.25, 0.99), 0.14, 0.04)  # the ducktail's lip
    for s in (1, -1):  # twin exhausts and bonnet vents
        b.tube('body', 'chrome', [(s * 0.5, 2.2, 0.36), (s * 0.5, 2.4, 0.36)], [0.05, 0.05], n=8)
        b.seg('body', 'black', (s * 0.3, -1.4, 0.87), (s * 0.3, -0.95, 0.9), 0.2, 0.03)


def gt(b, kind):
    """The super: a long, low front-engined GT — a wedge nose, the cabin set far back, side intakes, a wing on struts."""
    tub = [sec(-2.33, 0.42, 0.78, 0.08), sec(-2.22, 0.46, 0.88, 0.16), sec(-1.8, 0.52, 0.93, 0.22), sec(-0.8, 0.57, 0.94, 0.26),
           sec(0.2, 0.58, 0.9, 0.27), sec(1.2, 0.6, 0.95, 0.29), sec(1.9, 0.62, 0.95, 0.28), sec(2.25, 0.62, 0.9, 0.22),
           sec(2.34, 0.6, 0.84, 0.12)]
    b.loft('body', 'paint', tub, n=24, square=3.6)
    arches(b, kind, flare=1.04)
    glass = [sec(-0.45, 0.8, 0.7, 0.02), sec(-0.05, 0.93, 0.68, 0.16), sec(0.45, 0.96, 0.66, 0.2), sec(1.0, 0.92, 0.6, 0.15),
             sec(1.55, 0.86, 0.5, 0.04)]
    roof = [sec(0.2, 0.958, 0.684, 0.204), sec(0.95, 0.925, 0.61, 0.158)]
    cabin(b, glass, roof, square=2.4)
    for s in (1, -1):
        b.seg('body', 'light', (s * 0.4, -2.2, 0.6), (s * 0.82, -1.95, 0.66), 0.05, 0.04)  # thin swept headlights
        b.seg('body', 'tail', (s * 0.35, 2.33, 0.7), (s * 0.85, 2.27, 0.7), 0.05, 0.05)
        b.seg('body', 'black', (s * 0.945, 0.35, 0.5), (s * 0.945, 0.85, 0.62), 0.03, 0.18, 0.03, 0.12)  # the flank intake
        b.seg('body', 'black', (s * 0.35, 1.95, 0.84), (s * 0.35, 2.05, 1.08), 0.04, 0.1)  # the wing's struts
        b.tube('body', 'chrome', [(s * 0.22, 2.25, 0.38), (s * 0.22, 2.42, 0.38)], [0.05, 0.05], n=8)
    b.seg('body', 'black', (-0.9, 2.06, 1.1), (0.9, 2.06, 1.1), 0.38, 0.04)  # the wing
    b.seg('body', 'black', (-0.9, -2.3, 0.3), (0.9, -2.3, 0.3), 0.26, 0.04)  # the splitter
    b.seg('body', 'black', (-0.5, -2.31, 0.48), (0.5, -2.31, 0.48), 0.1, 0.03, up=(0, -1, 0))  # the intake
    b.seg('body', 'black', (-0.72, 2.2, 0.34), (0.72, 2.2, 0.34), 0.3, 0.08)  # the diffuser
    sills(b, kind, z=0.3, x=0.86)
    mirrors(b, -0.35, 0.86, x=0.78)
    b.seg('body', 'plate', (-0.2, 2.345, 0.52), (0.2, 2.345, 0.52), 0.11, 0.01, up=(0, -1, 0))


def lorry(b, kind):
    """The truck: a short bonnet, a tall cab, a flat bed with low wooden sides."""
    hood = [sec(-2.72, 0.85, 0.86, 0.2), sec(-2.6, 0.9, 0.92, 0.33), sec(-1.6, 0.92, 0.94, 0.36)]
    b.loft('body', 'paint', hood, n=18, square=4.0)
    cab = [sec(-1.65, 1.3, 0.96, 0.78), sec(-0.35, 1.32, 0.96, 0.8)]
    b.loft('body', 'paint', cab, n=18, square=5.0)
    # the windscreen and the side windows: dark panes on the cab's faces
    b.seg('body', 'window', (-0.82, -1.66, 1.55), (0.82, -1.66, 1.55), 0.55, 0.02, up=(0, -1, 0))
    for s in (1, -1):
        b.seg('body', 'window', (s * 0.965, -1.5, 1.6), (s * 0.965, -0.7, 1.6), 0.02, 0.45)
    b.seg('body', 'black', (-0.55, -2.73, 0.95), (0.55, -2.73, 0.95), 0.3, 0.03, up=(0, -1, 0))  # the grille
    for s in (1, -1):
        b.seg('body', 'light', (s * 0.62, -2.74, 0.98), (s * 0.82, -2.73, 0.98), 0.16, 0.03, up=(0, -1, 0))
        b.seg('body', 'tail', (s * 0.6, 2.71, 0.95), (s * 0.85, 2.71, 0.95), 0.12, 0.03, up=(0, -1, 0))
        b.seg('body', 'amber', (s * 0.86, -2.72, 0.78), (s * 0.94, -2.71, 0.78), 0.06, 0.03, up=(0, -1, 0))
        b.seg('body', 'black', (s * 0.98, -1.75, 1.7), (s * 1.12, -1.75, 1.7), 0.05, 0.05)  # mirror arm
        b.seg('body', 'black', (s * 1.14, -1.75, 1.55), (s * 1.14, -1.75, 1.85), 0.08, 0.04)  # tall mirror
        b.seg('body', 'black', (s * 0.97, -1.4, 0.55), (s * 0.97, -0.6, 0.55), 0.05, 0.12)  # the step
    # the chassis and the bed: a dark frame, the deck, wooden sides
    b.seg('body', 'black', (0, -0.4, 0.62), (0, 2.68, 0.62), 1.4, 0.22)
    b.seg('body', 'wood', (0, -0.25, 0.86), (0, 2.68, 0.86), 1.96, 0.1)
    for s in (1, -1):
        b.seg('body', 'wood', (s * 0.96, -0.25, 1.06), (s * 0.96, 2.68, 1.06), 0.06, 0.32)
    b.seg('body', 'wood', (-0.96, 2.66, 1.06), (0.96, 2.66, 1.06), 0.32, 0.06, up=(0, -1, 0))
    b.seg('body', 'steel', (-0.96, -0.28, 1.25), (0.96, -0.28, 1.25), 0.7, 0.06, up=(0, -1, 0))  # the headboard
    arches(b, kind, flare=0.98)
    bumpers(b, -2.78, 2.72, z=0.5, w=0.92, m='steel')


def van(b, kind):
    """The armoured van: a short armoured bonnet, one tall box for the cab and the hold, slits for windows, a ram bumper."""
    hood = [sec(-2.72, 0.9, 0.86, 0.24), sec(-2.6, 0.95, 0.93, 0.36), sec(-1.85, 0.98, 0.96, 0.4)]
    b.loft('body', 'paint', hood, n=18, square=4.5)
    box = [sec(-1.95, 1.4, 0.98, 0.85), sec(2.7, 1.42, 0.98, 0.88)]
    b.loft('body', 'paint', box, n=18, square=6.0)
    b.seg('body', 'window', (-0.75, -1.96, 1.85), (0.75, -1.96, 1.85), 0.22, 0.02, up=(0, -1, 0))  # the windscreen slit
    for s in (1, -1):
        b.seg('body', 'window', (s * 0.985, -1.75, 1.85), (s * 0.985, -1.2, 1.85), 0.02, 0.18)
        for y in (0.2, 1.2, 2.2):  # gun ports
            b.seg('body', 'black', (s * 0.99, y - 0.12, 1.7), (s * 0.99, y + 0.12, 1.7), 0.02, 0.08)
        for y in (-1.0, 0.0, 1.0, 2.0):  # rivet strips (the plates' seams)
            b.seg('body', 'trim', (s * 0.985, y, 0.7), (s * 0.985, y, 2.1), 0.02, 0.03)
        b.seg('body', 'light', (s * 0.6, -2.74, 1.02), (s * 0.82, -2.73, 1.02), 0.12, 0.03, up=(0, -1, 0))
        b.seg('body', 'tail', (s * 0.7, 2.72, 1.0), (s * 0.9, 2.72, 1.0), 0.15, 0.03, up=(0, -1, 0))
        b.seg('body', 'black', (s * 1.0, -1.85, 1.8), (s * 1.1, -1.85, 1.8), 0.05, 0.05)
    b.seg('body', 'black', (-0.5, -2.73, 0.95), (0.5, -2.73, 0.95), 0.28, 0.03, up=(0, -1, 0))  # the grille
    b.seg('body', 'trim', (-0.9, 2.73, 1.45), (0.9, 2.73, 1.45), 1.4, 0.03, up=(0, -1, 0))  # the rear doors' plate
    b.seg('body', 'black', (0, 2.74, 0.75), (0, 2.74, 2.15), 0.02, 0.03)  # their seam
    b.seg('body', 'black', (0, -0.3, 0.55), (0, 2.6, 0.55), 1.6, 0.2)  # the frame under the box
    b.seg('body', 'steel', (0, -0.3, 2.31), (0, 1.5, 2.31), 1.2, 0.04)  # a roof hatch plate
    # the ram bumper: a heavy bar and two uprights
    b.seg('body', 'steel', (-0.95, -2.86, 0.62), (0.95, -2.86, 0.62), 0.22, 0.18, up=(0, -1, 0))
    for s in (1, -1):
        b.seg('body', 'steel', (s * 0.45, -2.88, 0.55), (s * 0.45, -2.8, 1.15), 0.08, 0.08)
    arches(b, kind)
    b.seg('body', 'steel', (-0.92, 2.78, 0.55), (0.92, 2.78, 0.55), 0.16, 0.18, up=(0, -1, 0))


def cab_front(b, kind):
    """The front of an emergency truck: a short bonnet, a tall cab with a windscreen and side windows, lamps, a grille, a
    bumper, mirrors, the light bar on the cab's roof (its two lamps are parts of their own: they flash)."""
    hood = [sec(-2.7, 0.88, 0.86, 0.22), sec(-2.58, 0.93, 0.93, 0.35), sec(-1.75, 0.96, 0.95, 0.38)]
    b.loft('body', 'paint', hood, n=18, square=4.0)
    cab = [sec(-1.8, 1.36, 0.97, 0.8), sec(-0.55, 1.38, 0.97, 0.82)]
    b.loft('body', 'paint', cab, n=18, square=5.0)
    b.seg('body', 'window', (-0.84, -1.81, 1.66), (0.84, -1.81, 1.66), 0.6, 0.02, up=(0, -1, 0))
    b.seg('body', 'black', (-0.55, -2.71, 0.97), (0.55, -2.71, 0.97), 0.3, 0.03, up=(0, -1, 0))  # the grille
    for s in (1, -1):
        b.seg('body', 'window', (s * 0.975, -1.62, 1.7), (s * 0.975, -0.85, 1.7), 0.02, 0.5)
        b.seg('body', 'light', (s * 0.62, -2.72, 1.0), (s * 0.84, -2.71, 1.0), 0.16, 0.03, up=(0, -1, 0))
        b.seg('body', 'amber', (s * 0.86, -2.7, 0.8), (s * 0.94, -2.69, 0.8), 0.06, 0.03, up=(0, -1, 0))
        b.seg('body', 'black', (s * 0.98, -1.85, 1.66), (s * 1.1, -1.85, 1.68), 0.07, 0.05)  # a big mirror on its arm
        b.seg('body', 'black', (s * 1.12, -1.84, 1.52), (s * 1.12, -1.84, 1.86), 0.1, 0.05)
        b.seg('body', 'black', (s * 0.98, -1.5, 0.56), (s * 0.98, -0.75, 0.56), 0.05, 0.12)  # the step
    b.seg('body', 'black', (-0.7, -1.2, 2.21), (0.7, -1.2, 2.21), 0.3, 0.06)  # the light bar's base
    b.seg('siren_r', 'red', (0.05, -1.2, 2.3), (0.66, -1.2, 2.3), 0.26, 0.13)
    b.seg('siren_b', 'blue', (-0.05, -1.2, 2.3), (-0.66, -1.2, 2.3), 0.26, 0.13)
    b.seg('body', 'black', (0, -0.6, 0.6), (0, 2.66, 0.6), 1.5, 0.22)  # the frame under the body


def ambulance(b, kind):
    cab_front(b, kind)
    box = [sec(-0.5, 1.62, 0.99, 1.06), sec(2.68, 1.62, 0.99, 1.06)]
    b.loft('body', 'paint', box, n=18, square=7.0)
    for s in (1, -1):
        b.seg('body', 'mark', (s * 1.0, -0.45, 1.2), (s * 1.0, 2.64, 1.2), 0.02, 0.2)  # the red band round the box
        b.seg('body', 'window', (s * 1.0, 0.1, 2.05), (s * 1.0, 0.9, 2.05), 0.02, 0.38)
        # our medical mark: a red diamond, a white pulse line across it
        y, z = 1.75, 1.95
        b.loft('body', 'mark', [((s * 0.995, y, z), 0.36, 0.36), ((s * 1.012, y, z), 0.36, 0.36)], n=4, square=1.0)
        pts = [(-0.26, 0), (-0.1, 0), (-0.05, 0.14), (0.03, -0.16), (0.1, 0.06), (0.14, 0), (0.26, 0)]
        for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
            b.seg('body', 'white', (s * 1.018, y + y0, z + z0), (s * 1.018, y + y1, z + z1), 0.012, 0.045)
        b.seg('body', 'tail', (s * 0.75, 2.69, 1.0), (s * 0.94, 2.69, 1.0), 0.16, 0.03, up=(0, -1, 0))
        b.seg('body', 'amber', (s * 0.86, 2.69, 2.5), (s * 0.95, 2.69, 2.5), 0.1, 0.03, up=(0, -1, 0))
    b.seg('body', 'mark', (-0.99, 2.69, 1.2), (0.99, 2.69, 1.2), 0.2, 0.02, up=(0, -1, 0))
    b.seg('body', 'black', (0, 2.695, 0.75), (0, 2.695, 2.55), 0.02, 0.02)  # the rear doors' seam
    for s in (1, -1):
        b.seg('body', 'window', (s * 0.2, 2.69, 2.1), (s * 0.72, 2.69, 2.1), 0.36, 0.02, up=(0, -1, 0))
    arches(b, kind, flare=0.96)
    bumpers(b, -2.76, 2.74, z=0.52, w=0.93, m='steel')


def fire_engine(b, kind):
    cab_front(b, kind)
    body = [sec(-0.5, 1.4, 0.98, 0.84), sec(2.66, 1.4, 0.98, 0.84)]
    b.loft('body', 'paint', body, n=18, square=6.0)
    for s in (1, -1):
        for y in (0.05, 1.05, 2.05):  # three shuttered lockers a side: ribbed steel
            b.seg('body', 'steel', (s * 0.985, y - 0.42, 1.36), (s * 0.985, y + 0.42, 1.36), 0.02, 0.9)
            for z in (1.0, 1.18, 1.36, 1.54, 1.72):
                b.seg('body', 'trim', (s * 0.998, y - 0.4, z), (s * 0.998, y + 0.4, z), 0.012, 0.02)
        b.seg('body', 'white', (s * 0.99, -2.6, 1.02), (s * 0.99, -0.52, 1.02), 0.02, 0.1)  # a white band along the cab
        b.seg('body', 'tail', (s * 0.75, 2.67, 1.0), (s * 0.94, 2.67, 1.0), 0.16, 0.03, up=(0, -1, 0))
        # the ladder on the roof: two rails
        b.seg('body', 'chrome', (s * 0.3, -0.9, 2.42), (s * 0.3, 2.75, 2.36), 0.06, 0.08)
        b.seg('body', 'steel', (s * 0.3, 0.2, 2.26), (s * 0.3, 0.2, 2.4), 0.08, 0.08)  # its cradles
        b.seg('body', 'steel', (s * 0.3, 2.2, 2.26), (s * 0.3, 2.2, 2.38), 0.08, 0.08)
    for i in range(12):  # ... and its rungs
        y = -0.8 + i * 0.3
        b.seg('body', 'chrome', (-0.3, y, 2.42 - (y + 0.9) * 0.0165), (0.3, y, 2.42 - (y + 0.9) * 0.0165), 0.04, 0.04)
    # the hose reel at the back, a pump panel
    b.loft('body', 'red2', [((-0.5, 2.5, 1.5), 0.28, 0.28), ((0.5, 2.5, 1.5), 0.28, 0.28)], n=12)
    b.loft('body', 'chrome', [((-0.54, 2.5, 1.5), 0.32, 0.32), ((-0.5, 2.5, 1.5), 0.32, 0.32)], n=12)
    b.loft('body', 'chrome', [((0.5, 2.5, 1.5), 0.32, 0.32), ((0.54, 2.5, 1.5), 0.32, 0.32)], n=12)
    b.seg('body', 'steel', (-0.6, 2.67, 0.95), (0.6, 2.67, 0.95), 0.4, 0.03, up=(0, -1, 0))
    arches(b, kind, flare=0.96)
    bumpers(b, -2.76, 2.74, z=0.52, w=0.93, m='chrome')


def bus(b, kind):
    """The city bus: one long box on big wheels, a band of windows down both flanks, three glass doors on its right (-X),
    a destination board over the windscreen, a red skirt, a box on the roof."""
    L, w, top = BUS['len'] / 2, BUS['half'], BUS['tall']
    box = [sec(-L, 1.65, w - 0.06, 1.25), sec(-L + 0.12, 1.65, w, 1.3), sec(L - 0.12, 1.65, w, 1.3), sec(L, 1.65, w - 0.06, 1.25)]
    b.loft('body', 'paint', box, n=20, square=9.0)
    # the windscreen, wrapped a little round the front corners; the destination board over it; the rear window
    b.seg('body', 'window', (-1.12, -L - 0.01, 1.95), (1.12, -L - 0.01, 1.95), 1.45, 0.02, up=(0, -1, 0))
    b.seg('body', 'black', (-1.12, -L - 0.015, 2.78), (1.12, -L - 0.015, 2.78), 0.3, 0.02, up=(0, -1, 0))
    b.seg('body', 'amber', (-0.9, -L - 0.02, 2.78), (0.9, -L - 0.02, 2.78), 0.18, 0.02, up=(0, -1, 0))
    b.seg('body', 'window', (-1.0, L + 0.01, 2.2), (1.0, L + 0.01, 2.2), 0.8, 0.02, up=(0, -1, 0))
    for s in (1, -1):
        # the windows' band, its pillars, the red skirt under the paint
        b.seg('body', 'window', (s * (w + 0.008), -L + 0.4, 2.15), (s * (w + 0.008), L - 0.35, 2.15), 0.02, 1.05)
        for y in [-L + 0.4 + i * 1.45 for i in range(9)]:
            b.seg('body', 'paint', (s * (w + 0.012), y, 1.62), (s * (w + 0.012), y, 2.68), 0.08, 0.03)
        b.seg('body', 'mark', (s * (w + 0.01), -L + 0.1, 0.72), (s * (w + 0.01), L - 0.1, 0.72), 0.02, 0.5)
        b.seg('body', 'light', (s * 0.75, -L - 0.02, 0.85), (s * 1.08, -L - 0.02, 0.85), 0.14, 0.03, up=(0, -1, 0))
        b.seg('body', 'tail', (s * 0.8, L + 0.02, 0.95), (s * 1.1, L + 0.02, 0.95), 0.3, 0.03, up=(0, -1, 0))
        b.seg('body', 'black', (s * (w + 0.02), -L + 0.35, 2.4), (s * (w + 0.25), -L + 0.15, 2.4), 0.05, 0.05)  # a mirror's arm
        b.seg('body', 'black', (s * (w + 0.27), -L + 0.12, 2.15), (s * (w + 0.27), -L + 0.12, 2.6), 0.1, 0.05)  # the mirror
    # the doors on its right: tall glass between dark frames, a seam down each
    for y in (-L + 1.1, -0.6, L - 2.6):
        b.seg('body', 'window', (-(w + 0.015), y - 0.62, 1.55), (-(w + 0.015), y + 0.62, 1.55), 0.02, 2.2)
        b.seg('body', 'black', (-(w + 0.02), y, 0.45), (-(w + 0.02), y, 2.65), 0.025, 0.03)
        for e in (-0.64, 0.64):
            b.seg('body', 'trim', (-(w + 0.02), y + e, 0.45), (-(w + 0.02), y + e, 2.65), 0.04, 0.05)
    b.seg('body', 'trim', (0, -1.5, top + 0.12), (0, 2.5, top + 0.12), 1.6, 0.24)  # the box on the roof
    bumpers(b, -L - 0.05, L + 0.05, z=0.5, w=1.15, m='black')
    arches(b, kind, flare=0.94)


BODIES = {'sedan': saloon, 'taxi': saloon, 'police': saloon, 'sport': coupe, 'super': gt, 'truck': lorry, 'armor': van, 'amb': ambulance, 'fire': fire_engine, 'bus': bus}


def build(kind, out=None):
    kit.reset()
    b = kit.Body(1.0, materials(), DETAIL)
    BODIES[kind](b, kind)
    wheels(b, kind)
    yf, yr = axles(kind)
    R = wheel_r(kind)
    origins = {'wheel_FL': (track(kind), yf, R), 'wheel_FR': (-track(kind), yf, R), 'wheel_R': (0, yr, R)}
    kit.make_parts(b, origins, keep=('paint',))
    path = kit.export(os.path.join(out or OUT, f'car-{kind}.glb'), {})
    print('wrote', path, len(b.faces), 'faces')


if __name__ == '__main__':
    for kind in [a for a in sys.argv[1:] if a in TYPES] or list(TYPES):
        build(kind, os.environ.get('PREVIEW'))  # (PREVIEW=<folder>: the models go there, for tools/blender/preview.py)

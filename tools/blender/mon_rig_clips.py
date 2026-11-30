# Clips of tools/blender/mon-rig.py made from other clips: the wolf's (mon_kind_wolf.py) cut for a kind of another
# size and another blow's time, so that a new four-legged kind writes down only what is its own. A clip is a table
# (mon_rig_kinds.py: waves, keys, steps); nothing here knows of Blender. Units: metres, seconds, radians.
import copy

METRES = ('f', 'x', 'z')  # the channels that are lengths (the rest are angles)


def sized(clip, s):
    """A clip for a body `s` times as big: its lengths (the hips' and the feet's ways, the stride) `s` times as long."""
    c = copy.deepcopy(clip)
    c['waves'] = [(who, what, mid * s, swing * s, n, at) if what in METRES else (who, what, mid, swing, n, at) for who, what, mid, swing, n, at in c.get('waves', [])]
    c['keys'] = {k: [(t, v * s if k[1] in METRES else v, *how) for t, v, *how in keys] for k, keys in c.get('keys', {}).items()}
    if 'steps' in c:
        c['steps'] = {**c['steps'], 'stride': c['steps']['stride'] * s, 'lift': c['steps']['lift'] * s}
    return c


def timed(clip, marks, length):
    """A one-shot clip played in another time: marks: {the clip's own second: the second it is to be at}, between
    them evenly; length: s it now lasts. A blow's mark is moved so to where the Sim's blow lands."""
    at = sorted({0.0: 0.0, **marks, clip['len']: length}.items())

    def warp(t):
        for (a, a1), (b, b1) in zip(at, at[1:]):
            if t <= b:
                return round(a1 + (b1 - a1) * (t - a) / (b - a), 4)
        return length

    c = copy.deepcopy(clip)
    c['keys'] = {k: [(warp(t), v, *how) for t, v, *how in keys] for k, keys in c['keys'].items()}
    c['len'] = length
    for k in ('hit', 'off', 'land'):
        if k in c:
            c[k] = warp(c[k])
    return c


def paced(clip, length, **steps):
    """A loop in another time, its steps' numbers changed (stride, duty, lift...)."""
    c = copy.deepcopy(clip)
    c['len'] = length
    if steps:
        c['steps'] = {**c['steps'], **steps}
    return c


def more(clip, waves=(), keys=None, drop=()):
    """A clip with channels of the kind's own: waves added, keys put in the place of the clip's own (None: taken
    out); drop: the bones whose channels are taken out first (their waves and keys)."""
    c = copy.deepcopy(clip)
    c['waves'] = [w for w in c.get('waves', []) if w[0] not in drop] + list(waves)
    c['keys'] = {k: v for k, v in c.get('keys', {}).items() if k[0] not in drop}
    for k, v in (keys or {}).items():
        if v is None:
            c['keys'].pop(k, None)
        else:
            c['keys'][k] = v
    if not c['keys']:
        del c['keys']
    if not c['waves']:
        del c['waves']
    return c


def leap(s, wind, time, length=None, high=1.0):
    """A leap (FEATS.leap; the page plays it as `crash`): it gathers itself till `wind` (the mark `off`), flies
    `time` s stretched out, its feet carried (the Sim lifts it, the page puts it there), comes down on its front
    feet at `land`, sinks and stands up. s: its size; high: how much it rears as it leaves (1: a wolf)."""
    a, b = wind, wind + time
    L = length or b + 0.55
    mid, late = a + time * 0.5, a + time * 0.85
    m = lambda v: v * s
    keys = {
        ('hips', 'f'): [(0, 0), (a * 0.75, m(-0.16), 's'), (a, m(0.1), 'in'), (mid, m(0.12), 's'), (b, m(0.1), 's'), (b + 0.12, m(0.16), 'out'), (L, 0, 's')],
        ('hips', 'z'): [(0, 0), (a * 0.75, m(-0.17), 's'), (a, m(0.02), 'in'), (mid, m(0.03), 's'), (b, m(-0.04), 's'), (b + 0.1, m(-0.16), 'out'), (L, 0, 's')],
        ('hips', 'p'): [(0, 0), (a * 0.75, 0.16, 's'), (a, 0.3 * high, 'in'), (mid, 0.05, 's'), (b, -0.22, 's'), (b + 0.12, -0.05, 'out'), (L, 0, 's')],
        ('spine2', 'p'): [(0, 0), (a * 0.75, -0.12, 's'), (a, 0.1, 'in'), (mid, 0.08, 's'), (b, -0.06, 's'), (L, 0, 's')],
        ('chest', 'p'): [(0, 0), (a * 0.75, -0.2, 's'), (a, 0.14, 'in'), (mid, 0.1, 's'), (b, -0.05, 's'), (b + 0.1, -0.14, 'out'), (L, 0, 's')],
        ('neck1', 'p'): [(0, 0), (a * 0.75, 0.1, 's'), (a, -0.2, 'in'), (mid, -0.1, 's'), (b, 0.15, 's'), (b + 0.1, -0.15, 'out'), (L, 0, 's')],
        ('head', 'p'): [(0, 0), (a * 0.75, -0.2, 's'), (a, 0.25, 'in'), (late, 0.3, 's'), (b + 0.08, -0.1, 'in'), (L, 0, 's')],
        ('jaw', 'p'): [(0, 0), (a * 0.75, -0.05, 's'), (mid, -0.6, 's'), (late, -0.7, 's'), (b + 0.05, -0.1, 'in'), (L, 0, 's')],
        ('tail1', 'p'): [(0, 0), (a * 0.75, -0.3, 's'), (mid, 0.35, 's'), (b, 0.2, 's'), (b + 0.15, -0.3, 'out'), (L, 0, 's')],
        ('tail2', 'p'): [(0, 0), (a * 0.75, -0.2, 's'), (mid, 0.25, 's'), (b + 0.2, -0.25, 's'), (L, 0, 's')],
    }
    for leg in ('FL', 'FR', 'HL', 'HR'):
        front = leg[0] == 'F'
        lag = 0.0 if leg[1] == 'L' else 0.03
        # carried from the moment it leaves (the hind feet push off last) till it lands (the front feet first)
        up, down = (a - 0.05 + lag, b - 0.02 + lag) if front else (a + lag, b + 0.05 + lag)
        keys[leg, 'ride'] = [(0, 0), (up - 0.04, 0, 's'), (up + 0.03, 1, 'lin'), (down - 0.05, 1, 's'), (down, 0, 'in'), (L, 0, 's')]
        reach = (0.26 if front else -0.3) * s
        keys[leg, 'f'] = [(0, 0), (up, 0, 's'), (mid, reach, 's'), (down - 0.06, reach * (1.1 if front else 0.3), 's'), (down, 0, 'in'), (L, 0, 's')]
        keys[leg, 'z'] = [(0, 0), (up, 0, 's'), (mid, (0.2 if front else 0.12) * s, 'out'), (down - 0.06, (0.1 if front else 0.14) * s, 's'), (down, 0, 'in'), (L, 0, 's')]
        keys[leg, 'heel'] = [(0, 0), (up, 0.3, 's'), (mid, 0.9 if not front else 0.5, 's'), (down, 0, 'in'), (L, 0, 's')]
        keys[leg, 'toe'] = [(0, 0), (up, 0.1, 's'), (mid, 0.5, 's'), (down, 0, 'in'), (L, 0, 's')]
    return {'len': L, 'off': a, 'land': b, 'keys': keys}


def mirrored(clip):
    """A clip for a body that is the mirror image of the one it was written for: left for right, and what turns
    or goes to the left (yaw, roll, the way aside) the other way."""
    side = lambda n: n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]] if n[-1] in 'LR' else n
    sign = lambda what: -1 if what in ('y', 'r', 'x') else 1
    c = copy.deepcopy(clip)
    if 'waves' in c:
        c['waves'] = [(side(who), what, mid * sign(what), swing * sign(what), n, at) for who, what, mid, swing, n, at in c['waves']]
    if 'keys' in c:
        c['keys'] = {(side(k[0]), k[1]): [(t, v * sign(k[1]), *how) for t, v, *how in keys] for k, keys in c['keys'].items()}
    if 'steps' in c:
        c['steps'] = {**c['steps'], 'land': {side(leg): at for leg, at in c['steps']['land'].items()}}
    return c

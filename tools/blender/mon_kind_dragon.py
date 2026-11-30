# The dragon's line of tools/blender/mon-rig.py: four legs and two wings, 3.6 m to its horns, 5.2 m from wing to
# wing; it stands reared, its neck upright. Its wings are its own bones (three a wing, from the chest: the arm, the
# forearm, the fingers with their skin) and are never still: they breathe as it stands, beat as it goes, rise as
# it draws breath and come down hard as the fire leaves. Its blow is its breath (SPECIES.dragon.shot). It dies as
# a great beast does: its legs give way under it and it comes down on its chest, the neck and the wings last.
# A wing's `r` (roll: its top to the dragon's left) is its beat: + lowers the left wing, - the right one.
# Units: metres, seconds, radians.
from mon_rig_clips import more, paced, sized, timed
from mon_rig_kinds import tail_wave
from mon_kind_wolf import CLIPS as WOLF

S = 2.5  # times the wolf (its legs)
m = lambda v: v * S


def wings(keys, tip=0.06, part=(0.5, 0.3, 0.35)):
    """Both wings by one line of keys [(s, how far down, rad; how)...]: the arm takes the most of it, the forearm and
    the fingers the rest, the fingers a moment late (a wing is a whip)."""
    out = {}
    for s, sign in (('L', 1), ('R', -1)):
        for i, k in enumerate(part):
            out['wing%s%d' % (s, i + 1), 'r'] = [(t + (tip * i / 2 if 0 < n < len(keys) - 1 else 0), v * k * sign, *how) for n, (t, v, *how) in enumerate(keys)]
    return out


def beat(swing, times, at, mid=0.0):
    """The wings beating in a loop: (how far, rad; beats a round; where in the round they are lowest; their middle)."""
    return [('wing%s%d' % (s, i + 1), 'r', mid * k * sign, swing * k * sign, times, at + 0.07 * i) for s, sign in (('L', 1), ('R', -1)) for i, k in enumerate((0.5, 0.3, 0.35))]


WIND, HIT, LEN = 0.45, 0.7, 1.5
BREATH = {
    'len': LEN, 'hit': HIT,
    'keys': {
        ('hips', 'f'): [(0, 0), (WIND, m(-0.07), 's'), (HIT, m(0.1), 'in'), (HIT + 0.3, m(0.08), 's'), (LEN, 0, 's')],
        ('hips', 'z'): [(0, 0), (WIND, m(0.02), 's'), (HIT, m(-0.06), 'in'), (HIT + 0.3, m(-0.05), 's'), (LEN, 0, 's')],
        ('spine2', 'p'): [(0, 0), (WIND, 0.06, 's'), (HIT, -0.06, 'in'), (LEN, 0, 's')],
        ('chest', 'p'): [(0, 0), (WIND, 0.1, 's'), (HIT, -0.12, 'in'), (HIT + 0.3, -0.1, 's'), (LEN, 0, 's')],
        # the neck drawn back like a snake's, then thrown out, the jaws wide: it holds them open while the fire flies
        ('neck1', 'p'): [(0, 0), (WIND, 0.3, 's'), (HIT, -0.5, 'in'), (HIT + 0.35, -0.42, 's'), (LEN, 0, 's')],
        ('neck2', 'p'): [(0, 0), (WIND, 0.22, 's'), (HIT, -0.38, 'in'), (HIT + 0.35, -0.3, 's'), (LEN, 0, 's')],
        ('head', 'p'): [(0, 0), (WIND, -0.35, 's'), (HIT, 0.5, 'in'), (HIT + 0.35, 0.42, 's'), (LEN, 0, 's')],
        ('head', 'y'): [(0, 0), (HIT, 0, 's'), (HIT + 0.12, 0.1, 's'), (HIT + 0.26, -0.1, 's'), (HIT + 0.4, 0, 's')],
        ('jaw', 'p'): [(0, 0.2), (WIND, 0.1, 's'), (HIT - 0.06, -0.5, 'in'), (HIT + 0.35, -0.45, 's'), (HIT + 0.6, 0.2, 's'), (LEN, 0.2, 's')],
        ('tail1', 'p'): [(0, 0), (WIND, 0.2, 's'), (HIT, -0.15, 'in'), (LEN, 0, 's')],
        ('tail2', 'y'): [(0, 0), (WIND, -0.2, 's'), (HIT + 0.05, 0.25, 'in'), (LEN, 0, 's')],
        ('tail3', 'y'): [(0, 0), (WIND + 0.05, -0.25, 's'), (HIT + 0.1, 0.3, 'in'), (LEN, 0, 's')],
        **wings([(0, 0), (WIND, -0.55, 's'), (HIT, 0.75, 'in'), (HIT + 0.3, 0.5, 's'), (LEN, 0, 's')]),
    },
}
T = 1.4
ROAR = {
    # before its charge: the head thrown up, the wings spread to their full; then it drops its head and folds them back
    'len': T, 'hit': 0.7,
    'keys': {
        ('hips', 'z'): [(0, 0), (0.3, m(0.03), 's'), (0.7, m(-0.06), 's'), (1.0, m(-0.06), 's'), (T, 0, 's')],
        ('chest', 'p'): [(0, 0), (0.3, 0.12, 's'), (0.7, -0.14, 's'), (1.0, -0.14, 's'), (T, 0, 's')],
        ('neck1', 'p'): [(0, 0), (0.3, 0.2, 's'), (0.7, -0.6, 's'), (1.0, -0.6, 's'), (T, 0, 's')],
        ('neck2', 'p'): [(0, 0), (0.3, 0.2, 's'), (0.7, -0.4, 's'), (1.0, -0.4, 's'), (T, 0, 's')],
        ('head', 'p'): [(0, 0), (0.3, 0.45, 's'), (0.7, 0.3, 's'), (1.0, 0.3, 's'), (T, 0, 's')],
        ('head', 'y'): [(0, 0), (0.2, 0.12, 's'), (0.35, -0.12, 's'), (0.5, 0.08, 's'), (0.7, 0, 's')],
        ('jaw', 'p'): [(0, 0.2), (0.15, -0.3, 's'), (0.3, -0.55, 's'), (0.5, -0.5, 's'), (0.7, 0.1, 's'), (T, 0.2, 's')],
        ('tail1', 'p'): [(0, 0), (0.3, 0.25, 's'), (0.7, -0.1, 's'), (T, 0, 's')],
        **wings([(0, 0), (0.3, -0.6, 's'), (0.5, -0.5, 's'), (0.7, 0.9, 'in'), (1.0, 0.9, 's'), (T, 0, 's')]),
    },
}
D = 2.4
FALL = {
    'len': D,
    'keys': {
        ('hips', 'z'): [(0, 0), (0.3, m(0.03), 's'), (1.0, m(-0.3), 'in'), (1.12, m(-0.27), 'out'), (1.3, m(-0.31), 'in'), (D, m(-0.31), 's')],
        ('hips', 'p'): [(0, 0), (0.3, 0.08, 's'), (1.0, -0.3, 'in'), (1.4, -0.42, 's'), (D, -0.42, 's')],
        ('hips', 'f'): [(0, 0), (1.0, m(0.06), 's'), (D, m(0.06), 's')],
        ('hips', 'r'): [(0, 0), (1.0, 0.05, 's'), (1.5, 0.12, 's'), (D, 0.12, 's')],
        ('spine2', 'p'): [(0, 0), (1.0, -0.08, 's'), (1.5, -0.12, 's')], ('chest', 'p'): [(0, 0), (0.3, 0.1, 's'), (1.1, -0.12, 's'), (1.6, -0.2, 's')],
        # the neck stays up a moment longer, sways, and comes down last
        ('neck1', 'p'): [(0, 0), (0.3, 0.15, 's'), (1.1, 0.05, 's'), (1.7, -0.44, 'in'), (1.82, -0.39, 'out'), (1.95, -0.44, 'in')],
        ('neck2', 'p'): [(0, 0), (0.3, 0.15, 's'), (1.2, 0.1, 's'), (1.75, -0.45, 'in'), (D, -0.45, 's')],
        ('neck1', 'y'): [(0, 0), (0.6, 0.15, 's'), (1.1, -0.15, 's'), (1.7, 0.2, 's')],
        ('head', 'p'): [(0, 0), (0.3, 0.3, 's'), (1.2, 0.1, 's'), (1.8, 0.75, 'in'), (D, 0.75, 's')],
        ('head', 'r'): [(0, 0), (1.7, 0, 's'), (2.0, 0.35, 's')],
        ('jaw', 'p'): [(0, 0.2), (0.25, -0.5, 'out'), (1.0, -0.2, 's'), (1.8, -0.45, 's'), (D, -0.3, 's')],
        ('tail1', 'p'): [(0, 0), (0.3, 0.2, 's'), (1.0, -0.3, 'in'), (D, -0.3, 's')],
        ('tail2', 'p'): [(0, 0), (1.0, -0.2, 's'), (D, -0.2, 's')], ('tail3', 'p'): [(0, 0), (1.1, -0.15, 's'), (D, -0.15, 's')],
        ('tail2', 'y'): [(0, 0), (0.5, 0.2, 's'), (1.0, -0.15, 's'), (1.5, 0.1, 's')],
        # the wings: thrown up as its legs go, then they sink to the ground on either side of it
        **wings([(0, 0), (0.3, -0.5, 's'), (1.0, 0.5, 'in'), (1.6, 1.25, 's'), (D, 1.3, 's')], tip=0.3),
        **{(leg, 'heel'): [(0, 0), (1.0, 0.3, 's')] for leg in ('FL', 'FR')},
        **{(leg, 'x'): [(0, 0), (1.0, m(0.08) * (1 if leg[1] == 'L' else -1), 's')] for leg in ('FL', 'FR', 'HL', 'HR')},
        **{(leg, 'f'): [(0, 0), (1.0, m(0.08), 's')] for leg in ('FL', 'FR')},
    },
}
NO = ('earL', 'earR')
CLIPS = {
    'idle': more(paced(sized(WOLF['idle'], S), 4.0), drop=NO + ('jaw',), waves=beat(0.14, 1, 0.1) + [('jaw', 'p', 0.2, 0.06, 2, 0.5), ('neck2', 'p', 0, 0.03, 1, 0.3)]),
    'walk': more(paced(sized(WOLF['walk'], S), 1.2, stride=1.45), drop=NO + ('jaw', 'neck1', 'neck2', 'head'),
                 waves=beat(0.1, 2, 0.2, mid=0.15) + [('neck1', 'p', -0.06, 0.04, 2, 0.45), ('head', 'p', 0.05, 0.04, 2, 0.6), ('jaw', 'p', 0.2, 0, 1, 0)]),
    # it runs half flying: the wings beat once to every bound
    'run': more(paced(sized(WOLF['run'], S), 0.6, stride=4.2), drop=NO + ('jaw', 'neck1', 'neck2', 'head'),
                waves=beat(0.55, 1, 0.45, mid=0.1) + [('neck1', 'p', -0.35, 0.06, 1, 0.9), ('neck2', 'p', -0.25, 0.04, 1, 0.95), ('head', 'p', 0.45, 0.05, 1, 0.1), ('jaw', 'p', 0.05, 0.08, 1, 0.5)]),
    'attack': BREATH,
    'roar': ROAR,
    'hit': more(sized(WOLF['hit'], S * 0.7), drop=NO + ('jaw',), keys=wings([(0, 0), (0.1, -0.35, 'out'), (0.4, 0, 's')], tip=0.04)),
    'death': FALL,
}

KIND = {
    'size': 3.0,
    'joints': {
        'hips': (0.12, 0.3, 1.17), 'spine1': (0.13, -0.06, 1.39), 'spine2': (0.14, -0.42, 1.6), 'chest': (0.15, -0.78, 1.82),
        'neck1': (0.15, -1.0, 1.75), 'neck2': (0.15, -1.25, 2.25), 'head': (0.13, -1.38, 2.9), 'nose': (0.13, -1.88, 2.61),
        'jaw': (0.13, -1.47, 2.68), 'chin': (0.13, -1.61, 2.32),
        'tail1': (0.1, 0.55, 1.1), 'tail2': (0.6, 1.2, 0.95), 'tail3': (1.4, 1.7, 0.8), 'tail4': (2.2, 1.5, 0.55), 'tailTip': (2.5, 0.7, 0.2),
        'shoulderL': (0.5, -0.8, 1.6), 'armL': (0.65, -1.05, 1.32), 'forearmL': (0.72, -0.85, 0.96), 'frontFootL': (0.82, -1.38, 0.42),
        'frontToesL': (0.87, -1.6, 0.12), 'frontTipL': (0.87, -1.85, 0.04),
        'shoulderR': (-0.25, -0.8, 1.6), 'armR': (-0.4, -1.05, 1.32), 'forearmR': (-0.45, -0.85, 0.96), 'frontFootR': (-0.55, -1.33, 0.42),
        'frontToesR': (-0.57, -1.55, 0.12), 'frontTipR': (-0.6, -1.8, 0.04),
        'thighL': (0.45, 0.3, 1.1), 'shinL': (0.8, -0.05, 0.74), 'hindFootL': (1.0, 0.55, 0.45), 'hindToesL': (1.1, 0.25, 0.12), 'hindTipL': (1.15, 0.0, 0.05),
        'thighR': (-0.15, 0.3, 1.1), 'shinR': (-0.3, 0.0, 0.74), 'hindFootR': (-0.35, 0.75, 0.45), 'hindToesR': (-0.35, 0.55, 0.12), 'hindTipR': (-0.35, 0.3, 0.05),
        'wingL1': (0.5, -0.7, 1.95), 'wingL2': (0.95, -0.65, 2.6), 'wingL3': (1.3, -0.6, 3.2), 'wingTipL': (2.45, 0.5, 2.1),
        'wingR1': (-0.4, -0.7, 1.95), 'wingR2': (-0.7, -0.7, 2.6), 'wingR3': (-1.0, -0.7, 3.2), 'wingTipR': (-2.55, -0.35, 2.2),
    },
    'bones': [('wingL1', 'chest', 'wingL2', 0.03), ('wingL2', 'wingL1', 'wingL3', 0.02), ('wingL3', 'wingL2', 'wingTipL', 0.02),
              ('wingR1', 'chest', 'wingR2', 0.03), ('wingR2', 'wingR1', 'wingR3', 0.02), ('wingR3', 'wingR2', 'wingTipR', 0.02)],
    # the fingers' skin: a second finger each wing, down to the wing's lower corner
    'flesh': [('wingL3', (1.3, -0.6, 3.2), (1.66, 0.1, 1.4), 0.02), ('wingR3', (-1.0, -0.7, 3.2), (-2.0, -0.4, 1.4), 0.02),
              ('spine2', (0.14, -0.3, 1.2), (0.14, 0.0, 1.0), 0.25), ('chest', (0.15, -0.9, 1.4), (0.15, -1.1, 1.6), 0.2)],
    'clips': CLIPS,
    # its low-poly model is another dragon in shape: a short body far forward, a long straight tail, the wings flat
    # out to its sides
    'low': {'ease': 0.8, 'pace': 0.8,
            # (its long straight tail would stand up as its chest goes down: it is laid along the ground)
            'clips': {'death': more(FALL, keys={('tail1', 'p'): [(0, 0), (0.3, 0.1, 's'), (1.0, 0.34, 'in'), (1.4, 0.44, 's'), (D, 0.44, 's')],
                                               ('tail2', 'p'): [(0, 0), (1.2, 0.05, 's'), (1.7, 0.12, 's')], ('tail3', 'p'): [(0, 0), (1.3, 0.05, 's'), (1.8, 0.1, 's')]})},
            'joints': {
        'hips': (0.0, -0.9, 1.46), 'spine1': (0.0, -1.15, 1.6), 'spine2': (0.0, -1.4, 1.7), 'chest': (0.0, -1.64, 1.8),
        'neck1': (0.0, -1.83, 1.9), 'neck2': (0.0, -2.27, 2.34), 'head': (0.0, -2.47, 2.97), 'nose': (0.0, -3.29, 2.63),
        'jaw': (0.0, -2.61, 2.73), 'chin': (0.0, -2.86, 2.39),
        'tail1': (0.0, -0.61, 1.36), 'tail2': (0.0, 0.36, 1.07), 'tail3': (0.0, 1.34, 0.88), 'tail4': (0.0, 2.31, 0.78), 'tailTip': (0.0, 3.24, 1.07),
        **{(n[:4] + s + n[4:] if n.startswith('wing') and n[4:].isdigit() else n + s): (x * k, y, z) for s, k in (('L', 1), ('R', -1)) for n, (x, y, z) in {
            'shoulder': (0.45, -1.78, 1.66), 'arm': (0.55, -1.95, 1.4), 'forearm': (0.65, -1.75, 1.0), 'frontFoot': (0.78, -2.5, 0.45),
            'frontToes': (0.85, -2.85, 0.12), 'frontTip': (0.85, -3.2, 0.04),
            'thigh': (0.35, -0.9, 1.27), 'shin': (0.6, -1.35, 0.88), 'hindFoot': (0.7, -0.9, 0.58), 'hindToes': (0.75, -1.15, 0.12), 'hindTip': (0.78, -1.4, 0.05),
            'wing1': (0.46, -1.6, 1.95), 'wing2': (0.95, -1.7, 2.63), 'wing3': (1.34, -1.8, 3.27), 'wingTip': (2.6, -1.6, 2.14)}.items()},
    }, 'flesh': [('wingL3', (1.34, -1.8, 3.27), (1.7, -1.9, 1.75), 0.02), ('wingR3', (-1.34, -1.8, 3.27), (-1.7, -1.9, 1.75), 0.02),
                 ('spine2', (0.0, -1.4, 1.3), (0.0, -1.1, 1.2), 0.25)]},
}

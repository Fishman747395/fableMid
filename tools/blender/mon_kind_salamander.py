# The salamander's line of tools/blender/mon-rig.py: a lizard of fire, 2.8 m long and 0.9 m to its crest, its legs
# sprawled out to its sides. It goes as a lizard does: opposite feet together, its body and its long tail bending
# from side to side in one wave. Its blow is a spit of fire from afar (SPECIES.salamander.shot): it coils back, its
# jaws opening, and throws its head forward as the fire leaves. Units: metres, seconds, radians.
from mon_rig_clips import leap, more, sized, timed
from mon_rig_kinds import tail_wave
from mon_kind_wolf import CLIPS as WOLF

S = 0.6  # times the wolf: its legs (its body is as thick as a wolf's: `size` 1)
m = lambda v: v * S


def slither(swing, tail, at=0.25):
    """The wave down its body and tail: each bone a little after the one before it."""
    spine = [(b, 'y', 0, swing * k, 1, at - 0.09 * i) for i, (b, k) in enumerate((('hips', 0.3), ('spine1', -0.6), ('spine2', -0.6), ('chest', 0.9), ('neck1', -0.5), ('head', -0.4)))]
    return spine + tail_wave(tail, at + 0.5, lag=0.14) + [('hips', 'x', 0, m(0.03), 1, at + 0.25)]


TROT = {'FL': 0.0, 'HR': 0.06, 'FR': 0.5, 'HL': 0.56}
WIND, HIT, LEN = 0.32, 0.5, 1.1
SPIT = {
    'len': LEN, 'hit': HIT,
    'keys': {
        ('hips', 'f'): [(0, 0), (WIND, m(-0.1), 's'), (HIT, m(0.14), 'in'), (HIT + 0.15, m(0.12), 'out'), (LEN, 0, 's')],
        ('hips', 'z'): [(0, 0), (WIND, m(0.02), 's'), (HIT, m(-0.05), 'in'), (LEN, 0, 's')],
        # it coils: the body bent one way, the neck the other, the head drawn back and up; then all of it straightens
        ('spine1', 'y'): [(0, 0), (WIND, 0.1, 's'), (HIT, -0.03, 'in'), (LEN, 0, 's')],
        ('spine2', 'y'): [(0, 0), (WIND, 0.1, 's'), (HIT, -0.03, 'in'), (LEN, 0, 's')],
        ('chest', 'y'): [(0, 0), (WIND, -0.2, 's'), (HIT, 0.03, 'in'), (LEN, 0, 's')],
        ('chest', 'p'): [(0, 0), (WIND, 0.07, 's'), (HIT, -0.04, 'in'), (HIT + 0.15, -0.02, 's'), (LEN, 0, 's')],
        ('neck1', 'p'): [(0, 0), (WIND, 0.4, 's'), (HIT, -0.25, 'in'), (HIT + 0.15, -0.12, 'out'), (LEN, 0, 's')],
        ('neck1', 'y'): [(0, 0), (WIND, -0.2, 's'), (HIT, 0.03, 'in'), (LEN, 0, 's')],
        ('neck2', 'p'): [(0, 0), (WIND, 0.3, 's'), (HIT, -0.2, 'in'), (LEN, 0, 's')],
        ('head', 'p'): [(0, 0), (WIND, 0.3, 's'), (HIT, 0.1, 'in'), (HIT + 0.2, 0.05, 's'), (LEN, 0, 's')],
        ('jaw', 'p'): [(0, 0.1), (WIND, -0.25, 's'), (HIT - 0.04, -0.55, 'in'), (HIT + 0.2, -0.5, 's'), (HIT + 0.4, 0.1, 's'), (LEN, 0.1, 's')],
        ('tail1', 'y'): [(0, 0), (WIND, -0.35, 's'), (HIT, 0.3, 'in'), (HIT + 0.25, -0.12, 's'), (LEN, 0, 's')],
        ('tail2', 'y'): [(0, 0), (WIND + 0.04, -0.4, 's'), (HIT + 0.05, 0.35, 'in'), (HIT + 0.3, -0.12, 's'), (LEN, 0, 's')],
        ('tail3', 'y'): [(0, 0), (WIND + 0.08, -0.4, 's'), (HIT + 0.1, 0.4, 'in'), (HIT + 0.35, -0.1, 's'), (LEN, 0, 's')],
        ('tail4', 'y'): [(0, 0), (WIND + 0.12, -0.35, 's'), (HIT + 0.15, 0.4, 'in'), (HIT + 0.4, -0.1, 's'), (LEN, 0, 's')],
    },
}

CLIPS = {
    'idle': {'len': 3.2, 'loop': True, 'waves': [
        ('hips', 'z', m(-0.01), m(0.012), 1, 0.0), ('chest', 'p', 0, 0.02, 1, 0.05), ('neck1', 'y', 0, 0.07, 1, 0.4), ('head', 'y', 0, 0.08, 1, 0.5),
        ('head', 'p', 0, 0.04, 2, 0.3), ('jaw', 'p', 0.12, 0.08, 2, 0.6)] + tail_wave(0.1, 0.2, lag=0.16) + tail_wave(0.03, 0.5, times=2, what='p')},
    'walk': {'len': 0.8, 'loop': True,
             'steps': {'stride': 0.5, 'duty': 0.62, 'lift': 0.05, 'push': 0.3, 'fold': 0.35, 'carry': 0.5, 'land': TROT},
             'waves': slither(0.13, 0.2) + [('hips', 'z', m(-0.02), m(0.008), 2, 0.1), ('jaw', 'p', 0.15, 0, 1, 0)]},
    'run': {'len': 0.3, 'loop': True,
            'steps': {'stride': 0.62, 'duty': 0.5, 'lift': 0.08, 'push': 0.4, 'fold': 0.5, 'carry': 0.4, 'land': TROT},
            'waves': slither(0.14, 0.3) + [('hips', 'z', m(-0.03), m(0.012), 2, 0.1), ('neck1', 'p', 0.08, 0, 1, 0), ('jaw', 'p', -0.1, 0.05, 2, 0)]},
    'attack': SPIT,
    'crash': leap(S, 0.55, 0.5, high=0.5),
    'hit': more(sized(WOLF['hit'], S), drop=('earL', 'earR')),
    # it rolls over on its side, the tail thrashing once
    'death': more(timed(sized(WOLF['death'], S * 0.75), {}, 1.5), drop=('earL', 'earR')),
}

KIND = {
    'size': 1.0,
    'joints': {
        'hips': (0.08, 0.28, 0.46), 'spine1': (0.04, 0.02, 0.48), 'spine2': (0.0, -0.28, 0.51), 'chest': (-0.02, -0.6, 0.55),
        'neck1': (-0.02, -0.79, 0.565), 'neck2': (-0.03, -0.965, 0.565), 'head': (-0.03, -1.12, 0.565), 'nose': (-0.03, -1.4, 0.46),
        'jaw': (-0.03, -1.16, 0.44), 'chin': (-0.03, -1.32, 0.32),
        'tail1': (0.1, 0.44, 0.44), 'tail2': (0.2, 0.75, 0.48), 'tail3': (0.2, 1.08, 0.55), 'tail4': (0.02, 1.33, 0.65), 'tailTip': (-0.45, 1.38, 0.8),
        'shoulderL': (0.15, -0.62, 0.42), 'armL': (0.25, -0.66, 0.36), 'forearmL': (0.44, -0.6, 0.25), 'frontFootL': (0.48, -0.82, 0.14),
        'frontToesL': (0.48, -0.98, 0.05), 'frontTipL': (0.47, -1.12, 0.02),
        'shoulderR': (-0.17, -0.6, 0.42), 'armR': (-0.27, -0.62, 0.36), 'forearmR': (-0.41, -0.55, 0.25), 'frontFootR': (-0.43, -0.74, 0.14),
        'frontToesR': (-0.45, -0.86, 0.05), 'frontTipR': (-0.45, -0.98, 0.02),
        'thighL': (0.2, 0.3, 0.4), 'shinL': (0.42, 0.15, 0.28), 'hindFootL': (0.4, 0.32, 0.12), 'hindToesL': (0.52, 0.22, 0.05), 'hindTipL': (0.62, 0.2, 0.02),
        'thighR': (-0.12, 0.3, 0.4), 'shinR': (-0.42, 0.3, 0.3), 'hindFootR': (-0.42, 0.02, 0.12), 'hindToesR': (-0.5, -0.08, 0.05), 'hindTipR': (-0.58, -0.16, 0.02),
    },
    'clips': CLIPS,
    # its low-poly model lies straight (the tail too), shorter and stouter
    'low': {'pace': 0.7, 'joints': {
        'hips': (0.0, 0.22, 0.47), 'spine1': (0.0, 0.015, 0.49), 'spine2': (0.0, -0.22, 0.52), 'chest': (0.0, -0.465, 0.55),
        'neck1': (0.0, -0.62, 0.565), 'neck2': (0.0, -0.76, 0.575), 'head': (0.0, -0.885, 0.575), 'nose': (0.0, -1.1, 0.465),
        'jaw': (0.0, -0.915, 0.45), 'chin': (0.0, -1.04, 0.325),
        'tail1': (0.0, 0.34, 0.45), 'tail2': (0.0, 0.56, 0.42), 'tail3': (0.0, 0.78, 0.42), 'tail4': (0.0, 0.95, 0.45), 'tailTip': (0.0, 1.1, 0.5),
        **{n + s: (x * k, y, z) for s, k in (('L', 1), ('R', -1)) for n, (x, y, z) in {
            'shoulder': (0.12, -0.5, 0.42), 'arm': (0.2, -0.5, 0.36), 'forearm': (0.36, -0.48, 0.25), 'frontFoot': (0.36, -0.62, 0.13),
            'frontToes': (0.34, -0.74, 0.05), 'frontTip': (0.33, -0.85, 0.02),
            'thigh': (0.15, 0.2, 0.4), 'shin': (0.35, 0.16, 0.3), 'hindFoot': (0.4, 0.03, 0.13), 'hindToes': (0.45, -0.04, 0.05), 'hindTip': (0.5, -0.1, 0.02)}.items()},
    }},
}
KIND['bones'] = []

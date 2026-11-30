# The predator's line of tools/blender/mon-rig.py: a sabre-toothed cat with a crest of spines, 1.3 m. It goes low,
# its head under its shoulders (a stalk), lashes its tail, and strikes as a cat does: it rears a little, a front
# paw raised, and comes down on her with the paw and the fangs together. Units: metres, seconds, radians.
from mon_rig_clips import leap, more, paced, sized, timed
from mon_rig_kinds import tail_wave
from mon_kind_wolf import CLIPS as WOLF

S = 1.3  # times the wolf
WIND, HIT, LEN = 0.17, 0.28, 0.8
m = lambda v: v * S
ATTACK = more(
    timed(sized(WOLF['attack'], S * 0.8), {0.3: HIT}, LEN), drop=('earL', 'earR', 'FR'),
    keys={
        ('head', 'y'): None, ('neck1', 'y'): None, ('head', 'r'): None,
        # it rears (the chest up, the fangs raised), then stabs down
        ('chest', 'p'): [(0, 0), (WIND, 0.2, 's'), (HIT, -0.22, 'in'), (0.42, -0.14, 's'), (LEN, 0, 's')],
        # (rearing, its left paw leaves the ground with the chest, and comes down as it strikes)
        ('FL', 'ride'): [(0, 0), (0.05, 0, 's'), (WIND, 0.8, 's'), (HIT - 0.02, 0, 'in')],
        ('spine2', 'p'): [(0, 0), (WIND, 0.1, 's'), (HIT, -0.06, 'in'), (LEN, 0, 's')],
        ('neck1', 'p'): [(0, 0), (WIND, 0.22, 's'), (HIT, -0.46, 'in'), (0.42, -0.36, 'out'), (LEN, 0, 's')],
        ('neck2', 'p'): [(0, 0), (WIND, 0.16, 's'), (HIT, -0.2, 'in'), (0.42, -0.14, 'out'), (LEN, 0, 's')],
        ('head', 'p'): [(0, 0), (WIND, 0.4, 's'), (HIT, -0.4, 'in'), (0.42, -0.28, 's'), (LEN, 0, 's')],
        ('jaw', 'p'): [(0, 0), (WIND, -0.55, 's'), (HIT - 0.03, -0.6, 's'), (HIT + 0.03, 0.15, 'in'), (0.45, 0.15, 's'), (0.6, -0.15, 's'), (LEN, 0, 's')],
        # the right paw: lifted high beside the head, brought down before it, claws first
        ('FR', 'z'): [(0, 0), (0.06, 0, 's'), (WIND, m(0.42), 'out'), (HIT - 0.01, 0, 'in'), (0.5, 0, 's'), (0.6, m(0.06), 'out'), (0.7, 0, 'in')],
        ('FR', 'f'): [(0, 0), (0.06, 0, 's'), (WIND, m(0.1), 's'), (HIT - 0.01, m(0.36), 'in'), (0.5, m(0.36), 's'), (0.7, 0, 's')],
        ('FR', 'x'): [(0, 0), (WIND, m(-0.08), 's'), (HIT - 0.01, m(0.06), 'in'), (0.7, 0, 's')],
        ('FR', 'heel'): [(0, 0), (0.06, 0, 's'), (WIND, -0.5, 's'), (HIT - 0.01, 0, 'in'), (0.5, 0, 's'), (0.6, 0.4, 'out'), (0.7, 0, 'in')],
        ('FR', 'toe'): [(0, 0), (0.06, 0, 's'), (WIND, -0.6, 's'), (HIT - 0.01, 0, 'in'), (0.5, 0, 's'), (0.6, 0.25, 'out'), (0.7, 0, 'in')],
        ('tail1', 'y'): [(0, 0), (WIND, 0.3, 's'), (HIT, -0.35, 'in'), (0.5, 0.2, 's'), (LEN, 0, 's')],
        ('tail3', 'y'): [(0, 0), (WIND + 0.04, 0.4, 's'), (HIT + 0.05, -0.45, 'in'), (0.55, 0.25, 's'), (LEN, 0, 's')],
    })

LASH = tail_wave(0.16, 0.2, times=2, lag=0.16) + [('tail4', 'p', 0, 0.12, 3, 0.1)]
STALK = [('hips', 'z', m(-0.05), 0, 1, 0), ('chest', 'p', -0.07, 0, 1, 0), ('neck1', 'p', -0.12, 0, 1, 0), ('head', 'p', 0.16, 0, 1, 0),
         ('shoulderL', 'p', 0, 0.1, 1, 0.2), ('shoulderR', 'p', 0, 0.1, 1, 0.7)]

CLIPS = {
    'idle': more(paced(sized(WOLF['idle'], S), 3.4), drop=('earL', 'earR', 'tail1', 'tail2', 'tail3', 'tail4'), waves=LASH + [('jaw', 'p', 0.05, 0, 1, 0)]),
    'walk': more(paced(sized(WOLF['walk'], S), 1.0, stride=0.95), drop=('earL', 'earR'), waves=STALK),
    'run': more(paced(sized(WOLF['run'], S), 0.4667, stride=2.9), drop=('earL', 'earR')),
    'attack': ATTACK,
    'crash': leap(S * 0.68, 0.55, 0.5, high=1.2),
    'hit': more(sized(WOLF['hit'], S), drop=('earL', 'earR')),
    'death': more(sized(WOLF['death'], S), drop=('earL', 'earR')),
}

KIND = {
    'size': S,
    'joints': {
        'hips': (0.03, 0.36, 0.69), 'spine1': (0.03, 0.155, 0.73), 'spine2': (0.02, -0.08, 0.77), 'chest': (0.01, -0.31, 0.81),
        'neck1': (0.0, -0.5, 0.83), 'neck2': (-0.04, -0.655, 0.87), 'head': (-0.07, -0.795, 0.885), 'nose': (-0.14, -1.02, 0.78),
        'jaw': (-0.09, -0.87, 0.69), 'chin': (-0.13, -0.96, 0.615),
        'tail1': (0.0, 0.51, 0.69), 'tail2': (-0.08, 0.69, 0.58), 'tail3': (-0.17, 0.9, 0.615), 'tail4': (-0.2, 1.0, 0.82), 'tailTip': (-0.02, 0.82, 1.01),
        'shoulderL': (0.13, -0.385, 0.77), 'armL': (0.2, -0.5, 0.565), 'forearmL': (0.27, -0.3, 0.41), 'frontFootL': (0.36, -0.52, 0.155),
        'frontToesL': (0.38, -0.64, 0.05), 'frontTipL': (0.38, -0.76, 0.02),
        'shoulderR': (-0.1, -0.385, 0.77), 'armR': (-0.17, -0.51, 0.565), 'forearmR': (-0.22, -0.32, 0.41), 'frontFootR': (-0.3, -0.62, 0.155),
        'frontToesR': (-0.32, -0.75, 0.05), 'frontTipR': (-0.33, -0.88, 0.02),
        'thighL': (0.13, 0.385, 0.59), 'shinL': (0.2, 0.2, 0.41), 'hindFootL': (0.27, 0.615, 0.31), 'hindToesL': (0.32, 0.46, 0.06), 'hindTipL': (0.33, 0.33, 0.02),
        'thighR': (-0.11, 0.385, 0.59), 'shinR': (-0.18, 0.2, 0.41), 'hindFootR': (-0.24, 0.615, 0.31), 'hindToesR': (-0.29, 0.46, 0.06), 'hindTipR': (-0.3, 0.33, 0.02),
    },
    'bones': [],
    'flesh': [('chest', (0.02, -0.35, 0.55), (0.02, -0.5, 0.6), 0.08), ('spine2', (0.02, -0.1, 0.55), (0.02, 0.1, 0.55), 0.08)],
    'clips': CLIPS,
    # its low-poly model stands straight on straight legs, and has two tails (one bone chain between them moves both)
    'low': {'ease': 0.72, 'pace': 0.72, 'joints': {
        'hips': (0.0, 0.435, 0.715), 'spine1': (0.0, 0.19, 0.75), 'spine2': (0.0, -0.1, 0.78), 'chest': (0.0, -0.38, 0.82),
        'neck1': (0.0, -0.61, 0.84), 'neck2': (0.0, -0.78, 0.86), 'head': (0.0, -0.96, 0.89), 'nose': (0.0, -1.24, 0.78),
        'jaw': (0.0, -1.06, 0.68), 'chin': (0.0, -1.17, 0.61),
        'tail1': (0.0, 0.52, 0.6), 'tail2': (0.0, 0.7, 0.55), 'tail3': (0.0, 0.88, 0.5), 'tail4': (0.0, 1.05, 0.5), 'tailTip': (0.0, 1.22, 0.56),
        **{n + s: (x * k, y, z) for s, k in (('L', 1), ('R', -1)) for n, (x, y, z) in {
            'shoulder': (0.12, -0.47, 0.78), 'arm': (0.17, -0.54, 0.575), 'forearm': (0.19, -0.45, 0.42), 'frontFoot': (0.2, -0.56, 0.155),
            'frontToes': (0.21, -0.645, 0.045), 'frontTip': (0.21, -0.77, 0.02),
            'thigh': (0.12, 0.42, 0.59), 'shin': (0.16, 0.28, 0.42), 'hindFoot': (0.18, 0.435, 0.26), 'hindToes': (0.19, 0.35, 0.05), 'hindTip': (0.19, 0.225, 0.02)}.items()},
    }, 'flesh': [('chest', (0.0, -0.4, 0.55), (0.0, -0.55, 0.6), 0.08), ('spine2', (0.0, -0.1, 0.55), (0.0, 0.1, 0.55), 0.08),
                 ('tail1', (0.03, 0.55, 0.680), (0.1, 0.68, 0.655), 0.03),
                 ('tail1', (0.03, 0.55, 0.420), (0.1, 0.68, 0.415), 0.03),
                 ('tail1', (-0.03, 0.55, 0.680), (-0.1, 0.68, 0.655), 0.03),
                 ('tail1', (-0.03, 0.55, 0.420), (-0.1, 0.68, 0.415), 0.03),
                 ('tail2', (0.1, 0.68, 0.655), (0.2, 0.85, 0.630), 0.03),
                 ('tail2', (0.1, 0.68, 0.415), (0.2, 0.85, 0.410), 0.03),
                 ('tail2', (-0.1, 0.68, 0.655), (-0.2, 0.85, 0.630), 0.03),
                 ('tail2', (-0.1, 0.68, 0.415), (-0.2, 0.85, 0.410), 0.03),
                 ('tail3', (0.2, 0.85, 0.630), (0.31, 1.03, 0.605), 0.03),
                 ('tail3', (0.2, 0.85, 0.410), (0.31, 1.03, 0.405), 0.03),
                 ('tail3', (-0.2, 0.85, 0.630), (-0.31, 1.03, 0.605), 0.03),
                 ('tail3', (-0.2, 0.85, 0.410), (-0.31, 1.03, 0.405), 0.03),
                 ('tail4', (0.31, 1.03, 0.605), (0.42, 1.22, 0.580), 0.03),
                 ('tail4', (0.31, 1.03, 0.405), (0.42, 1.22, 0.400), 0.03),
                 ('tail4', (-0.31, 1.03, 0.605), (-0.42, 1.22, 0.580), 0.03),
                 ('tail4', (-0.31, 1.03, 0.405), (-0.42, 1.22, 0.400), 0.03)]},
}

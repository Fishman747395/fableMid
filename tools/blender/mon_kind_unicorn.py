# The unicorn's line of tools/blender/mon-rig.py: a white horse in gilt harness with a long horn, 2.1 m to the top of
# its mane. It moves as a horse (the nightmare's HORSE clips), and its blow is the horn's: it rears, then comes down
# with its neck thrown low and its chin tucked in, the horn driven forward into her. Before it charges
# (FEATS.charge) it lowers the horn and scrapes the ground with a front hoof. Units: metres, seconds, radians.
from mon_rig_clips import more, sized
from mon_kind_nightmare import HORSE, rear, S as HORSE_S

S = 1.85  # times the wolf
m = lambda v: v * S
HIT, LEN = 0.6, 1.3
GORE = more(rear(0.38, HIT, LEN, high=0.5, reach=0.3, drive=-0.8), keys={
    ('neck2', 'p'): [(0, 0), (0.38, 0.12, 's'), (HIT, -0.5, 'in'), (HIT + 0.2, -0.38, 'out'), (LEN, 0, 's')],
    ('head', 'p'): [(0, 0), (0.38, 0.25, 's'), (HIT, -0.35, 'in'), (HIT + 0.2, -0.2, 's'), (LEN, 0, 's')],
    ('chest', 'p'): [(0, 0), (0.38, 0.1, 's'), (HIT, -0.14, 'in'), (LEN, 0, 's')],
})
T = 1.2
PAW = {
    'len': T, 'hit': 0.7,
    'keys': {
        ('hips', 'f'): [(0, 0), (0.5, m(-0.05), 's'), (0.9, m(-0.05), 's'), (T, 0, 's')],
        ('hips', 'z'): [(0, 0), (0.5, m(-0.03), 's'), (0.9, m(-0.03), 's'), (T, 0, 's')],
        ('chest', 'p'): [(0, 0), (0.5, -0.06, 's'), (0.9, -0.06, 's'), (T, 0, 's')],
        ('neck1', 'p'): [(0, 0), (0.15, 0.12, 's'), (0.6, -0.62, 's'), (0.9, -0.62, 's'), (T, 0, 's')],
        ('neck2', 'p'): [(0, 0), (0.15, 0.08, 's'), (0.65, -0.36, 's'), (0.9, -0.36, 's'), (T, 0, 's')],
        ('head', 'p'): [(0, 0), (0.2, 0.2, 's'), (0.7, -0.3, 's'), (0.9, -0.3, 's'), (T, 0, 's')],
        ('head', 'y'): [(0, 0), (0.2, 0.12, 's'), (0.4, -0.12, 's'), (0.6, 0.06, 's'), (0.8, 0, 's')],
        ('tail1', 'p'): [(0, 0), (0.3, 0.35, 's'), (0.6, 0.1, 's'), (0.8, 0.4, 's'), (T, 0, 's')],
        ('tail2', 'y'): [(0, 0), (0.25, 0.3, 's'), (0.5, -0.3, 's'), (0.75, 0.25, 's'), (T, 0, 's')],
        # the right hoof scrapes the ground twice
        ('FR', 'f'): [(0, 0), (0.14, m(0.2), 's'), (0.32, m(-0.06), 'in'), (0.46, m(0.2), 's'), (0.64, m(-0.06), 'in'), (0.8, 0, 's')],
        ('FR', 'z'): [(0, 0), (0.08, m(0.13), 'out'), (0.15, m(0.015), 'in'), (0.32, m(0.01), 's'), (0.39, m(0.13), 'out'), (0.47, m(0.015), 'in'), (0.64, m(0.01), 's'), (0.72, m(0.05), 'out'), (0.8, 0, 'in')],
        ('FR', 'heel'): [(0, 0), (0.08, 0.9, 'out'), (0.15, 0.15, 'in'), (0.32, 0.3, 's'), (0.39, 0.9, 'out'), (0.47, 0.15, 'in'), (0.64, 0.3, 's'), (0.8, 0, 's')],
    },
}

CLIPS = {
    **{name: sized(c, S / HORSE_S) for name, c in HORSE.items()},
    'attack': sized(GORE, S / HORSE_S),
    'roar': PAW,
}
CLIPS = {k: CLIPS[k] for k in ('idle', 'walk', 'run', 'attack', 'roar', 'hit', 'death')}

KIND = {
    'size': S,
    'joints': {
        'hips': (-0.02, 0.27, 1.37), 'spine1': (-0.02, 0.04, 1.31), 'spine2': (-0.02, -0.2, 1.28), 'chest': (-0.03, -0.42, 1.32),
        'neck1': (-0.03, -0.55, 1.35), 'neck2': (-0.05, -0.66, 1.65), 'head': (-0.07, -0.74, 1.9), 'nose': (-0.08, -0.85, 1.59),
        'tail1': (-0.02, 0.42, 1.41), 'tail2': (-0.03, 0.64, 1.52), 'tail3': (-0.1, 0.95, 1.24), 'tail4': (-0.18, 1.06, 0.85), 'tailTip': (-0.2, 0.87, 0.32),
        'shoulderL': (0.08, -0.46, 1.27), 'armL': (0.15, -0.75, 1.04), 'forearmL': (0.17, -0.52, 0.85), 'frontFootL': (0.2, -0.56, 0.46),
        'frontToesL': (0.21, -0.64, 0.06), 'frontTipL': (0.21, -0.77, 0.02),
        'shoulderR': (-0.12, -0.46, 1.27), 'armR': (-0.2, -0.7, 1.04), 'forearmR': (-0.26, -0.46, 0.85), 'frontFootR': (-0.32, -0.48, 0.46),
        'frontToesR': (-0.36, -0.54, 0.06), 'frontTipR': (-0.36, -0.67, 0.02),
        'thighL': (0.17, 0.29, 1.16), 'shinL': (0.25, 0.16, 0.9), 'hindFootL': (0.33, 0.45, 0.54), 'hindToesL': (0.38, 0.34, 0.06), 'hindTipL': (0.38, 0.2, 0.02),
        'thighR': (-0.15, 0.33, 1.16), 'shinR': (-0.19, 0.22, 0.9), 'hindFootR': (-0.23, 0.52, 0.54), 'hindToesR': (-0.25, 0.43, 0.06), 'hindTipR': (-0.25, 0.29, 0.02),
    },
    'flesh': [('spine2', (-0.02, -0.2, 1.0), (-0.02, 0.1, 1.0), 0.2), ('chest', (-0.03, -0.45, 1.05), (-0.03, -0.62, 1.12), 0.15),
              ('head', (-0.09, -0.84, 1.87), (-0.14, -1.12, 2.05), 0.03)],  # (the horn is the head's)
    'clips': CLIPS,
    # its low-poly model: a lower back, the head held further forward, a tail that streams back and down
    'low': {'ease': 0.7, 'pace': 0.9, 'joints': {
        'hips': (0.0, 0.25, 1.15), 'spine1': (0.0, 0.07, 1.13), 'spine2': (0.0, -0.13, 1.17), 'chest': (0.0, -0.35, 1.25),
        'neck1': (0.0, -0.47, 1.27), 'neck2': (0.0, -0.61, 1.61), 'head': (0.0, -0.72, 1.86), 'nose': (0.0, -1.03, 1.4),
        'tail1': (0.0, 0.3, 1.16), 'tail2': (0.0, 0.55, 1.2), 'tail3': (-0.02, 0.76, 0.95), 'tail4': (-0.04, 0.88, 0.65), 'tailTip': (-0.05, 1.0, 0.42),
        'thighL': (0.1, 0.25, 1.0), 'thighR': (-0.1, 0.27, 1.0),
    }, 'flesh': [('spine2', (0.0, -0.2, 0.9), (0.0, 0.1, 0.9), 0.15), ('chest', (0.0, -0.4, 0.95), (0.0, -0.55, 1.05), 0.12),
                 ('head', (0.0, -0.85, 1.82), (0.0, -0.98, 2.09), 0.03)]},
}

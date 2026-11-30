# The cerberus' line of tools/blender/mon-rig.py: a hound of three heads, 2.2 m to its ears. Its middle head is the
# common skeleton's; the two others are its own bones (a neck, a head and a jaw each). Its right head looks out to
# its right side as it stands: biting, it swings round to the front and snaps a moment after the two others.
# Its model's mouths are open as it stands: a jaw's 0 is open, +0.4 shut. Units: metres, seconds, radians.
from mon_rig_clips import leap, more, paced, sized, timed
from mon_kind_wolf import CLIPS as WOLF

S = 2.2  # times the wolf
HEADS = ('', 'L', 'R')
SHUT = 0.42  # rad a jaw is shut by


def jaws(keys, lag=(0, 0.02, 0.05)):
    """The three jaws by the same keys, the left head's a moment after the middle one's, the right's after that."""
    return {('jaw' + h, 'p'): [(t + (d if 0 < i < len(keys) - 1 else 0), v, *how) for i, (t, v, *how) in enumerate(keys)] for h, d in zip(HEADS, lag)}


WIND, HIT, LEN = 0.22, 0.35, 0.9667
ATTACK = more(
    timed(sized(WOLF['attack'], S * 0.72), {0.3: HIT}, LEN), drop=('jaw', 'earL', 'earR'),
    keys={
        ('head', 'y'): [(0, 0), (WIND, -0.08, 's'), (HIT, 0.1, 'in'), (0.5, 0.2, 'out'), (LEN, 0, 's')], ('neck1', 'y'): None,
        ('head', 'r'): [(0, 0), (HIT, 0, 's'), (0.42, -0.18, 'out'), (0.5, 0.1, 's'), (0.65, 0, 's')],
        ('neck1', 'p'): [(0, 0), (WIND, 0.1, 's'), (HIT, -0.4, 'in'), (0.5, -0.32, 'out'), (LEN, 0, 's')],
        ('neck2', 'p'): [(0, 0), (WIND, 0.12, 's'), (HIT, -0.24, 'in'), (0.5, -0.18, 'out'), (LEN, 0, 's')],
        # the left head: drawn back and up, then down and in on her with the middle one
        ('neckL', 'p'): [(0, 0), (WIND, 0.16, 's'), (HIT, -0.26, 'in'), (0.5, -0.2, 'out'), (LEN, 0, 's')],
        ('neckL', 'y'): [(0, 0), (WIND, 0.12, 's'), (HIT, -0.3, 'in'), (0.5, -0.24, 'out'), (LEN, 0, 's')],
        ('headL', 'p'): [(0, 0), (WIND, -0.22, 's'), (HIT - 0.04, 0.36, 'in'), (HIT, 0.16, 'in'), (0.5, 0.1, 's'), (LEN, 0, 's')],
        ('headL', 'r'): [(0, 0), (HIT, 0, 's'), (0.43, 0.2, 'out'), (0.52, -0.1, 's'), (0.68, 0, 's')],
        # the right head: it looks out to the side; it swings round to the front and snaps last
        ('neckR', 'y'): [(0, 0), (WIND, -0.2, 's'), (HIT + 0.04, 0.85, 'in'), (0.55, 0.75, 'out'), (LEN, 0, 's')],
        ('neckR', 'p'): [(0, 0), (WIND, 0.14, 's'), (HIT + 0.04, -0.2, 'in'), (0.55, -0.15, 'out'), (LEN, 0, 's')],
        ('headR', 'y'): [(0, 0), (WIND, -0.1, 's'), (HIT + 0.04, 0.4, 'in'), (0.55, 0.3, 'out'), (LEN, 0, 's')],
        ('headR', 'p'): [(0, 0), (WIND, -0.2, 's'), (HIT, 0.3, 'in'), (HIT + 0.04, 0.12, 'in'), (0.55, 0.08, 's'), (LEN, 0, 's')],
        **jaws([(0, 0.15), (WIND * 0.7, 0.05, 's'), (HIT - 0.05, -0.34, 'in'), (HIT, SHUT, 'in'), (0.5, SHUT, 's'), (0.68, 0.0, 's'), (LEN, 0.15, 's')]),
    })

CRASH = more(leap(S, 0.55, 0.5, high=0.8), drop=('jaw',), keys={
    ('neckL', 'p'): [(0, 0), (0.41, 0.12, 's'), (0.55, -0.18, 'in'), (0.8, -0.08, 's'), (1.05, 0.14, 's'), (1.15, -0.2, 'out'), (1.6, 0, 's')],
    ('neckR', 'p'): [(0, 0), (0.41, 0.12, 's'), (0.55, -0.18, 'in'), (0.8, -0.08, 's'), (1.05, 0.14, 's'), (1.15, -0.2, 'out'), (1.6, 0, 's')],
    ('neckR', 'y'): [(0, 0), (0.55, 0.3, 's'), (1.05, 0.7, 's'), (1.2, 0.6, 's'), (1.6, 0, 's')],
    ('neckL', 'y'): [(0, 0), (0.55, -0.1, 's'), (1.05, -0.25, 's'), (1.6, 0, 's')],
    **jaws([(0, 0.15), (0.4, 0.2, 's'), (0.8, -0.3, 's'), (1.0, -0.36, 's'), (1.1, SHUT, 'in'), (1.3, SHUT, 's'), (1.6, 0.15, 's')]),
})

# the two side heads live their own lives: they look about and pant out of step with the middle one
SIDES = [
    ('neckL', 'y', 0.03, 0.09, 1, 0.15), ('headL', 'y', 0, 0.08, 1, 0.3), ('headL', 'p', 0, 0.04, 2, 0.6), ('neckL', 'p', 0, 0.03, 1, 0.7),
    ('neckR', 'y', 0.05, 0.12, 1, 0.65), ('headR', 'y', 0, 0.1, 1, 0.8), ('headR', 'p', 0, 0.05, 2, 0.1), ('neckR', 'p', 0, 0.035, 1, 0.25),
    ('jaw', 'p', 0.15, 0.06, 3, 0.0), ('jawL', 'p', 0.17, 0.07, 3, 0.4), ('jawR', 'p', 0.12, 0.07, 3, 0.75),
]
# going, the side heads are carried a little lower and bob with the steps
CARRY = [('neckL', 'p', -0.1, 0.03, 2, 0.5), ('neckR', 'p', -0.1, 0.03, 2, 0.0), ('headL', 'p', 0.08, 0.02, 2, 0.7), ('headR', 'p', 0.08, 0.02, 2, 0.2),
         ('neckR', 'y', 0.25, 0.05, 1, 0.3), ('jaw', 'p', 0.2, 0.05, 2, 0.0), ('jawL', 'p', 0.22, 0.05, 2, 0.3), ('jawR', 'p', 0.18, 0.05, 2, 0.6)]
STRUCK = {
    ('neckL', 'y'): [(0, 0), (0.09, 0.22, 'out'), (0.4, 0, 's')], ('neckR', 'y'): [(0, 0), (0.1, -0.2, 'out'), (0.4, 0, 's')],
    ('headL', 'p'): [(0, 0), (0.08, -0.25, 'out'), (0.4, 0, 's')], ('headR', 'p'): [(0, 0), (0.09, -0.25, 'out'), (0.4, 0, 's')],
    **jaws([(0, 0.15), (0.08, -0.2, 'out'), (0.4, 0.15, 's')], lag=(0, 0, 0)),
}
DYING = {
    ('neckL', 'p'): [(0, 0), (0.2, 0.2, 's'), (0.62, -0.1, 's'), (1.0, -0.3, 's')], ('neckR', 'p'): [(0, 0), (0.25, 0.25, 's'), (0.7, -0.1, 's'), (1.1, -0.25, 's')],
    ('neckL', 'y'): [(0, 0), (0.66, -0.3, 's'), (0.82, 0.1, 'in'), (1.07, 0.05, 's')], ('neckR', 'y'): [(0, 0), (0.5, 0.3, 's'), (0.9, 0.5, 's')],
    ('headL', 'p'): [(0, 0), (0.2, -0.2, 's'), (1.1, 0.2, 's')], ('headR', 'p'): [(0, 0), (0.25, -0.25, 's'), (1.15, 0.15, 's')],
    **jaws([(0, 0.15), (0.2, -0.3, 'out'), (0.6, 0.0, 's'), (0.8, -0.3, 'out'), (1.2, -0.1, 's')], lag=(0, 0.04, 0.08)),
}

CLIPS = {
    'idle': more(paced(sized(WOLF['idle'], S), 3.6), drop=('jaw', 'earL', 'earR'), waves=SIDES),
    'walk': more(paced(sized(WOLF['walk'], S), 1.0333, stride=1.5), drop=('earL', 'earR', 'jaw'), waves=CARRY),
    'run': more(paced(sized(WOLF['run'], S), 0.5667, stride=4.0), drop=('earL', 'earR', 'jaw'), waves=CARRY + [('neck1', 'y', 0.08, 0, 1, 0), ('head', 'y', 0.2, 0, 1, 0)]),
    'attack': ATTACK,
    'crash': CRASH,
    'hit': more(sized(WOLF['hit'], S), drop=('jaw', 'earL', 'earR'), keys=STRUCK),
    'death': more(timed(sized(WOLF['death'], S), {}, 1.7), drop=('jaw', 'earL', 'earR'), keys={k: [(t * 1.7 / 1.4, v, *h) for t, v, *h in ks] for k, ks in DYING.items()}),
}

KIND = {
    'size': S,
    'joints': {
        'hips': (0.17, 0.78, 1.33), 'spine1': (0.16, 0.45, 1.38), 'spine2': (0.15, 0.1, 1.40), 'chest': (0.14, -0.25, 1.42),
        'neck1': (0.12, -0.5, 1.5), 'neck2': (0.0, -0.72, 1.68), 'head': (-0.1, -0.95, 1.85), 'nose': (-0.27, -1.4, 1.55),
        'jaw': (-0.2, -1.12, 1.52), 'chin': (-0.27, -1.33, 1.33),
        'neckL': (0.3, -0.6, 1.5), 'headL': (0.4, -1.09, 1.82), 'noseL': (0.5, -1.57, 1.57), 'jawL': (0.45, -1.3, 1.52), 'chinL': (0.5, -1.44, 1.38),
        'neckR': (-0.05, -0.6, 1.5), 'headR': (-0.45, -0.7, 1.85), 'noseR': (-0.86, -0.6, 1.63), 'jawR': (-0.55, -0.65, 1.6), 'chinR': (-0.8, -0.6, 1.45),
        'tail1': (0.12, 0.92, 1.27), 'tail2': (0.1, 1.17, 1.05), 'tail3': (0.1, 1.5, 1.26), 'tail4': (0.1, 1.46, 1.56), 'tailTip': (0.1, 1.07, 1.64),
        'shoulderL': (0.42, -0.38, 1.45), 'armL': (0.52, -0.62, 1.12), 'forearmL': (0.55, -0.42, 0.8), 'frontFootL': (0.62, -0.8, 0.3),
        'frontToesL': (0.64, -0.92, 0.08), 'frontTipL': (0.65, -1.12, 0.03),
        'shoulderR': (-0.12, -0.38, 1.45), 'armR': (-0.22, -0.62, 1.12), 'forearmR': (-0.27, -0.42, 0.8), 'frontFootR': (-0.36, -0.8, 0.3),
        'frontToesR': (-0.38, -0.92, 0.08), 'frontTipR': (-0.39, -1.12, 0.03),
        'thighL': (0.5, 0.72, 1.1), 'shinL': (0.6, 0.55, 0.65), 'hindFootL': (0.68, 1.04, 0.55), 'hindToesL': (0.75, 0.85, 0.09), 'hindTipL': (0.76, 0.66, 0.03),
        'thighR': (-0.12, 0.72, 1.1), 'shinR': (-0.2, 0.55, 0.65), 'hindFootR': (-0.27, 1.04, 0.55), 'hindToesR': (-0.32, 0.87, 0.09), 'hindTipR': (-0.33, 0.69, 0.03),
    },
    'bones': [b for s in 'LR' for b in (('neck' + s, 'chest', 'head' + s, 0.08), ('head' + s, 'neck' + s, 'nose' + s, 0.05), ('jaw' + s, 'head' + s, 'chin' + s, 0.02))],
    'frame': {b + s: h + s for s in 'LR' for b, h in (('neck', 'neck'), ('head', 'head'), ('jaw', 'head'))},
    'flesh': [('chest', (0.14, -0.3, 1.0), (0.14, -0.6, 1.1), 0.15), ('spine2', (0.15, 0.0, 1.05), (0.15, -0.2, 1.05), 0.15),
              ('spine1', (0.16, 0.4, 1.1), (0.16, 0.1, 1.05), 0.13)],
    'clips': CLIPS,
    # its low-poly model is the mirror image (the head that looks aside is its left one, further back), its back lower
    'low': {'mirror': True, 'joints': {
        'hips': (-0.16, 0.68, 1.12), 'spine1': (-0.15, 0.39, 1.17), 'spine2': (-0.14, 0.09, 1.22), 'chest': (-0.13, -0.22, 1.28),
        'neck1': (-0.11, -0.44, 1.4), 'neck2': (0.1, -0.62, 1.62), 'head': (0.3, -0.8, 1.82), 'nose': (0.38, -1.2, 1.5),
        'jaw': (0.35, -0.98, 1.5), 'chin': (0.38, -1.12, 1.35),
        'neckR': (-0.25, -0.52, 1.4), 'headR': (-0.22, -0.95, 1.85), 'noseR': (-0.3, -1.39, 1.57), 'jawR': (-0.3, -1.12, 1.5), 'chinR': (-0.33, -1.28, 1.36),
        'neckL': (-0.02, -0.42, 1.4), 'headL': (0.4, -0.3, 1.8), 'noseL': (0.8, -0.25, 1.55), 'jawL': (0.5, -0.28, 1.55), 'chinL': (0.72, -0.25, 1.42),
        'tail1': (-0.03, 0.88, 1.12), 'tail2': (-0.03, 1.15, 1.1), 'tail3': (-0.03, 1.34, 1.25), 'tail4': (-0.03, 1.25, 1.5), 'tailTip': (-0.03, 0.83, 1.56),
        'thighL': (0.25, 0.62, 0.98), 'shinL': (0.33, 0.48, 0.62), 'hindFootL': (0.4, 0.9, 0.55), 'hindToesL': (0.45, 0.74, 0.09), 'hindTipL': (0.45, 0.57, 0.03),
        'thighR': (-0.47, 0.62, 0.98),
    }, 'flesh': [('chest', (-0.13, -0.3, 0.9), (-0.13, -0.55, 1.0), 0.15), ('spine2', (-0.14, 0.0, 0.92), (-0.14, -0.2, 0.92), 0.15),
                 ('spine1', (-0.15, 0.4, 0.95), (-0.15, 0.1, 0.92), 0.13)]},
}

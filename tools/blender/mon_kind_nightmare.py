# The nightmare's line of tools/blender/mon-rig.py: a black war horse under a saddle, its mane, tail and fetlocks
# burning violet, 2.2 m to the top of its mane. A horse's leg in the common skeleton: the front `foot` is from its
# knee to its hoof, the hind one from its hock (they fold back in the air as a horse's do). It strikes as a horse
# does: it rears, paws the air, and comes down on her with both front hooves. Before it blinks (FEATS.blink) it
# rears to its full height. `HORSE`: the clips a horse has whatever its kind (the unicorn's are cut from them).
# Units: metres, seconds, radians.
from mon_rig_clips import more, paced, sized, timed
from mon_rig_kinds import tail_wave
from mon_kind_wolf import CLIPS as WOLF

S = 1.9  # times the wolf (its legs)
m = lambda v: v * S


def rear(top, hit, length, high=0.55, reach=0.25, drive=-0.45):
    """It rears (its forehand up by `high` rad at `top` s, the front legs carried and folded), and comes down at `hit`,
    its front hooves `reach` m (for a wolf's size) further on, its neck thrown down by `drive`; back by `length`."""
    back = hit + 0.2
    keys = {
        ('hips', 'p'): [(0, 0), (top, high, 's'), (hit, -0.03, 'in'), (back, 0, 's')],
        ('hips', 'z'): [(0, 0), (top, m(-0.05), 's'), (hit, m(-0.03), 'in'), (length, 0, 's')],
        ('hips', 'f'): [(0, 0), (top, m(-0.06), 's'), (hit, m(reach * 0.5), 'in'), (back, m(reach * 0.45), 's'), (length, 0, 's')],
        ('spine2', 'p'): [(0, 0), (top, 0.08, 's'), (hit, -0.05, 'in'), (length, 0, 's')],
        ('chest', 'p'): [(0, 0), (top, 0.1, 's'), (hit, -0.08, 'in'), (length, 0, 's')],
        ('neck1', 'p'): [(0, 0), (top * 0.5, -0.15, 's'), (top, 0.2, 's'), (hit, drive, 'in'), (back, drive * 0.7, 'out'), (length, 0, 's')],
        ('neck2', 'p'): [(0, 0), (top, 0.1, 's'), (hit, drive * 0.5, 'in'), (back, drive * 0.3, 'out'), (length, 0, 's')],
        ('head', 'p'): [(0, 0), (top, -0.3, 's'), (hit, 0.25, 'in'), (back, 0.1, 's'), (length, 0, 's')],
        ('tail1', 'p'): [(0, 0), (top, 0.5, 's'), (hit, -0.3, 'in'), (back + 0.1, 0.25, 's'), (length, 0, 's')],
        ('tail2', 'p'): [(0, 0), (top + 0.04, 0.4, 's'), (hit + 0.05, -0.3, 'in'), (length, 0, 's')],
        ('tail3', 'p'): [(0, 0), (top + 0.08, 0.3, 's'), (hit + 0.1, -0.25, 'in'), (length, 0, 's')],
    }
    for leg, lag in (('FL', 0.0), ('FR', 0.03)):
        up, down = 0.05 + lag, hit - 0.04 + lag * 0.7
        keys[leg, 'ride'] = [(0, 0), (up, 0, 's'), (up + 0.08, 1, 'lin'), (down - 0.05, 1, 's'), (down, 0, 'in')]
        keys[leg, 'f'] = [(0, 0), (up, 0, 's'), (top, m(0.12), 's'), (down, m(reach), 'in'), (back + 0.1, m(reach), 's'), (length - 0.1 + lag, 0, 's')]
        keys[leg, 'z'] = [(0, 0), (up, 0, 's'), (top, m(0.1), 's'), (down, 0, 'in'), (back + 0.1, 0, 's'), (back + 0.2 + lag, m(0.06), 'out'), (length - 0.1 + lag, 0, 'in')]
        # (pawing the air: the cannon folded under, then thrown out before the hoof comes down)
        keys[leg, 'heel'] = [(0, 0), (up, 0.2, 's'), (top - 0.08 + lag, 1.3, 's'), (top + 0.04 + lag, 0.5, 's'), (down - 0.02, -0.25, 'in'), (down + 0.02, 0, 'lin'), (length, 0, 's')]
        keys[leg, 'toe'] = [(0, 0), (top, 0.5, 's'), (down, 0, 'in'), (length, 0, 's')]
    return {'len': length, 'hit': hit, 'keys': keys}


SWISH = tail_wave(0.14, 0.2, times=2, lag=0.15) + tail_wave(0.05, 0.4, what='p')
HORSE = {
    'idle': more(paced(sized(WOLF['idle'], S), 3.6), drop=('earL', 'earR', 'jaw', 'tail1', 'tail2', 'tail3', 'tail4'),
                 waves=SWISH + [('neck1', 'p', 0, 0.05, 2, 0.3), ('head', 'p', 0, 0.06, 2, 0.45)]),
    # a horse walks with its head nodding to every step
    'walk': more(paced(sized(WOLF['walk'], S), 1.1, stride=1.3, lift=m(0.09), fold=1.1), drop=('earL', 'earR', 'jaw', 'neck1', 'neck2', 'head'),
                 waves=[('neck1', 'p', -0.04, 0.07, 2, 0.45), ('neck2', 'p', 0, 0.04, 2, 0.5), ('head', 'p', 0.03, 0.06, 2, 0.6)]),
    # a gallop: the neck stretched out and pumping, the tail streaming
    'run': more(paced(sized(WOLF['run'], S), 0.5, stride=4.0, fold=1.5), drop=('earL', 'earR', 'jaw', 'neck1', 'neck2', 'head', 'tail1', 'tail2', 'tail3', 'tail4'),
                waves=[('neck1', 'p', -0.3, 0.1, 1, 0.9), ('neck2', 'p', -0.12, 0.05, 1, 0.95), ('head', 'p', 0.3, 0.06, 1, 0.1),
                       ('tail1', 'p', 0.55, 0.08, 1, 0.1), ('tail2', 'p', 0.5, 0.1, 1, 0.25), ('tail3', 'p', 0.35, 0.12, 1, 0.4), ('tail4', 'p', 0.2, 0.14, 1, 0.55)]),
    'hit': more(sized(WOLF['hit'], S), drop=('earL', 'earR', 'jaw')),
    # (it falls on its left side: its tail, which hangs, sinks to the ground beside it)
    'death': more(timed(sized(WOLF['death'], S * 1.12), {}, 1.8), drop=('earL', 'earR', 'jaw', 'tail1', 'tail2'),
                  keys={('tail1', 'y'): [(0, 0), (0.4, 0.15, 's'), (0.85, -0.1, 's'), (1.4, -0.35, 's')], ('tail2', 'y'): [(0, 0), (0.9, 0, 's'), (1.5, -0.3, 's')],
                        ('tail3', 'y'): [(0, 0), (1.0, 0, 's'), (1.6, -0.3, 's')]}),
}

CLIPS = {
    **HORSE,
    'attack': rear(0.3, 0.45, 1.1),
    # before it blinks: up to its full height, the hooves beating the air; it is gone from the top (`hit`)
    'roar': rear(0.4, 0.75, 1.3, high=0.85, reach=0.05, drive=-0.15),
}
CLIPS['roar']['hit'] = 0.45
CLIPS = {k: CLIPS[k] for k in ('idle', 'walk', 'run', 'attack', 'roar', 'hit', 'death')}

KIND = {
    'size': S,
    'joints': {
        'hips': (0.0, 0.28, 1.38), 'spine1': (0.0, 0.03, 1.33), 'spine2': (0.0, -0.24, 1.32), 'chest': (0.0, -0.49, 1.38),
        'neck1': (0.0, -0.65, 1.38), 'neck2': (0.0, -0.83, 1.68), 'head': (0.0, -0.98, 1.88), 'nose': (-0.02, -1.16, 1.54),
        'tail1': (0.0, 0.43, 1.4), 'tail2': (0.03, 0.66, 1.45), 'tail3': (-0.05, 0.95, 1.2), 'tail4': (-0.15, 1.05, 0.85), 'tailTip': (-0.25, 1.0, 0.4),
        'shoulderL': (0.1, -0.53, 1.32), 'armL': (0.18, -0.77, 1.05), 'forearmL': (0.2, -0.58, 0.82), 'frontFootL': (0.23, -0.62, 0.46),
        'frontToesL': (0.26, -0.72, 0.06), 'frontTipL': (0.26, -0.84, 0.02),
        'shoulderR': (-0.1, -0.53, 1.32), 'armR': (-0.2, -0.74, 1.05), 'forearmR': (-0.24, -0.52, 0.82), 'frontFootR': (-0.3, -0.52, 0.46),
        'frontToesR': (-0.36, -0.6, 0.06), 'frontTipR': (-0.36, -0.72, 0.02),
        'thighL': (0.18, 0.33, 1.17), 'shinL': (0.25, 0.18, 0.875), 'hindFootL': (0.33, 0.52, 0.55), 'hindToesL': (0.4, 0.4, 0.06), 'hindTipL': (0.4, 0.28, 0.02),
        'thighR': (-0.18, 0.36, 1.17), 'shinR': (-0.24, 0.22, 0.875), 'hindFootR': (-0.3, 0.56, 0.55), 'hindToesR': (-0.36, 0.45, 0.06), 'hindTipR': (-0.36, 0.33, 0.02),
    },
    'flesh': [('spine2', (0.0, -0.2, 1.0), (0.0, 0.1, 1.0), 0.2), ('chest', (0.0, -0.5, 1.05), (0.0, -0.7, 1.15), 0.15)],
    'clips': CLIPS,
    # its low-poly model stands with its front hooves further forward, its hind ones further under it
    'low': {'ease': 0.85, 'pace': 0.85, 'joints': {
        'armL': (0.2, -0.73, 1.05), 'forearmL': (0.25, -0.55, 0.8), 'frontFootL': (0.32, -0.73, 0.46), 'frontToesL': (0.37, -0.81, 0.05), 'frontTipL': (0.37, -0.93, 0.02),
        'armR': (-0.2, -0.73, 1.05), 'forearmR': (-0.24, -0.55, 0.8), 'frontFootR': (-0.29, -0.74, 0.46), 'frontToesR': (-0.32, -0.83, 0.05), 'frontTipR': (-0.32, -0.95, 0.02),
        'shinL': (0.25, 0.1, 0.86), 'shinR': (-0.24, 0.1, 0.86),
        'hindFootL': (0.33, 0.36, 0.56), 'hindToesL': (0.39, 0.27, 0.05), 'hindTipL': (0.39, 0.15, 0.02),
        'hindFootR': (-0.3, 0.36, 0.56), 'hindToesR': (-0.36, 0.25, 0.05), 'hindTipR': (-0.36, 0.13, 0.02),
    }},
}

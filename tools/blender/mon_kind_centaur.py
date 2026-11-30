# The centaur's line of tools/blender/mon-rig.py: a horse's body with a man's trunk where its neck would be, 2.4 m,
# a long bow in its left hand. The common skeleton's neck is its trunk (neck1 its waist, neck2 its chest, `head` its
# head); its arms are its own bones (`upper`, `lower`, `hand`: the bow is the left hand's). It moves as
# a horse (the nightmare's HORSE clips), the trunk riding upright; its blow is an arrow (SPECIES.centaur.shot): it
# raises the bow, reaches for the string, draws to its shoulder and looses as the arrow leaves. Before it calls its
# pack (FEATS.howl) it rears and lifts the bow over its head. An arm's turns are about the model's own axes (p:
# forward and up; y: to its left). Units: metres, seconds, radians.
from mon_rig_clips import more, sized
from mon_kind_nightmare import HORSE, rear

TRUNK = ('neck1', 'neck2', 'head')
HIT, LEN = 0.5, 1.2
SHOT = {
    'len': LEN, 'hit': HIT,
    'keys': {
        ('hips', 'z'): [(0, 0), (0.3, -0.02, 's'), (LEN, 0, 's')],
        ('neck2', 'y'): [(0, 0), (0.33, -0.12, 's'), (0.47, -0.3, 's'), (HIT + 0.2, -0.26, 's'), (LEN, 0, 's')],
        ('neck1', 'p'): [(0, 0), (0.33, 0.04, 's'), (0.47, 0.08, 's'), (HIT + 0.03, 0.03, 'out'), (LEN, 0, 's')],
        ('head', 'y'): [(0, 0), (0.3, 0.45, 's'), (HIT + 0.3, 0.45, 's'), (LEN, 0, 's')],
        # the bow raised before it
        ('upperL', 'p'): [(0, 0), (0.3, 0.62, 's'), (HIT, 0.66, 's'), (HIT + 0.06, 0.76, 'out'), (HIT + 0.3, 0.6, 's'), (LEN, 0, 's')],
        ('lowerL', 'p'): [(0, 0), (0.3, 0.2, 's'), (HIT + 0.3, 0.2, 's'), (LEN, 0, 's')],
        # the right hand: forward to the string, back to the shoulder (the draw is its fastest), open as it looses
        ('upperR', 'p'): [(0, 0), (0.33, 1.3, 's'), (HIT + 0.25, 1.3, 's'), (LEN, 0, 's')],
        ('lowerR', 'p'): [(0, 0), (0.33, 0.2, 's'), (HIT + 0.25, 0.2, 's'), (LEN, 0, 's')],
        ('upperR', 'y'): [(0, 0), (0.33, 0.25, 's'), (0.47, -1.2, 'in'), (HIT + 0.05, -1.4, 'out'), (HIT + 0.25, -1.3, 's'), (LEN, 0, 's')],
        ('lowerR', 'y'): [(0, 0), (0.33, 0.0, 's'), (0.47, 1.9, 'in'), (HIT + 0.05, 1.5, 'out'), (HIT + 0.25, 1.6, 's'), (LEN, 0, 's')],
        ('handR', 'y'): [(0, 0), (HIT - 0.02, 0, 's'), (HIT + 0.05, -0.6, 'out'), (HIT + 0.3, 0, 's')],
        ('tail1', 'p'): [(0, 0), (0.4, 0.2, 's'), (HIT + 0.1, -0.1, 's'), (LEN, 0, 's')],
    },
}
CALL = more(rear(0.45, 1.0, 1.5, high=0.55, reach=0.05, drive=0.0), drop=TRUNK, keys={
    # (its trunk stays upright as the horse under it rears)
    ('neck1', 'p'): [(0, 0), (0.45, -0.4, 's'), (1.0, 0.0, 'in'), (1.5, 0, 's')],
    ('head', 'p'): [(0, 0), (0.45, 0.25, 's'), (0.8, 0.3, 's'), (1.2, 0, 's')],
    ('upperL', 'p'): [(0, 0), (0.45, 1.5, 's'), (0.85, 1.6, 's'), (1.3, 0, 's')],
    ('lowerL', 'p'): [(0, 0), (0.45, 0.3, 's'), (0.85, 0.3, 's'), (1.3, 0, 's')],
    ('upperR', 'y'): [(0, 0), (0.45, -0.5, 's'), (0.85, -0.5, 's'), (1.3, 0, 's')],
})
CALL['hit'] = 0.8
# the trunk and the arms as the horse goes: (standing, walking, running)
RIDE = {
    'idle': [('neck1', 'p', 0, 0.015, 1, 0.1), ('neck2', 'y', 0, 0.04, 1, 0.4), ('head', 'y', 0, 0.12, 1, 0.5), ('upperR', 'p', 0, 0.04, 1, 0.3), ('upperL', 'p', 0, 0.03, 1, 0.6)],
    'walk': [('neck1', 'p', -0.03, 0.02, 2, 0.4), ('neck2', 'y', 0, 0.04, 1, 0.2), ('upperR', 'p', 0, 0.12, 1, 0.2), ('lowerR', 'p', 0.1, 0.06, 1, 0.3), ('upperL', 'p', 0.05, 0.03, 2, 0.5)],
    'run': [('neck1', 'p', -0.2, 0.05, 1, 0.9), ('neck2', 'p', 0.05, 0.03, 1, 0.1), ('head', 'p', 0.12, 0.03, 1, 0.2), ('upperR', 'p', 0.5, 0.15, 1, 0.4),
            ('lowerR', 'p', 0.7, 0.1, 1, 0.5), ('upperL', 'p', 0.15, 0.06, 1, 0.9)],
}
CLIPS = {
    **{name: more(sized(c, 0.85 if name == 'run' else 1.0) if 'steps' in c else c, drop=TRUNK, waves=RIDE.get(name, ())) for name, c in HORSE.items()},  # (its legs are shorter than the nightmare's)
    'attack': SHOT,
    'roar': CALL,
}
# (fallen on its left side, its right arm sinks across its chest to the ground)
CLIPS['death'] = more(CLIPS['death'], keys={('upperR', 'r'): [(0, 0), (0.9, 0, 's'), (1.5, -0.8, 's')], ('neck1', 'y'): [(0, 0), (0.8, 0, 's'), (1.3, 0.15, 's')]})
CLIPS = {k: CLIPS[k] for k in ('idle', 'walk', 'run', 'attack', 'roar', 'hit', 'death')}

KIND = {
    'size': 1.9,
    'joints': {
        'hips': (0.0, 0.35, 1.42), 'spine1': (0.0, 0.13, 1.39), 'spine2': (0.0, -0.1, 1.37), 'chest': (0.0, -0.3, 1.34),
        'neck1': (0.0, -0.45, 1.38), 'neck2': (0.0, -0.42, 1.75), 'head': (-0.04, -0.42, 2.08), 'nose': (-0.1, -0.48, 2.38),
        'tail1': (0.0, 0.49, 1.44), 'tail2': (0.0, 0.67, 1.44), 'tail3': (0.0, 0.875, 1.14), 'tail4': (0.0, 1.0, 0.8), 'tailTip': (0.0, 0.98, 0.46),
        **{n + s: (x * k, y, z) for s, k in (('L', 1), ('R', -1)) for n, (x, y, z) in {
            'shoulder': (0.1, -0.37, 1.2), 'arm': (0.17, -0.49, 1.07), 'forearm': (0.19, -0.3, 0.85), 'frontFoot': (0.22, -0.42, 0.5),
            'frontToes': (0.25, -0.49, 0.06), 'frontTip': (0.25, -0.62, 0.02),
            'thigh': (0.15, 0.47, 1.2), 'shin': (0.2, 0.37, 0.94), 'hindFoot': (0.22, 0.67, 0.6), 'hindToes': (0.22, 0.57, 0.06), 'hindTip': (0.22, 0.42, 0.02)}.items()},
        'upperL': (0.3, -0.42, 1.85), 'lowerL': (0.34, -0.7, 1.58), 'handL': (0.3, -0.96, 1.42), 'gripL': (0.3, -1.06, 1.42),
        'upperR': (-0.3, -0.42, 1.85), 'lowerR': (-0.42, -0.4, 1.47), 'handR': (-0.4, -0.42, 1.14), 'gripR': (-0.38, -0.45, 1.0),
    },
    'bones': [b for s in 'LR' for b in (('upper' + s, 'neck2', 'lower' + s, 0.04), ('lower' + s, 'upper' + s, 'hand' + s, 0.03), ('hand' + s, 'lower' + s, 'grip' + s, 0.02))],
    # the bow is the left hand's; the horse's belly
    'flesh': [('handL', (0.3, -1.0, 0.6), (0.3, -1.0, 2.4), 0.03), ('spine2', (0.0, -0.15, 1.05), (0.0, 0.15, 1.05), 0.2)],
    # the right arm hangs against the flank: they are not one flesh
    # (and the bow's lower end rests against its left knee)
    'walls': [((-0.27, -0.65, 1.0), (-0.27, -0.2, 1.0), (-0.27, -0.2, 1.72), (-0.27, -0.65, 1.72)),
              ((0.1, -0.535, 0.4), (0.45, -0.535, 0.4), (0.45, -0.535, 0.9), (0.1, -0.535, 0.9))],
    'clips': CLIPS,
    'low': {'ease': 0.85, 'joints': {}},
}

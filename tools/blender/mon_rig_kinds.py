# The tables of tools/blender/mon-rig.py: the skeleton every four-legged creature is given, and each kind's own line
# (where its joints are in its model, its mouth, its clips). A new four-legged kind is a new line of KINDS: look at
# its model from the side and from above (tools/hf/preview.py), write its joints down, run mon-rig.py, look at the
# sheet (mon-rig-sheet.py), move what is off. Units: metres, seconds, radians.

FPS = 30  # keys a second in the file (the page draws between them)


# The skeleton: bone, its parent, the joint it ends at (it begins at the joint of its own name), its thickness (m:
# the flesh this near the bone is wholly its own). Parents first.
BONES = [
    ('hips', None, 'spine1', 0.12), ('spine1', 'hips', 'spine2', 0.13), ('spine2', 'spine1', 'chest', 0.13),
    ('chest', 'spine2', 'neck1', 0.13), ('neck1', 'chest', 'neck2', 0.09), ('neck2', 'neck1', 'head', 0.08),
    ('head', 'neck2', 'nose', 0.05), ('jaw', 'head', 'chin', 0.0), ('earL', 'head', 'earTipL', 0.0), ('earR', 'head', 'earTipR', 0.0),
    ('tail1', 'hips', 'tail2', 0.03), ('tail2', 'tail1', 'tail3', 0.03), ('tail3', 'tail2', 'tail4', 0.03), ('tail4', 'tail3', 'tailTip', 0.03),
]
for s in 'LR':
    BONES += [
        ('shoulder' + s, 'chest', 'arm' + s, 0.02), ('arm' + s, 'shoulder' + s, 'forearm' + s, 0.02),
        ('forearm' + s, 'arm' + s, 'frontFoot' + s, 0.0), ('frontFoot' + s, 'forearm' + s, 'frontToes' + s, 0.0),
        ('frontToes' + s, 'frontFoot' + s, 'frontTip' + s, 0.0),
        ('thigh' + s, 'hips', 'shin' + s, 0.03), ('shin' + s, 'thigh' + s, 'hindFoot' + s, 0.0),
        ('hindFoot' + s, 'shin' + s, 'hindToes' + s, 0.0), ('hindToes' + s, 'hindFoot' + s, 'hindTip' + s, 0.0),
    ]
# A leg: the bone it hangs from, then its upper bone, lower bone, foot (heel to the ball) and toes
LEGS = {
    'FL': ('shoulderL', 'armL', 'forearmL', 'frontFootL', 'frontToesL', 'frontTipL'), 'FR': ('shoulderR', 'armR', 'forearmR', 'frontFootR', 'frontToesR', 'frontTipR'),
    'HL': ('hips', 'thighL', 'shinL', 'hindFootL', 'hindToesL', 'hindTipL'), 'HR': ('hips', 'thighR', 'shinR', 'hindFootR', 'hindToesR', 'hindTipR'),
}
# A bone turned about the axes of another's heading, not the model's (a head that looks aside nods about its own
# ears' line): bone → the bone whose direction, seen from above, is its «forward»
FRAME = {'neck1': 'neck1', 'neck2': 'neck2', 'head': 'head', 'jaw': 'head', 'earL': 'head', 'earR': 'head',
         'tail1': 'tail1', 'tail2': 'tail2', 'tail3': 'tail3', 'tail4': 'tail4'}

# ---------------------------------------------------------------------------------------------------------------
# A clip's channels. A channel is (who, what): a bone's `p` (pitch: its front up), `y` (yaw: to its left), `r` (roll:
# its top to its left); the hips' and a foot's `f` (m forward), `x` (m to the left), `z` (m up); a foot's `heel`
# (rad its heel is lifted over its ball), `toe` (rad its toes hang), `ride` (0: its place is the ground's, 1: the
# body's, carried as the body falls).
#   waves  (who, what, middle, swing, times a loop, where in the loop (0..1) it is at its most)
#   keys   (who, what): [(s, value, how it comes there: 's' gently, 'in' speeding up, 'out' slowing, 'lin')...]
#   steps  the feet walk: stride (m the body goes a loop), duty (the part of a loop a foot stands), lift (m), push
#          (rad the heel rises as it pushes off), fold (rad the foot hangs in the air), carry (how much of its speed
#          a foot keeps as it leaves and meets the ground), land (when in the loop each foot lands)


def tail_wave(swing, at, times=1, lag=0.12, what='y'):
    """The tail's bones one after another: a wave running down it."""
    return [('tail%d' % (i + 1), what, 0, swing, times, at + lag * i) for i in range(4)]


def both(who, what, keys):
    return {(who + s, what): keys for s in 'LR'}


WOLF_CLIPS = {
    # standing: it breathes (the chest and the belly rise, the feet stay), looks about a little, the tail sways
    'idle': {
        'len': 3.0, 'loop': True,
        'waves': [
            ('hips', 'z', -0.008, 0.007, 1, 0.0), ('hips', 'p', 0, 0.008, 1, 0.1), ('chest', 'p', 0, 0.02, 1, 0.05),
            ('spine2', 'p', 0, -0.012, 1, 0.05), ('hips', 'x', 0, 0.004, 1, 0.3),
            ('neck1', 'p', -0.02, 0.025, 1, 0.2), ('neck1', 'y', 0, 0.05, 1, 0.45), ('neck2', 'y', 0, 0.04, 1, 0.5),
            ('head', 'y', 0, 0.06, 1, 0.55), ('head', 'p', 0, 0.03, 2, 0.3), ('head', 'r', 0, 0.025, 1, 0.7),
            ('earL', 'p', 0, 0.07, 3, 0.1), ('earR', 'p', 0, 0.06, 2, 0.4), ('earL', 'y', 0, 0.05, 2, 0.6), ('earR', 'y', 0, 0.06, 3, 0.2),
            ('jaw', 'p', -0.012, 0.012, 1, 0.55),
        ] + tail_wave(0.09, 0.2) + tail_wave(0.02, 0.5, what='p'),
    },
    # a walk of four beats: hind left, front left, hind right, front right
    'walk': {
        'len': 0.9, 'loop': True,
        'steps': {'stride': 0.84, 'duty': 0.62, 'lift': 0.07, 'push': 0.55, 'fold': 0.75, 'carry': 0.5, 'land': {'HL': 0.0, 'FL': 0.25, 'HR': 0.5, 'FR': 0.75}},
        'waves': [
            ('hips', 'z', -0.018, 0.007, 2, 0.12), ('hips', 'x', 0, 0.012, 1, 0.55), ('hips', 'y', 0, 0.05, 1, 0.0), ('hips', 'r', 0, 0.03, 1, 0.2),
            ('spine1', 'y', 0, -0.03, 1, 0.0), ('spine2', 'y', 0, -0.03, 1, 0.0), ('chest', 'y', 0, 0.03, 1, 0.75), ('chest', 'r', 0, -0.025, 1, 0.95),
            ('chest', 'p', -0.02, 0.01, 2, 0.4),
            ('shoulderL', 'p', 0, 0.12, 1, 0.2), ('shoulderR', 'p', 0, 0.12, 1, 0.7),
            ('neck1', 'p', -0.16, 0.025, 2, 0.45), ('neck2', 'p', -0.06, 0.02, 2, 0.5), ('head', 'p', 0.14, 0.02, 2, 0.65),
            ('neck1', 'y', 0, -0.03, 1, 0.75), ('head', 'r', 0, 0.02, 1, 0.3),
            ('earL', 'p', 0.1, 0.03, 2, 0.2), ('earR', 'p', 0.1, 0.03, 2, 0.3),
            ('tail1', 'p', -0.1, 0.02, 2, 0.2),
        ] + tail_wave(0.1, 0.1),
    },
    # a gallop: the hind feet land one after the other, the body flies stretched out, the front feet land, it flies
    # gathered (the back arched, the hind feet coming under the belly)
    'run': {
        'len': 14 / FPS, 'loop': True,
        'steps': {'stride': 2.4, 'duty': 0.26, 'lift': 0.16, 'push': 0.9, 'fold': 1.25, 'carry': 0.22, 'land': {'HL': 0.0, 'HR': 0.1, 'FR': 0.5, 'FL': 0.62}},
        'waves': [
            ('hips', 'z', -0.05, 0.03, 2, 0.43), ('hips', 'f', 0, 0.02, 1, 0.3),
            # the back: arched at 0.93 (gathered), hollow at 0.43 (stretched)
            ('hips', 'p', 0.02, 0.2, 1, 0.93), ('spine1', 'p', 0, -0.1, 1, 0.93), ('spine2', 'p', 0, -0.12, 1, 0.93), ('chest', 'p', -0.04, -0.1, 1, 0.93),
            ('shoulderL', 'p', 0, 0.22, 1, 0.55), ('shoulderR', 'p', 0, 0.22, 1, 0.45),
            ('neck1', 'p', -0.34, 0.07, 1, 0.9), ('neck2', 'p', -0.2, 0.04, 1, 0.95), ('head', 'p', 0.42, 0.05, 1, 0.1),
            ('neck1', 'y', -0.08, 0, 1, 0), ('head', 'y', -0.2, 0, 1, 0),
            ('earL', 'p', 0.55, 0.06, 1, 0.5), ('earR', 'p', 0.55, 0.06, 1, 0.55), ('jaw', 'p', -0.12, 0.05, 1, 0.5),
            ('tail1', 'p', -0.45, 0.1, 1, 0.1), ('tail2', 'p', -0.42, 0.1, 1, 0.22), ('tail3', 'p', -0.35, 0.1, 1, 0.34), ('tail4', 'p', -0.25, 0.1, 1, 0.46),
            ('tail1', 'y', -0.1, 0, 1, 0), ('tail2', 'y', -0.1, 0, 1, 0),
        ],
    },
    # a bite: it sinks back on its haunches, the head drawn in; then throws itself forward, the jaws open, and they
    # shut at `hit`; it holds and tugs, and comes back. The hind feet stay where they are; the front ones step in with the lunge.
    'attack': {
        'len': 0.8, 'hit': 0.3,
        'keys': {
            ('hips', 'f'): [(0, 0), (0.19, -0.14, 's'), (0.3, 0.27, 'in'), (0.42, 0.24, 'out'), (0.8, 0, 's')],
            ('hips', 'z'): [(0, 0), (0.19, -0.13, 's'), (0.3, -0.05, 'lin'), (0.42, -0.05, 's'), (0.8, 0, 's')],
            ('hips', 'p'): [(0, 0), (0.19, 0.13, 's'), (0.3, 0.04, 'in'), (0.42, 0.03, 's'), (0.8, 0, 's')],
            ('spine2', 'p'): [(0, 0), (0.19, -0.1, 's'), (0.3, 0.06, 'in'), (0.8, 0, 's')],
            ('chest', 'p'): [(0, 0), (0.19, -0.22, 's'), (0.3, 0.1, 'in'), (0.42, 0.06, 's'), (0.8, 0, 's')],
            ('neck1', 'p'): [(0, 0), (0.19, 0.05, 's'), (0.3, -0.24, 'in'), (0.42, -0.2, 'out'), (0.8, 0, 's')],
            ('neck2', 'p'): [(0, 0), (0.19, 0.1, 's'), (0.3, -0.14, 'in'), (0.42, -0.1, 'out'), (0.8, 0, 's')],
            ('head', 'p'): [(0, 0), (0.19, -0.25, 's'), (0.26, 0.45, 'in'), (0.3, 0.22, 'in'), (0.42, 0.16, 's'), (0.8, 0, 's')],
            ('head', 'y'): [(0, 0), (0.19, 0.05, 's'), (0.3, -0.3, 'in'), (0.36, -0.42, 'out'), (0.42, -0.2, 's'), (0.8, 0, 's')],
            ('neck1', 'y'): [(0, 0), (0.3, -0.12, 's'), (0.8, 0, 's')],
            ('head', 'r'): [(0, 0), (0.3, 0, 's'), (0.36, 0.2, 'out'), (0.42, -0.12, 's'), (0.55, 0, 's')],
            ('jaw', 'p'): [(0, 0), (0.15, -0.05, 's'), (0.26, -0.75, 'in'), (0.3, -0.1, 'in'), (0.42, -0.1, 's'), (0.55, -0.3, 's'), (0.8, 0, 's')],
            ('tail1', 'p'): [(0, 0), (0.19, -0.25, 's'), (0.3, -0.42, 'in'), (0.5, -0.35, 's'), (0.8, 0, 's')],
            ('tail2', 'p'): [(0, 0), (0.19, -0.2, 's'), (0.33, -0.4, 'in'), (0.8, 0, 's')],
            ('tail3', 'p'): [(0, 0), (0.19, -0.1, 's'), (0.36, -0.35, 's'), (0.8, 0, 's')],
            # the front feet step in with the lunge, the left a moment before the right, and step back after it
            ('FL', 'f'): [(0, 0), (0.19, 0, 's'), (0.27, 0.21, 'out'), (0.46, 0.21, 's'), (0.62, 0, 's')],
            ('FL', 'z'): [(0, 0), (0.19, 0, 's'), (0.23, 0.05, 'out'), (0.27, 0, 'in'), (0.46, 0, 's'), (0.54, 0.05, 'out'), (0.62, 0, 'in')],
            ('FL', 'heel'): [(0, 0), (0.19, 0, 's'), (0.23, 0.45, 'out'), (0.27, 0, 'in'), (0.46, 0, 's'), (0.54, 0.4, 'out'), (0.62, 0, 'in')],
            ('FL', 'toe'): [(0, 0), (0.19, 0, 's'), (0.23, 0.25, 'out'), (0.27, 0, 'in'), (0.46, 0, 's'), (0.54, 0.25, 'out'), (0.62, 0, 'in')],
            ('FR', 'f'): [(0, 0), (0.21, 0, 's'), (0.3, 0.25, 'out'), (0.52, 0.25, 's'), (0.7, 0, 's')],
            ('FR', 'z'): [(0, 0), (0.21, 0, 's'), (0.26, 0.07, 'out'), (0.3, 0, 'in'), (0.52, 0, 's'), (0.61, 0.05, 'out'), (0.7, 0, 'in')],
            ('FR', 'heel'): [(0, 0), (0.21, 0, 's'), (0.26, 0.5, 'out'), (0.3, 0, 'in'), (0.52, 0, 's'), (0.61, 0.4, 'out'), (0.7, 0, 'in')],
            ('FR', 'toe'): [(0, 0), (0.21, 0, 's'), (0.26, 0.3, 'out'), (0.3, 0, 'in'), (0.52, 0, 's'), (0.61, 0.25, 'out'), (0.7, 0, 'in')],
            **both('ear', 'p', [(0, 0), (0.19, 0.6, 's'), (0.3, 0.35, 's'), (0.8, 0, 's')]),
        },
    },
    # struck: it flinches back and down, the head thrown aside; the feet stay
    'hit': {
        'len': 0.4,
        'keys': {
            ('hips', 'f'): [(0, 0), (0.08, -0.07, 'out'), (0.4, 0, 's')], ('hips', 'z'): [(0, 0), (0.09, -0.06, 'out'), (0.4, 0, 's')],
            ('hips', 'r'): [(0, 0), (0.08, -0.06, 'out'), (0.4, 0, 's')], ('chest', 'p'): [(0, 0), (0.08, -0.08, 'out'), (0.4, 0, 's')],
            ('chest', 'y'): [(0, 0), (0.08, 0.08, 'out'), (0.4, 0, 's')],
            ('neck1', 'p'): [(0, 0), (0.08, 0.15, 'out'), (0.4, 0, 's')], ('neck1', 'y'): [(0, 0), (0.09, 0.2, 'out'), (0.4, 0, 's')],
            ('head', 'p'): [(0, 0), (0.08, -0.3, 'out'), (0.4, 0, 's')], ('head', 'y'): [(0, 0), (0.1, 0.3, 'out'), (0.4, 0, 's')],
            ('head', 'r'): [(0, 0), (0.1, 0.25, 'out'), (0.4, 0, 's')], ('jaw', 'p'): [(0, 0), (0.08, -0.3, 'out'), (0.3, 0, 's')],
            ('tail1', 'p'): [(0, 0), (0.1, 0.3, 'out'), (0.4, 0, 's')], ('tail2', 'p'): [(0, 0), (0.14, 0.2, 'out'), (0.4, 0, 's')],
            **both('ear', 'p', [(0, 0), (0.07, 0.7, 'out'), (0.4, 0, 's')]),
        },
    },
    # dying: its legs give way, it falls on its left side, bounces a little and lies; the last frame is held
    'die': {
        'len': 1.4,
        'keys': {
            ('hips', 'z'): [(0, 0), (0.22, -0.1, 's'), (0.62, -0.42, 'in'), (0.72, -0.385, 'out'), (0.84, -0.42, 'in'), (1.4, -0.42, 's')],
            ('hips', 'r'): [(0, 0), (0.22, 0.14, 's'), (0.62, 1.5, 'in'), (0.72, 1.4, 'out'), (0.84, 1.5, 'in'), (1.4, 1.5, 's')],
            ('hips', 'x'): [(0, 0), (0.22, 0.05, 's'), (0.62, 0.3, 'lin'), (1.4, 0.3, 's')],
            ('hips', 'p'): [(0, 0), (0.22, -0.1, 's'), (0.62, 0, 's')],
            ('hips', 'y'): [(0, 0), (0.62, -0.05, 's'), (1.4, -0.05, 's')],
            ('spine2', 'y'): [(0, 0), (0.62, -0.04, 's'), (0.9, 0.06, 's')], ('chest', 'y'): [(0, 0), (0.62, -0.06, 's'), (0.95, 0.06, 's')],
            ('neck1', 'p'): [(0, 0), (0.2, -0.25, 's'), (0.62, -0.1, 's'), (1.0, -0.3, 's')],
            ('neck1', 'y'): [(0, 0), (0.3, -0.2, 's'), (0.66, -0.4, 's'), (0.8, 0.15, 'in'), (0.92, -0.05, 'out'), (1.05, 0.08, 'in')],
            ('neck2', 'y'): [(0, 0), (0.66, -0.3, 's'), (0.82, 0.12, 'in'), (0.94, 0.0, 'out'), (1.07, 0.1, 'in')],
            ('head', 'y'): [(0, 0), (0.66, -0.25, 's'), (0.84, -0.2, 'in'), (1.1, -0.25, 's')],
            ('head', 'p'): [(0, 0), (0.2, -0.2, 's'), (0.7, 0.1, 's'), (1.1, 0.2, 's')],
            ('jaw', 'p'): [(0, 0), (0.2, -0.35, 'out'), (0.6, -0.15, 's'), (0.8, -0.4, 'out'), (1.2, -0.22, 's')],
            ('tail1', 'y'): [(0, 0), (0.3, -0.15, 's'), (0.62, 0.15, 's'), (0.85, 0.45, 'in'), (1.1, 0.35, 's')],
            ('tail2', 'y'): [(0, 0), (0.3, -0.15, 's'), (0.62, 0.1, 's'), (0.9, 0.35, 'in'), (1.15, 0.25, 's')],
            ('tail1', 'p'): [(0, 0), (0.62, -0.5, 's'), (1.1, -0.6, 's')], ('tail2', 'p'): [(0, 0), (0.62, -0.3, 's'), (1.1, -0.35, 's')],
            **both('ear', 'p', [(0, 0), (0.15, 0.5, 'out'), (1.0, 0.3, 's')]),
            # the legs let go of the ground and are carried; the two that end on top sink till they lie
            **{(leg, 'ride'): [(0, 0), (0.32, 0, 's'), (0.62, 1, 'in')] for leg in LEGS},
            ('FR', 'z'): [(0, 0), (0.62, 0, 's'), (1.0, -0.22, 'out')], ('HR', 'z'): [(0, 0), (0.62, 0, 's'), (1.05, -0.26, 'out')],
            ('FR', 'x'): [(0, 0), (0.62, 0, 's'), (1.0, -0.08, 'out')], ('HR', 'x'): [(0, 0), (0.62, 0, 's'), (1.05, -0.1, 'out')],
            ('FL', 'x'): [(0, 0), (0.3, 0, 's'), (0.7, -0.1, 's')], ('HL', 'x'): [(0, 0), (0.3, 0, 's'), (0.7, -0.12, 's')],
            ('FL', 'f'): [(0, 0), (0.6, 0.12, 's')], ('FR', 'f'): [(0, 0), (0.6, 0.02, 's'), (1.0, 0.1, 's')],
            ('HL', 'f'): [(0, 0), (0.6, -0.1, 's')], ('HR', 'f'): [(0, 0), (0.6, -0.02, 's'), (1.05, 0.08, 's')],
            **{(leg, 'heel'): [(0, 0), (0.6, 0.35, 's')] for leg in LEGS}, **{(leg, 'toe'): [(0, 0), (0.6, 0.25, 's')] for leg in LEGS},
        },
    },
}

KINDS = {
    'wolf': {
        # its joints as its model stands (it stands a little askew: the head turned left, the tail hanging left)
        'joints': {
            'hips': (0.0, 0.38, 0.66), 'spine1': (0.0, 0.22, 0.67), 'spine2': (0.0, 0.03, 0.67), 'chest': (0.01, -0.16, 0.68),
            'neck1': (0.02, -0.34, 0.72), 'neck2': (0.05, -0.44, 0.78), 'head': (0.08, -0.53, 0.82), 'nose': (0.165, -0.70, 0.73),
            'jaw': (0.105, -0.585, 0.715), 'chin': (0.16, -0.69, 0.675),
            'earL': (0.15, -0.555, 0.9), 'earTipL': (0.175, -0.55, 0.98), 'earR': (0.045, -0.605, 0.9), 'earTipR': (0.02, -0.61, 0.98),
            'tail1': (0.01, 0.47, 0.69), 'tail2': (0.04, 0.56, 0.58), 'tail3': (0.08, 0.63, 0.44), 'tail4': (0.1, 0.66, 0.3), 'tailTip': (0.1, 0.63, 0.13),
            'shoulderL': (0.1, -0.3, 0.78), 'armL': (0.13, -0.4, 0.58), 'forearmL': (0.13, -0.27, 0.43), 'frontFootL': (0.14, -0.345, 0.16),
            'frontToesL': (0.17, -0.4, 0.05), 'frontTipL': (0.19, -0.51, 0.02),
            'shoulderR': (-0.08, -0.3, 0.78), 'armR': (-0.11, -0.41, 0.58), 'forearmR': (-0.11, -0.29, 0.43), 'frontFootR': (-0.095, -0.36, 0.16),
            'frontToesR': (-0.09, -0.42, 0.05), 'frontTipR': (-0.09, -0.53, 0.02),
            'thighL': (0.1, 0.36, 0.62), 'shinL': (0.13, 0.22, 0.44), 'hindFootL': (0.13, 0.42, 0.29), 'hindToesL': (0.16, 0.355, 0.05), 'hindTipL': (0.18, 0.26, 0.02),
            'thighR': (-0.1, 0.36, 0.62), 'shinR': (-0.14, 0.21, 0.44), 'hindFootR': (-0.15, 0.41, 0.29), 'hindToesR': (-0.18, 0.35, 0.05), 'hindTipR': (-0.19, 0.25, 0.02),
        },
        # flesh that is a bone's though the bone does not run through it: (bone, from, to, thickness)
        'flesh': [('chest', (0.02, -0.2, 0.5), (0.02, -0.4, 0.56), 0.07), ('spine2', (0.0, 0.0, 0.5), (0.0, -0.15, 0.5), 0.07),
                  ('spine1', (0.0, 0.18, 0.52), (0.0, 0.02, 0.5), 0.06)],
        # walls in the flesh: four corners each. The tail hangs against the left thigh: they are not one flesh
        'walls': [((-0.1, 0.4525, 0.1), (0.3, 0.4525, 0.1), (0.3, 0.4525, 0.56), (-0.1, 0.4525, 0.56))],
        # bones with no say farther than this through the body (m): an ear's over the mane behind it
        'only': {'earL': 0.07, 'earR': 0.07},
        # the lips' plane: their front, and the mouth's two corners
        # `sag`: the lips' line seen from the side is no straight line: (the part of the way from the corners to the
        # front, m it runs under the plane there)
        'mouth': {'front': (0.169, -0.701, 0.697), 'left': (0.159, -0.597, 0.716), 'right': (0.081, -0.643, 0.716),
                  'sag': [(0, 0), (0.1, 0.006), (0.32, 0.017), (0.53, 0.023), (0.74, 0.017), (1, 0)]},
        'clips': WOLF_CLIPS,
    },
}

# The tables of tools/blender/mon-rig.py: the skeleton every four-legged creature is given. Each kind's own line
# (where its joints are in its model, its own bones, its clips) is a file beside this one, mon_kind_<kind>.py, its
# KIND. A new four-legged kind is a new file: look at its model on the ruled grid (mon-rig-look.py), write its joints
# down, run mon-rig.py, look at the sheet (mon-rig-sheet.py), move what is off. Units: metres, seconds, radians.
#   joints  where each joint is in its DETAILED model (x its left, -y its front, z up). A common bone whose joints a
#           kind does not give is left out (a lizard has no ears; a shut mouth that is not cut open has no jaw)
#   bones   its own bones besides the common ones (a second head, wings), as BASE's lines; frame: their FRAME
#   size    how many times the wolf it is: the skin's metres (the cubes, how softly a joint bends) are the wolf's
#   low     what is different for its low-poly model (another model of the same creature, not the same shape):
#           its joints are first put by how its box differs from the detailed one's (mirror: and left for right:
#           the two models of a kind may be each other's mirror image), then those written here; ease, pace:
#           its one-shot clips' ways, and its strides, this many times the detailed model's (other legs reach less far)
#   flesh, walls, only, mouth: mon_rig_skin.py;  clips: below, and mon_rig_clips.py
import importlib, json, struct

FPS = 30  # keys a second in the file (the page draws between them)


# The skeleton: bone, its parent, the joint it ends at (it begins at the joint of its own name), its thickness (m:
# the flesh this near the bone is wholly its own). Parents first.
BASE = [
    ('hips', None, 'spine1', 0.12), ('spine1', 'hips', 'spine2', 0.13), ('spine2', 'spine1', 'chest', 0.13),
    ('chest', 'spine2', 'neck1', 0.13), ('neck1', 'chest', 'neck2', 0.09), ('neck2', 'neck1', 'head', 0.08),
    ('head', 'neck2', 'nose', 0.05), ('jaw', 'head', 'chin', 0.0), ('earL', 'head', 'earTipL', 0.0), ('earR', 'head', 'earTipR', 0.0),
    ('tail1', 'hips', 'tail2', 0.03), ('tail2', 'tail1', 'tail3', 0.03), ('tail3', 'tail2', 'tail4', 0.03), ('tail4', 'tail3', 'tailTip', 0.03),
]
for s in 'LR':
    BASE += [
        ('shoulder' + s, 'chest', 'arm' + s, 0.02), ('arm' + s, 'shoulder' + s, 'forearm' + s, 0.02),
        ('forearm' + s, 'arm' + s, 'frontFoot' + s, 0.0), ('frontFoot' + s, 'forearm' + s, 'frontToes' + s, 0.0),
        ('frontToes' + s, 'frontFoot' + s, 'frontTip' + s, 0.0),
        ('thigh' + s, 'hips', 'shin' + s, 0.03), ('shin' + s, 'thigh' + s, 'hindFoot' + s, 0.0),
        ('hindFoot' + s, 'shin' + s, 'hindToes' + s, 0.0), ('hindToes' + s, 'hindFoot' + s, 'hindTip' + s, 0.0),
    ]
BONES = list(BASE)  # the skeleton of the kind in hand (use)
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


def use(K):
    """The skeleton of a kind: the common bones whose joints it gives, and its own. BONES and FRAME are changed in
    place: every part of the pipeline reads them."""
    J = K['joints']
    BONES[:] = [b for b in BASE + K.get('bones', []) if b[0] in J and b[2] in J]
    names = [b[0] for b in BONES]
    for b in BONES:
        assert b[1] is None or b[1] in names[:names.index(b[0])], b[0] + ': its parent ' + str(b[1]) + ' is not before it'
    for leg in LEGS.values():
        assert all(b in names for b in leg[:5]), 'a leg has no bone: ' + str(leg)
    FRAME.update(K.get('frame', {}))
    for b in [b for b in FRAME if b not in names or FRAME[b] not in names]:
        del FRAME[b]


def box_of(path):
    """A model's box in Blender's axes, read from its file: (lowest corner, highest corner)."""
    data = open(path, 'rb').read()
    doc = json.loads(data[20:20 + struct.unpack_from('<I', data, 12)[0]])
    acc = doc['accessors'][doc['meshes'][0]['primitives'][0]['attributes']['POSITION']]
    (x0, y0, z0), (x1, y1, z1) = acc['min'], acc['max']
    return (x0, -z1, y0), (x1, -z0, y1)  # (the file's y is up and its z is the model's back)


def load(kind, look, fine, low):
    """A kind's line for one of its looks. fine, low: its two models' files."""
    K = dict(importlib.import_module('mon_kind_' + kind).KIND)
    K.setdefault('size', 1.0)
    if look == 'fine':
        return K
    (a0, a1), (b0, b1), L = box_of(fine), box_of(low), K.get('low', {})
    flip = -1 if L.get('mirror') else 1  # (its low-poly model is the detailed one's mirror image: left is right)
    side = lambda n: n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]] if flip < 0 and n[-1] in 'LR' else n
    fit = lambda p: tuple(round((b0[i] + (p[i] - a0[i]) * (b1[i] - b0[i]) / (a1[i] - a0[i])) * (flip if i == 0 else 1), 4) for i in range(3))
    K['joints'] = {**{side(n): fit(p) for n, p in K['joints'].items()}, **L.get('joints', {})}
    K['joints'] = {n: p for n, p in K['joints'].items() if p}  # (None: its low-poly model has no such joint)
    K['flesh'] = L['flesh'] if 'flesh' in L else [(side(who), fit(a), fit(b), t) for who, a, b, t in K.get('flesh', [])]
    K['walls'] = L['walls'] if 'walls' in L else [tuple(fit(p) for p in wall) for wall in K.get('walls', [])]
    K['clips'] = {**K['clips'], **L.get('clips', {})}  # (a clip of its own, where its shape asks for one)
    if flip < 0:
        from mon_rig_clips import mirrored
        K['clips'] = {name: mirrored(c) for name, c in K['clips'].items()}
    if 'ease' in L or 'pace' in L:  # (its legs reach less far: its blows' ways, and its strides, this much shorter)
        from mon_rig_clips import sized
        K['clips'] = {name: sized(c, L.get('pace', 1) if 'steps' in c else L.get('ease', 1)) for name, c in K['clips'].items()}
    K.pop('mouth', None)  # (a low-poly head is a few faces: nothing to cut a mouth in)
    return {**K, **{k: v for k, v in L.items() if k not in ('joints', 'flesh', 'walls', 'mirror', 'ease', 'pace', 'clips')}}

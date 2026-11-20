// The trees' picture in numbers (trees.js draws by them): WOOD, how the trees are drawn round the camera, and LOOK,
// the kinds of trees as they look. The picture's own, not the game's: the Sim knows a tree's place, its trunk's wall
// and its height (shared/config/core.js TREES) and nothing of these.
export const WOOD = {
  block: 2, // cells of the trees (64 m) along a block's side
  // m from the camera to a block's nearest point: nearer than `near` (times the graphics setting's reach) its trees
  // are drawn whole, so every tree that near is (a far block draws a share of its trees: a trunk she could run into
  // must never be one left out); a block of no more than `few` trees (the open land, a street: not the forest) is
  // whole `open` times as far, its trees stand alone against the sky and a plain one is seen for what it is;
  // `back` m further a whole one turns plain again (no flicker at the line); a thing is kept `keep` m further than
  // it is drawn before it is given back to the video card; `hide`: m past the haze's far edge a block is not drawn
  // (`few`, `open`: the plain picture's only: a tree with its own crown is seen for what it is at any distance)
  near: 90, few: 160, open: 2, back: 30, keep: 150, hide: 60,
  // m: a block's near things are made when it comes within `near`, so a near tree is drawn only `lead` m nearer than
  // that (at any speed it is made before it is seen), and it turns into its far look over the `band` m before that
  // (the plain picture has none: the graphics setting says which): over the first `swap` of the band the far tree
  // comes in behind it, over the rest it goes out before the far one; over the last `edge` m of their reach the far
  // trees thin out to nothing; where the graphics draw a share of the far trees, a block draws them all up to
  // `thin[0]` m past `near` and its share from `thin[1]` m on, a tree at a time between
  band: 18, swap: 0.45, lead: 10, edge: 90, thin: [40, 260],
  budget: 2.5, // ms of a frame the building of blocks may take (one step at least)
  step: 300, // far trees of a block made in one step of its building
  // a trunk: rad it leans at most; m it goes on into the ground (a slope); the bark's picture is laid this many
  // times up its height and `round` times round it; its colour with no picture; how much lighter the picture is drawn;
  // shadow: its shadow is this many times as wide as itself (a thin one is blurred away by the shadows' soft edge);
  // eye: m in front of the camera: nearer than the first a trunk is not drawn, from there to the second it thins out
  // in dots (the camera goes through trunks, and one between it and her would hide her)
  // slim: m: a tree whose crown reaches less than this has its look's plain trunk (its limbs would stand out of the leaves)
  trunk: { tilt: 0.04, sink: 0.5, tile: 5, round: 2, plain: 0x4b3b40, lit: 2, shadow: 2, eye: [1.2, 5], slim: 3.4 },
  skin: { tile: 14, round: 2 }, // (a bark picture of a kind's own, a birch's: laid so many times up its trunk and round it)
  // the crowns: cut: how clear a point of the picture may be and still be drawn; shade: in a crown's shadow its
  // picture is this many times smaller, so the sun comes through between the clusters and lies on the ground in
  // patches (whole, they roof the forest and all under them is shade); under: a lone tree's crown (shape `ball`):
  // its lowest cluster is drawn this many times as light as its colour, its highest `over` (those between in between):
  // lit on its top and dark under it, it reads round and full, not as flat pieces of one light (the far crown's
  // picture is drawn of the same clusters, so it is the same far off)
  // a crown of clumps (LOOK crown): its lowest clump is `clump[0]` as light as its colour, its top one `clump[1]`
  // and a clump under its lobe `belly` of one on top of it (the sun does the rest: tree-shapes.js leafLook); aim: the way out of the crown at a lobe is counted from a
  // point of the trunk's line this share of the crown's height over its bottom; lean, up: how much of its lobe's way
  // out and of the way up is added to a clump's own (its light: the lobe is lit as one mass, from above)
  // roof: deep in the forest a clump looks up, with this much of its own way out left, and is as light as a top one
  // (the roof of leaves is looked at from under it: leaves let the light through)
  // graze: a flat piece of a clump that lies along the look (the sine of its angle to it under this) is not drawn:
  // seen from its edge it is a streak across the crown
  crown: { cut: 0.35, shade: 1.8, under: 0.62, over: 1.06, clump: [0.78, 1.08], belly: 0.8, aim: 0.3, lean: 0.5, up: 0.3, roof: 0.3, graze: 0.2 },
  // a far tree. Its stem: into: it ends this share of the crown's height up in the crown (a bare tree's: at its top);
  // top: its width there in its widths at the ground (a trunk's own, about); bark: what
  // the bark's picture comes to from afar, as light is counted (its mean: a far stem is of its trunk's colour times
  // this, with no picture); sun: the share of the sun's own light it takes (it stands under its crown).
  // Its crown: pic: dots along the side of the picture drawn of one crown; cut: how clear a point of it may be and
  // still be drawn; of: the trees of a kind the pictures are drawn of (numbers as a tree's own `k`: a far tree wears
  // one of them, half of the trees the other way round); all the kinds' lie in one picture, a kind a row.
  // (the plain far tree: its stem's colour and its width in trunk's radii)
  // lit: a crown of clumps is drawn into its picture with its clumps shaded, from this dark to this light
  far: { into: 0.15, top: 0.5, bark: [0.112, 0.071, 0.069], sun: 0.3, pic: 256, cut: 0.4, of: [0.37, 0.11, 0.59, 0.83], stem: 0x3d3136, thick: 0.8, lit: [0.8, 1.18] },
  seeds: 4, // s after the pictures have come that the seeds are still drawn
};
// The kinds of trees (shared/config/core.js TREES.kinds), as they are drawn.
//   trunk  its shape (tree-shapes.js); bark: its colour over the bark's picture, from the darkest to the lightest
//          (as light is counted, not as it looks: twice the number is far from twice as light); skin: a bark picture
//          of its own in the place of the forest's ({pic, mean: its mean colour as light is counted, lit: how much
//          lighter it is drawn, plain: its colour with no picture}: a birch's white with its black marks)
//   c      m from the trunk to the crown's edge of a tree that has no `c` of its own (the forest's)
//   shape  its cluster of leaves (tree-shapes.js)
//   at     its clusters of leaves, at these shares of its height; w: each this share of `c` from its middle to its
//          edge at most, `vary` of that less at the least; off: up to this share of `c` aside of the trunk (the top
//          one `tip` of that); pic: the cluster's picture; plain: its colour with no picture; tints: a tree is of one
//          of these colours (the highest of them is the top one); low, edge: the last `low` clusters are drawn only at
//          a forest's edge, smaller the deeper a tree stands (W.forest.depth), none from `edge` on (they come last in
//          a tree's stream of numbers: a tree deep in the forest is drawn as it was, of no more clusters)
//   crown  a crown of clumps (shape `clump`: balls of leaves, each lit as a ball) in the place of `at`, `w`, `off`:
//          lobes of a few clumps each, one on top and `side` of them round it, low and high in turn: big, full, of
//          many masses with bays between them, bright where the sun is and dark under and inside. from, to: it
//          stands from this share of the tree's height to that; top: the top lobe's reach in `c`; lobe: a side
//          lobe's, the least and the most; wide: the crown's reach to its sides in `c` (a side lobe's outer end);
//          rise: the highest side lobe's middle is this share of its reach under the top lobe's; per: clumps a lobe
//          (the top one has one more); span: how far round a lobe from its outer end they go (2: all round it);
//          clump: a clump's reach in its lobe's, the least and the most; tall: a crown taller than this many of its reaches (a
//          slim one by a house, one of the forest's rim) has as many times more side lobes, `most` times at most
//   round  how its clumps are lit (tree-shapes.js leafLook: how much of the way out of the lobe and of the way up
//          is added to a clump's own way out; how much darker a point facing the lobe's inside is; the least part
//          up of the way a point is lit from: a crown is not black under itself)
//   wood   the same kind as a tree of the forest (one the forest's dress puts it on: tree-wear.js; such a tree has no
//          `c`): c: its crown's reach; deep in the forest its crown begins at `from` and is its top lobe alone,
//          `grow` times as big: a roof of leaves, looked at from under it; by the forest's rim (tree-wear.js rimOf)
//          it is the lone tree's crown, begun at `low`: a wall of leaves before the trunks; trunk: its trunk's
//          shape deep in the forest (a plain one: the forest is thousands of trunks), and of a tree whose crown is
//          slimmer than its limbs reach (WOOD.trunk.slim: one squeezed between houses)
//   as     a look that is no kind of the Sim's (the forest's dress only): the kind whose heights it has
//   far    the blob of a plain far tree (the lowest graphics): at this share of its height, `wide` of `c` to its
//          sides, `tall` of its height up and down; color; share: of the trees that many are drawn far away (the
//          forest's blobs are wide: through the haze it is as thick)
export const LOOK = {
  // (the forest's: deep in it a roof high over the trunks; at its edge, `low` clusters more under that roof, the
  // fewer the deeper: from the open land the forest is a wall of leaves, not a row of poles with crowns on top)
  gold: {
    trunk: 'bent', bark: [[0.78, 0.76, 0.8], [1.15, 1.13, 1.18]], c: 5.4, shape: 'roof', low: 2, edge: 0.5,
    at: [0.76, 0.88, 0.98, 0.42, 0.58], w: [0.93, 0.93, 0.93, 0.9, 0.95], vary: 0.32, off: 0.44, tip: 0.35, pic: 'assets/tex/forest-crown.webp', plain: 0xe0b040,
    tints: [0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xfff0c0, 0xffd9a0, 0xffbe80, 0xff8f66, 0xe8ffb0],
    far: { at: 0.86, wide: 0.9, tall: 0.1, color: 0xe8bc50, share: 0.6 },
  },
  // (an oak and a birch stand alone in the open land: their crowns begin low on a short trunk, broad and round, as
  // the concept's are; high on a long bare pole a crown reads as a poplar's column)
  oak: {
    trunk: 'oak', bark: [[0.7, 0.6, 0.52], [1, 0.86, 0.72]], c: 7, shape: 'clump',
    crown: { from: 0.26, to: 0.97, side: 5, per: 3, span: 1.3, top: 0.68, lobe: [0.58, 0.72], wide: 1.1, rise: 0.9, clump: [0.74, 0.94], tall: 2.4, most: 2 }, round: [0.9, 0.45, 0.5, 0.2],
    wood: { c: 5.6, from: 0.62, low: 0.2, grow: 1.5, trunk: 'bent' }, pic: 'assets/tex/tree-crown-oak.webp', plain: 0x4f8a34,
    tints: [0xffffff, 0xffffff, 0xf0ffd8, 0xe4f2c4, 0xfff6c8],
    far: { at: 0.64, wide: 1, tall: 0.34, color: 0x86b84a, share: 1 },
  },
  pine: {
    trunk: 'mast', bark: [[0.95, 0.62, 0.5], [1.25, 0.84, 0.66]], c: 4.2, shape: 'roof',
    at: [0.4, 0.54, 0.67, 0.79, 0.9], w: [1, 0.86, 0.68, 0.5, 0.3], vary: 0.12, off: 0.06, tip: 0, pic: 'assets/tex/tree-crown-pine.webp', plain: 0x2f6a4a,
    tints: [0xffffff, 0xffffff, 0xe6fff0, 0xf4ffd8],
    far: { at: 0.68, wide: 0.62, tall: 0.31, color: 0x3c8560, share: 1 },
  },
  birch: {
    // (its own bark: white with its black marks, a little warm or cool a tree; its crown's yellow-green picture is
    // taken towards a deeper green, so a birch is a fresh tree among the oaks, not a pale one)
    trunk: 'birch', bark: [[0.86, 0.86, 0.84], [1.05, 1.04, 1]], skin: { pic: 'assets/tex/bark-birch.jpg', mean: [0.745, 0.796, 0.826], lit: 1, plain: 0xd8d6cc }, c: 4.5, shape: 'clump',
    crown: { from: 0.32, to: 0.97, side: 6, per: 3, span: 1.5, top: 0.72, lobe: [0.62, 0.78], wide: 1.04, rise: 0.8, clump: [0.72, 0.92], tall: 3.2, most: 2 }, round: [0.9, 0.45, 0.45, 0.2],
    wood: { c: 4.6, from: 0.62, low: 0.2, grow: 1.5, trunk: 'pale' }, pic: 'assets/tex/tree-crown-birch-deep.webp', plain: 0x6fa83c,
    tints: [0xffffff, 0xf4ffe0, 0xe8f8d2, 0xffffe6, 0xeef6dc],
    far: { at: 0.68, wide: 0.95, tall: 0.3, color: 0x96c450, share: 1 },
  },
  // (the summer forest's own tree, a lime: no kind of the Sim's, the forest's dress alone, TREES.wear; its crown's
  // picture is the forest's golden one taken to greens by code: tools/textures/summer-crown.py)
  lime: {
    as: 'gold', trunk: 'limbed', bark: [[0.78, 0.74, 0.72], [1.15, 1.08, 1.04]], c: 6, shape: 'clump',
    crown: { from: 0.28, to: 0.97, side: 5, per: 3, span: 1.3, top: 0.68, lobe: [0.58, 0.72], wide: 1.1, rise: 0.9, clump: [0.74, 0.94], tall: 2.4, most: 2 }, round: [0.9, 0.45, 0.5, 0.2],
    wood: { c: 5.6, from: 0.62, low: 0.2, grow: 1.5, trunk: 'bent' }, pic: 'assets/tex/tree-crown-lime.webp', plain: 0x4f8f38,
    tints: [0xffffff, 0xffffff, 0xf2ffd0, 0xdcf0c0, 0xfff4b8, 0xe6ffe0],
    far: { at: 0.66, wide: 1, tall: 0.32, color: 0x6fae44, share: 1 },
  },
  palm: {
    trunk: 'palm', bark: [[1.05, 0.9, 0.74], [1.4, 1.2, 1]], c: 4.5, shape: 'roof',
    at: [0.955, 0.985], w: [1, 0.8], vary: 0.1, off: 0, tip: 0, pic: 'assets/tex/tree-crown-palm.webp', plain: 0x4e8c3a,
    tints: [0xffffff, 0xf2ffd4, 0xfff8cc],
    far: { at: 0.97, wide: 0.9, tall: 0.05, color: 0x74aa48, share: 1 },
  },
  // (bare: its branches are all it has)
  dead: { trunk: 'bare', bark: [[0.62, 0.6, 0.58], [0.95, 0.92, 0.88]], c: 3.5, at: [], far: { share: 1 } },
};

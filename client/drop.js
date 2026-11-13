// What a thing taken out of the scene held on the video card is given back.
// three.js frees nothing by itself: a geometry, a material, an instanced mesh's buffers stay on the card until dispose() is called
// — scene.remove() alone left every person, car and bullet that went out of sight there for good (thousands in an hour's play).

// A streamed piece of the scene taken away (a city chunk's detail): what it alone held is given back.
// What the piece shares with others stays: an instanced mesh's shape (one tree shape for every chunk — freeing it made the
// card take it again a frame later, for the chunks still there), the materials and their textures (their makers keep those).
// No three.js here (the objects' own fields only): tools/drop-test.js runs it in Node.
export function dropPiece(scene, root) {
  scene.remove(root);
  root.traverse(o => {
    if (o.isInstancedMesh) o.dispose(); // (its matrices and colours; not its shape)
    else if (o.geometry) o.geometry.dispose();
  });
}

// A model with a skeleton taken away (a person, a monster, a hero from a loaded file): three.js makes a texture of the bones
// for every skinned mesh it has drawn, and keeps it until the skeleton is disposed. The geometry and the clips are the file's.
export function freeBones(root) {
  root.traverse(o => o.isSkinnedMesh && o.skeleton.dispose());
}

// A thing built for itself alone, taken away for good (a box person, a box car, a bullet: every geometry and material in it
// its own): all of it is given back. Not for a model cloned from a loaded file — its geometries are the file's, shared by every
// clone, and freeing a shared material makes the next one of its kind build its shader again (a jerk).
export function freeOwn(root) {
  root.traverse(o => {
    if (o.geometry && !o.isSprite) o.geometry.dispose(); // (every sprite shares three.js's one square)
    for (const m of [].concat(o.material || [])) m.dispose(); // (a material's textures are not freed with it: those are shared)
  });
}

// What a hero's model holds, found in the model itself: her katana, her bow, a dagger. tools/hf/heroes.py binds the
// weapon whole to the bone of her hand, so it is the one skinned mesh all of whose points hang on a single bone.
// The pictures of her blows read it: the blade's trail runs where the katana goes (blade-fx.js), the arrow leaves
// the bow and the light of the aimed shot gathers at it (archer-fx.js). A model that holds nothing has no grip.
import * as THREE from 'three';

/**
 * @param root  a hero's model
 * @returns {{bone:any, a:any, b:any, mesh:any} | null}  the hand's bone, and the two ends of what it holds in that bone's own
 * frame: `b` the point furthest from the hand (the katana's tip, a bow's tip), `a` the point furthest from `b` (the
 * katana's pommel, the bow's other tip); `mesh`: the thing itself
 */
export function gripOf(root) {
  let grip = null;
  root.traverse(o => {
    if (grip || !o.isSkinnedMesh) return;
    const pos = o.geometry.attributes.position, joint = o.geometry.attributes.skinIndex, first = joint.getX(0);
    for (let i = 0; i < joint.count; i++) if (joint.getX(i) !== first) return; // (her body: many bones)
    // the mesh's points in the bone's own frame: where they are, whatever the bone does afterwards
    const toBone = o.skeleton.boneInverses[first].clone().multiply(o.bindMatrix), v = new THREE.Vector3();
    const furthest = from => {
      const best = new THREE.Vector3();
      let far = -1;
      for (let i = 0; i < pos.count; i++) {
        const d = v.fromBufferAttribute(pos, i).applyMatrix4(toBone).distanceToSquared(from);
        if (d > far) (far = d), best.copy(v);
      }
      return best;
    };
    const b = furthest(new THREE.Vector3());
    grip = { bone: o.skeleton.bones[first], a: furthest(b), b, mesh: o };
  });
  return grip;
}

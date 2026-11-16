// The Defenders' headquarters as it looks (shared/hq.js has where it is): over the face of its tower that looks at where she
// comes into the world, a lit sign «ШТАБ DEFENDERS» with the Defenders' shield, and a blue banner down the tower's corner
// over the street; drawn once, of light that needs no lamp (seen by day and by night alike).
import * as THREE from 'three';
import { t as tr } from './i18n.js';

// the sign's measures, m: its width and height, how high its middle is over the ground, how far it stands off the wall
const SIGN = { w: 22, h: 5.5, up: 16, off: 0.4, banner: { w: 3.2, h: 26, up: 18 } };

/** Builds the sign over the HQ (once, before the game's first frame: it is in the scene from the start). @param scene @param W  the map */
export function buildHq(scene, W) {
  const H = W.hq;
  if (!H) return null;
  const T = H.tower, S = H.start, g = new THREE.Group();
  // the face towards her: the tower's side the start lies off (the streets run along x and z)
  const dx = S.x - T.x, dz = S.z - T.z, u = Math.abs(dx) >= Math.abs(dz) ? { x: Math.sign(dx), z: 0 } : { x: 0, z: Math.sign(dz) };
  const half = (u.x ? T.w : T.d) / 2, y0 = W.groundAt(T.x + u.x * half, T.z + u.z * half);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.w, SIGN.h), new THREE.MeshBasicMaterial({ map: signTex(), toneMapped: false }));
  board.position.set(T.x + u.x * (half + SIGN.off), y0 + SIGN.up, T.z + u.z * (half + SIGN.off));
  board.rotation.y = Math.atan2(u.x, u.z); // (its face looks out of the wall, at her)
  g.add(board);
  // the banner: down the corner nearest to the street she stands by
  const side = { x: u.z, z: -u.x }, along = (S.x - T.x) * side.x + (S.z - T.z) * side.z >= 0 ? 1 : -1, wide = (u.x ? T.d : T.w) / 2 - SIGN.banner.w / 2 - 0.5;
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.banner.w, SIGN.banner.h), new THREE.MeshBasicMaterial({ map: bannerTex(), toneMapped: false }));
  banner.position.set(board.position.x + side.x * along * wide, y0 + SIGN.banner.up + SIGN.banner.h / 2, board.position.z + side.z * along * wide);
  banner.rotation.y = board.rotation.y;
  g.add(banner);
  g.traverse(o => (o.matrixAutoUpdate = false, o.updateMatrix()));
  scene.add(g);
  return g;
}

// the shield of the Defenders: a blue shield with a gold rim and a white star
function shield(x, cx, cy, r) {
  x.beginPath();
  x.moveTo(cx - r, cy - r * 0.9);
  x.lineTo(cx + r, cy - r * 0.9);
  x.lineTo(cx + r, cy + r * 0.1);
  x.quadraticCurveTo(cx + r * 0.9, cy + r * 0.8, cx, cy + r * 1.15);
  x.quadraticCurveTo(cx - r * 0.9, cy + r * 0.8, cx - r, cy + r * 0.1);
  x.closePath();
  x.fillStyle = '#1f5fd0';
  x.fill();
  x.lineWidth = r * 0.14;
  x.strokeStyle = '#ffd24a';
  x.stroke();
  x.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.22 : r * 0.52;
    x.lineTo(cx + Math.cos(a) * q, cy - r * 0.05 + Math.sin(a) * q);
  }
  x.closePath();
  x.fillStyle = '#ffffff';
  x.fill();
}

function signTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#0d1a33';
  x.fillRect(0, 0, 1024, 256);
  x.strokeStyle = '#ffd24a';
  x.lineWidth = 10;
  x.strokeRect(10, 10, 1004, 236);
  shield(x, 128, 118, 82);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#ffffff';
  const word = tr('Штаб Defenders').toUpperCase();
  let px = 104;
  x.font = `800 ${px}px Arial, sans-serif`;
  while (x.measureText(word).width > 720 && px > 40) x.font = `800 ${--px}px Arial, sans-serif`;
  x.fillText(word, 610, 132);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function bannerTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#1f5fd0';
  x.fillRect(0, 0, 128, 1024);
  x.fillStyle = '#ffd24a';
  x.fillRect(0, 0, 10, 1024);
  x.fillRect(118, 0, 10, 1024);
  shield(x, 64, 150, 46);
  x.save();
  x.translate(64, 620);
  x.rotate(Math.PI / 2);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#ffffff';
  x.font = '800 64px Arial, sans-serif';
  x.fillText('DEFENDERS', 0, 0);
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

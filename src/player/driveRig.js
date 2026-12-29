/**
 * driveRig — onde ficam volante, pedais, câmbio e guidão de cada veículo, no formato que o
 * CharacterModel usa para posicionar mãos e pés.
 */
import * as THREE from 'three';

const V = (a) => (a ? new THREE.Vector3(...a) : null);
export function makeRig(model) {
  const P = model.points, f = model.f || {}, sp = model.spec, concept = sp.model === 'concept';
  return { body: model.body, wheel: V(P.wheel), tilt: concept ? 0.38 : P.wheelTilt || 0, r: P.wheelR, pedals: V(P.pedals), shifter: V(f.shifter), grip: P.grip ? V(P.grip) : null, ratio: concept ? 7 : 7.5, angle: 0, thr: 0, brk: 0, clutch: 0, shift: false };
}
/** Atualiza o rig com os comandos atuais do veículo. */
export function updateRig(rig, v) {
  const c = v.controls, p = v.phys; rig.angle = rig.grip ? v.steer : v.steer * rig.ratio; rig.thr = c.throttle; rig.brk = c.brake; rig.clutch = p && p.box === 'manual' && p.shiftT > 0 ? 1 : c.clutch || 0; rig.shift = !!p && p.box !== 'auto' && p.sinceShift < 0.32; return rig;
}

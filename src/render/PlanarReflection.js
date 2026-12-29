/**
 * PlanarReflection — reflexos planares reais (câmera espelhada + plano de corte oblíquo).
 *
 * A cena é renderizada uma segunda vez, espelhada no plano Y = height, em um
 * render target HDR de meia resolução. Materiais PBR que recebem o reflexo
 * (mar, asfalto molhado) amostram essa textura com coordenadas projetivas,
 * distorcidas pelo mapa normal e ponderadas por Fresnel — o reflexo convive com
 * a iluminação física do MeshStandardMaterial em vez de substituí-la.
 */
import * as THREE from 'three';
import { patchMaterial } from './worldLight.js';

export class PlanarReflection {
  constructor(renderer, height = 0, shared = null) {
    this.renderer = renderer;
    this.height = height;
    this.enabled = false;
    this.scale = 0.5;
    this.camera = new THREE.PerspectiveCamera();
    this.camera.matrixAutoUpdate = true;
    this.target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 0 });
    this.target.texture.generateMipmaps = false;
    this.textureMatrix = new THREE.Matrix4();
    this.hidden = []; // objetos ocultos durante o passe espelhado (as próprias superfícies refletoras)
    // `shared`: uniforms que vários materiais já usam (o chão da cidade)
    this.uniforms = shared || { tReflect: {}, reflMatrix: {}, reflEnabled: {} };
    this.uniforms.tReflect.value = this.target.texture;
    this.uniforms.reflMatrix.value = this.textureMatrix;
    this.uniforms.reflEnabled.value = 0;
    this._v = {
      normal: new THREE.Vector3(0, 1, 0), pos: new THREE.Vector3(), cam: new THREE.Vector3(), rot: new THREE.Matrix4(),
      look: new THREE.Vector3(), target: new THREE.Vector3(), view: new THREE.Vector3(), plane: new THREE.Plane(),
      clip: new THREE.Vector4(), q: new THREE.Vector4(),
    };
    this.frame = 0;
  }

  setSize(w, h) {
    this.target.setSize(Math.max(16, Math.floor(w * this.scale)), Math.max(16, Math.floor(h * this.scale)));
  }

  /**
   * Injeta a amostragem do reflexo em um MeshStandardMaterial.
   * strength: objeto { value } com a intensidade (0..1) — pode variar por quadro (ex.: chuva).
   * distortion: quanto o mapa normal ondula o reflexo.
   */
  apply(material, strength, distortion = 0.03) {
    const U = this.uniforms;
    patchMaterial(material, `planar-${distortion}`, (shader) => {
      shader.uniforms.tReflect = U.tReflect;
      shader.uniforms.reflMatrix = U.reflMatrix;
      shader.uniforms.reflEnabled = U.reflEnabled;
      shader.uniforms.reflStrength = strength;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 reflMatrix;\nvarying vec4 vReflCoord;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvReflCoord = reflMatrix * modelMatrix * vec4( transformed, 1.0 );');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D tReflect;\nuniform float reflEnabled;\nuniform float reflStrength;\nvarying vec4 vReflCoord;')
        .replace(
          '#include <opaque_fragment>',
          `if ( reflEnabled > 0.5 && reflStrength > 0.001 ) {
            vec2 ruv = vReflCoord.xy / vReflCoord.w + normal.xy * ${distortion.toFixed(4)};
            vec3 refl = texture2D( tReflect, clamp( ruv, 0.001, 0.999 ) ).rgb;
            float ndv = clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 );
            float fres = 0.04 + 0.96 * pow( 1.0 - ndv, 5.0 );
            outgoingLight = mix( outgoingLight, refl, clamp( reflStrength * ( 0.25 + 0.75 * fres ), 0.0, 1.0 ) );
          }
          #include <opaque_fragment>`
        );
    });
  }

  /** Renderiza o passe espelhado (chamar antes do passe principal). */
  render(scene, camera) {
    this.uniforms.reflEnabled.value = this.enabled ? 1 : 0;
    if (!this.enabled) return;
    const v = this._v;
    const r = this.renderer;
    v.pos.set(0, this.height, 0);
    v.cam.setFromMatrixPosition(camera.matrixWorld);
    // Câmera abaixo do plano: nada a refletir
    if (v.cam.y < this.height + 0.05) {
      this.uniforms.reflEnabled.value = 0;
      return;
    }
    v.pos.x = v.cam.x;
    v.pos.z = v.cam.z;
    v.view.subVectors(v.pos, v.cam).reflect(v.normal).negate().add(v.pos);
    v.rot.extractRotation(camera.matrixWorld);
    v.look.set(0, 0, -1).applyMatrix4(v.rot).add(v.cam);
    v.target.subVectors(v.pos, v.look).reflect(v.normal).negate().add(v.pos);
    const vc = this.camera;
    vc.position.copy(v.view);
    vc.up.set(0, 1, 0).applyMatrix4(v.rot).reflect(v.normal);
    vc.lookAt(v.target);
    vc.near = camera.near;
    vc.far = camera.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);

    this.textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.textureMatrix.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);

    // Plano de corte oblíquo: nada abaixo da superfície aparece no reflexo
    v.plane.setFromNormalAndCoplanarPoint(v.normal, v.pos).applyMatrix4(vc.matrixWorldInverse);
    v.clip.set(v.plane.normal.x, v.plane.normal.y, v.plane.normal.z, v.plane.constant);
    const e = vc.projectionMatrix.elements;
    v.q.x = (Math.sign(v.clip.x) + e[8]) / e[0];
    v.q.y = (Math.sign(v.clip.y) + e[9]) / e[5];
    v.q.z = -1;
    v.q.w = (1 + e[10]) / e[14];
    v.clip.multiplyScalar(2 / v.clip.dot(v.q));
    e[2] = v.clip.x;
    e[6] = v.clip.y;
    e[10] = v.clip.z + 1 - 0.003;
    e[14] = v.clip.w;

    for (const o of this.hidden) o.visible = false;
    const prevTarget = r.getRenderTarget();
    const prevShadow = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false; // reutiliza as sombras do quadro
    this.uniforms.tReflect.value = null; // a textura não pode ser lida enquanto é desenhada
    this.uniforms.reflEnabled.value = 0;
    r.setRenderTarget(this.target);
    r.clear();
    r.render(scene, vc);
    this.uniforms.tReflect.value = this.target.texture;
    this.uniforms.reflEnabled.value = 1;
    r.setRenderTarget(prevTarget);
    r.shadowMap.autoUpdate = prevShadow;
    for (const o of this.hidden) o.visible = true;
  }
}

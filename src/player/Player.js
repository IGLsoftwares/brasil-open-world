/**
 * Player — quem está jogando. O jogo é só de carros: o jogador está sempre ao volante e troca de carro na hora.
 * Fora de uma partida (menu) não há veículo e a posição guardada é a última.
 */
import * as THREE from 'three';
import { groundHeight } from '../world/CityLayout.js';

export class Player {
  constructor() { this._pos = new THREE.Vector3(); this._heading = 0; this.vehicle = null; }
  get pos() { return this.vehicle ? this.vehicle.pos : this._pos; }
  get heading() { return this.vehicle ? this.vehicle.heading : this._heading; }

  place(x, z, heading = 0) { this._pos.set(x, groundHeight(x, z), z); this._heading = heading; }
  /** Assume o volante. */
  take(v) { if (this.vehicle === v) return; this.leave(); this.vehicle = v; v.driver = this; v.sleeping = false; v.doorTarget = 0; }
  /** Larga o carro onde está, freado. */
  leave() {
    const v = this.vehicle; if (!v) return; this.place(v.pos.x, v.pos.z, v.heading); this.vehicle = null; v.driver = null; v.doorTarget = 0; v.stopDriving();
    Object.assign(v.controls, { throttle: 0, brake: 0, steer: 0, handbrake: true });
  }
  serialize() { return { x: this.pos.x, z: this.pos.z, heading: this.heading }; }
}

/**
 * Ponto de entrada do Brasil Racing World.
 */
import { Game } from './core/Game.js';

const canvas = document.getElementById('game');
const ui = document.getElementById('ui');

const game = new Game(canvas, ui);
// Exposto para depuração no console do navegador (ex.: window.game.wallet)
window.game = game;

game.init().catch((err) => {
  console.error('[Brasil Racing World] falha ao iniciar', err);
  const msg = document.createElement('div');
  msg.style.cssText = 'position:fixed;left:50%;bottom:30px;transform:translateX(-50%);color:#ff8080;font:14px sans-serif;z-index:99;text-align:center';
  msg.textContent = `Erro ao iniciar o jogo: ${err?.message || err}`;
  document.body.appendChild(msg);
});

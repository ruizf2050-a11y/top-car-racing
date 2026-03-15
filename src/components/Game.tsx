import React, { useEffect, useRef } from 'react';
import { GameEngine } from '../game/engine';
import { Renderer } from '../game/render';
import { WIDTH, HEIGHT, STEP } from '../game/constants';

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const engine = new GameEngine();
    const renderer = new Renderer(ctx, WIDTH, HEIGHT);

    let lastTime = performance.now();
    let dt = 0;
    let animationFrameId: number;

    const handleKeyDown = (e: KeyboardEvent) => {
      engine.handleKeyDown(e);
      if (e.code === 'KeyR' && engine.state.isGameOver) {
        engine.reset();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => engine.handleKeyUp(e);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const loop = (time: number) => {
      dt = dt + Math.min(1, (time - lastTime) / 1000);
      while (dt > STEP) {
        dt = dt - STEP;
        engine.update(STEP);
      }
      renderer.render(engine.state);
      lastTime = time;
      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center h-screen w-screen overflow-hidden bg-zinc-900 font-mono text-zinc-100 p-4">
      <div className="mb-2 text-center shrink-0">
        <h1 className="text-2xl md:text-4xl font-bold text-emerald-400 mb-1 tracking-widest">TOP CAR RACING</h1>
        <p className="text-xs md:text-sm text-zinc-400">Arrows/WASD to Drive | SPACE for Nitro | R to Restart</p>
      </div>
      <div className="relative rounded-xl overflow-hidden shadow-2xl shadow-emerald-900/20 border-4 border-zinc-800 w-full max-w-[1024px] flex-1 min-h-0 flex items-center justify-center bg-black">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className="block w-full h-full object-contain"
        />
      </div>
      <div className="mt-2 text-zinc-500 text-xs max-w-2xl text-center shrink-0 hidden md:block">
        <p>Drive through the checkpoints. Manage your fuel and use the pit stop (yellow/grey area on the right) to refuel.</p>
        <p>Avoid opponent cars and use your nitro wisely!</p>
      </div>
    </div>
  );
}

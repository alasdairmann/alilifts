import { useEffect, useRef, useState } from 'react';
import { moveMuscles } from '../shared/guides';

/** The exercise in 3D, playing in a loop. Drag sideways to turn it. */
export function MovePlayer({ move, label }: { move: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    let gone = false;
    let stop = () => {};
    setState('loading');
    void (async () => {
      try {
        // three.js only loads when a guide is opened
        const { ExercisePlayer } = await import('./player');
        if (gone || !box.current) return;
        const canvas = document.createElement('canvas');
        box.current.append(canvas);
        stop = () => canvas.remove();
        const player = new ExercisePlayer(canvas, { data: 'moves' });
        stop = () => {
          player.dispose();
          canvas.remove();
        };
        const shown = await player.load(move, 'male', moveMuscles(move).map((m) => m.share));
        if (shown && !gone) setState('ready');
      } catch (e) {
        if (gone) return;
        console.error(e);
        setState('failed');
      }
    })();
    return () => {
      gone = true;
      stop();
    };
  }, [move]);
  return (
    <div className="move-player" ref={box} role="img" aria-label={`${label} demonstration`}>
      {state !== 'ready' && <span className="muted small">{state === 'loading' ? 'Loading…' : 'Could not load the animation. It needs a connection the first time.'}</span>}
    </div>
  );
}

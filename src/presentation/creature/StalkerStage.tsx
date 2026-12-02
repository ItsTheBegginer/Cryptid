import { useEffect, useRef, useState } from 'react';
import { createStalkerScene, type StalkerScene } from './stalkerScene';
import { StalkerAudio } from './audio';

interface Props {
  /** 0..100. 0 renders nothing at all (pure darkness); 100 triggers the jumpscare. */
  threat: number;
  /** Called when the jumpscare finishes. Reset the monster meter here. */
  onJumpscareEnd?: () => void;
}

/**
 * Full-screen backdrop. Place it behind your UI: give your content `position: relative; z-index: 1`.
 * It ignores pointer events, so it never blocks clicks.
 */
export function StalkerStage({ threat, onJumpscareEnd }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<StalkerScene | null>(null);
  const audioRef = useRef<StalkerAudio | null>(null);
  const firing = useRef(false);
  const endRef = useRef(onJumpscareEnd);
  endRef.current = onJumpscareEnd;
  const [sound, setSound] = useState(false);
  // While the jumpscare plays the canvas rises above the UI and swallows clicks.
  const [scaring, setScaring] = useState(false);

  useEffect(() => {
    const scene = createStalkerScene(canvasRef.current!);
    sceneRef.current = scene;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyMotion = () => scene.setReducedMotion(mq.matches);
    applyMotion(); mq.addEventListener('change', applyMotion);
    const onResize = () => scene.resize();
    window.addEventListener('resize', onResize);
    scene.resize(); scene.start();
    return () => { scene.stop(); window.removeEventListener('resize', onResize); mq.removeEventListener('change', applyMotion); audioRef.current?.mute(); };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.setThreat(threat);
    if (threat >= 100 && !firing.current) {
      firing.current = true;
      setScaring(true);
      scene.triggerJumpscare(() => { firing.current = false; setScaring(false); endRef.current?.(); });
    }
  }, [threat]);

  const toggleSound = async () => {
    if (!audioRef.current) { audioRef.current = new StalkerAudio(); sceneRef.current?.setAudio(audioRef.current); }
    if (sound) { audioRef.current.mute(); setSound(false); } else { await audioRef.current.enable(); setSound(true); }
  };

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" data-threat={Math.round(threat)}
        style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: scaring ? 'auto' : 'none', zIndex: scaring ? 50 : 0 }} />
      <button onClick={toggleSound} aria-pressed={sound}
        aria-label={sound ? 'Turn sound off' : 'Turn sound on (contains loud jumpscare audio)'}
        style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 20, padding: '8px 12px', borderRadius: 8,
          border: '1px solid #2a3350', background: '#141a2b', color: '#cfd6ea', cursor: 'pointer' }}>
        {sound ? 'Sound: on' : 'Sound: off'}
      </button>
    </>
  );
}

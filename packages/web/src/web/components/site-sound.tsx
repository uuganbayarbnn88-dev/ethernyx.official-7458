import { useEffect, useRef, useState } from 'react';
import { AudioLines, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';

const playlist = [
  { title: 'Ocean Eyes', artist: 'Billie Eilish', file: 'ocean-eyes.mp3', id: null },
  { title: 'Bass Walker', artist: 'Kevin MacLeod', file: 'bass-walker.mp3', id: 'USUAN1200071' },
  { title: 'Bass Vibes', artist: 'Kevin MacLeod', file: 'bass-vibes.mp3', id: 'USUAN1100462' },
];
const source = (index: number) => `/audio/${playlist[index].file}`;
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function SiteSound() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const spectrumRef = useRef<HTMLCanvasElement>(null);
  const audioGraph = useRef<{ context: AudioContext; analyser: AnalyserNode } | null>(null);
  const currentIndex = useRef(0);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);
  const track = playlist[index];

  useEffect(() => () => {
    const graph = audioGraph.current;
    audioGraph.current = null;
    if (graph && graph.context.state !== 'closed') void graph.context.close().catch(() => {});
  }, []);

  useEffect(() => {
    const canvas = spectrumRef.current;
    const ctx = canvas?.getContext('2d');
    if (!open || !canvas || !ctx) return;
    const analyser = audioGraph.current?.analyser;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    const moving = playing && analyser && data && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const columns = 32, rows = 20;
    const levels = new Float32Array(columns);
    let frame = 0;
    const draw = () => {
      const width = canvas.width, height = canvas.height;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#222';
      for (let y = 0; y <= 5; y++) ctx.fillRect(0, Math.round(y * (height - 2) / 5), width, 1);
      if (moving) analyser.getByteFrequencyData(data);
      for (let i = 0; i < columns; i++) {
        const lo = Math.floor(1.18 ** i);
        const hi = Math.floor(1.18 ** (i + 1));
        let peak = 0;
        if (moving) for (let j = lo; j <= hi; j++) peak = Math.max(peak, data[j] ?? 0);
        const target = Math.pow(peak / 255, 1.55) * (rows - 1);
        levels[i] = Math.max(target, levels[i] - 0.8);
        const n = Math.floor(levels[i]);
        const stride = width / columns, step = height / rows;
        for (let j = 0; j <= n; j++) {
          ctx.fillStyle = j === n ? '#e3e1e0' : '#9e9b9c';
          ctx.fillRect(Math.round(i * stride), Math.round(height - (j + 1) * step), Math.max(1, Math.floor(stride) - 4), 3);
        }
      }
      if (moving) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [open, playing, index]);

  const play = (audio: HTMLAudioElement) => {
    setError(false);
    audio.volume = 0.3;
    // Playback still works in browsers without the Web Audio visualizer.
    try {
      if (!audioGraph.current && typeof AudioContext !== 'undefined') {
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.72;
        context.createMediaElementSource(audio).connect(analyser);
        analyser.connect(context.destination);
        audioGraph.current = { context, analyser };
      }
      const context = audioGraph.current?.context;
      if (context?.state === 'suspended') void context.resume().catch(() => {});
    } catch { /* keep the native player available */ }
    void audio.play().catch((cause: unknown) => {
      if (!(cause instanceof DOMException && cause.name === 'AbortError')) setError(true);
    });
  };

  const switchTrack = (step: number, autoplay = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    const shouldPlay = autoplay || !audio.paused;
    const next = (currentIndex.current + step + playlist.length) % playlist.length;
    currentIndex.current = next;
    setIndex(next); setElapsed(0); setDuration(0); setError(false);
    audio.src = source(next);
    audio.load();
    if (shouldPlay) play(audio);
  };

  return (
    <div className="site-sound">
      <audio ref={audioRef} src={source(0)} preload={open ? 'metadata' : 'none'}
        onLoadedMetadata={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onTimeUpdate={e => setElapsed(e.currentTarget.currentTime)}
        onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => switchTrack(1, true)}
        onError={() => { setPlaying(false); setError(true); }} />
      <button className="sound-toggle" type="button" aria-haspopup="dialog" aria-controls="site-radio" aria-expanded={open}
        onClick={() => { dialogRef.current?.showModal(); setOpen(true); }}>
        <AudioLines size={15} aria-hidden="true"/> Sound {playing ? 'On' : 'Off'}
      </button>
      <dialog className="radio-panel" id="site-radio" ref={dialogRef} aria-labelledby="radio-heading" onClose={() => setOpen(false)}
        onClick={e => {
          if (e.target !== e.currentTarget) return;
          const rect = e.currentTarget.getBoundingClientRect();
          if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) e.currentTarget.close();
        }}>
        <header className="radio-head"><h2 id="radio-heading">ETHERNYX / RADIO</h2><button type="button" aria-label="Радио хаах" onClick={() => dialogRef.current?.close()}><X size={19} aria-hidden="true"/></button></header>
        <div className="radio-spectrum"><canvas ref={spectrumRef} width={640} height={150} aria-hidden="true"/></div>
        <div className="radio-body">
          <div className="radio-track" aria-live="polite"><h3>{track.title}</h3><p>{track.artist}</p></div>
          <div className="radio-controls">
            <button type="button" aria-label="Өмнөх дуу" onClick={() => switchTrack(-1)}><SkipBack size={19} fill="currentColor" aria-hidden="true"/></button>
            <button className="radio-play" type="button" aria-label={playing ? 'Түр зогсоох' : 'Тоглуулах'} onClick={() => {
              const audio = audioRef.current;
              if (audio?.paused) play(audio);
              else audio?.pause();
            }}>{playing ? <Pause size={21} fill="currentColor" aria-hidden="true"/> : <Play size={21} fill="currentColor" aria-hidden="true"/>}</button>
            <button type="button" aria-label="Дараагийн дуу" onClick={() => switchTrack(1)}><SkipForward size={19} fill="currentColor" aria-hidden="true"/></button>
          </div>
          <input className="radio-seek" type="range" aria-label="Дууны явц" aria-valuetext={`${time(elapsed)} / ${time(duration)}`} min={0} max={duration || 1} step="0.1" value={duration ? Math.min(elapsed,duration) : 0} disabled={!duration}
            onChange={e => { if (audioRef.current && duration) { const next = e.currentTarget.valueAsNumber; audioRef.current.currentTime = next; setElapsed(next); } }} />
          <div className="radio-times"><span>{time(elapsed)}</span><span>{String(index + 1).padStart(2,'0')} / {String(playlist.length).padStart(2,'0')}</span><span>{time(duration)}</span></div>
          {track.id && <p className="radio-credit"><a href={`https://incompetech.com/music/royalty-free/index.html?isrc=${track.id}&Search=Search`} target="_blank" rel="noreferrer">Incompetech</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>}
          {error && <p className="radio-credit" role="status">Дуу тоглосонгүй. Дахин оролдоорой.</p>}
        </div>
      </dialog>
    </div>
  );
}

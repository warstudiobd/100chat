import { useEffect, useState } from 'react';

/**
 * Returns a smoothed 0–1 level for a MediaStream. The hook deliberately
 * throttles React updates; audio callbacks fire far more often than the UI
 * needs.
 */
export function useStreamLevel(stream: MediaStream | null): number {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!stream) {
      setLevel(0);
      return;
    }

    let context: AudioContext | null = null;
    let frame = 0;
    let lastUpdate = 0;

    try {
      context = new AudioContext();
      void context.resume();
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        setLevel(0);
        return;
      }
      const source = context.createMediaStreamSource(new MediaStream(audioTracks));
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);
      const data = new Float32Array(analyser.fftSize);

      const measure = () => {
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
        const rms = Math.sqrt(sum / data.length);
        const now = performance.now();
        if (now - lastUpdate > 70) {
          lastUpdate = now;
          setLevel(Math.min(1, Math.max(0, rms * 5.2)));
        }
        frame = requestAnimationFrame(measure);
      };
      frame = requestAnimationFrame(measure);
    } catch {
      setLevel(0);
    }

    return () => {
      cancelAnimationFrame(frame);
      try {
        context?.close();
      } catch {
        // Ignore cleanup errors.
      }
    };
  }, [stream]);

  return level;
}

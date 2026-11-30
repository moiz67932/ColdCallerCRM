"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  deviceId: string;
  onSelect: (id: string) => Promise<void>;
  getCallTrack: () => MediaStreamTrack | null;
};

export function MicrophoneCheck({ deviceId, onSelect, getCallTrack }: Props) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [level, setLevel] = useState(0);
  const [message, setMessage] = useState("Test your microphone and speak before calling.");
  const [testing, setTesting] = useState(false);
  const getTrack = useRef(getCallTrack);
  const audioContext = useRef<AudioContext | null>(null);
  const probe = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  useEffect(() => { getTrack.current = getCallTrack; });
  useEffect(() => {
    let context: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let observed: MediaStreamTrack | null = null;
    const timer = setInterval(() => {
      const callTrack = getTrack.current();
      if (callTrack && probe.current) {
        probe.current.getTracks().forEach(track => track.stop());
        probe.current = null;
      }
      const track = callTrack ?? probe.current?.getAudioTracks()[0] ?? null;
      if (track !== observed) {
        source?.disconnect(); analyser?.disconnect();
        observed = track;
        if (track) {
          context ??= audioContext.current ?? new AudioContext();
          audioContext.current = context;
          void context.resume().catch(() => {});
          source = context.createMediaStreamSource(new MediaStream([track]));
          analyser = context.createAnalyser(); analyser.fftSize = 1024;
          source.connect(analyser); // Never connect the microphone to speakers.
        }
      }
      if (!track) { setLevel(0); return; }
      if (track.readyState !== "live" || !track.enabled || track.muted) {
        setLevel(0); setMessage("Microphone unavailable or muted. Check your device and system input settings."); return;
      }
      if (!analyser) return;
      const samples = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
      setLevel(Math.min(100, Math.round(rms * 500)));
      setMessage(`${callTrack ? "Call microphone" : "Test microphone"}: ${track.label || "selected input"}. ${rms > 0.003 ? "Voice detected." : "Quiet—speak and check that the meter moves."}`);
    }, 150);
    return () => {
      clearInterval(timer); generation.current++;
      probe.current?.getTracks().forEach(track => track.stop()); probe.current = null;
      source?.disconnect(); void audioContext.current?.close(); audioContext.current = null;
    };
  }, []);

  async function test() {
    const current = ++generation.current;
    setTesting(true);
    try {
      // Resume audio analysis directly from this user gesture.
      audioContext.current ??= new AudioContext();
      await audioContext.current.resume();
      if (!getTrack.current()) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId } } : true });
        if (generation.current !== current) { stream.getTracks().forEach(track => track.stop()); return; }
        probe.current?.getTracks().forEach(track => track.stop()); probe.current = stream;
      }
      const inputs = await navigator.mediaDevices.enumerateDevices();
      if (generation.current === current) setDevices(inputs.filter(device => device.kind === "audioinput"));
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not access microphone"); }
    finally { if (generation.current === current) setTesting(false); }
  }

  return <div className="space-y-2 rounded border border-slate-700 p-3">
    <label className="block text-sm">Microphone
      <select aria-label="Microphone" className="mt-1 block w-full rounded border bg-background p-2" value={deviceId} onChange={event => {
        const id = event.target.value;
        generation.current++; setTesting(false);
        probe.current?.getTracks().forEach(track => track.stop()); probe.current = null;
        setLevel(0); setMessage("Microphone changed. Test it and speak to check the input level.");
        void onSelect(id).catch(error => setMessage(error instanceof Error ? error.message : "Could not change microphone"));
      }}>
        <option value="">System default</option>
        {devices.filter(device => device.deviceId !== "default").map(device => <option key={device.deviceId} value={device.deviceId}>{device.label || "Microphone"}</option>)}
      </select>
    </label>
    <meter aria-label="Microphone input level" className="block w-full" min={0} max={100} value={level} />
    <p role="status" className="text-sm text-slate-400">{message}</p>
    <Button variant="outline" size="sm" disabled={testing} onClick={() => void test()}>Test microphone</Button>
    {probe.current ? <Button variant="outline" size="sm" onClick={() => { probe.current?.getTracks().forEach(track => track.stop()); probe.current = null; setLevel(0); setMessage("Microphone test stopped."); }}>Stop test</Button> : null}
  </div>;
}

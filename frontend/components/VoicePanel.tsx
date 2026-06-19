"use client";

import { useEffect, useRef } from "react";
import {
  BarVisualizer,
  useVoiceAssistant,
  useTranscriptions,
  useLocalParticipant,
  useConnectionState,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";

type StateInfo = { label: string; dotClass: string; textClass: string };

const STATE_INFO: Record<string, StateInfo> = {
  disconnected: { label: "Offline",       dotClass: "bg-gray-500",                textClass: "text-gray-400" },
  connecting:   { label: "Connecting…",   dotClass: "bg-gray-400 animate-pulse",  textClass: "text-gray-400" },
  initializing: { label: "Waking up…",    dotClass: "bg-violet-400 animate-pulse",textClass: "text-violet-400" },
  listening:    { label: "Listening",     dotClass: "bg-cyan-400 animate-pulse",  textClass: "text-cyan-300" },
  thinking:     { label: "Thinking…",     dotClass: "bg-violet-400 animate-pulse",textClass: "text-violet-400" },
  speaking:     { label: "Speaking",      dotClass: "bg-cyan-300",                textClass: "text-cyan-200" },
  muted:        { label: "Not Listening", dotClass: "bg-red-400",                 textClass: "text-red-400" },
};

const ORB_SIZE = 164;

// ─── Holographic orb ─────────────────────────────────────────────────────────
function VoiceOrb({ effectiveState }: { effectiveState: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef    = useRef<number>(0);
  const phaseRef  = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width  = ORB_SIZE * dpr;
    canvas.height = ORB_SIZE * dpr;
    ctx.scale(dpr, dpr);

    const isSpeaking  = effectiveState === "speaking";
    const isListening = effectiveState === "listening";
    const isThinking  = effectiveState === "thinking";
    const isMuted     = effectiveState === "muted";
    const isActive    = isListening || isSpeaking;

    // Per-state wave energy
    const amplitude  = isSpeaking ? 22 : isListening ? 14 : isThinking ? 7 : 1.5;
    const waveSpeed  = isSpeaking ? 0.075 : isListening ? 0.04 : isThinking ? 0.01 : 0.003;
    // Breath rate drives the amplitude envelope (makes the wave feel alive)
    const breathRate = isSpeaking ? 0.11 : isListening ? 0.03 : 0.008;

    // Local state — persists across frames inside this closure
    let breathPhase = 0;

    function drawFrame() {
      ctx!.clearRect(0, 0, ORB_SIZE, ORB_SIZE);

      phaseRef.current += waveSpeed;
      breathPhase      += breathRate;
      const phase = phaseRef.current;

      // Amplitude breathes in and out — spiky when speaking, smooth otherwise
      const breathMult = isSpeaking
        ? 0.50 + 0.50 * Math.abs(Math.sin(breathPhase))
        : 0.72 + 0.28 * Math.sin(breathPhase);
      const effectiveAmp = amplitude * breathMult;

      const cx = ORB_SIZE / 2, cy = ORB_SIZE / 2, R = ORB_SIZE / 2 - 2;

      // ── 32 latitude lines ──────────────────────────────────────────────────
      for (let i = 0; i < 32; i++) {
        const relY  = (i / 31 - 0.5) * 2;                             // −1 → 1
        const y     = cy + relY * R * 0.88;
        const halfW = Math.sqrt(Math.max(0, 1 - relY * relY)) * R * 0.94;
        if (halfW < 3) continue;

        const lineAmp   = effectiveAmp * (1 - relY * relY * 0.5) * Math.max(0.4, halfW / R);
        const linePhase = phase + i * 0.3;
        const freq      = 2.8 + Math.abs(relY) * 0.6;

        ctx!.beginPath();
        for (let s = 0; s <= 120; s++) {
          const lt = s / 120;
          const x  = cx - halfW + lt * halfW * 2;

          // Primary sine + interference wave = organic, non-mechanical feel
          const primary   = Math.sin(lt * Math.PI * freq * 2 + linePhase) * lineAmp;
          const secondary = isActive
            ? Math.sin(lt * Math.PI * freq * 1.35 + linePhase * 1.8 + 0.5) * lineAmp * 0.38
            : 0;
          const wy = y + primary + secondary;
          s === 0 ? ctx!.moveTo(x, wy) : ctx!.lineTo(x, wy);
        }

        const edgeFade = Math.sqrt(1 - relY * relY);
        const a = isActive
          ? Math.min(1, 0.18 + edgeFade * 0.82)
          : Math.min(1, 0.04 + edgeFade * 0.15);

        const g = ctx!.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
        if (isMuted) {
          g.addColorStop(0,   `rgba(50,50,70,${a * 0.3})`);
          g.addColorStop(0.5, `rgba(90,90,120,${a})`);
          g.addColorStop(1,   `rgba(50,50,70,${a * 0.3})`);
        } else if (isThinking) {
          g.addColorStop(0,   `rgba(100,30,210,${a * 0.35})`);
          g.addColorStop(0.5, `rgba(210,110,255,${a})`);
          g.addColorStop(1,   `rgba(100,30,210,${a * 0.35})`);
        } else {
          // Purple → electric blue → cyan/white (Dribbble palette)
          g.addColorStop(0,    `rgba(55,0,180,${a * 0.35})`);
          g.addColorStop(0.28, `rgba(0,150,255,${a * 0.72})`);
          g.addColorStop(0.5,  `rgba(140,245,255,${a})`);
          g.addColorStop(0.72, `rgba(0,150,255,${a * 0.72})`);
          g.addColorStop(1,    `rgba(55,0,180,${a * 0.35})`);
        }
        ctx!.strokeStyle = g;
        ctx!.lineWidth   = 1.4;
        ctx!.stroke();
      }

      // ── Equatorial voice spike (speaking only) ────────────────────────────
      // A bright, fast wave through the middle that pulses with the breath
      // envelope — gives the impression of vocal energy radiating outward.
      if (isSpeaking) {
        const spikeAmp = 10 * Math.abs(Math.sin(breathPhase * 2.1));

        for (let pass = 0; pass < 3; pass++) {
          const yOff  = (pass - 1) * 9;
          const relY2 = yOff / (R * 0.88);
          const halfW = Math.sqrt(Math.max(0, 1 - relY2 * relY2)) * R * 0.94;
          if (halfW < 3) continue;

          ctx!.beginPath();
          for (let s = 0; s <= 120; s++) {
            const lt = s / 120;
            const x  = cx - halfW + lt * halfW * 2;
            const wy = cy + yOff
              + Math.sin(lt * Math.PI * 7   + phase * 2.6) * spikeAmp
              + Math.sin(lt * Math.PI * 4.5 + phase * 1.9 + 1.0) * spikeAmp * 0.5;
            s === 0 ? ctx!.moveTo(x, wy) : ctx!.lineTo(x, wy);
          }

          const sa = 0.6 * Math.abs(Math.sin(breathPhase * 1.5)) * (pass === 1 ? 1 : 0.45);
          const sg = ctx!.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
          sg.addColorStop(0,   `rgba(0,0,0,0)`);
          sg.addColorStop(0.3, `rgba(100,230,255,${sa})`);
          sg.addColorStop(0.5, `rgba(220,255,255,${sa * 1.5})`);
          sg.addColorStop(0.7, `rgba(100,230,255,${sa})`);
          sg.addColorStop(1,   `rgba(0,0,0,0)`);
          ctx!.strokeStyle = sg;
          ctx!.lineWidth   = pass === 1 ? 2.2 : 1.1;
          ctx!.stroke();
        }
      }

      rafRef.current = requestAnimationFrame(drawFrame);
    }

    rafRef.current = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [effectiveState]);

  return (
    <div className="relative" style={{ width: ORB_SIZE, height: ORB_SIZE }}>
      {/* Dark base + clip canvas to sphere */}
      <div
        className="absolute inset-0 rounded-full overflow-hidden"
        style={{
          background:
            "radial-gradient(circle at 38% 30%, rgba(130,50,255,0.18) 0%, rgba(4,0,22,0.97) 55%, rgba(80,10,200,0.45) 100%)",
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: ORB_SIZE, height: ORB_SIZE, display: "block", mixBlendMode: "screen" }}
        />
      </div>
      {/* Glass rim + outer halo */}
      <div
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          border: "1.5px solid rgba(170,90,255,0.55)",
          boxShadow: [
            "inset 0 0 28px rgba(110,0,255,0.30)",
            "inset 0 -8px 18px rgba(0,140,255,0.12)",
            "0 0 22px rgba(130,0,255,0.50)",
            "0 0 55px rgba(90,0,200,0.22)",
          ].join(", "),
        }}
      />
      {/* Specular highlight — top-left glass reflection */}
      <div
        className="absolute pointer-events-none"
        style={{
          top: "9%", left: "16%", width: "32%", height: "20%",
          background: "radial-gradient(ellipse, rgba(255,255,255,0.26) 0%, transparent 100%)",
          transform: "rotate(-28deg)", filter: "blur(2.5px)", borderRadius: "50%",
        }}
      />
    </div>
  );
}

// ─── VoicePanel ───────────────────────────────────────────────────────────────
export function VoicePanel({ localIdentity }: { localIdentity: string }) {
  const { state, audioTrack } = useVoiceAssistant();
  const transcriptions        = useTranscriptions();
  const connState             = useConnectionState();
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [transcriptions]);

  const connected      = connState === ConnectionState.Connected;
  const isMuted        = !isMicrophoneEnabled;
  const effectiveState = state === "listening" && isMuted ? "muted" : state;
  const info           = STATE_INFO[effectiveState] ?? STATE_INFO.disconnected;

  const isSpeaking  = effectiveState === "speaking";
  const isListening = effectiveState === "listening";
  const isThinking  = effectiveState === "thinking";

  // CSS animation class drives the physical bounce of the whole orb
  const orbAnim = isSpeaking  ? "orb-speaking"
    : isListening ? "orb-float"
    : isThinking  ? "orb-breathe"
    : "orb-idle";

  async function toggleMic() {
    await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  }

  return (
    <div className="flex flex-col h-full rounded-2xl bg-white dark:bg-surface border border-border shadow-sm overflow-hidden">

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
        <p className="text-xs font-bold text-foreground/60 tracking-wide uppercase">Mani</p>
        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
          connected
            ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"
            : "bg-black/5 dark:bg-white/5 text-muted"
        }`}>
          {connected ? "● Live" : "○ Offline"}
        </span>
      </div>

      {/* ── Orb stage (always dark) ── */}
      <div
        className="relative flex flex-col items-center shrink-0 pt-7 pb-5"
        style={{ background: "linear-gradient(180deg, #060010 0%, #0a0018 60%, #0e0025 100%)" }}
      >
        {/* Ground shadow stays fixed while the orb floats above it */}
        <div
          className="absolute pointer-events-none"
          style={{
            bottom: 14, left: "50%", transform: "translateX(-50%)",
            width: isSpeaking ? "58%" : "46%",
            height: 12,
            background: "radial-gradient(ellipse, rgba(110,0,255,0.45) 0%, transparent 70%)",
            filter: "blur(6px)",
            opacity: isSpeaking ? 1 : isListening ? 0.7 : 0.45,
            transition: "width 0.4s ease, opacity 0.5s ease",
          }}
        />

        {/* Orb bounces / floats via CSS animation */}
        <div className={orbAnim}>
          <VoiceOrb effectiveState={effectiveState} />
        </div>

        {/* State label */}
        <div className="relative z-10 flex items-center gap-1.5 mt-4">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${info.dotClass}`} />
          <span className={`text-xs font-semibold tracking-wide ${info.textClass}`}>
            {info.label}
          </span>
        </div>
      </div>

      {/* ── Visualizer ── */}
      <div
        data-lk-theme="default"
        className="px-4 py-2.5 shrink-0 border-y border-border bg-surface-2/30 dark:bg-white/2"
      >
        <BarVisualizer state={state} barCount={13} trackRef={audioTrack} className="h-10 w-full" />
      </div>

      {/* ── Transcript ── */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
        {transcriptions.length === 0 ? (
          <div className="h-full min-h-[60px] flex items-center justify-center">
            <p className="text-xs text-muted text-center italic leading-relaxed px-4">
              {connected
                ? '"Add two gallons of milk and a dozen eggs…"'
                : "Connecting to Mani…"}
            </p>
          </div>
        ) : (
          transcriptions.map((t, i) => {
            const isYou = t.participantInfo?.identity === localIdentity;
            return (
              <div key={i} className={`flex ${isYou ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                  isYou
                    ? "bg-brand text-white rounded-br-sm"
                    : "bg-surface-2 dark:bg-white/8 text-foreground border border-border rounded-bl-sm"
                }`}>
                  {t.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ── Mic button ── */}
      <div className="shrink-0 p-3 border-t border-border">
        <button
          onClick={toggleMic}
          disabled={!connected}
          className={`w-full rounded-xl py-2.5 text-sm font-semibold transition-all duration-200 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed ${
            isMicrophoneEnabled
              ? "bg-brand text-white hover:bg-brand-dark shadow-sm"
              : "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/40 hover:bg-red-100 dark:hover:bg-red-900/30"
          }`}
        >
          {isMicrophoneEnabled ? "🎙 Mic On — Tap to Mute" : "🔇 Muted — Tap to Listen"}
        </button>
      </div>
    </div>
  );
}

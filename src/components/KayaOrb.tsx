import React, { useEffect, useRef } from "react";
import type { AssistantState } from "../types";

interface KayaOrbProps {
  state: AssistantState;
  audioLevelRef: React.MutableRefObject<number>;
  darkMode: boolean;
  isLiveActive: boolean;
  onPress: () => void;
}

export const KayaOrb: React.FC<KayaOrbProps> = ({
  state,
  audioLevelRef,
  darkMode,
  isLiveActive,
  onPress,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const darkRef = useRef(darkMode);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    darkRef.current = darkMode;
  }, [darkMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let time = 0;
    let smoothedLevel = 0;

    const size = 280;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;

    const render = () => {
      const currentState = stateRef.current;
      const isDark = darkRef.current;
      const rawLevel = audioLevelRef.current || 0;
      smoothedLevel += (rawLevel - smoothedLevel) * 0.16;

      const speed =
        currentState === "thinking" || currentState === "connecting"
          ? 0.042
          : currentState === "speaking"
          ? 0.028
          : currentState === "listening" || currentState === "recording"
          ? 0.022
          : 0.01;
      time += speed;

      ctx.clearRect(0, 0, size, size);

      // Color palette tuned for high-craft JARVIS aesthetic without cheap neon
      const primaryRgb =
        currentState === "thinking" || currentState === "connecting"
          ? isDark
            ? "245, 158, 11" // warm amber for processing
            : "217, 119, 6"
          : currentState === "recording"
          ? isDark
            ? "244, 63, 94" // crisp rose for push-to-talk recording
            : "225, 29, 72"
          : currentState === "speaking"
          ? isDark
            ? "56, 189, 248" // luminous sky-ice for Kaya voice
            : "2, 132, 199"
          : isDark
          ? "14, 165, 233" // calm cobalt-sky idle/listening
          : "3, 105, 161";

      const secondaryRgb = isDark ? "148, 163, 184" : "71, 85, 105";
      const energy =
        currentState === "idle"
          ? 0.08 + Math.sin(time * 2) * 0.04
          : currentState === "thinking" || currentState === "connecting"
          ? 0.25 + Math.sin(time * 4) * 0.12
          : 0.16 + smoothedLevel * 0.84;

      // 1. Soft atmospheric radial aura
      const auraRadius = 92 + energy * 34;
      const auraGrad = ctx.createRadialGradient(
        cx,
        cy,
        24,
        cx,
        cy,
        auraRadius
      );
      auraGrad.addColorStop(0, `rgba(${primaryRgb}, ${isDark ? 0.28 : 0.18})`);
      auraGrad.addColorStop(0.55, `rgba(${primaryRgb}, ${isDark ? 0.08 : 0.06})`);
      auraGrad.addColorStop(1, `rgba(${primaryRgb}, 0)`);
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, auraRadius, 0, Math.PI * 2);
      ctx.fill();

      // 2. Outer calibrated precision tick ring
      const tickRadius = 114;
      const tickCount = 60;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.18);
      for (let i = 0; i < tickCount; i++) {
        const angle = (i / tickCount) * Math.PI * 2;
        const isMajor = i % 5 === 0;
        const inner = tickRadius - (isMajor ? 6 : 3);
        const outer = tickRadius + (isMajor ? 2 : 0);
        ctx.strokeStyle = isMajor
          ? `rgba(${primaryRgb}, ${0.35 + energy * 0.3})`
          : `rgba(${secondaryRgb}, ${isDark ? 0.18 : 0.22})`;
        ctx.lineWidth = isMajor ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
        ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Outer rotating segmented gyroscopic arcs
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-time * 0.65);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = `rgba(${primaryRgb}, ${0.32 + energy * 0.4})`;
      for (let i = 0; i < 3; i++) {
        const start = (i * Math.PI * 2) / 3 + 0.18;
        const end = start + Math.PI / 3.4;
        ctx.beginPath();
        ctx.arc(0, 0, 96, start, end);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Reactive circular audio wave contour
      const waveBaseRadius = 74 + energy * 8;
      const points = 96;
      ctx.beginPath();
      for (let i = 0; i <= points; i++) {
        const theta = (i / points) * Math.PI * 2;
        const harmonic1 = Math.sin(theta * 4 + time * 4.2) * (2.5 + energy * 11);
        const harmonic2 = Math.cos(theta * 7 - time * 3.1) * (1.5 + energy * 7);
        const r = waveBaseRadius + harmonic1 + harmonic2;
        const x = cx + Math.cos(theta) * r;
        const y = cy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${primaryRgb}, ${0.55 + energy * 0.4})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Secondary subtle harmonic echo ring
      ctx.beginPath();
      for (let i = 0; i <= points; i++) {
        const theta = (i / points) * Math.PI * 2;
        const harmonic =
          Math.sin(theta * 5 - time * 3.5) * (1.8 + energy * 8);
        const r = 64 + energy * 5 + harmonic;
        const x = cx + Math.cos(theta) * r;
        const y = cy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${primaryRgb}, ${0.24 + energy * 0.25})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // 5. Inner Core Sphere (JARVIS optical iris)
      const coreRadius = 46 + energy * 4.5;
      const coreGrad = ctx.createRadialGradient(
        cx - 10,
        cy - 12,
        6,
        cx,
        cy,
        coreRadius
      );
      if (isDark) {
        coreGrad.addColorStop(0, `rgba(224, 242, 254, ${0.95})`);
        coreGrad.addColorStop(0.38, `rgba(${primaryRgb}, ${0.78})`);
        coreGrad.addColorStop(0.85, `rgba(15, 23, 42, ${0.92})`);
        coreGrad.addColorStop(1, `rgba(${primaryRgb}, ${0.45})`);
      } else {
        coreGrad.addColorStop(0, `rgba(255, 255, 255, 0.96)`);
        coreGrad.addColorStop(0.45, `rgba(${primaryRgb}, 0.72)`);
        coreGrad.addColorStop(1, `rgba(15, 23, 42, 0.85)`);
      }

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
      ctx.fill();

      // Crisp metallic inner rim
      ctx.strokeStyle = `rgba(255, 255, 255, ${isDark ? 0.35 : 0.6})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius - 1, 0, Math.PI * 2);
      ctx.stroke();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [audioLevelRef]);

  const stateLabel =
    state === "connecting"
      ? "Connecting voice…"
      : state === "listening"
      ? "Listening — speak in Hindi, Marathi, or English"
      : state === "speaking"
      ? "Kaya is speaking"
      : state === "thinking"
      ? "Thinking…"
      : state === "recording"
      ? "Recording voice — tap to send"
      : "Tap Kaya to start voice conversation";

  return (
    <div className="flex flex-col items-center justify-center select-none">
      <button
        type="button"
        onClick={onPress}
        aria-label={
          isLiveActive
            ? "End live voice session with Kaya"
            : "Start live voice session with Kaya"
        }
        className="group relative flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-4 focus-visible:ring-offset-slate-50 dark:focus-visible:ring-offset-[#070B12] active:scale-[0.97] transition-transform duration-150 cursor-pointer"
      >
        <canvas
          ref={canvasRef}
          className="w-[240px] h-[240px] sm:w-[272px] sm:h-[272px]"
        />
        <span className="pointer-events-none absolute font-display text-sm font-semibold tracking-wider text-slate-950/90 dark:text-white/95 drop-shadow-sm">
          KAYA
        </span>
      </button>

      <p
        aria-live="polite"
        className="mt-2 text-center text-sm font-medium text-slate-600 dark:text-slate-300 tracking-[0.01em] max-w-xs"
      >
        {stateLabel}
      </p>
    </div>
  );
};

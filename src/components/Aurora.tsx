"use client";

/**
 * Fixed-position animated aurora background: three large blurred circles
 * (purple / blue / indigo) with screen blend mode and a slow float animation.
 */
export function Aurora() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{ zIndex: 0 }}
    >
      <div
        className="absolute animate-float"
        style={{
          top: "-10%",
          left: "-10%",
          width: "60vmax",
          height: "60vmax",
          borderRadius: "50%",
          background: "#8b5cf6",
          filter: "blur(80px)",
          opacity: 0.5,
          mixBlendMode: "screen",
        }}
      />
      <div
        className="absolute animate-float"
        style={{
          top: "20%",
          right: "-15%",
          width: "55vmax",
          height: "55vmax",
          borderRadius: "50%",
          background: "#3b82f6",
          filter: "blur(80px)",
          opacity: 0.5,
          mixBlendMode: "screen",
          animationDelay: "-6s",
        }}
      />
      <div
        className="absolute animate-float"
        style={{
          bottom: "-15%",
          left: "20%",
          width: "50vmax",
          height: "50vmax",
          borderRadius: "50%",
          background: "#6366f1",
          filter: "blur(80px)",
          opacity: 0.5,
          mixBlendMode: "screen",
          animationDelay: "-12s",
        }}
      />
    </div>
  );
}

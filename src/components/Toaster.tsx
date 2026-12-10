"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useToastStore } from "@/store/ui";

const COLORS: Record<string, string> = {
  success: "rgba(139, 92, 246, 0.95)",
  error: "rgba(220, 38, 38, 0.95)",
  info: "rgba(20, 20, 35, 0.92)",
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4"
      aria-live="polite"
      aria-atomic="true"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={() => dismiss(t.id)}
            className="pointer-events-auto max-w-[90vw] cursor-pointer rounded-2xl px-4 py-2.5 text-center text-[13px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-xl"
            style={{ background: COLORS[t.kind] }}
            role="status"
          >
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

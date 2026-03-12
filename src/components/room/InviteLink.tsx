"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export function InviteLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const url =
    typeof window !== "undefined"
      ? `${window.location.origin}/room/${code}`
      : "";

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-border-subtle bg-surface px-5 py-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Invite Friends
        </p>
        <span className="rounded-full border border-border bg-white px-3 py-1 text-xs font-mono font-semibold text-foreground">
          {code}
        </span>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1 rounded-lg border border-border bg-white/90 px-3.5 py-2.5 font-mono text-xs text-foreground truncate">
          {url}
        </div>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={copy}
          className="inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-sm transition hover:bg-accent-hover"
        >
          <AnimatePresence mode="wait">
            {copied ? (
              <motion.span
                key="copied"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="inline-flex items-center gap-1.5"
              >
                <span>✓</span> Copied
              </motion.span>
            ) : (
              <motion.span
                key="copy"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
              >
                Copy Link
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>
    </div>
  );
}

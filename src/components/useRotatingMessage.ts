"use client";

import { useEffect, useState } from "react";

export function useRotatingMessage(messages: string[], active: boolean, ms = 4000) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active) {
      setI(0);
      return;
    }
    const t = setInterval(() => setI((x) => Math.min(x + 1, messages.length - 1)), ms);
    return () => clearInterval(t);
  }, [active, messages.length, ms]);
  return messages[i];
}

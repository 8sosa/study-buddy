"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="topbar">
      <Link href="/" className="brand">
        <span className="brand-mark">✦</span> Study Buddy
      </Link>
      <div>{children}</div>
    </header>
  );
}

export function useDemo() {
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setDemo(!!d.demo))
      .catch(() => {});
  }, []);
  return demo;
}

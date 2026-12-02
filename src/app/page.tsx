"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { deleteCourse, getProgress, listCourses, saveCourse } from "@/lib/store";
import { LEVEL_LABELS, type Course } from "@/lib/types";
import { useDemo, TopBar } from "@/components/TopBar";
import { useRotatingMessage } from "@/components/useRotatingMessage";
import { extractInBrowser } from "@/lib/clientExtract";
import styles from "./page.module.css";

const LOADING = [
  "Reading your document…",
  "Working out what level it's written for…",
  "Finding the natural chapters…",
  "Planning bite-sized modules…",
  "Almost there…",
];

export default function Home() {
  const router = useRouter();
  const demo = useDemo();
  const [courses, setCourses] = useState<(Course & { done: number })[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const message = useRotatingMessage(LOADING, busy);

  const refresh = useCallback(async () => {
    const list = await listCourses();
    const withDone = await Promise.all(
      list.map(async (c) => ({ ...c, done: (await getProgress(c.id, c.modules.length)).filter((p) => p.passed).length })),
    );
    setCourses(withDone);
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  async function upload(file: File) {
    setError("");
    setBusy(true);
    try {
      const extracted = await extractInBrowser(file);
      let res: Response;
      if (extracted.kind === "text") {
        res = await fetch("/api/course", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileName: file.name, text: extracted.text }),
        });
      } else {
        const fd = new FormData();
        fd.append("file", file);
        res = await fetch("/api/course", { method: "POST", body: fd });
      }
      const data = await res.json().catch(() => ({ error: "The server returned an unexpected response." }));
      if (!res.ok) throw new Error(data.error || "Upload failed.");
      await saveCourse(data.course);
      router.push(`/course/${data.course.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      setBusy(false);
    }
  }

  function onFiles(files: FileList | null) {
    const f = files?.[0];
    if (f) upload(f);
  }

  return (
    <div className="container">
      <TopBar />
      {demo && (
        <div className="banner">
          Demo mode: no Anthropic API key is set, so lessons and quizzes are placeholders. Add <code>ANTHROPIC_API_KEY</code> to <code>.env.local</code> for the real thing.
        </div>
      )}

      <section className={styles.hero}>
        <div>
          <span className="pill pill-amber">✨ From primary school to masters</span>
          <h1 className={styles.title}>
            Turn boring documents into <span className={styles.highlight}>lessons you&apos;ll actually enjoy</span>
          </h1>
          <p className={styles.lede}>
            Upload a PDF or Word doc. Study Buddy splits it into bite-sized modules, rewrites each one in plain language with
            illustrations, then quizzes you to the standard of the original.
          </p>
        </div>

        <div
          className={`${styles.drop} ${drag ? styles.dropActive : ""} card`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            if (!busy) onFiles(e.dataTransfer.files);
          }}
          onClick={() => !busy && input.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !busy && input.current?.click()}
          aria-busy={busy}
        >
          <input
            ref={input}
            type="file"
            hidden
            accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => {
              onFiles(e.target.files);
              e.target.value = "";
            }}
          />
          {busy ? (
            <div className={styles.dropInner}>
              <div className="spinner" />
              <strong>{message}</strong>
              <span className="muted">This can take up to a minute for long documents.</span>
            </div>
          ) : (
            <div className={styles.dropInner}>
              <div className={styles.dropIcon}>📄</div>
              <strong>Drop your PDF or DOCX here</strong>
              <span className="muted">or click to choose a file · up to 50 MB</span>
            </div>
          )}
        </div>
        {error && <div className="error">{error}</div>}
      </section>

      <section className={styles.steps}>
        {[
          ["📚", "Modules", "Your document is split into 10-20 minute chunks that follow its own structure."],
          ["🎨", "Energised", "Each module is rewritten simply, with diagrams, analogies and examples."],
          ["🎯", "Quizzed", "A quiz at the end of every module, pitched at the level of the original."],
        ].map(([icon, title, text]) => (
          <div key={title} className={`${styles.step} card`}>
            <div className={styles.stepIcon}>{icon}</div>
            <h3>{title}</h3>
            <p className="muted">{text}</p>
          </div>
        ))}
      </section>

      {courses.length > 0 && (
        <section className={styles.library}>
          <h2>Your courses</h2>
          <div className={styles.grid}>
            {courses.map((c) => (
              <div key={c.id} className={`${styles.course} card`}>
                <Link href={`/course/${c.id}`} className={styles.courseLink}>
                  <span className="pill">{LEVEL_LABELS[c.level]}</span>
                  <h3>{c.title}</h3>
                  <p className="muted">
                    {c.subject} · {c.modules.length} module{c.modules.length === 1 ? "" : "s"}
                  </p>
                  <div className={styles.bar}>
                    <div style={{ width: `${(c.done / c.modules.length) * 100}%` }} />
                  </div>
                  <span className="muted" style={{ fontSize: "0.85rem" }}>
                    {c.done} of {c.modules.length} passed
                  </span>
                </Link>
                <button
                  className={styles.delete}
                  aria-label={`Delete ${c.title}`}
                  onClick={async () => {
                    if (confirm(`Delete "${c.title}"?`)) {
                      await deleteCourse(c);
                      refresh();
                    }
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      <footer className={styles.footer}>Courses are saved in this browser only.</footer>
    </div>
  );
}

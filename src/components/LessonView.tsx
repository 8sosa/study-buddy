"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Course, Lesson, ModuleProgress } from "@/lib/types";
import { Markdown } from "./Markdown";
import { useRotatingMessage } from "./useRotatingMessage";
import styles from "./lesson.module.css";

const LOADING = [
  "Reading this module closely…",
  "Finding the simplest way to say it…",
  "Sketching illustrations…",
  "Thinking up examples you'll remember…",
  "Adding a fun fact…",
  "Polishing it up…",
];

export async function postJSON<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: "The server returned an unexpected response." }));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export function LessonView({
  course,
  index,
  progress,
  onUpdate,
  onQuiz,
}: {
  course: Course;
  index: number;
  progress: ModuleProgress;
  onUpdate: (p: Partial<ModuleProgress>) => void;
  onQuiz: () => void;
}) {
  const mod = course.modules[index];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showSource, setShowSource] = useState(false);
  const started = useRef(false);
  const message = useRotatingMessage(LOADING, loading, 6000);

  const generate = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const { lesson } = await postJSON<{ lesson: Lesson }>("/api/lesson", {
        courseTitle: course.title,
        level: course.level,
        module: { title: mod.title, objectives: mod.objectives, sourceText: mod.sourceText },
      });
      onUpdate({ lesson });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't make this lesson.");
    } finally {
      setLoading(false);
    }
  }, [course.title, course.level, mod, onUpdate]);

  useEffect(() => {
    if (!progress.lesson && !started.current) {
      started.current = true;
      generate();
    }
  }, [progress.lesson, generate]);

  const lesson = progress.lesson;

  if (!lesson) {
    return (
      <div className={`${styles.loading} card`}>
        {loading && (
          <>
            <div className="spinner" />
            <strong>{message}</strong>
            <span className="muted">Building an illustrated lesson usually takes 30-90 seconds.</span>
            <Objectives items={mod.objectives} />
          </>
        )}
        {error && (
          <>
            <div className="error">{error}</div>
            <button className="btn btn-primary" onClick={generate}>
              Try again
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <article className={`${styles.lesson} pop`}>
      <div className={`${styles.hook} card`}>
        <span className={styles.hookIcon}>💡</span>
        <p>{lesson.hook}</p>
      </div>

      <Objectives items={mod.objectives} />

      {lesson.sections.map((s, i) => (
        <section key={i} className={`${styles.section} card`}>
          <h3>
            <span className={styles.secNum}>{i + 1}</span>
            {s.heading}
          </h3>
          {s.illustration && (
            <figure className={styles.figure}>
              {/* Rendered as an image so model-written SVG can never run scripts. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.illustration.svg)}`} alt={s.illustration.caption || s.heading} />
              {s.illustration.caption && <figcaption>{s.illustration.caption}</figcaption>}
            </figure>
          )}
          <div className={styles.body}>
            <Markdown text={s.explanation} />
          </div>
          {s.example && (
            <div className={styles.example}>
              <strong>🌍 Example</strong>
              <Markdown text={s.example} />
            </div>
          )}
          {s.keyPoint && (
            <div className={styles.keyPoint}>
              <strong>⭐ Remember</strong> {s.keyPoint}
            </div>
          )}
        </section>
      ))}

      {lesson.keyTerms.length > 0 && (
        <section className={`${styles.section} card`}>
          <h3>🔑 Key terms</h3>
          <dl className={styles.terms}>
            {lesson.keyTerms.map((t, i) => (
              <div key={i}>
                <dt>{t.term}</dt>
                <dd>{t.definition}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className={`${styles.section} ${styles.recap} card`}>
        <h3>✅ Quick recap</h3>
        <ul>
          {lesson.recap.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
        {lesson.funFact && (
          <p className={styles.fun}>
            <strong>🤯 Fun fact:</strong> {lesson.funFact}
          </p>
        )}
      </section>

      <div className={styles.cta}>
        <button className="btn btn-primary" onClick={onQuiz}>
          I&apos;m ready, quiz me! 🎯
        </button>
        <button className="btn btn-ghost" onClick={() => setShowSource((s) => !s)}>
          {showSource ? "Hide" : "Show"} original text
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            onUpdate({ lesson: undefined });
            started.current = true;
            generate();
          }}
        >
          ↻ Rewrite lesson
        </button>
      </div>
      {showSource && <pre className={`${styles.source} card`}>{mod.sourceText}</pre>}
    </article>
  );
}

function Objectives({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className={styles.objectives}>
      <strong>By the end you&apos;ll be able to:</strong>
      <ul>
        {items.map((o, i) => (
          <li key={i}>{o}</li>
        ))}
      </ul>
    </div>
  );
}

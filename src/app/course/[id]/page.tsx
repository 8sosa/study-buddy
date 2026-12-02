"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getCourse, getProgress, saveProgress } from "@/lib/store";
import { LEVEL_LABELS, type Course, type ModuleProgress } from "@/lib/types";
import { TopBar } from "@/components/TopBar";
import { LessonView } from "@/components/LessonView";
import { QuizView } from "@/components/QuizView";
import styles from "./course.module.css";

export default function CoursePage() {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<Course | null | undefined>(undefined);
  const [progress, setProgress] = useState<ModuleProgress[]>([]);
  const [active, setActive] = useState(0);
  const [view, setView] = useState<"lesson" | "quiz">("lesson");
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    (async () => {
      const c = await getCourse(id);
      setCourse(c ?? null);
      if (c) {
        const p = await getProgress(c.id, c.modules.length);
        setProgress(p);
        const firstUnpassed = p.findIndex((x) => !x.passed);
        setActive(firstUnpassed === -1 ? 0 : firstUnpassed);
      }
    })().catch(() => setCourse(null));
  }, [id]);

  const update = useCallback(
    (i: number, patch: Partial<ModuleProgress>) => {
      setProgress((prev) => {
        const next = [...prev];
        next[i] = { ...next[i], ...patch };
        saveProgress(id, i, next[i]).catch(() => {});
        return next;
      });
    },
    [id],
  );

  function go(i: number, v: "lesson" | "quiz" = "lesson") {
    setActive(i);
    setView(v);
    setNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (course === undefined) {
    return (
      <div className="container">
        <TopBar />
        <div className={styles.center}>
          <div className="spinner" />
        </div>
      </div>
    );
  }
  if (course === null) {
    return (
      <div className="container">
        <TopBar />
        <div className={styles.center}>
          <h2>Course not found</h2>
          <p className="muted">Courses are saved in the browser they were created in.</p>
          <Link href="/" className="btn btn-primary">
            Back home
          </Link>
        </div>
      </div>
    );
  }

  const mod = course.modules[active];
  const passedCount = progress.filter((p) => p.passed).length;

  return (
    <div className="container">
      <TopBar>
        <button className={`btn btn-ghost btn-small ${styles.navToggle}`} onClick={() => setNavOpen((o) => !o)}>
          {navOpen ? "Close" : "Modules"}
        </button>
      </TopBar>

      <div className={styles.header}>
        <div className={styles.badges}>
          <span className="pill" title={course.levelReason}>
            🎓 {LEVEL_LABELS[course.level]}
          </span>
          <span className="pill pill-amber">{course.subject}</span>
        </div>
        <h1>{course.title}</h1>
        <p className="muted">
          From <em>{course.fileName}</em> · {passedCount} of {course.modules.length} modules passed
        </p>
      </div>

      <div className={styles.layout}>
        <nav className={`${styles.nav} ${navOpen ? styles.navOpen : ""}`}>
          <ol>
            {course.modules.map((m, i) => {
              const p = progress[i] ?? {};
              return (
                <li key={i}>
                  <button className={`${styles.navItem} ${i === active ? styles.navActive : ""}`} onClick={() => go(i)}>
                    <span className={`${styles.navNum} ${p.passed ? styles.navDone : ""}`}>{p.passed ? "✓" : i + 1}</span>
                    <span>
                      <span className={styles.navTitle}>{m.title}</span>
                      {p.bestScore !== undefined && (
                        <span className={styles.navScore}>Best: {Math.round(p.bestScore * 100)}%</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <main className={styles.main}>
          <div className={styles.moduleHead}>
            <span className="muted">
              Module {active + 1} of {course.modules.length}
            </span>
            <h2>{mod.title}</h2>
            <p>{mod.overview}</p>
            <div className={styles.tabs}>
              <button className={view === "lesson" ? styles.tabActive : ""} onClick={() => setView("lesson")}>
                📖 Lesson
              </button>
              <button className={view === "quiz" ? styles.tabActive : ""} onClick={() => setView("quiz")}>
                🎯 Quiz {progress[active]?.passed ? "✓" : ""}
              </button>
            </div>
          </div>

          {view === "lesson" ? (
            <LessonView
              key={`l${active}`}
              course={course}
              index={active}
              progress={progress[active] ?? {}}
              onUpdate={(p) => update(active, p)}
              onQuiz={() => go(active, "quiz")}
            />
          ) : (
            <QuizView
              key={`q${active}`}
              course={course}
              index={active}
              progress={progress[active] ?? {}}
              onUpdate={(p) => update(active, p)}
              onNext={active + 1 < course.modules.length ? () => go(active + 1) : undefined}
              onReview={() => go(active, "lesson")}
            />
          )}
        </main>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PASS_MARK, type Course, type GradeResult, type ModuleProgress, type Quiz } from "@/lib/types";
import { postJSON } from "./LessonView";
import { useRotatingMessage } from "./useRotatingMessage";
import styles from "./quiz.module.css";

const LOADING = ["Reading the original text…", "Writing questions at the right level…", "Crafting tricky options…", "Double-checking answers…"];

export function QuizView({
  course,
  index,
  progress,
  onUpdate,
  onNext,
  onReview,
}: {
  course: Course;
  index: number;
  progress: ModuleProgress;
  onUpdate: (p: Partial<ModuleProgress>) => void;
  onNext?: () => void;
  onReview: () => void;
}) {
  const mod = course.modules[index];
  const quiz = progress.quiz;
  const [answers, setAnswers] = useState<(number | string | null)[]>(progress.answers ?? []);
  const [grades, setGrades] = useState<(GradeResult | null)[] | undefined>(progress.grades);
  const [loading, setLoading] = useState(false);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(false);
  const message = useRotatingMessage(LOADING, loading, 5000);

  const newQuiz = useCallback(
    async (previous?: Quiz) => {
      setError("");
      setLoading(true);
      setAnswers([]);
      setGrades(undefined);
      try {
        const { quiz } = await postJSON<{ quiz: Quiz }>("/api/quiz", {
          courseTitle: course.title,
          level: course.level,
          module: { title: mod.title, objectives: mod.objectives, sourceText: mod.sourceText },
          previousQuestions: previous?.questions.map((q) => q.prompt),
        });
        onUpdate({ quiz, answers: [], grades: undefined });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't make the quiz.");
      } finally {
        setLoading(false);
      }
    },
    [course.title, course.level, mod, onUpdate],
  );

  useEffect(() => {
    if (!quiz && !started.current) {
      started.current = true;
      newQuiz();
    }
  }, [quiz, newQuiz]);

  if (!quiz || loading) {
    return (
      <div className={`${styles.loading} card`}>
        {loading && (
          <>
            <div className="spinner" />
            <strong>{message}</strong>
            <span className="muted">Questions are pitched at the level of your original document.</span>
          </>
        )}
        {error && (
          <>
            <div className="error">{error}</div>
            <button className="btn btn-primary" onClick={() => newQuiz()}>
              Try again
            </button>
          </>
        )}
      </div>
    );
  }

  const submitted = !!grades;
  const allAnswered = quiz.questions.every((q, i) =>
    q.type === "multiple_choice" ? typeof answers[i] === "number" : String(answers[i] ?? "").trim().length > 0,
  );

  async function submit() {
    if (!quiz) return;
    setError("");
    setMarking(true);
    try {
      const result: (GradeResult | null)[] = quiz.questions.map((q, i) =>
        q.type === "multiple_choice" ? { score: answers[i] === q.correctIndex ? 1 : 0, feedback: "" } : null,
      );
      const shortIdx = quiz.questions.map((q, i) => (q.type === "short_answer" ? i : -1)).filter((i) => i >= 0);
      if (shortIdx.length) {
        const { results } = await postJSON<{ results: GradeResult[] }>("/api/grade", {
          level: course.level,
          sourceText: mod.sourceText,
          items: shortIdx.map((i) => ({
            prompt: quiz.questions[i].prompt,
            modelAnswer: quiz.questions[i].modelAnswer,
            answer: String(answers[i] ?? ""),
          })),
        });
        shortIdx.forEach((qi, k) => (result[qi] = results[k] ?? { score: 0, feedback: "" }));
      }
      const score = result.reduce((s, r) => s + (r?.score ?? 0), 0) / quiz.questions.length;
      const passed = score >= PASS_MARK;
      setGrades(result);
      onUpdate({
        answers,
        grades: result,
        bestScore: Math.max(score, progress.bestScore ?? 0),
        passed: progress.passed || passed,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't mark your answers.");
    } finally {
      setMarking(false);
    }
  }

  const score = grades ? grades.reduce((s, r) => s + (r?.score ?? 0), 0) / quiz.questions.length : 0;
  const passed = score >= PASS_MARK;

  return (
    <div className={`${styles.quiz} pop`}>
      {submitted && (
        <div className={`${styles.result} card ${passed ? styles.pass : styles.fail}`}>
          <div className={styles.scoreRing} style={{ ["--p" as string]: `${score * 100}%` }}>
            <span>{Math.round(score * 100)}%</span>
          </div>
          <div>
            <h3>{passed ? (score === 1 ? "Perfect score! 🏆" : "You passed! 🎉") : "Not quite yet 💪"}</h3>
            <p>
              {passed
                ? "Great work. You've shown you understand this module at the level of the original document."
                : `You need ${Math.round(PASS_MARK * 100)}% to pass. Check the explanations below, review the lesson, then try a fresh set of questions.`}
            </p>
            <div className={styles.resultBtns}>
              {passed && onNext && (
                <button className="btn btn-primary" onClick={onNext}>
                  Next module →
                </button>
              )}
              {passed && !onNext && <span className="pill pill-green">🎓 Course complete!</span>}
              {!passed && (
                <button className="btn btn-primary" onClick={onReview}>
                  Review the lesson
                </button>
              )}
              <button className="btn btn-ghost" onClick={() => newQuiz(quiz)}>
                ↻ New questions
              </button>
            </div>
          </div>
        </div>
      )}

      {!submitted && (
        <p className="muted" style={{ margin: 0 }}>
          {quiz.questions.length} questions · pass mark {Math.round(PASS_MARK * 100)}%
        </p>
      )}

      {quiz.questions.map((q, i) => {
        const g = grades?.[i];
        const right = g ? g.score === 1 : false;
        const partial = g ? g.score > 0 && g.score < 1 : false;
        return (
          <fieldset key={i} className={`${styles.q} card`} disabled={submitted}>
            <legend className={styles.qHead}>
              <span className={styles.qNum}>{i + 1}</span>
              <span>{q.prompt}</span>
            </legend>

            {q.type === "multiple_choice" ? (
              <div className={styles.options}>
                {q.options.map((opt, j) => {
                  const chosen = answers[i] === j;
                  let cls = styles.option;
                  if (chosen) cls += ` ${styles.chosen}`;
                  if (submitted && j === q.correctIndex) cls += ` ${styles.correct}`;
                  if (submitted && chosen && j !== q.correctIndex) cls += ` ${styles.wrong}`;
                  return (
                    <label key={j} className={cls}>
                      <input
                        type="radio"
                        name={`q${i}`}
                        checked={chosen}
                        onChange={() => setAnswers((a) => Object.assign([...a], { [i]: j }))}
                      />
                      <span className={styles.letter}>{String.fromCharCode(65 + j)}</span>
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <textarea
                className={styles.text}
                rows={4}
                placeholder="Write your answer in a few sentences…"
                value={String(answers[i] ?? "")}
                onChange={(e) => setAnswers((a) => Object.assign([...a], { [i]: e.target.value }))}
              />
            )}

            {submitted && (
              <div className={`${styles.feedback} ${right ? styles.fbRight : partial ? styles.fbPartial : styles.fbWrong}`}>
                <strong>{right ? "✓ Correct" : partial ? "◐ Partly right" : "✗ Not quite"}</strong>
                {g?.feedback && <p>{g.feedback}</p>}
                {q.type === "short_answer" && (
                  <p>
                    <em>Model answer:</em> {q.modelAnswer}
                  </p>
                )}
                <p>{q.explanation}</p>
              </div>
            )}
          </fieldset>
        );
      })}

      {error && <div className="error">{error}</div>}
      {!submitted && (
        <div>
          <button className="btn btn-primary" disabled={!allAnswered || marking} onClick={submit}>
            {marking ? "Marking…" : "Submit answers"}
          </button>
          {!allAnswered && <span className="muted" style={{ marginLeft: 12, fontSize: "0.9rem" }}>Answer every question to submit.</span>}
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { AttemptStartResponse } from "@quiz/shared";
import { ErrorState, LoadingState } from "../components/States";
import { api } from "../lib/api";

export default function PlayPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const startPromise = useRef<{
    quizId: string;
    promise: Promise<AttemptStartResponse>;
  } | null>(null);
  const submitting = useRef(false);
  const autoSubmitTriggered = useRef(false);
  const [attempt, setAttempt] = useState<AttemptStartResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submittingState, setSubmittingState] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    submitting.current = false;
    autoSubmitTriggered.current = false;
    setAttempt(null);
    setAnswers({});
    setQuestionIndex(0);
    setSecondsLeft(null);
    setLoading(true);
    setError("");
    if (!startPromise.current || startPromise.current.quizId !== id) {
      startPromise.current = { quizId: id, promise: api.startAttempt(id) };
    }
    startPromise.current.promise
      .then((started) => {
        if (active) setAttempt(started);
      })
      .catch((startError: unknown) => {
        if (active) setError(startError instanceof Error ? startError.message : "Не вдалося почати квіз.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const submit = useCallback(async (autoSubmitted = false) => {
    if (!attempt || submitting.current) return;
    submitting.current = true;
    setSubmittingState(true);
    setError("");
    try {
      const { SubmitAttemptSchema } = await import("@quiz/shared");
      const input = SubmitAttemptSchema.parse({
        answers: attempt.questions.map((question) => ({
          question_id: question.id,
          selected_option_ids: answers[question.id] ?? [],
        })),
      });
      const result = await api.submitAttempt(attempt.attemptId, input);
      navigate(`/attempts/${attempt.attemptId}/result`, {
        replace: true,
        state: { result, autoSubmitted },
      });
    } catch (submitError) {
      submitting.current = false;
      setSubmittingState(false);
      setError(
        submitError instanceof Error ? submitError.message : "Не вдалося надіслати відповіді.",
      );
    }
  }, [attempt, answers, navigate]);

  useEffect(() => {
    if (!attempt) return;
    const deadline =
      new Date(attempt.started_at).getTime() + attempt.time_limit_sec * 1000;
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0 && !autoSubmitTriggered.current) {
        autoSubmitTriggered.current = true;
        void submit(true);
      }
    };
    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(intervalId);
  }, [attempt, submit]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(false);
  }

  if (loading) {
    return <main className="page-container"><LoadingState label="Готуємо квіз…" /></main>;
  }
  if (error && !attempt) {
    return (
      <main className="page-container">
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      </main>
    );
  }
  if (!attempt) return null;

  if (attempt.questions.length === 0) {
    return (
      <main className="page-container">
        <ErrorState message="У цьому квізі ще немає запитань." />
        <Link className="button button-secondary" to="/">До каталогу</Link>
      </main>
    );
  }

  const currentQuestion = attempt.questions[questionIndex];
  const selectedIds = answers[currentQuestion.id] ?? [];
  const answeredCount = attempt.questions.filter(
    (question) => (answers[question.id]?.length ?? 0) > 0,
  ).length;

  function toggleOption(optionId: string) {
    setAnswers((current) => {
      const previous = current[currentQuestion.id] ?? [];
      const next =
        currentQuestion.question_type === "multiple"
          ? previous.includes(optionId)
            ? previous.filter((id) => id !== optionId)
            : [...previous, optionId]
          : [optionId];
      return { ...current, [currentQuestion.id]: next };
    });
  }

  return (
    <main className="page-container play-page">
      <div className="play-topline">
        <Link className="back-link" to="/">← Вийти з квізу</Link>
        <div className={`timer ${secondsLeft !== null && secondsLeft < 60 ? "timer-warning" : ""}`}>
          <span aria-hidden="true">◷</span>
          <span>{formatCountdown(secondsLeft ?? attempt.time_limit_sec)}</span>
        </div>
      </div>
      <div className="play-title-row">
        <div>
          <p className="eyebrow">КВІЗ · {attempt.questions.length} ЗАПИТАНЬ</p>
          <h1>Зосередься та покажи, що знаєш.</h1>
        </div>
        <span className="answered-count">{answeredCount} / {attempt.questions.length} відповідей</span>
      </div>
      <div className="progress-track">
        <span style={{ width: `${((questionIndex + 1) / attempt.questions.length) * 100}%` }} />
      </div>

      <form className="play-card" onSubmit={handleSubmit}>
        <div className="play-question-meta">
          <span>ПИТАННЯ {String(questionIndex + 1).padStart(2, "0")}</span>
          <span>{currentQuestion.points} {currentQuestion.points === 1 ? "бал" : "бали"}</span>
        </div>
        <h2>{currentQuestion.prompt}</h2>
        <p className="muted">
          {currentQuestion.question_type === "multiple"
            ? "Обери всі правильні варіанти."
            : "Обери одну відповідь."}
        </p>
        <div className="play-options">
          {currentQuestion.options.map((option, index) => {
            const checked = selectedIds.includes(option.id);
            return (
              <button
                aria-pressed={checked}
                className={`play-option ${checked ? "play-option-selected" : ""}`}
                key={option.id}
                onClick={() => toggleOption(option.id)}
                type="button"
              >
                <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                <span>{option.option_text}</span>
                {checked && <span className="option-check">✓</span>}
              </button>
            );
          })}
        </div>
        {error && <p className="form-message form-message-error" role="alert">{error}</p>}
        <div className="play-card-footer">
          <button
            className="button button-ghost"
            disabled={questionIndex === 0 || submittingState}
            onClick={() => setQuestionIndex((index) => index - 1)}
            type="button"
          >
            ← Попереднє
          </button>
          {questionIndex < attempt.questions.length - 1 ? (
            <button
              className="button button-primary"
              disabled={submittingState}
              onClick={() => setQuestionIndex((index) => index + 1)}
              type="button"
            >
              Наступне питання <span aria-hidden="true">→</span>
            </button>
          ) : (
            <button className="button button-primary" disabled={submittingState}>
              {submittingState ? "Надсилаємо…" : "Завершити квіз"}
              {!submittingState && <span aria-hidden="true">✓</span>}
            </button>
          )}
        </div>
      </form>
      <p className="play-footnote">Відповіді зберігаються після завершення квізу.</p>
    </main>
  );
}

function formatCountdown(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

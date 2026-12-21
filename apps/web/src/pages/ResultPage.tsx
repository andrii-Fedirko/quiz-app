import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { AttemptResult as AttemptResultType } from "@quiz/shared";
import { ErrorState, LoadingState } from "../components/States";
import { api } from "../lib/api";

interface ResultLocationState {
  result?: AttemptResultType;
  autoSubmitted?: boolean;
}

export default function ResultPage() {
  const { attemptId = "" } = useParams();
  const location = useLocation();
  const passedResult = (location.state as ResultLocationState | null)?.result;
  const autoSubmitted = (location.state as ResultLocationState | null)?.autoSubmitted;
  const [result, setResult] = useState<AttemptResultType | null>(passedResult ?? null);
  const [loading, setLoading] = useState(!passedResult);
  const [error, setError] = useState("");

  useEffect(() => {
    if (passedResult) return;
    let active = true;
    api.getAttemptResult(attemptId)
      .then((loaded) => {
        if (active) setResult(loaded);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити результат.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId, passedResult]);

  if (loading) return <main className="page-container"><LoadingState label="Рахуємо результат…" /></main>;
  if (error) return <main className="page-container"><ErrorState message={error} /></main>;
  if (!result) return null;

  const percent = result.maxScore > 0
    ? Math.round((result.score / result.maxScore) * 100)
    : 0;

  return (
    <main className="page-container result-page">
      <section className="result-hero">
        <div className="result-burst" aria-hidden="true">✦</div>
        <p className="eyebrow eyebrow-light">
          {autoSubmitted ? "ЧАС ВИЙШОВ" : "КВІЗ ЗАВЕРШЕНО"}
        </p>
        <h1>{percent >= 80 ? "Чудовий результат!" : percent >= 50 ? "Гарна робота!" : "Є куди зростати!"}</h1>
        <p>{autoSubmitted ? "Відповіді надіслано автоматично." : "Кожна спроба — це ще один крок уперед."}</p>
        <div className="score-circle">
          <strong>{result.score}</strong>
          <span>/ {result.maxScore} балів</span>
        </div>
        <div className="result-actions">
          <Link className="button button-light" to={`/quizzes/${result.quiz_id}/leaderboard`}>
            Таблиця лідерів
          </Link>
          <Link className="button button-outline-light" to={`/quizzes/${result.quiz_id}/play`}>
            Пройти ще раз
          </Link>
        </div>
      </section>

      <section className="review-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Розбір</p>
            <h2>Відповіді та результат</h2>
          </div>
          <span className="result-count">{result.answers.filter((answer) => answer.is_correct).length} правильних</span>
        </div>
        <div className="review-list">
          {result.answers.map((answer, index) => (
            <article className={`review-card ${answer.is_correct ? "review-correct" : "review-incorrect"}`} key={answer.question_id}>
              <div className="review-card-heading">
                <span className="question-index">ПИТАННЯ {String(index + 1).padStart(2, "0")}</span>
                <span className={`review-points ${answer.is_correct ? "points-good" : ""}`}>
                  {answer.awarded_points} / {answer.points} б.
                </span>
              </div>
              <h3>{answer.prompt}</h3>
              <div className="review-options">
                {answer.options.map((option) => {
                  const wasSelected = answer.selected_option_ids.includes(option.id);
                  const isCorrect = answer.correct_option_ids.includes(option.id);
                  return (
                    <div
                      className={`review-option ${isCorrect ? "review-option-correct" : ""} ${wasSelected && !isCorrect ? "review-option-wrong" : ""}`}
                      key={option.id}
                    >
                      <span className="review-option-mark">
                        {isCorrect ? "✓" : wasSelected ? "×" : ""}
                      </span>
                      <span>{option.option_text}</span>
                      <span className="review-option-label">
                        {isCorrect ? "Правильна відповідь" : wasSelected ? "Твій вибір" : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

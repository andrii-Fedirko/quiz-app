import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { api } from "../lib/api";
import type { QuizSummary, UserAttempt } from "@quiz/shared";

type Tab = "attempts" | "quizzes";

export default function MePage() {
  const { user } = useAuth();
  const [attempts, setAttempts] = useState<UserAttempt[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [tab, setTab] = useState<Tab>("attempts");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [userAttempts, allQuizzes] = await Promise.all([
        api.getMyAttempts(),
        api.listQuizzes(),
      ]);
      setAttempts(userAttempts);
      setQuizzes(allQuizzes.filter((quiz) => quiz.author_id === user?.id));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити профіль.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [user?.id]);

  const displayName =
    (typeof user?.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : "") || user?.email || "Гравець";
  const completed = useMemo(
    () => attempts.filter((attempt) => attempt.status === "submitted"),
    [attempts],
  );
  const average = completed.length
    ? Math.round(
        completed.reduce(
          (sum, attempt) =>
            sum + (attempt.max_score ? (attempt.score ?? 0) / attempt.max_score : 0),
          0,
        ) / completed.length * 100,
      )
    : 0;

  return (
    <main className="page-container profile-page">
      <section className="profile-hero">
        <div className="profile-avatar">{displayName[0]?.toLocaleUpperCase("uk") ?? "Q"}</div>
        <div className="profile-identity">
          <p className="eyebrow eyebrow-light">МІЙ ПРОСТІР</p>
          <h1>Привіт, {displayName.split(" ")[0]}!</h1>
          <p>{user?.email}</p>
        </div>
        <div className="profile-stats">
          <div><strong>{completed.length}</strong><span>завершено</span></div>
          <div><strong>{average}%</strong><span>середній бал</span></div>
        </div>
      </section>

      <div className="profile-tabs" role="tablist">
        <button
          aria-selected={tab === "attempts"}
          className={tab === "attempts" ? "active" : ""}
          onClick={() => setTab("attempts")}
          role="tab"
        >
          Мої спроби <span>{attempts.length}</span>
        </button>
        <button
          aria-selected={tab === "quizzes"}
          className={tab === "quizzes" ? "active" : ""}
          onClick={() => setTab("quizzes")}
          role="tab"
        >
          Мої квізи <span>{quizzes.length}</span>
        </button>
        {tab === "quizzes" && (
          <Link className="button button-primary button-small" to="/quizzes/new">+ Створити квіз</Link>
        )}
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : tab === "attempts" ? (
        attempts.length === 0 ? (
          <EmptyState
            title="Твоя перша спроба ще попереду"
            description="Обери квіз у каталозі та перевір свої знання."
            action={<Link className="button button-primary button-small" to="/">До каталогу</Link>}
          />
        ) : (
          <div className="history-list">
            {attempts.map((attempt) => (
              <article className="history-card" key={attempt.id}>
                <div className="history-icon">✦</div>
                <div className="history-main">
                  <h3>{attempt.quizzes?.title ?? "Квіз"}</h3>
                  <p>{new Date(attempt.started_at).toLocaleString("uk-UA")}</p>
                </div>
                <div className="history-score">
                  {attempt.status === "submitted" ? (
                    <><strong>{attempt.score} / {attempt.max_score}</strong><span>балів</span></>
                  ) : <span className="pill pill-neutral">Не завершено</span>}
                </div>
                {attempt.status === "submitted" && (
                  <Link className="button button-secondary button-small" to={`/attempts/${attempt.id}/result`}>
                    Результат
                  </Link>
                )}
              </article>
            ))}
          </div>
        )
      ) : quizzes.length === 0 ? (
        <EmptyState
          title="Створи свій перший квіз"
          description="Перетвори цікаву тему на пригоду для інших."
          action={<Link className="button button-primary button-small" to="/quizzes/new">Створити квіз</Link>}
        />
      ) : (
        <div className="my-quiz-list">
          {quizzes.map((quiz) => (
            <article className="my-quiz-card" key={quiz.id}>
              <div>
                <span className={`pill ${quiz.is_published ? "pill-green" : "pill-neutral"}`}>
                  {quiz.is_published ? "Опублікований" : "Чернетка"}
                </span>
                <h3>{quiz.title}</h3>
                <p>{quiz.description || "Опис не додано"}</p>
              </div>
              <div className="my-quiz-actions">
                <Link className="button button-secondary button-small" to={`/quizzes/${quiz.id}/edit`}>Редагувати</Link>
                <Link className="leaderboard-link" to={`/quizzes/${quiz.id}/leaderboard`}>Рейтинг ↗</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

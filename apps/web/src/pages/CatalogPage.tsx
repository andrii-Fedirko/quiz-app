import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { api } from "../lib/api";
import type { QuizSummary } from "@quiz/shared";

export default function CatalogPage() {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "mine">("all");

  async function loadQuizzes() {
    setLoading(true);
    setError("");
    try {
      setQuizzes(await api.listQuizzes());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Помилка запиту");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadQuizzes();
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("uk");
    return quizzes.filter((quiz) => {
      const matchesTerm =
        !term ||
        quiz.title.toLocaleLowerCase("uk").includes(term) ||
        (quiz.description ?? "").toLocaleLowerCase("uk").includes(term);
      return (
        matchesTerm &&
        (filter === "all" || quiz.author_id === user?.id)
      );
    });
  }, [quizzes, search, filter, user?.id]);

  return (
    <main className="page-container">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow eyebrow-light">Вчися. Грай. Перемагай.</span>
          <h1>Знання — це пригода.</h1>
          <p>Обирай тему, перевіряй себе та відкривай, скільки вже знаєш.</p>
          <a className="button button-light" href="#quiz-catalog">
            Знайти свій квіз <span aria-hidden="true">↓</span>
          </a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-card hero-card-main">
            <span className="hero-spark">✦</span>
            <strong>Твій наступний<br />рекорд починається тут</strong>
            <span className="hero-card-line" />
            <span className="hero-card-line short" />
          </div>
          <div className="hero-floating hero-floating-top">✧</div>
          <div className="hero-floating hero-floating-bottom">✦</div>
        </div>
        <div className="hero-bottom-note"><span /> Квізи від спільноти</div>
      </section>

      <section className="catalog-section" id="quiz-catalog">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Бібліотека знань</p>
            <h2>Знайди свій виклик</h2>
          </div>
          <span className="result-count">{filtered.length} квізів</span>
        </div>
        <div className="catalog-controls">
          <label className="search-field">
            <span aria-hidden="true">⌕</span>
            <input
              aria-label="Пошук квізів"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Пошук за назвою чи темою"
              value={search}
            />
          </label>
          {user && (
            <div className="segmented-control" aria-label="Фільтр квізів">
              <button
                aria-pressed={filter === "all"}
                className={filter === "all" ? "selected" : ""}
                onClick={() => setFilter("all")}
              >
                Усі квізи
              </button>
              <button
                aria-pressed={filter === "mine"}
                className={filter === "mine" ? "selected" : ""}
                onClick={() => setFilter("mine")}
              >
                Мої
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <LoadingState label="Завантажуємо квізи…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadQuizzes()} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={search ? "Нічого не знайдено" : "Тут поки тихо"}
            description={
              search
                ? "Спробуй змінити пошуковий запит."
                : filter === "mine"
                  ? "Створи свій перший квіз — це займе лише кілька хвилин."
                  : "Опубліковані квізи скоро з'являться тут."
            }
            action={
              user && filter === "mine" ? (
                <Link className="button button-primary button-small" to="/quizzes/new">
                  Створити квіз
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="quiz-grid">
            {filtered.map((quiz, index) => (
              <article className="quiz-card" key={quiz.id}>
                <div className={`quiz-card-art quiz-art-${index % 4}`}>
                  <span>{["✦", "◈", "⌘", "✧"][index % 4]}</span>
                  <span className="quiz-time">{formatTime(quiz.time_limit_sec)}</span>
                </div>
                <div className="quiz-card-content">
                  <div className="quiz-card-meta">
                    <span className="status-dot" />
                    {quiz.is_published ? "Опублікований" : "Чернетка"}
                  </div>
                  <h3>{quiz.title}</h3>
                  <p>{quiz.description || "Автор ще не додав опис."}</p>
                  <div className="quiz-card-footer">
                    {quiz.author_id === user?.id ? (
                      <Link className="button button-secondary button-small" to={`/quizzes/${quiz.id}/edit`}>
                        Редагувати
                      </Link>
                    ) : quiz.is_published ? (
                      <Link className="button button-primary button-small" to={`/quizzes/${quiz.id}/play`}>
                        Почати квіз <span aria-hidden="true">→</span>
                      </Link>
                    ) : (
                      <span className="muted small-text">Чернетка</span>
                    )}
                    <Link className="leaderboard-link" to={`/quizzes/${quiz.id}/leaderboard`}>
                      Рейтинг <span aria-hidden="true">↗</span>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function formatTime(seconds: number) {
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)} год`;
  return `${Math.ceil(seconds / 60)} хв`;
}

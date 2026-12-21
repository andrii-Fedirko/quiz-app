import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { LeaderboardEntry, QuizSummary } from "@quiz/shared";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { api } from "../lib/api";

export default function LeaderboardPage() {
  const { id = "" } = useParams();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [quiz, setQuiz] = useState<QuizSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [quizDetail, leaderboard] = await Promise.all([
        api.getQuiz(id),
        api.getLeaderboard(id),
      ]);
      setQuiz(quizDetail);
      setEntries(leaderboard);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити рейтинг.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [id]);

  return (
    <main className="page-container leaderboard-page">
      <Link className="back-link" to="/">← До каталогу</Link>
      <section className="leaderboard-header">
        <div className="leaderboard-trophy">♛</div>
        <p className="eyebrow">Найкращі спроби</p>
        <h1>Таблиця лідерів</h1>
        {quiz && <p className="muted">{quiz.title}</p>}
      </section>
      {loading ? (
        <LoadingState label="Завантажуємо рейтинг…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : entries.length === 0 ? (
        <EmptyState
          title="Тут ще немає результатів"
          description="Стань першим, хто завершить цей квіз!"
          action={
            quiz?.is_published ? (
              <Link className="button button-primary button-small" to={`/quizzes/${id}/play`}>
                Пройти квіз
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="leaderboard-table-wrap">
          <table className="leaderboard-table">
            <thead>
              <tr><th>Місце</th><th>Гравець</th><th>Результат</th><th>Дата</th></tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => (
                <tr key={`${entry.display_name}-${entry.submitted_at}-${index}`}>
                  <td><span className={`rank-badge ${index < 3 ? `rank-${index + 1}` : ""}`}>{index + 1}</span></td>
                  <td className="leader-player"><span className="leader-avatar">{entry.display_name[0]?.toLocaleUpperCase("uk") ?? "?"}</span>{entry.display_name}</td>
                  <td><strong>{entry.score}</strong><span className="muted"> / {entry.max_score}</span></td>
                  <td className="muted">{new Date(entry.submitted_at).toLocaleDateString("uk-UA")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

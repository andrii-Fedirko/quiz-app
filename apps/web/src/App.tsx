import { Link, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import AppShell from "./components/AppShell";
import { ProtectedRoute } from "./components/RouteGuards";
import AuthPage from "./pages/AuthPage";
import CatalogPage from "./pages/CatalogPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import MePage from "./pages/MePage";
import PlayPage from "./pages/PlayPage";
import QuizEditorPage from "./pages/QuizEditorPage";
import ResultPage from "./pages/ResultPage";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<CatalogPage />} />
          <Route path="auth" element={<AuthPage />} />
          <Route
            path="me"
            element={
              <ProtectedRoute>
                <MePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="quizzes/new"
            element={
              <ProtectedRoute>
                <QuizEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="quizzes/:id/edit"
            element={
              <ProtectedRoute>
                <QuizEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="quizzes/:id/play"
            element={
              <ProtectedRoute>
                <PlayPage />
              </ProtectedRoute>
            }
          />
          <Route path="quizzes/:id/leaderboard" element={<LeaderboardPage />} />
          <Route
            path="attempts/:attemptId/result"
            element={
              <ProtectedRoute>
                <ResultPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="*"
            element={
              <main className="page-container not-found">
                <span>404</span>
                <h1>Сторінку не знайдено</h1>
                <Link className="button button-primary" to="/">На головну</Link>
              </main>
            }
          />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function AuthPage() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/me";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (mode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setNotice("Перевір пошту, щоб підтвердити реєстрацію.");
        } else {
          navigate(redirectTo, { replace: true });
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        navigate(redirectTo, { replace: true });
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Не вдалося виконати запит. Спробуй ще раз.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link to="/" className="back-link">
          ← До каталогу
        </Link>
        <div className="auth-brand-mark">Q</div>
        <p className="eyebrow">Твій простір для знань</p>
        <h1>{mode === "sign-in" ? "Раді бачити знову" : "Створи акаунт"}</h1>
        <p className="muted">
          {mode === "sign-in"
            ? "Увійди, щоб проходити квізи та створювати власні."
            : "Долучайся до спільноти авторів і гравців."}
        </p>
        <form className="form-stack" onSubmit={handleSubmit}>
          {mode === "sign-up" && (
            <label className="field">
              <span>Як до тебе звертатися?</span>
              <input
                autoComplete="name"
                maxLength={80}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Ім'я"
                required
                value={displayName}
              />
            </label>
          )}
          <label className="field">
            <span>Електронна пошта</span>
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label className="field">
            <span>Пароль</span>
            <input
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              minLength={6}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Мінімум 6 символів"
              required
              type="password"
              value={password}
            />
          </label>
          {error && <p className="form-message form-message-error">{error}</p>}
          {notice && <p className="form-message form-message-success">{notice}</p>}
          <button className="button button-primary button-wide" disabled={busy}>
            {busy
              ? "Зачекай…"
              : mode === "sign-in"
                ? "Увійти"
                : "Зареєструватися"}
          </button>
        </form>
        <p className="auth-switch">
          {mode === "sign-in" ? "Ще не маєш акаунта?" : "Вже маєш акаунт?"}{" "}
          <button
            className="text-button"
            onClick={() => {
              setMode(mode === "sign-in" ? "sign-up" : "sign-in");
              setError("");
              setNotice("");
            }}
            type="button"
          >
            {mode === "sign-in" ? "Реєстрація" : "Увійти"}
          </button>
        </p>
      </section>
    </main>
  );
}

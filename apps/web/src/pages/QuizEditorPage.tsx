import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type {
  AddQuestionInput,
  QuizDetail,
} from "@quiz/shared";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { api } from "../lib/api";

interface DraftOption {
  option_text: string;
  is_correct: boolean;
}

interface DraftQuestion {
  prompt: string;
  question_type: AddQuestionInput["question_type"];
  points: number;
  options: DraftOption[];
  saved: boolean;
}

const freshQuestion = (): DraftQuestion => ({
  prompt: "",
  question_type: "single",
  points: 1,
  options: [
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
  ],
  saved: false,
});

export default function QuizEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [timeLimit, setTimeLimit] = useState(10);
  const [published, setPublished] = useState(false);
  const [questions, setQuestions] = useState<DraftQuestion[]>([]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    let active = true;
    api.getQuiz(id)
      .then((detail) => {
        if (!active) return;
        setQuiz(detail);
        setTitle(detail.title);
        setDescription(detail.description ?? "");
        setTimeLimit(Math.ceil(detail.time_limit_sec / 60));
        setPublished(detail.is_published);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Помилка завантаження");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  function updateQuestion(index: number, patch: Partial<DraftQuestion>) {
    setQuestions((current) =>
      current.map((question, itemIndex) =>
        itemIndex === index ? { ...question, ...patch, saved: false } : question,
      ),
    );
  }

  function updateOption(
    questionIndex: number,
    optionIndex: number,
    patch: Partial<DraftOption>,
  ) {
    setQuestions((current) =>
      current.map((question, itemIndex) =>
        itemIndex === questionIndex
          ? {
              ...question,
              saved: false,
              options: question.options.map((option, choiceIndex) =>
                choiceIndex === optionIndex ? { ...option, ...patch } : option,
              ),
            }
          : question,
      ),
    );
  }

  function setCorrect(questionIndex: number, optionIndex: number, checked: boolean) {
    setQuestions((current) =>
      current.map((question, itemIndex) => {
        if (itemIndex !== questionIndex) return question;
        return {
          ...question,
          saved: false,
          options: question.options.map((option, choiceIndex) => ({
            ...option,
            is_correct:
              choiceIndex === optionIndex
                ? checked
                : question.question_type === "multiple"
                  ? option.is_correct
                  : false,
          })),
        };
      }),
    );
  }

  function changeQuestionType(
    index: number,
    questionType: DraftQuestion["question_type"],
  ) {
    setQuestions((current) =>
      current.map((question, itemIndex) => {
        if (itemIndex !== index) return question;
        return {
          ...question,
          question_type: questionType,
          saved: false,
          options:
            questionType === "boolean"
              ? [
                  { option_text: "Так", is_correct: false },
                  { option_text: "Ні", is_correct: false },
                ]
              : question.options.length >= 2
                ? question.options
                : [...question.options, { option_text: "", is_correct: false }],
        };
      }),
    );
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { AddQuestionSchema, CreateQuizSchema } = await import("@quiz/shared");
      const quizInput = CreateQuizSchema.parse({
        title,
        description,
        time_limit_sec: timeLimit * 60,
        is_published: published,
      });

      let quizId = id;
      if (quizId) {
        await api.updateQuiz(quizId, quizInput);
      } else {
        const created = await api.createQuiz({
          ...quizInput,
          is_published: false,
        });
        quizId = created.id;
      }

      for (const [index, question] of questions.entries()) {
        if (question.saved) continue;
        const questionInput = AddQuestionSchema.parse({
          prompt: question.prompt,
          question_type: question.question_type,
          points: question.points,
          order_index: (quiz?.questions.length ?? 0) + index,
          options: question.options.map((option, order_index) => ({
            ...option,
            order_index,
          })),
        });
        await api.addQuestion(quizId, questionInput);
        setQuestions((current) =>
          current.map((item, itemIndex) =>
            itemIndex === index ? { ...item, saved: true } : item,
          ),
        );
      }

      if (!id || published) {
        await api.updateQuiz(quizId, { is_published: published });
      }
      navigate(`/quizzes/${quizId}/edit`, { replace: true });
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Не вдалося зберегти квіз.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="page-container"><LoadingState /></main>;
  if (error && isEditing && !quiz) {
    return (
      <main className="page-container">
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      </main>
    );
  }

  return (
    <main className="page-container editor-page">
      <Link to="/" className="back-link">← Назад до каталогу</Link>
      <div className="editor-heading">
        <div>
          <p className="eyebrow">{isEditing ? "Керування" : "Твоя ідея починається тут"}</p>
          <h1>{isEditing ? "Редактор квізу" : "Створи квіз"}</h1>
          <p className="muted">Підготуй запитання та поділися знаннями зі світом.</p>
        </div>
        {quiz && (
          <span className={`pill ${published ? "pill-green" : "pill-neutral"}`}>
            {published ? "Опублікований" : "Чернетка"}
          </span>
        )}
      </div>

      <form className="editor-form" onSubmit={handleSave}>
        <section className="panel editor-details">
          <div className="panel-heading">
            <span className="step-number">01</span>
            <div><h2>Про квіз</h2><p>Дай гравцям зрозуміти, чого очікувати.</p></div>
          </div>
          <label className="field">
            <span>Назва квізу</span>
            <input
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Наприклад, Космос: від Землі до зірок"
              required
              value={title}
            />
          </label>
          <label className="field">
            <span>Опис <small>необов'язково</small></span>
            <textarea
              maxLength={2000}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Коротко розкажи, про що цей квіз"
              rows={3}
              value={description}
            />
          </label>
          <div className="editor-settings">
            <label className="field field-compact">
              <span>Час на проходження</span>
              <div className="input-suffix">
                <input
                  max={1440}
                  min={1}
                  onChange={(event) => setTimeLimit(Number(event.target.value))}
                  required
                  type="number"
                  value={timeLimit}
                />
                <span>хв</span>
              </div>
            </label>
            <label className="publish-toggle">
              <input
                checked={published}
                onChange={(event) => setPublished(event.target.checked)}
                type="checkbox"
              />
              <span className="toggle-track"><span /></span>
              <span><strong>Опублікувати</strong><small>Квіз буде доступний усім</small></span>
            </label>
          </div>
        </section>

        <section className="panel questions-panel">
          <div className="panel-heading panel-heading-spread">
            <div className="panel-heading">
              <span className="step-number">02</span>
              <div><h2>Запитання</h2><p>Додай питання та познач правильні відповіді.</p></div>
            </div>
            <button
              className="button button-secondary button-small"
              onClick={() => setQuestions((current) => [...current, freshQuestion()])}
              type="button"
            >
              + Додати
            </button>
          </div>
          {quiz && quiz.questions.length > 0 && (
            <div className="existing-questions">
              <h3>У квізі вже є {quiz.questions.length} запитань</h3>
              <p>Збережені запитання доступні для проходження. Тут можна додати нові.</p>
              {quiz.questions.map((question, index) => (
                <div className="existing-question" key={question.id}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{question.prompt}</strong>
                  <small>{question.points} б. · {question.question_options.length} варіанти</small>
                </div>
              ))}
            </div>
          )}
          {questions.length === 0 && !quiz?.questions.length ? (
            <EmptyState
              title="Почни з першого запитання"
              description="Вибери тип питання, додай варіанти й познач правильну відповідь."
              action={
                <button
                  className="button button-secondary button-small"
                  onClick={() => setQuestions([freshQuestion()])}
                  type="button"
                >
                  + Додати запитання
                </button>
              }
            />
          ) : (
            <div className="question-list">
              {questions.map((question, questionIndex) => (
                <article className="question-editor" key={questionIndex}>
                  <div className="question-editor-top">
                    <span className="question-index">ПИТАННЯ {String(questionIndex + 1).padStart(2, "0")}</span>
                    <button
                      aria-label="Видалити питання"
                      className="icon-button danger-text"
                      disabled={question.saved}
                      onClick={() =>
                        setQuestions((current) => current.filter((_, index) => index !== questionIndex))
                      }
                      type="button"
                    >
                      Видалити
                    </button>
                  </div>
                  <fieldset className="question-fields" disabled={question.saved}>
                  <label className="field">
                    <span>Текст запитання</span>
                    <textarea
                      maxLength={2000}
                      onChange={(event) => updateQuestion(questionIndex, { prompt: event.target.value })}
                      placeholder="Введи запитання…"
                      required
                      rows={2}
                      value={question.prompt}
                    />
                  </label>
                  <div className="question-config">
                    <label className="field field-compact">
                      <span>Тип відповіді</span>
                      <select
                        onChange={(event) =>
                          changeQuestionType(
                            questionIndex,
                            event.target.value as DraftQuestion["question_type"],
                          )
                        }
                        value={question.question_type}
                      >
                        <option value="single">Один варіант</option>
                        <option value="multiple">Кілька варіантів</option>
                        <option value="boolean">Так / Ні</option>
                      </select>
                    </label>
                    <label className="field field-compact points-field">
                      <span>Бали</span>
                      <input
                        max={1000}
                        min={1}
                        onChange={(event) => updateQuestion(questionIndex, { points: Number(event.target.value) })}
                        type="number"
                        value={question.points}
                      />
                    </label>
                  </div>
                  <div className="options-heading">
                    <span>Варіанти відповідей</span>
                    <small>Познач правильну відповідь</small>
                  </div>
                  <div className="option-list">
                    {question.options.map((option, optionIndex) => (
                      <div className={`option-editor ${option.is_correct ? "option-correct" : ""}`} key={optionIndex}>
                        <input
                          aria-label={`Правильний варіант ${optionIndex + 1}`}
                          checked={option.is_correct}
                          name={`correct-${questionIndex}`}
                          onChange={(event) => setCorrect(questionIndex, optionIndex, event.target.checked)}
                          type={question.question_type === "multiple" ? "checkbox" : "radio"}
                        />
                        <input
                          aria-label={`Текст варіанта ${optionIndex + 1}`}
                          disabled={question.question_type === "boolean"}
                          maxLength={500}
                          onChange={(event) =>
                            updateOption(questionIndex, optionIndex, { option_text: event.target.value })
                          }
                          placeholder={`Варіант відповіді ${optionIndex + 1}`}
                          required
                          value={option.option_text}
                        />
                        {question.question_type !== "boolean" && question.options.length > 2 && (
                          <button
                            aria-label="Видалити варіант"
                            className="icon-button"
                            onClick={() =>
                              updateQuestion(questionIndex, {
                                options: question.options.filter((_, index) => index !== optionIndex),
                              })
                            }
                            type="button"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {question.question_type !== "boolean" && question.options.length < 10 && (
                    <button
                      className="text-button add-option"
                      onClick={() =>
                        updateQuestion(questionIndex, {
                          options: [...question.options, { option_text: "", is_correct: false }],
                        })
                      }
                      type="button"
                    >
                      + Додати варіант
                    </button>
                  )}
                  </fieldset>
                  {question.saved && <span className="saved-hint">Збережено</span>}
                </article>
              ))}
              <button
                className="add-question-card"
                onClick={() => setQuestions((current) => [...current, freshQuestion()])}
                type="button"
              >
                <span>＋</span> Додати ще запитання
              </button>
            </div>
          )}
        </section>

        {error && <p className="form-message form-message-error" role="alert">{error}</p>}
        <div className="editor-submit">
          <Link className="button button-ghost" to="/">Скасувати</Link>
          <button className="button button-primary" disabled={saving}>
            {saving ? "Зберігаємо…" : isEditing ? "Зберегти зміни" : "Створити квіз"}
            {!saving && <span aria-hidden="true">→</span>}
          </button>
        </div>
      </form>
    </main>
  );
}

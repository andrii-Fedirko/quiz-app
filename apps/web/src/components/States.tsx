export function LoadingState({ label = "Завантажуємо…" }: { label?: string }) {
  return (
    <div className="state-card" role="status">
      <span className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state-card state-error" role="alert">
      <span className="state-icon">!</span>
      <div>
        <strong>Щось пішло не так</strong>
        <p>{message}</p>
        {onRetry && (
          <button className="button button-secondary button-small" onClick={onRetry}>
            Спробувати ще
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="state-card state-empty">
      <span className="empty-illustration">✦</span>
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
        {action}
      </div>
    </div>
  );
}

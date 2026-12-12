import { AlertCircle, LoaderCircle } from "lucide-react";

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-secondary" role="status">
      <LoaderCircle className="animate-spin" size={18} aria-hidden="true" />
      {label}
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
    <section className="surface-card p-6">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 shrink-0 text-danger" size={19} aria-hidden="true" />
        <div>
          <p role="alert" className="text-sm">{message}</p>
          {onRetry && (
            <button type="button" className="button-secondary mt-4" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="surface-card border-dashed px-6 py-12 text-center">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-secondary">{description}</p>
    </section>
  );
}

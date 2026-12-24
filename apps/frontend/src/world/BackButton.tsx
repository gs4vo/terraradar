export function BackButton({ onBack, label = "Todos os eventos" }: { onBack: () => void; label?: string }) {
  return (
    <button type="button" className="back-button" onClick={onBack}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      {label}
    </button>
  );
}

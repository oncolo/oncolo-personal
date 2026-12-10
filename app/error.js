"use client";

export default function Error({ error, reset }) {
  return (
    <main className="login">
      <div className="sheet-in" style={{ textAlign: "center" }}>
        <h2>Something went wrong</h2>
        <p style={{ color: "var(--mute)", margin: "0.75rem 0 1.25rem" }}>
          {error?.message || "An unexpected error occurred."}
        </p>
        <button type="button" className="btn" onClick={() => reset()}>
          Try Again
        </button>
      </div>
    </main>
  );
}

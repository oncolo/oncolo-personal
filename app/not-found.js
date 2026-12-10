import Link from "next/link";

export default function NotFound() {
  return (
    <main className="login">
      <div className="sheet-in" style={{ textAlign: "center" }}>
        <h2>Page Not Found</h2>
        <p style={{ color: "var(--mute)", margin: "0.75rem 0 1.25rem" }}>
          The page you are looking for does not exist.
        </p>
        <Link href="/" className="btn">
          Back to Gursha
        </Link>
      </div>
    </main>
  );
}

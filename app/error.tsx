
"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="route-error">
      <p className="eyebrow">LOCOSION STUDIO</p>
      <h1>Halaman belum dapat dimuat.</h1>
      <p>Pesan error: {error.message}</p>
      {error.digest && <p>Digest: {error.digest}</p>}
      <button className="button button-dark" onClick={reset}>
        Coba lagi
      </button>
    </main>
  );
}

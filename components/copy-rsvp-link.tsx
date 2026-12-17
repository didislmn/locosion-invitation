"use client";

import { useState } from "react";

export function CopyRsvpLink({ path }: { path: string }) {
  const [message, setMessage] = useState("");

  async function copyLink() {
    const url = new URL(path, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Tautan RSVP disalin.");
    } catch {
      const copiedText = window.prompt("Salin tautan RSVP pribadi:", url);
      setMessage(copiedText === null ? "Penyalinan dibatalkan." : "Tautan siap digunakan.");
    }
  }

  return (
    <span className="rsvp-link-copy">
      <button type="button" className="table-action" onClick={copyLink}>
        Salin tautan RSVP
      </button>
      <span className="sr-only" aria-live="polite">{message}</span>
    </span>
  );
}

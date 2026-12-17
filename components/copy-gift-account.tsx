"use client";

import { useState } from "react";

export function CopyGiftAccount({ accountNumber }: { accountNumber: string }) {
  const [copied, setCopied] = useState(false);

  async function copyAccount() {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" className="button button-light" onClick={copyAccount}>
      {copied ? "Nomor tersalin ✓" : "Salin nomor rekening"}
    </button>
  );
}

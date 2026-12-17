"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";
import { submitRsvp, submitWish } from "@/app/actions";

export function PublicGuestForms({
  invitationId,
  invitationToken,
  slug,
  children,
}: {
  invitationId: string;
  invitationToken: string;
  slug: string;
  children?: ReactNode;
}) {
  const [rsvpState, rsvpAction, rsvpPending] = useActionState(submitRsvp, {});
  const [wishState, wishAction, wishPending] = useActionState(submitWish, {});

  return (
    <>
      <div className="guestbook-column">
        <p className="eyebrow">KONFIRMASI KEHADIRAN</p>
        <h2>
          We saved
          <br />
          <em>a place for you.</em>
        </h2>

        {invitationToken ? (
          <form action={rsvpAction} className="public-form">
            <input type="hidden" name="slug" value={slug} />
            <input
              type="hidden"
              name="invitation_token"
              value={invitationToken}
            />

            <label>
              Konfirmasi
              <select name="attendance" defaultValue="attending">
                <option value="attending">Dengan senang hati hadir</option>
                <option value="not_attending">
                  Mohon maaf, belum dapat hadir
                </option>
                <option value="maybe">Belum dapat memastikan</option>
              </select>
            </label>

            <label>
              Jumlah tamu
              <select name="party_size" defaultValue="1">
                {Array.from({ length: 20 }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {index + 1} orang
                  </option>
                ))}
              </select>
            </label>

            <label>
              Pesan untuk pasangan
              <textarea name="message" rows={3} maxLength={500} />
            </label>

            {rsvpState.error && (
              <p className="form-error" role="alert">
                {rsvpState.error}
              </p>
            )}

            {rsvpState.success && (
              <p className="form-success" role="status">
                {rsvpState.success}
              </p>
            )}

            <button className="button button-dark" disabled={rsvpPending}>
              {rsvpPending ? "Menyimpan…" : "Simpan/perbarui konfirmasi"}
            </button>
          </form>
        ) : (
          <p className="form-error" role="status">
            RSVP hanya tersedia melalui tautan undangan pribadi.
          </p>
        )}
      </div>

      <div className="guestbook-column guestbook-wishes">
        <p className="eyebrow">BUKU TAMU</p>
        <h2>
          Leave a little
          <br />
          <em>love note.</em>
        </h2>

        <form action={wishAction} className="public-form">
          <input type="hidden" name="invitation_id" value={invitationId} />
          <input type="hidden" name="slug" value={slug} />

          <label>
            Nama
            <input name="guest_name" required maxLength={120} />
          </label>

          <label>
            Ucapan
            <textarea
              name="message"
              rows={3}
              required
              minLength={2}
              maxLength={500}
            />
          </label>

          {wishState.error && (
            <p className="form-error" role="alert">
              {wishState.error}
            </p>
          )}

          {wishState.success && (
            <p className="form-success" role="status">
              {wishState.success}
            </p>
          )}

          <button className="button button-light" disabled={wishPending}>
            {wishPending ? "Mengirim…" : "Kirim ucapan"}
          </button>
        </form>

        {children}
      </div>
    </>
  );
}

"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import styles from "./management.module.css";

type Invite = {
  id: string;
  url: string;
  workspace: string;
  role: string;
  expiresAt: string;
  maxUses: number;
};

export function WorkspaceInvitations() {
  const [invite, setInvite] = useState<Invite>();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      setInvite(await api<Invite>("/invitations", {
        method: "POST",
        body: JSON.stringify({ expiresInHours: 72, maxUses: 5 }),
      }));
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Could not create an invitation.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.url);
      setStatus("Employee invitation copied. It expires in 72 hours and can be used five times.");
    } catch {
      setError("Clipboard access is unavailable. Copy the invitation from the field below.");
    }
  }

  async function revoke() {
    if (!invite) return;
    setBusy(true);
    setError("");
    try {
      await api(`/invitations/${invite.id}`, { method: "DELETE" });
      setInvite(undefined);
      setStatus("Invitation revoked. New account registration from that link is blocked.");
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Could not revoke the invitation.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.invite} aria-labelledby="workspace-invites">
      <div className={styles.split}>
        <div>
          <h3 id="workspace-invites">Workspace invitations</h3>
          <p>Create a revocable, time-limited employee link. Invitations cannot grant management access.</p>
        </div>
        <button className={styles.primary} type="button" disabled={busy} onClick={() => void create()}>
          {busy ? "Creating…" : "Create employee link"}
        </button>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {invite && <div className={styles.inviteResult}>
        <label htmlFor="share-invite">{invite.workspace} · Employee access</label>
        <div className={styles.inline}>
          <input id="share-invite" className="form-control" readOnly value={invite.url} onFocus={event => event.currentTarget.select()} />
          <button className={styles.button} type="button" onClick={() => void copy()}>Copy link</button>
          <button className={styles.danger} type="button" disabled={busy} onClick={() => void revoke()}>Revoke link</button>
        </div>
        <small>Expires {new Date(invite.expiresAt).toLocaleString()} · {invite.maxUses} uses · no elevated roles</small>
      </div>}
    </section>
  );
}

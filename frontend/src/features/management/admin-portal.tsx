"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/wordmark";
import { api, ApiError, roleLabel } from "@/lib/api";
import type { Account, Employee } from "@/lib/api";
import { Administration, Announcements } from "./administration";
import { Rooms } from "./rooms";
import { useResource } from "./resources";
import styles from "./management.module.css";

const sections = ["Overview", "Reservations", "Announcements"] as const;

export function AdminPortal() {
  const router = useRouter();
  const [account, setAccount] = useState<Account>();
  const [error, setError] = useState("");
  const [section, setSection] = useState<(typeof sections)[number]>("Overview");
  const [bus] = useState(() => new EventTarget());

  useEffect(() => {
    const controller = new AbortController();
    void api<Account>("/auth/me", { signal: controller.signal })
      .then((user) => {
        if (user.role === "administrator") setAccount(user);
        else setError("Administrator access is required.");
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        if (failure instanceof ApiError && failure.status === 401)
          router.replace("/login");
        else setError("The portal could not load. Reload to try again.");
      });
    return () => controller.abort();
  }, [router]);

  return (
    <main className={styles.portal}>
      <header className={styles.split}>
        <Wordmark />
        <Link className={styles.button} href="/workspace">
          Return to office
        </Link>
      </header>
      <h1>Administrator portal</h1>
      {account ? (
        <>
          <p className={styles.muted}>
            {account.workspace.name} · {account.displayName} ·{" "}
            {roleLabel(account)}
          </p>
          <nav
            className={styles.nav}
            aria-label="Administrator portal sections"
          >
            {sections.map((item) => (
              <button
                key={item}
                type="button"
                aria-current={section === item ? "page" : undefined}
                onClick={() => setSection(item)}
              >
                {item}
              </button>
            ))}
          </nav>
          <section className={styles.body} aria-label={section}>
            {section === "Overview" && (
              <Administration
                account={account}
                bus={bus}
                onBookings={() => setSection("Reservations")}
              />
            )}
            {section === "Reservations" && (
              <PortalReservations account={account} bus={bus} />
            )}
            {section === "Announcements" && (
              <Announcements account={account} bus={bus} />
            )}
          </section>
        </>
      ) : (
        <p role={error ? "alert" : "status"}>
          {error || "Opening the portal…"}
        </p>
      )}
    </main>
  );
}

function PortalReservations({
  account,
  bus,
}: {
  account: Account;
  bus: EventTarget;
}) {
  const employees = useResource<Employee[]>("/users", bus, "employees");
  if (employees.error) return <p role="alert">{employees.error}</p>;
  if (!employees.data) return <p role="status">Loading employees…</p>;
  return <Rooms account={account} employees={employees.data} bus={bus} />;
}

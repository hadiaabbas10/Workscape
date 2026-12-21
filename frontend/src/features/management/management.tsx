import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { isManagement } from "@/lib/api";
import { Administration, Announcements } from "./administration";
import { Focus } from "./focus";
import { Rooms } from "./rooms";
import { Tasks } from "./tasks";
import { useAction, useResource } from "./resources";
import type { Context, ManagementTab, ManagementTarget } from "./resources";
import styles from "./management.module.css";

const labels: Record<ManagementTab, string> = {
  tasks: "Tasks",
  rooms: "Reservations",
  focus: "Focus",
  announcements: "Announcements",
  admin: "Administration",
  demo: "Demo",
};

export function Management({
  account,
  employees,
  bus,
  target,
  open,
  close,
}: Context & {
  target: ManagementTarget;
  open: (target: ManagementTarget) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);
  const context = { account, employees, bus };
  const label = (tab: ManagementTab) =>
    tab === "admin" && account.role === "manager" ? "Operations" : labels[tab];
  const tabs = (Object.keys(labels) as ManagementTab[]).filter(
    (tab) =>
      (tab !== "admin" || isManagement(account.role)) &&
      (tab !== "demo" || account.workspace.demo),
  );
  const content: Record<ManagementTab, ReactNode> = {
    tasks: (
      <Tasks key={String(target.mine)} personal={target.mine} {...context} />
    ),
    rooms: (
      <Rooms key={target.room ?? ""} initialRoom={target.room} {...context} />
    ),
    focus: <Focus {...context} />,
    announcements: <Announcements account={account} bus={bus} />,
    admin: isManagement(account.role) && (
      <Administration {...context} onBookings={() => open({ tab: "rooms" })} />
    ),
    demo: account.workspace.demo && <Demo bus={bus} />,
  };
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="management-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className={styles.header}>
        <h2 id="management-title">{label(target.tab)}</h2>
        <button
          type="button"
          className={styles.close}
          aria-label="Close management"
          onClick={close}
        >
          <X size={19} />
        </button>
      </header>
      <nav className={styles.nav} aria-label="Workplace management">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab}
            aria-current={tab === target.tab ? "page" : undefined}
            onClick={() => open({ tab })}
          >
            {label(tab)}
          </button>
        ))}
      </nav>
      <div className={styles.body}>{content[target.tab]}</div>
    </dialog>
  );
}

function Demo({ bus }: { bus: EventTarget }) {
  const state = useResource<{
    demo: boolean;
    enabled: boolean;
    running: boolean;
    canControl: boolean;
  }>("/demo", bus, "demo", 3500);
  const action = useAction(state.reload);
  return (
    <section className={styles.form}>
      <h3>Simulated employees</h3>
      <p>
        Seeded coworkers join automatically when Hadia opens this office. They
        walk to desks, take breaks, book a team check-in and respond to matching
        help requests.
      </p>
      {state.data && (
        <p role="status">
          <strong>
            {state.data.running
              ? "Scenario running"
              : state.data.enabled
                ? "Ready to start"
                : "Scenario paused"}
          </strong>
        </p>
      )}
      {(state.error || action.error) && (
        <p className={styles.error} role="alert">
          {action.error || state.error}
        </p>
      )}
      {state.data?.canControl && (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primary}
            disabled={action.pending}
            onClick={() =>
              void action.run("/demo", "POST", {
                action: state.data?.running ? "pause" : "start",
              })
            }
          >
            {state.data.running ? "Pause simulation" : "Start simulation"}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={action.pending}
            onClick={() => {
              if (
                window.confirm(
                  "Remove generated tasks and reservations and restart the demo?",
                )
              )
                void action.run("/demo", "POST", { action: "reset" });
            }}
          >
            Reset scenario
          </button>
        </div>
      )}
      <p className={styles.muted}>
        Pause the simulation to demonstrate with human-controlled sessions.
        Signing into a seeded account takes control of that employee.
      </p>
    </section>
  );
}

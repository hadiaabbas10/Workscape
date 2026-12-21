import { useEffect, useState } from "react";
import { dateLabel, useAction, useResource } from "./resources";
import type { Context, Task } from "./resources";
import styles from "./management.module.css";

type Session = {
  id: number;
  taskId: number | null;
  status: "running" | "paused" | "completed" | "cancelled";
  endsAt: string | null;
  remainingMs: number;
  finishedAt: string | null;
};

export function Focus({ account, bus }: Context) {
  const sessions = useResource<Session[]>("/focus", bus, "focus");
  const tasks = useResource<Task[]>("/tasks", bus, "tasks");
  const action = useAction(sessions.reload);
  const [now, setNow] = useState(() => Date.now());
  const current = sessions.data?.find(
    (row) => row.status === "running" || row.status === "paused",
  );
  const active = current?.status === "running";
  const myTasks = (tasks.data ?? []).filter(
    (task) =>
      (task.assigneeId === account.id || task.creatorId === account.id) &&
      task.status !== "done",
  );
  const title = (id: number | null) =>
    tasks.data?.find((task) => task.id === id)?.title ?? "Archived task";
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  const remaining = Math.ceil(
    Math.max(
      0,
      current?.endsAt
        ? new Date(current.endsAt).getTime() - now
        : (current?.remainingMs ?? 0),
    ) / 1000,
  );
  return (
    <>
      {sessions.error && <p role="alert">{sessions.error}</p>}
      {action.error && (
        <p className={styles.error} role="alert">
          {action.error}
        </p>
      )}
      {current ? (
        <section className={styles.form}>
          <div className={styles.split}>
            <h3>{title(current.taskId)}</h3>
            <span
              className={styles.state}
              data-state={active ? "available" : "reserved"}
            >
              {current.status}
            </span>
          </div>
          <p className={styles.clock} role="timer">
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </p>
          <p className={styles.muted}>
            {active
              ? "Non-urgent notifications are saved quietly while you focus."
              : "Availability and notification delivery have resumed."}
          </p>
          <div className={styles.actions}>
            {[active ? "pause" : "resume", "complete", "cancel"].map(
              (option) => (
                <button
                  key={option}
                  className={
                    option === "complete" ? styles.primary : styles.button
                  }
                  disabled={action.pending}
                  onClick={() => {
                    setNow(Date.now());
                    void action.run("/focus/" + current.id, "PATCH", {
                      action: option,
                    });
                  }}
                >
                  {option.charAt(0).toUpperCase() + option.slice(1)} session
                </button>
              ),
            )}
          </div>
        </section>
      ) : (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            setNow(Date.now());
            void action.run("/focus", "POST", {
              taskId: Number(fields.get("task")),
              minutes: Number(fields.get("minutes")),
            });
          }}
        >
          <div className={styles.filters}>
            <label>
              Task
              <select
                className="form-select"
                name="task"
                aria-label="Task"
                required
                defaultValue=""
              >
                <option value="">Choose a task</option>
                {myTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Minutes
              <input
                className="form-control"
                type="number"
                name="minutes"
                min={1}
                max={180}
                step={1}
                defaultValue={25}
                required
              />
            </label>
          </div>
          {tasks.data && myTasks.length === 0 && (
            <p>Create or assign yourself an open task to start focusing.</p>
          )}
          <div>
            <button
              className={styles.primary}
              disabled={action.pending || myTasks.length === 0}
            >
              Start focus session
            </button>
          </div>
        </form>
      )}
      <h3>Session history</h3>
      <ul className={styles.list}>
        {(sessions.data ?? [])
          .filter((row) => row.finishedAt)
          .map((row) => (
            <li className={styles.item} key={row.id}>
              <h4>{title(row.taskId)}</h4>
              <p className={styles.muted}>
                {row.status} · {dateLabel(row.finishedAt!)}
              </p>
            </li>
          ))}
      </ul>
    </>
  );
}

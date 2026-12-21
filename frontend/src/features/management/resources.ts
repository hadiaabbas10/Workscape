import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Account, Employee } from "@/lib/api";

export type ManagementTab =
  "tasks" | "rooms" | "focus" | "announcements" | "admin" | "demo";
export type ManagementTarget = {
  tab: ManagementTab;
  mine?: boolean;
  room?: string;
};
export type Context = {
  account: Account;
  employees: Employee[];
  bus: EventTarget;
};
export type TaskStatus = "todo" | "in_progress" | "in_review" | "done";
export type Priority = "low" | "normal" | "urgent";
export type Task = {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  assigneeId: number | null;
  creatorId: number;
  dueAt: string | null;
  reviewerId: number | null;
  reviewedAt: string | null;
  demoGenerated: boolean;
  labels: string[];
};
export type Room = {
  archived?: boolean;
  id: number;
  mapRoom: string;
  name: string;
  capacity: number;
  occupancy: number;
  state: "available" | "reserved" | "occupied" | "closed";
  enabled: boolean;
};
export type Booking = {
  id: number;
  roomId: number;
  title: string;
  organizerId: number | null;
  startAt: string;
  endAt: string;
  participants: number[];
  private: boolean;
  cancelledAt: string | null;
};
export type RoomData = { rooms: Room[]; bookings: Booking[] };
export const columns: [TaskStatus, string][] = [
  ["todo", "To Do"],
  ["in_progress", "In Progress"],
  ["in_review", "In Review"],
  ["done", "Completed"],
];
export const priorities: Priority[] = ["low", "normal", "urgent"];

export function useResource<T>(
  path: string,
  bus: EventTarget,
  area: string,
  interval = 0,
) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    const update = (event: Event) => {
      const changed = (event as CustomEvent<{ area: string }>).detail?.area;
      if (area === "all" || changed === "all" || !changed || changed === area)
        reload();
    };
    bus.addEventListener("management:changed", update);
    bus.addEventListener("office:connected", update);
    const timer = interval ? window.setInterval(reload, interval) : undefined;
    return () => {
      bus.removeEventListener("management:changed", update);
      bus.removeEventListener("office:connected", update);
      window.clearInterval(timer);
    };
  }, [area, bus, interval, reload]);
  useEffect(() => {
    const controller = new AbortController();
    void api<T>(path, { signal: controller.signal })
      .then((value) => {
        setData(value);
        setError("");
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(messageOf(cause));
      });
    return () => controller.abort();
  }, [path, revision]);
  return { data, error, reload };
}

export function messageOf(error: unknown) {
  return error instanceof Error
    ? error.message
    : "The request could not be completed.";
}

export function useAction(reload: () => void) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function run(
    path: string,
    method: string,
    body?: unknown,
    done?: () => void,
  ) {
    setPending(true);
    setError("");
    try {
      await api(path, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      reload();
      done?.();
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setPending(false);
    }
  }
  return { pending, error, run, setError };
}

export function dateLabel(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function localDate(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

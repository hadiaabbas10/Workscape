"use client";

import { Bell, MessageSquare, Radio, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import type { Account, Employee, Skill } from "@/lib/api";
import { AvatarPortrait } from "@/components/avatar-portrait";
import type {
  Channel,
  ChatIntent,
  ChatMessage,
  HelpDetails,
  HelpRequest,
  Inbox,
  Match,
  Notice,
  OfficePanel,
} from "./collaboration-types";
import styles from "./collaboration.module.css";

const chatEvents = [
  "chat:message",
  "chat:read",
  "help:changed",
  "office:connected",
];
const messageEvents = ["chat:message", "office:connected"];
const noticeEvents = ["notification:changed", "office:connected"];
const helpEvents = ["help:changed", "presence:match", "office:connected"];
const noEvents: string[] = [];
const safeText = /^(?:[\t\n\r]|[^\p{Cc}])+$/u;
const time = (value: string) =>
  new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const report = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : "The request could not be completed.";
const statusLabels = {
  pending: "Open",
  accepted: "Accepted",
  in_progress: "In progress",
  resolved: "Resolved",
  cancelled: "Cancelled",
};

function useResource<T>(
  path: string | null,
  bus: EventTarget,
  events: string[],
) {
  const [result, setResult] = useState<{ path: string; data: T } | null>(null);
  const [failure, setFailure] = useState<{
    path: string;
    message: string;
  } | null>(null);
  const [version, refresh] = useState(0);
  const reload = useCallback(() => refresh((value) => value + 1), []);
  useEffect(() => {
    const update = () => refresh((value) => value + 1);
    events.forEach((name) => bus.addEventListener(name, update));
    return () =>
      events.forEach((name) => bus.removeEventListener(name, update));
  }, [bus, events]);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ path, data });
          setFailure(null);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setFailure({ path, message: report(error) });
      });
    return () => controller.abort();
  }, [path, version]);
  return {
    data: result?.path === path ? result.data : undefined,
    error: failure?.path === path ? failure.message : "",
    reload,
  };
}

export function CollaborationTools({
  account,
  employees,
  bus,
  panel,
  room,
  intent,
  onPanel,
  onChat,
  helpId,
}: {
  account: Account;
  employees: Employee[];
  bus: EventTarget;
  panel: OfficePanel | null;
  room: string | undefined;
  intent: ChatIntent | null;
  onPanel: (panel: OfficePanel | null) => void;
  onChat: (intent: ChatIntent) => void;
  helpId: number | null;
}) {
  const channels = useResource<Channel[]>(
    `/conversations${room ? `?${new URLSearchParams({ view: room })}` : ""}`,
    bus,
    chatEvents,
  );
  const inbox = useResource<Inbox>("/notifications", bus, noticeEvents);
  const unread =
    channels.data?.reduce((sum, channel) => sum + channel.unread, 0) ?? 0;
  const labels = {
    chat: "Messages",
    help: "Help beacon",
    notifications: "Notifications",
  };
  const controls = [
    { name: "chat", icon: MessageSquare, count: unread },
    { name: "help", icon: Radio, count: 0 },
    { name: "notifications", icon: Bell, count: inbox.data?.unread ?? 0 },
  ] as const;

  return (
    <>
      <nav className={styles.tools} aria-label="Workplace communication">
        {controls.map(({ name, icon: Icon, count }) => (
          <button
            key={name}
            type="button"
            className={styles.tool}
            title={labels[name]}
            aria-label={
              count
                ? `${labels[name]} (${count} unread)`
                : name === "help"
                  ? "Help requests"
                  : labels[name]
            }
            aria-expanded={panel === name}
            aria-controls={panel === name ? "office-collaboration" : undefined}
            onClick={() => onPanel(panel === name ? null : name)}
          >
            <Icon size={17} aria-hidden="true" />
            <b className={styles.toolLabel}>
              {labels[name] === "Help beacon" ? "Help requests" : labels[name]}
            </b>
            {count > 0 && (
              <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
            )}
          </button>
        ))}
      </nav>
      {panel && (
        <aside
          id="office-collaboration"
          className={styles.panel}
          aria-labelledby="collaboration-title"
        >
          <header>
            <h2 id="collaboration-title">{labels[panel]}</h2>
            <button
              type="button"
              className={styles.tool}
              onClick={() => onPanel(null)}
              aria-label={`Close ${labels[panel].toLowerCase()}`}
            >
              <X size={17} />
            </button>
          </header>
          {panel === "chat" && (
            <ChatPanel
              account={account}
              employees={employees}
              channels={channels.data ?? []}
              loading={!channels.data && !channels.error}
              error={channels.error}
              reload={channels.reload}
              intent={intent}
              bus={bus}
            />
          )}
          {panel === "help" && (
            <HelpPanel
              key={helpId ?? "new"}
              account={account}
              bus={bus}
              onChat={onChat}
              initial={helpId}
            />
          )}
          {panel === "notifications" && (
            <NotificationPanel
              inbox={inbox.data}
              loadError={inbox.error}
              reload={inbox.reload}
              bus={bus}
              onOpen={(notice) => {
                if (notice.requestId)
                  bus.dispatchEvent(
                    new CustomEvent("help:open", { detail: notice.requestId }),
                  );
                else {
                  const tab = notice.kind.startsWith("meeting_")
                    ? "rooms"
                    : notice.kind === "announcement"
                      ? "announcements"
                      : "tasks";
                  bus.dispatchEvent(
                    new CustomEvent("management:open", { detail: { tab } }),
                  );
                }
              }}
            />
          )}
        </aside>
      )}
    </>
  );
}

function ChatPanel({
  account,
  employees,
  channels,
  loading,
  error,
  reload,
  intent,
  bus,
  expanded,
}: {
  account: Account;
  employees: Employee[];
  channels: Channel[];
  loading: boolean;
  error: string;
  reload: () => void;
  intent: ChatIntent | null;
  bus: EventTarget;
  expanded?: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [issue, setIssue] = useState("");
  const [opening, setOpening] = useState(false);
  const lastIntent = useRef<ChatIntent | null>(null);
  const reloadRef = useRef(reload);
  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);
  useEffect(() => {
    if (!intent || lastIntent.current === intent) return;
    const controller = new AbortController();
    const request =
      "conversationId" in intent
        ? Promise.resolve({ id: intent.conversationId })
        : api<{ id: number }>("/conversations/direct", {
            method: "POST",
            body: JSON.stringify({ userId: intent.userId }),
            signal: controller.signal,
          });
    request
      .then(({ id }) => {
        if (!controller.signal.aborted) {
          lastIntent.current = intent;
          setSelected(id);
          setIssue("");
          reloadRef.current();
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setIssue(report(error));
      });
    return () => controller.abort();
  }, [intent]);
  const channel =
    channels.find((entry) => entry.id === selected) ?? channels[0];

  async function open(userId: number) {
    setOpening(true);
    setIssue("");
    try {
      const next = await api<{ id: number }>("/conversations/direct", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setSelected(next.id);
      reload();
    } catch (failure) {
      setIssue(report(failure));
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className={expanded ? styles.chatDesk : styles.body}>
      {expanded && (
        <nav className={styles.conversations} aria-label="Conversations">
          <h3>Conversations</h3>
          {channels.map((entry) => (
            <button
              type="button"
              key={entry.id}
              aria-current={channel?.id === entry.id ? "true" : undefined}
              onClick={() => setSelected(entry.id)}
            >
              {entry.avatar != null && (
                <AvatarPortrait variant={entry.avatar} />
              )}
              <span>
                {entry.title}
                <small>
                  {entry.kind === "direct"
                    ? "Direct message"
                    : entry.kind === "room"
                      ? "Room"
                      : "Workspace"}
                </small>
              </span>
              {entry.unread > 0 && <strong>{entry.unread}</strong>}
            </button>
          ))}
          <label>
            New direct message
            <select
              className="form-select"
              aria-label="New direct message"
              value=""
              disabled={opening}
              onChange={(event) => void open(Number(event.target.value))}
            >
              <option value="" disabled>
                Choose coworker
              </option>
              {employees
                .filter((person) => person.id !== account.id && person.active)
                .map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.displayName}
                  </option>
                ))}
            </select>
          </label>
        </nav>
      )}
      <div className={expanded ? styles.deskThread : undefined}>
        {expanded && channel && <h3>{channel.title}</h3>}
        {!expanded && (
          <div className={styles.channelRow}>
            <label>
              Conversation
              <select
                aria-label="Conversation"
                value={channel?.id ?? ""}
                onChange={(event) => setSelected(Number(event.target.value))}
              >
                {!channel && <option value="">Loading channels…</option>}
                {channels.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.kind === "room"
                      ? "Room · "
                      : entry.kind === "direct"
                        ? "Direct · "
                        : ""}
                    {entry.title}
                    {entry.unread > 0 ? ` (${entry.unread})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              New direct message
              <select
                aria-label="New direct message"
                value=""
                disabled={opening}
                onChange={(event) => void open(Number(event.target.value))}
              >
                <option value="" disabled>
                  Choose employee
                </option>
                {employees
                  .filter(
                    (employee) => employee.id !== account.id && employee.active,
                  )
                  .map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.displayName}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        )}
        {issue || error ? (
          <p className={styles.error} role="alert">
            {issue || error}
          </p>
        ) : null}
        {loading && <p role="status">Loading conversations…</p>}
        {channel && (
          <MessageThread
            key={channel.id}
            account={account}
            channel={channel}
            bus={bus}
          />
        )}
      </div>
    </div>
  );
}

export function MessagesDesk({
  account,
  employees,
  room,
  bus,
  intent,
}: {
  account: Account;
  employees: Employee[];
  room?: string;
  bus: EventTarget;
  intent: ChatIntent | null;
}) {
  const channels = useResource<Channel[]>(
    `/conversations${room ? `?view=${encodeURIComponent(room)}` : ""}`,
    bus,
    chatEvents,
  );
  return (
    <ChatPanel
      account={account}
      employees={employees}
      bus={bus}
      intent={intent}
      channels={channels.data ?? []}
      reload={channels.reload}
      error={channels.error}
      loading={!channels.data && !channels.error}
      expanded
    />
  );
}

export function MeetingThread({
  account,
  room,
  meetingId,
  peerId,
  bus,
}: {
  account: Account;
  room?: string;
  meetingId?: number;
  peerId?: number;
  bus: EventTarget;
}) {
  const channels = useResource<Channel[]>(
    meetingId !== undefined
      ? `/conversations?meetingId=${meetingId}`
      : `/conversations${room ? `?view=${encodeURIComponent(room)}` : ""}`,
    bus,
    chatEvents,
  );
  const reload = channels.reload;
  useEffect(() => {
    if (!peerId) return;
    const controller = new AbortController();
    void api("/conversations/direct", {
      method: "POST",
      body: JSON.stringify({ userId: peerId }),
      signal: controller.signal,
    })
      .then(() => reload())
      .catch(() => {});
    return () => controller.abort();
  }, [peerId, reload]);
  const channel = channels.data?.find((entry) =>
    meetingId !== undefined
      ? entry.channelKey === `meeting:${meetingId}`
      : room
      ? entry.kind === "room" && entry.room === room
      : entry.kind === "direct" && entry.peerId === peerId,
  );
  return channel ? (
    <MessageThread
      account={account}
      channel={channel}
      bus={bus}
      key={channel.id}
    />
  ) : (
    <p>{channels.error || "Chat opens when your meeting connects."}</p>
  );
}

function MessageThread({
  account,
  channel,
  bus,
}: {
  account: Account;
  channel: Channel;
  bus: EventTarget;
}) {
  const history = useResource<{
    messages: ChatMessage[];
    before: number | null;
  }>(`/conversations/${channel.id}/messages`, bus, messageEvents);
  const [archive, setArchive] = useState<{
    messages: ChatMessage[];
    before: number | null;
  }>();
  const [draft, setDraft] = useState("");
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [olderBusy, setOlderBusy] = useState(false);
  const lastRead = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);
  const lastId = history.data?.messages.at(-1)?.id;
  const read = channel.unread > 0;
  useEffect(() => {
    if (!lastId) return;
    const mark = () => {
      if (
        !read ||
        lastRead.current >= lastId ||
        document.visibilityState !== "visible"
      )
        return;
      lastRead.current = lastId;
      void api(`/conversations/${channel.id}/read`, {
        method: "PATCH",
        body: JSON.stringify({ through: lastId }),
      }).catch(() => {
        lastRead.current = 0;
      });
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [channel.id, lastId, read]);
  useEffect(() => {
    if (lastId && viewport.current)
      viewport.current.scrollTop = viewport.current.scrollHeight;
  }, [lastId]);
  const before = archive ? archive.before : history.data?.before;
  const messages = [
    ...new Map(
      [...(archive?.messages ?? []), ...(history.data?.messages ?? [])].map(
        (message) => [message.id, message],
      ),
    ).values(),
  ].sort((a, b) => a.id - b.id);

  async function older() {
    if (!before || olderBusy) return;
    setOlderBusy(true);
    try {
      const batch = await api<{
        messages: ChatMessage[];
        before: number | null;
      }>(`/conversations/${channel.id}/messages?before=${before}`);
      setArchive((previous) => ({
        ...batch,
        messages: [...batch.messages, ...(previous?.messages ?? [])],
      }));
    } catch (error) {
      setIssue(report(error));
    } finally {
      setOlderBusy(false);
    }
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const body = draft.trim();
    if (!body || body.length > 1000 || !safeText.test(body)) {
      setIssue(
        "Enter a message of 1–1000 characters without control characters.",
      );
      return;
    }
    setIssue("");
    setBusy(true);
    try {
      await api(`/conversations/${channel.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      setDraft("");
      history.reload();
    } catch (error) {
      setIssue(report(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div
        className={styles.thread}
        ref={viewport}
        aria-label="Message history"
      >
        {before && (
          <button
            className={styles.secondary}
            type="button"
            onClick={() => void older()}
            disabled={olderBusy}
          >
            Load older messages
          </button>
        )}
        {history.error && (
          <p className={styles.error} role="alert">
            {history.error}
          </p>
        )}
        {!history.data && !history.error && (
          <p role="status">Loading messages…</p>
        )}
        {history.data && !messages.length && (
          <p>No messages in this conversation.</p>
        )}
        {messages.map((message) => (
          <article
            key={message.id}
            className={styles.message}
            data-own={message.sender.id === account.id}
          >
            <AvatarPortrait variant={message.sender.avatar} />
            <div>
              <header>
                <strong>{message.sender.name}</strong>
                <time dateTime={message.createdAt}>
                  {time(message.createdAt)}
                </time>
              </header>
              <p>{message.body}</p>
            </div>
          </article>
        ))}
      </div>
      <form className={styles.compose} onSubmit={send}>
        <label>
          Message
          <textarea
            required
            maxLength={1000}
            rows={2}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <button
          className={styles.primary}
          type="submit"
          disabled={busy || !draft.trim()}
        >
          Send
        </button>
      </form>
      {issue && (
        <p className={styles.error} role="alert">
          {issue}
        </p>
      )}
    </>
  );
}

function HelpPanel({
  account,
  bus,
  onChat,
  initial,
}: {
  account: Account;
  bus: EventTarget;
  onChat: (intent: ChatIntent) => void;
  initial: number | null;
}) {
  const [historyPages, setHistoryPages] = useState<number[]>([]);
  const cursor = historyPages.at(-1);
  const requests = useResource<HelpRequest[]>(
    cursor ? `/help-requests?before=${cursor}` : "/help-requests",
    bus,
    helpEvents,
  );
  const skills = useResource<Skill[]>("/skills", bus, noEvents);
  const [selected, setSelected] = useState<number | null>(initial);
  const [skill, setSkill] = useState("");
  const [priority, setPriority] = useState("normal");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [creating, setCreating] = useState(initial === null);
  const preview = useResource<Match[]>(
    skill ? `/help-requests/matches?skillId=${skill}` : null,
    bus,
    helpEvents,
  );
  const detail = useResource<HelpDetails>(
    selected ? `/help-requests/${selected}` : null,
    bus,
    helpEvents,
  );

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const text = description.trim();
    if (
      !skill ||
      text.length < 12 ||
      text.length > 800 ||
      !safeText.test(text)
    ) {
      setIssue(
        "Select a skill and enter 12–800 characters without control characters.",
      );
      return;
    }
    setBusy(true);
    setIssue("");
    try {
      const result = await api<{ id: number; matches: Match[] }>(
        "/help-requests",
        {
          method: "POST",
          body: JSON.stringify({
            skillId: Number(skill),
            description: text,
            priority,
          }),
        },
      );
      setSelected(result.id);
      setCreating(false);
      setDescription("");
      requests.reload();
    } catch (error) {
      setIssue(report(error));
    } finally {
      setBusy(false);
    }
  }

  async function act(id: number, action: string) {
    if (busy) return;
    setBusy(true);
    setIssue("");
    try {
      const result = await api<{ conversationId: number | null }>(
        `/help-requests/${id}`,
        { method: "PATCH", body: JSON.stringify({ action }) },
      );
      requests.reload();
      detail.reload();
      if (action === "accept" && result.conversationId)
        onChat({ conversationId: result.conversationId });
    } catch (error) {
      setIssue(report(error));
    } finally {
      setBusy(false);
    }
  }
  const current =
    detail.data?.request ??
    requests.data?.find((request) => request.id === selected);
  const live =
    current && ["pending", "accepted", "in_progress"].includes(current.status);
  const owner = current?.requesterId === account.id;
  const helper = current?.helperId === account.id;
  const select = (id: number) => {
    setSelected(id);
    setIssue("");
    setCreating(false);
  };

  return (
    <div className={styles.body}>
      <div className={styles.helpNav}>
        <button
          className={styles.secondary}
          type="button"
          aria-pressed={creating}
          onClick={() => {
            setCreating(true);
            setIssue("");
          }}
        >
          New request
        </button>
        <label>
          Request history
          <select
            aria-label="Request history"
            value={
              creating ||
              !requests.data?.some((request) => request.id === selected)
                ? ""
                : (selected ?? "")
            }
            onChange={(event) => select(Number(event.target.value))}
          >
            <option value="" disabled>
              Choose a request
            </option>
            {requests.data?.map((request) => (
              <option key={request.id} value={request.id}>
                {request.skill} · {request.requesterName} ·{" "}
                {statusLabels[request.status]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(historyPages.length > 0 || requests.data?.length === 75) && (
        <div className={styles.actions}>
          {historyPages.length > 0 && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() =>
                setHistoryPages((previous) => previous.slice(0, -1))
              }
            >
              Newer requests
            </button>
          )}
          {requests.data?.length === 75 && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => {
                const oldest = requests.data?.at(-1);
                if (oldest)
                  setHistoryPages((previous) => [...previous, oldest.id]);
              }}
            >
              Older requests
            </button>
          )}
        </div>
      )}
      {creating && (
        <form className={styles.fields} onSubmit={create}>
          <label>
            Required skill
            <select
              aria-label="Required skill"
              required
              value={skill}
              onChange={(event) => setSkill(event.target.value)}
            >
              <option value="" disabled>
                Choose a skill
              </option>
              {skills.data?.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select
              aria-label="Priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
          <label>
            What do you need help with?
            <textarea
              required
              minLength={12}
              maxLength={800}
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          {skill && (
            <section aria-label="Matching coworkers">
              <h3>Available matches</h3>
              {preview.data ? (
                <Matches people={preview.data} />
              ) : (
                <p>{preview.error || "Checking availability…"}</p>
              )}
            </section>
          )}
          <button className={styles.primary} disabled={busy}>
            Send help beacon
          </button>
        </form>
      )}
      {!creating && current && (
        <article className={styles.helpDetail}>
          <div>
            <h3>{current.skill}</h3>
            <span data-priority={current.priority}>
              {current.priority} · {statusLabels[current.status]}
            </span>
          </div>
          <p>{current.description}</p>
          <p>
            Requested by {current.requesterName}
            {current.helperName && ` · Helper: ${current.helperName}`}
          </p>
          <div className={styles.actions}>
            {current.status === "pending" && current.invited && (
              <>
                <button
                  className={styles.primary}
                  disabled={busy}
                  onClick={() => void act(current.id, "accept")}
                >
                  Accept
                </button>
                <button
                  className={styles.secondary}
                  disabled={busy}
                  onClick={() => void act(current.id, "reject")}
                >
                  Decline
                </button>
              </>
            )}
            {live && owner && (
              <button
                className={styles.secondary}
                disabled={busy}
                onClick={() => void act(current.id, "cancel")}
              >
                Cancel request
              </button>
            )}
            {(owner || helper) && current.status === "accepted" && (
              <button
                className={styles.secondary}
                disabled={busy}
                onClick={() => void act(current.id, "start")}
              >
                Start collaboration
              </button>
            )}
            {(owner || helper) &&
              (current.status === "accepted" ||
                current.status === "in_progress") && (
                <button
                  className={styles.primary}
                  disabled={busy}
                  onClick={() => void act(current.id, "resolve")}
                >
                  Resolve
                </button>
              )}
            {current.conversationId && (
              <button
                className={styles.secondary}
                onClick={() =>
                  onChat({ conversationId: current.conversationId! })
                }
              >
                Open direct chat
              </button>
            )}
          </div>
          {owner && (
            <section>
              <h3>Notified coworkers</h3>
              <Matches people={detail.data?.matches ?? []} />
            </section>
          )}
          {detail.data && (
            <section>
              <h3>Activity</h3>
              <ul>
                {detail.data.history.map((entry, index) => (
                  <li key={index}>
                    {entry.action.replace("_", " ")}
                    {entry.actor ? ` · ${entry.actor}` : ""} ·{" "}
                    {time(entry.createdAt)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      )}
      {(issue || requests.error || detail.error || skills.error) && (
        <p className={styles.error} role="alert">
          {issue || requests.error || detail.error || skills.error}
        </p>
      )}
    </div>
  );
}

function Matches({ people }: { people: Match[] }) {
  if (!people.length) return <p>No matching coworkers right now.</p>;
  return (
    <ul className={styles.matches}>
      {people.map((person) => (
        <li key={person.id}>
          <AvatarPortrait variant={person.avatar} />
          {person.name}
          {person.rejected && " · Declined"}
        </li>
      ))}
    </ul>
  );
}

function NotificationPanel({
  inbox,
  loadError,
  reload,
  onOpen,
  bus,
}: {
  inbox?: Inbox;
  loadError: string;
  reload: () => void;
  onOpen: (notice: Notice) => void;
  bus: EventTarget;
}) {
  const [issue, setIssue] = useState("");
  const [pages, setPages] = useState<number[]>([]);
  const cursor = pages.at(-1);
  const older = useResource<Inbox>(
    cursor ? `/notifications?before=${cursor}` : null,
    bus,
    noticeEvents,
  );
  const current = cursor ? older.data : inbox;
  async function mark(id?: number) {
    try {
      await api(id ? `/notifications/${id}/read` : "/notifications/read-all", {
        method: "PATCH",
      });
      reload();
      older.reload();
      setIssue("");
    } catch (error) {
      setIssue(report(error));
    }
  }
  return (
    <div className={styles.body}>
      <div className={styles.inboxHeader}>
        <span>{inbox?.unread ?? 0} unread</span>
        <button
          className={styles.secondary}
          type="button"
          disabled={!inbox?.unread}
          onClick={() => void mark()}
        >
          Mark all as read
        </button>
      </div>
      {current?.notifications.length === 0 && (
        <p>No notifications on this page.</p>
      )}
      {current?.notifications.map((notice) => (
        <article
          key={notice.id}
          className={styles.notice}
          data-unread={!notice.readAt}
        >
          <button
            className={styles.noticeLink}
            type="button"
            onClick={() => {
              if (!notice.readAt) void mark(notice.id);
              onOpen(notice);
            }}
          >
            {notice.message}
          </button>
          <div>
            <time dateTime={notice.createdAt}>{time(notice.createdAt)}</time>
            {!notice.readAt && (
              <button
                className={styles.textButton}
                type="button"
                onClick={() => void mark(notice.id)}
              >
                Mark as read
              </button>
            )}
          </div>
        </article>
      ))}
      <div className={styles.actions}>
        {pages.length > 0 && (
          <button
            className={styles.secondary}
            type="button"
            onClick={() => setPages((previous) => previous.slice(0, -1))}
          >
            Newer
          </button>
        )}
        {current?.before != null && (
          <button
            className={styles.secondary}
            type="button"
            onClick={() =>
              setPages((previous) => [...previous, current.before!])
            }
          >
            Older
          </button>
        )}
      </div>
      {(issue || loadError || older.error) && (
        <p className={styles.error} role="alert">
          {issue || loadError || older.error}
        </p>
      )}
    </div>
  );
}

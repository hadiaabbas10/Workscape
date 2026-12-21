import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Camera,
  CameraOff,
  CalendarDays,
  CalendarPlus,
  Link2,
  Maximize,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Search,
  Video,
} from "lucide-react";
import { AvatarPortrait } from "@/components/avatar-portrait";
import { api } from "@/lib/api";
import type { Account, Employee } from "@/lib/api";
import { CallMedia } from "./call-media";
import type { CallAction, CallInvite, CallState, Signal } from "./call-media";
import { MeetingThread } from "./collaboration-panel";
import s from "./calls.module.css";

export function Calls({
  account,
  employees,
  room,
  bus,
  send,
  visible,
  show,
}: {
  account: Account;
  employees: Employee[];
  room?: string;
  bus: EventTarget;
  send: CallAction;
  visible: boolean;
  show: () => void;
}) {
  const [call, setCall] = useState<CallState>();
  const [invite, setInvite] = useState<CallInvite | null>(null);
  const [error, setError] = useState("");
  const [streams, setStreams] = useState<Map<number, MediaStream>>(new Map());
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [pending, setPending] = useState(false);
  const [devicePending, setDevicePending] = useState(false);
  const [selected, setSelected] = useState("");
  const [prejoin, setPrejoin] = useState<{
    action: string;
    extra: Record<string, unknown>;
    title: string;
  } | null>(null);
  const [full, setFull] = useState(false);
  const surface = useRef<HTMLElement>(null);
  const current = useRef<CallState | undefined>(undefined);
  const mediaRef = useRef<CallMedia | null>(null);
  useEffect(() => {
    const media = new CallMedia(
      account.id,
      send,
      (peers, self) => {
        setStreams(peers);
        setLocal(self);
      },
      setError,
    );
    mediaRef.current = media;
    const abort = new AbortController();
    void api<{ iceServers: RTCIceServer[] }>("/calls/config", {
      signal: abort.signal,
    })
      .then((config) => media.configure(config.iceServers))
      .catch(() => {});
    const state = (event: Event) => {
      const next = (event as CustomEvent<CallState>).detail;
      current.current = next;
      setInvite(null);
      setCall(next);
      media.state(next);
    };
    const incoming = (event: Event) =>
      setInvite((event as CustomEvent<CallInvite>).detail);
    const signal = (event: Event) =>
      media.signal((event as CustomEvent<Signal>).detail);
    const ended = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; reason: string }>)
        .detail;
      setInvite((previous) =>
        !detail.id || previous?.id === detail.id ? null : previous,
      );
      if (!detail.id || current.current?.id === detail.id) {
        current.current = undefined;
        setCall(undefined);
        media.reset(detail.id);
        setError(detail.reason);
      }
    };
    const dial = (event: Event) => {
      const userId = (event as CustomEvent<number>).detail;
      setSelected(String(userId));
      show();
    };
    bus.addEventListener("call:state", state);
    bus.addEventListener("call:invite", incoming);
    bus.addEventListener("call:signal", signal);
    bus.addEventListener("call:ended", ended);
    bus.addEventListener("call:dial", dial);
    return () => {
      abort.abort();
      media.reset();
      bus.removeEventListener("call:state", state);
      bus.removeEventListener("call:invite", incoming);
      bus.removeEventListener("call:signal", signal);
      bus.removeEventListener("call:ended", ended);
      bus.removeEventListener("call:dial", dial);
    };
  }, [account.id, bus, send, show]);

  async function command(action: string, extra: Record<string, unknown> = {}) {
    setPending(true);
    setError("");
    try {
      const result = await send("call:command", { action, ...extra });
      if (!result.ok) {
        setError(result.error ?? "Call action failed.");
        return;
      }
      if (result.state) {
        current.current = result.state;
        setCall(result.state);
        mediaRef.current?.state(result.state);
      }
      if (action === "leave") {
        mediaRef.current?.reset();
        current.current = undefined;
        setCall(undefined);
      }
      if (action === "accept" || action === "decline") setInvite(null);
      if (action !== "decline") show();
    } finally {
      setPending(false);
    }
  }
  async function joinFromPrejoin(
    stream: MediaStream | null,
    transfer: () => void,
  ) {
    if (!prejoin) return;
    setPending(true);
    setError("");
    try {
      const result = await send("call:command", {
        action: prejoin.action,
        ...prejoin.extra,
      });
      if (!result.ok) {
        setError(result.error ?? "The meeting could not be joined.");
        return;
      }
      if (result.state) {
        transfer();
        current.current = result.state;
        setCall(result.state);
        mediaRef.current?.state(result.state, stream);
      }
      if (prejoin.action === "accept") setInvite(null);
      setPrejoin(null);
      show();
    } finally {
      setPending(false);
    }
  }
  useEffect(() => {
    const change = () =>
      setFull(document.fullscreenElement === surface.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await surface.current?.requestFullscreen?.();
    } catch {
      setError("Fullscreen is unavailable in this browser.");
    }
  }
  async function toggleDevice(kind: "mic" | "camera" | "sharing") {
    setDevicePending(true);
    setError("");
    try {
      await mediaRef.current?.device(kind);
    } finally {
      setDevicePending(false);
    }
  }
  const own = call?.participants.find((person) => person.id === account.id);
  const waiting = Boolean(
    call?.invited && !call.room && call.participants.length === 1,
  );
  return (
    <>
      {call && !visible && (
        <aside className={s.incoming} aria-label="Active call">
          <strong>{call.title}</strong>
          <button className="btn btn-outline-light" onClick={show}>
            Return to call
          </button>
          <button
            className="btn btn-danger"
            onClick={() => void command("leave")}
          >
            Leave call
          </button>
        </aside>
      )}
      {invite && (
        <aside className={s.incoming} role="alert" aria-label="Incoming call">
          <strong>{invite.caller} is calling</strong>
          <button
            className="btn btn-warning"
            disabled={pending}
            onClick={() => {
              setPrejoin({
                action: "accept",
                extra: { id: invite.id },
                title: `Call with ${invite.caller}`,
              });
              show();
            }}
          >
            Accept call
          </button>
          <button
            className="btn btn-outline-light"
            disabled={pending}
            onClick={() => void command("decline", { id: invite.id })}
          >
            Decline call
          </button>
        </aside>
      )}
      {visible && (
        <section ref={surface} className={s.stage} aria-label="Meetings">
          {!call ? (
            <>
              <header className={s.header}>
                <h2>Meetings</h2>
                <CalendarDays size={18} aria-hidden="true" />
              </header>
              <div hidden={Boolean(prejoin)}>
                <MeetingAgenda
                  account={account}
                  employees={employees}
                  bus={bus}
                  onStart={() =>
                    setPrejoin({
                      action: "start",
                      extra: {},
                      title: "Instant meeting",
                    })
                  }
                  inAtlas={room === "Atlas meeting"}
                  onRoomJoin={() =>
                    setPrejoin({
                      action: "join",
                      extra: {},
                      title: "Atlas meeting",
                    })
                  }
                  onJoin={(meeting) =>
                    setPrejoin({
                      action: "join",
                      extra: { meetingId: meeting.id },
                      title: meeting.title,
                    })
                  }
                />
                <details
                  className={s.direct}
                  open={selected ? true : undefined}
                >
                  <summary>Direct call</summary>
                  <label>
                    Call a coworker
                    <select
                      aria-label="Call a coworker"
                      className="form-select"
                      value={selected}
                      onChange={(e) => setSelected(e.target.value)}
                    >
                      <option value="">Choose employee</option>
                      {employees
                        .filter(
                          (person) => person.active && person.id !== account.id,
                        )
                        .map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.displayName}
                          </option>
                        ))}
                    </select>
                  </label>
                  <button
                    className="btn btn-warning"
                    disabled={pending || !selected}
                    onClick={() =>
                      setPrejoin({
                        action: "invite",
                        extra: { userId: Number(selected) },
                        title: "Call coworker",
                      })
                    }
                  >
                    Request call
                  </button>
                </details>
              </div>
              {prejoin && (
                <Prejoin
                  key={prejoin.title}
                  title={prejoin.title}
                  busy={pending}
                  onCancel={() => setPrejoin(null)}
                  onJoin={(stream, transfer) =>
                    void joinFromPrejoin(stream, transfer)
                  }
                />
              )}
            </>
          ) : (
            <>
              <header className={s.header}>
                <h2>{call.title}</h2>
                <span>
                  {waiting ? "Ringing…" : call.participants.length + " in call"}
                </span>
              </header>
              <div className={s.layout}>
                <div>
                  <div className={s.tiles}>
                    {call.participants.map((person) => (
                      <VideoTile
                        key={person.id}
                        person={person}
                        stream={
                          person.id === account.id
                            ? local
                            : streams.get(person.id)
                        }
                        self={person.id === account.id}
                      />
                    ))}
                  </div>
                  <div className={s.toolbar} aria-label="Call controls">
                    <button
                      className="btn btn-outline-light"
                      aria-pressed={own?.mic ?? false}
                      disabled={devicePending}
                      onClick={() => void toggleDevice("mic")}
                    >
                      {own?.mic ? <Mic size={17} /> : <MicOff size={17} />}{" "}
                      {own?.mic ? "Mute microphone" : "Enable microphone"}
                    </button>
                    <button
                      className="btn btn-outline-light"
                      aria-pressed={own?.camera ?? false}
                      disabled={devicePending}
                      onClick={() => void toggleDevice("camera")}
                    >
                      {own?.camera ? (
                        <Camera size={17} />
                      ) : (
                        <CameraOff size={17} />
                      )}{" "}
                      {own?.camera ? "Turn camera off" : "Enable camera"}
                    </button>
                    <button
                      className="btn btn-outline-light"
                      aria-pressed={own?.sharing ?? false}
                      disabled={devicePending}
                      onClick={() => void toggleDevice("sharing")}
                    >
                      <MonitorUp size={17} />{" "}
                      {own?.sharing ? "Stop sharing" : "Share screen"}
                    </button>
                    <button
                      className="btn btn-outline-light"
                      onClick={() => void fullscreen()}
                    >
                      <Maximize size={17} />{" "}
                      {full ? "Exit fullscreen" : "Fullscreen meeting"}
                    </button>
                    <button
                      className="btn btn-danger"
                      onClick={() => void command("leave")}
                    >
                      <PhoneOff size={17} /> Leave call
                    </button>
                  </div>
                </div>
                <aside className={s.chat}>
                  <details className={s.roster} open>
                    <summary>Participants ({call.participants.length})</summary>
                    <ul>
                      {call.participants.map((person) => (
                        <li key={person.id}>
                          <span>
                            {person.name}
                            {person.avatarOnly ? " · Simulated" : ""}
                          </span>
                          {person.mic ? (
                            <Mic size={14} aria-label="Microphone on" />
                          ) : (
                            <MicOff size={14} aria-label="Muted" />
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                  <h3>Meeting chat</h3>
                  <MeetingThread
                    account={account}
                    room={call.room}
                    meetingId={call.meetingId}
                    peerId={
                      call.room
                        ? undefined
                        : call.participants.find(
                            (person) => person.id !== account.id,
                          )?.id
                    }
                    bus={bus}
                  />
                </aside>
              </div>
            </>
          )}
          {error && (
            <p role="status" className={s.error}>
              {error}
            </p>
          )}
        </section>
      )}
    </>
  );
}

type MeetingRoom = {
  id: number;
  name: string;
  mapRoom: string;
  capacity: number;
  state: string;
  enabled: boolean;
  archived?: boolean;
};
type MeetingBooking = {
  id: number;
  roomId: number;
  organizerId: number;
  title: string;
  agenda: string;
  startAt: string;
  endAt: string;
  private: boolean;
  cancelledAt: string | null;
  participants: number[];
};
type MeetingData = { rooms: MeetingRoom[]; bookings: MeetingBooking[] };
type MeetingDraft = {
  id?: number;
  roomId: string;
  title: string;
  agenda: string;
  startAt: string;
  minutes: string;
  participants: number[];
  private: boolean;
};
const localDateTime = (date: Date) => {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
};

function MeetingAgenda({
  account,
  employees,
  bus,
  onJoin,
  onStart,
  inAtlas,
  onRoomJoin,
}: {
  account: Account;
  employees: Employee[];
  bus: EventTarget;
  onJoin: (meeting: MeetingBooking) => void;
  onStart: () => void;
  inAtlas: boolean;
  onRoomJoin: () => void;
}) {
  const [data, setData] = useState<MeetingData>();
  const [draft, setDraft] = useState<MeetingDraft | null>(null);
  const [issue, setIssue] = useState("");
  const [saving, setSaving] = useState(false);
  const [clock, setClock] = useState(0);
  const [view, setView] = useState<"Upcoming" | "Live" | "History">("Upcoming");
  const [query, setQuery] = useState("");
  const [detailId, setDetailId] = useState<number>();
  const reload = () =>
    api<MeetingData>("/rooms")
      .then((next) => {
        setData(next);
        setClock(Date.now());
      })
      .catch((error) =>
        setIssue(
          error instanceof Error ? error.message : "Meetings could not load.",
        ),
      );
  useEffect(() => {
    void reload();
    const changed = () => void reload();
    bus.addEventListener("management:changed", changed);
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => {
      bus.removeEventListener("management:changed", changed);
      window.clearInterval(timer);
    };
  }, [bus]);
  const now = clock;
  const editable = (meeting: MeetingBooking) =>
    meeting.organizerId === account.id || account.role === "administrator";
  const roomFor = (meeting: MeetingBooking) =>
    data?.rooms.find((room) => room.id === meeting.roomId);
  const personName = (id: number) =>
    employees.find((person) => person.id === id)?.displayName ?? "Coworker";
  function compose(meeting?: MeetingBooking) {
    const start = meeting
      ? new Date(meeting.startAt)
      : new Date(Date.now() + 60 * 60000);
    setIssue("");
    setDraft({
      id: meeting?.id,
      roomId: String(
        meeting?.roomId ??
          data?.rooms.find((item) => item.enabled && !item.archived)?.id ??
          "",
      ),
      title: meeting?.title ?? "",
      agenda: meeting?.agenda ?? "",
      startAt: localDateTime(start),
      minutes: String(
        meeting
          ? Math.max(
              15,
              Math.round(
                (new Date(meeting.endAt).getTime() -
                  new Date(meeting.startAt).getTime()) /
                  60000,
              ),
            )
          : 30,
      ),
      participants:
        meeting?.participants.filter((id) => id !== meeting.organizerId) ?? [],
      private: meeting?.private ?? false,
    });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    if (!draft.roomId || !Number.isFinite(new Date(draft.startAt).getTime())) {
      setIssue("Select an available room and start time.");
      return;
    }
    setSaving(true);
    setIssue("");
    const start = new Date(draft.startAt);
    const body = {
      title: draft.title.trim(),
      agenda: draft.agenda.trim(),
      startAt: start.toISOString(),
      endAt: new Date(
        start.getTime() + Number(draft.minutes) * 60000,
      ).toISOString(),
      participants: draft.participants,
      private: draft.private,
    };
    try {
      await api(
        `/rooms/${draft.roomId}/bookings${draft.id ? `/${draft.id}` : ""}`,
        {
          method: draft.id ? "PATCH" : "POST",
          body: JSON.stringify(body),
        },
      );
      setDraft(null);
      setView("Upcoming");
      await reload();
    } catch (error) {
      setIssue(
        error instanceof Error
          ? error.message
          : "The meeting could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function cancel(meeting: MeetingBooking) {
    if (!window.confirm(`Cancel ${meeting.title}?`)) return;
    try {
      await api(`/rooms/${meeting.roomId}/bookings/${meeting.id}`, {
        method: "DELETE",
      });
      await reload();
    } catch (error) {
      setIssue(
        error instanceof Error
          ? error.message
          : "The meeting could not be cancelled.",
      );
    }
  }
  const activeEmployees = employees.filter(
    (person) => person.active && person.id !== account.id,
  );
  const meetings = {
    Upcoming: [] as MeetingBooking[],
    Live: [] as MeetingBooking[],
    History: [] as MeetingBooking[],
  };
  for (const meeting of data?.bookings ?? []) {
    const room = roomFor(meeting);
    if (
      query &&
      !`${meeting.title} ${room?.name ?? ""}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
      continue;
    const category =
      meeting.cancelledAt || room?.archived || Date.parse(meeting.endAt) <= now
        ? "History"
        : Date.parse(meeting.startAt) > now
          ? "Upcoming"
          : "Live";
    meetings[category].push(meeting);
  }
  meetings.Upcoming.sort(
    (a, b) => Date.parse(a.startAt) - Date.parse(b.startAt),
  );
  return (
    <section className={s.meetings} aria-label="Meeting management">
      <div className={s.lobbyActions}>
        <button type="button" onClick={onStart}>
          <Video size={21} />
          New meeting
        </button>
        <button type="button" onClick={() => setView("Live")}>
          <Link2 size={21} />
          Join meeting
        </button>
        <button
          type="button"
          disabled={!data?.rooms.some((room) => room.enabled)}
          onClick={() => compose()}
        >
          <CalendarPlus size={21} />
          Schedule
        </button>
      </div>
      {draft && (
        <form className={s.meetingForm} onSubmit={save}>
          <h4>{draft.id ? "Edit meeting" : "Schedule meeting"}</h4>
          <label>
            Meeting title
            <input
              required
              minLength={3}
              maxLength={110}
              value={draft.title}
              onChange={(event) =>
                setDraft({ ...draft, title: event.target.value })
              }
            />
          </label>
          <label>
            Agenda
            <textarea
              maxLength={600}
              value={draft.agenda}
              onChange={(event) =>
                setDraft({ ...draft, agenda: event.target.value })
              }
            />
          </label>
          <div className={s.deviceRows}>
            <label>
              Meeting room
              <select
                required
                disabled={Boolean(draft.id)}
                value={draft.roomId}
                onChange={(event) =>
                  setDraft({ ...draft, roomId: event.target.value })
                }
              >
                {data?.rooms
                  .filter((room) => room.enabled && !room.archived)
                  .map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name} · capacity {room.capacity} · {room.state}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Start time
              <input
                type="datetime-local"
                required
                value={draft.startAt}
                onChange={(event) =>
                  setDraft({ ...draft, startAt: event.target.value })
                }
              />
            </label>
            <label>
              Duration
              <input
                type="number"
                min={1}
                max={480}
                required
                value={draft.minutes}
                onChange={(event) =>
                  setDraft({ ...draft, minutes: event.target.value })
                }
              />
            </label>
          </div>
          <fieldset className={s.invitees}>
            <legend>Invite employees</legend>
            {activeEmployees.map((person) => (
              <label key={person.id}>
                <input
                  type="checkbox"
                  checked={draft.participants.includes(person.id)}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      participants: event.target.checked
                        ? [...draft.participants, person.id]
                        : draft.participants.filter((id) => id !== person.id),
                    })
                  }
                />
                {person.displayName}
                {person.simulated ? " · Simulated" : ""}
              </label>
            ))}
          </fieldset>
          <label className={s.private}>
            <input
              type="checkbox"
              checked={draft.private}
              onChange={(event) =>
                setDraft({ ...draft, private: event.target.checked })
              }
            />
            Private meeting
          </label>
          {issue && (
            <p role="alert" className={s.error}>
              {issue}
            </p>
          )}
          <div className={s.meetingActions}>
            <button type="submit" className="btn btn-warning" disabled={saving}>
              {saving ? "Saving…" : "Save meeting"}
            </button>
            <button
              type="button"
              className="btn btn-outline-light"
              onClick={() => setDraft(null)}
            >
              Close
            </button>
          </div>
        </form>
      )}
      {issue && !draft && (
        <p role="alert" className={s.error}>
          {issue}
        </p>
      )}
      <div className={s.agendaBar}>
        <nav aria-label="Meeting views">
          {(["Upcoming", "Live", "History"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-current={view === item ? "page" : undefined}
              onClick={() => setView(item)}
            >
              {item}
              {item === "Live" && meetings.Live.length > 0
                ? ` (${meetings.Live.length})`
                : ""}
            </button>
          ))}
        </nav>
        <label>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search meetings"
            placeholder="Search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>
      <section className={s.meetingGroup} aria-label={`${view} meetings`}>
        {view === "Live" && inAtlas && (
          <button
            type="button"
            className="btn btn-outline-light"
            onClick={onRoomJoin}
          >
            Join Atlas room call
          </button>
        )}
        {meetings[view].map((meeting) => {
          const start = new Date(meeting.startAt);
          const room = roomFor(meeting);
          const expanded = detailId === meeting.id;
          return (
            <article className={s.meetingRow} key={meeting.id}>
              <div className={s.dateTile}>
                <strong>{start.getDate()}</strong>
                <span>
                  {start.toLocaleDateString(undefined, { month: "short" })}
                </span>
              </div>
              <div className={s.meetingSummary}>
                <strong>{meeting.title}</strong>
                <p>
                  {start.toLocaleTimeString(undefined, {
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  · {room?.name ?? "Meeting room"}
                  {room?.archived ? " (archived)" : ""}
                  {meeting.cancelledAt
                    ? " · Cancelled"
                    : meeting.participants.length
                      ? ` · ${meeting.participants.length} invited`
                      : ""}
                </p>
                {expanded && (
                  <div className={s.meetingDetails}>
                    <p>
                      {start.toLocaleDateString()} ·{" "}
                      {Math.round(
                        (Date.parse(meeting.endAt) - start.getTime()) / 60000,
                      )}{" "}
                      min
                    </p>
                    {meeting.agenda && <p>{meeting.agenda}</p>}
                    {meeting.participants.length > 0 && (
                      <small>
                        {meeting.participants.map(personName).join(", ")}
                      </small>
                    )}
                    {editable(meeting) && view !== "History" && (
                      <div className={s.meetingActions}>
                        {view === "Upcoming" && room?.enabled && (
                          <button
                            type="button"
                            className="btn btn-outline-light"
                            onClick={() => compose(meeting)}
                          >
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          onClick={() => void cancel(meeting)}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className={s.meetingActions}>
                <button
                  type="button"
                  className={s.detailsButton}
                  aria-expanded={expanded}
                  onClick={() => setDetailId(expanded ? undefined : meeting.id)}
                >
                  {expanded ? "Close" : "Details"}
                </button>
                {view === "Live" &&
                  meeting.participants.includes(account.id) && (
                    <button
                      type="button"
                      className="btn btn-warning"
                      onClick={() => onJoin(meeting)}
                    >
                      Join
                    </button>
                  )}
              </div>
            </article>
          );
        })}
        {!meetings[view].length && (
          <p className={s.note}>
            {data ? "No meetings to show." : issue ? "" : "Loading meetings…"}
          </p>
        )}
      </section>
    </section>
  );
}

function Prejoin({
  title,
  busy,
  onCancel,
  onJoin,
}: {
  title: string;
  busy: boolean;
  onCancel: () => void;
  onJoin: (stream: MediaStream | null, transfer: () => void) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const preview = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [micId, setMicId] = useState("");
  const [cameraId, setCameraId] = useState("");
  const [level, setLevel] = useState(0);
  const [problem, setProblem] = useState("");
  const [acquiring, setAcquiring] = useState(false);

  useEffect(() => {
    let active = true;
    const version = generation.current;
    void navigator.mediaDevices
      ?.enumerateDevices()
      .then((items) => {
        if (active)
          setDevices(
            items.filter(
              (item) =>
                item.kind === "audioinput" || item.kind === "videoinput",
            ),
          );
      })
      .catch(() => {});
    return () => {
      active = false;
      generation.current = version + 1;
      preview.current?.getTracks().forEach((track) => track.stop());
      preview.current = null;
    };
  }, []);
  useEffect(() => {
    const player = video.current;
    if (player) {
      player.srcObject = stream;
      if (stream) void player.play().catch(() => {});
    }
  }, [stream]);
  useEffect(() => {
    const track = stream?.getAudioTracks()[0];
    if (!micOn || !track || !window.AudioContext) return;
    let active = true;
    let frame = 0;
    const context = new AudioContext();
    const source = context.createMediaStreamSource(new MediaStream([track]));
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const values = new Uint8Array(analyser.frequencyBinCount);
    const read = () => {
      analyser.getByteFrequencyData(values);
      const average =
        values.reduce((sum, value) => sum + value, 0) / values.length;
      if (active) setLevel(Math.min(100, Math.round(average * 1.7)));
      frame = requestAnimationFrame(read);
    };
    read();
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      void context.close();
    };
  }, [micOn, stream]);

  async function acquire(
    kind: "audio" | "video",
    enabled: boolean,
    deviceId: string,
  ) {
    setProblem("");
    setAcquiring(true);
    const request = generation.current;
    const previous = preview.current?.getTracks() ?? [];
    try {
      let track: MediaStreamTrack | undefined;
      if (enabled) {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new Error(
            "Microphone and camera access requires a supported browser on localhost or HTTPS.",
          );
        const capture = await navigator.mediaDevices.getUserMedia({
          [kind]: deviceId ? { deviceId: { exact: deviceId } } : true,
        });
        if (request !== generation.current) {
          capture.getTracks().forEach((item) => item.stop());
          return;
        }
        [track] = capture.getTracks();
      }
      previous
        .filter((item) => item.kind === kind)
        .forEach((item) => item.stop());
      const tracks = previous.filter((item) => item.kind !== kind);
      if (track) tracks.push(track);
      const next = tracks.length ? new MediaStream(tracks) : null;
      preview.current = next;
      setStream(next);
      if (kind === "audio") {
        setMicOn(Boolean(track));
        setLevel(0);
      } else setCameraOn(Boolean(track));
      void navigator.mediaDevices
        ?.enumerateDevices()
        .then((items) => {
          if (request === generation.current) setDevices(items);
        })
        .catch(() => {});
    } catch (failure) {
      if (request === generation.current)
        setProblem(
          failure instanceof DOMException && failure.name === "NotAllowedError"
            ? "Permission was denied. You can retry or join with that device off."
            : failure instanceof Error
              ? failure.message
              : "This device could not be started.",
        );
    } finally {
      if (request === generation.current) setAcquiring(false);
    }
  }

  return (
    <section className={s.prejoin} aria-label="Meeting pre-join">
      <header>
        <div>
          <h3>Check your devices</h3>
          <p>{title}</p>
        </div>
        <button
          type="button"
          className="btn btn-outline-light"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </header>
      <div className={s.preview}>
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label="Your live camera preview"
        />
        {!cameraOn && (
          <div className={s.previewPlaceholder}>
            <CameraOff size={30} />
            <strong>Your camera is off</strong>
          </div>
        )}
        <span
          className={s.level}
          aria-label={`Microphone activity ${level} percent`}
        >
          <i style={{ width: `${level}%` }} />
        </span>
      </div>
      <div className={s.deviceRows}>
        <label>
          Microphone
          <select
            aria-label="Microphone device"
            value={micId}
            onChange={(event) => setMicId(event.target.value)}
          >
            <option value="">System default</option>
            {devices
              .filter((item) => item.kind === "audioinput")
              .map((item, index) => (
                <option key={item.deviceId} value={item.deviceId}>
                  {item.label || `Microphone ${index + 1}`}
                </option>
              ))}
          </select>
        </label>
        <label>
          Camera
          <select
            aria-label="Camera device"
            value={cameraId}
            onChange={(event) => setCameraId(event.target.value)}
          >
            <option value="">System default</option>
            {devices
              .filter((item) => item.kind === "videoinput")
              .map((item, index) => (
                <option key={item.deviceId} value={item.deviceId}>
                  {item.label || `Camera ${index + 1}`}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className={s.toolbar}>
        <button
          type="button"
          className="btn btn-outline-light"
          disabled={busy || acquiring}
          aria-pressed={micOn}
          onClick={() => void acquire("audio", !micOn, micId)}
        >
          {micOn ? <Mic size={17} /> : <MicOff size={17} />}
          {micOn ? "Mute microphone" : "Enable microphone"}
        </button>
        <button
          type="button"
          className="btn btn-outline-light"
          disabled={busy || acquiring}
          aria-pressed={cameraOn}
          onClick={() => void acquire("video", !cameraOn, cameraId)}
        >
          {cameraOn ? <Camera size={17} /> : <CameraOff size={17} />}
          {cameraOn ? "Turn camera off" : "Enable camera"}
        </button>
        <button
          type="button"
          className="btn btn-warning"
          disabled={busy || acquiring}
          onClick={() =>
            onJoin(preview.current, () => {
              preview.current = null;
            })
          }
        >
          Join meeting
        </button>
      </div>
      {problem && (
        <p role="alert" className={s.error}>
          {problem}
        </p>
      )}
    </section>
  );
}

function VideoTile({
  person,
  stream,
  self,
}: {
  person: CallState["participants"][number];
  stream?: MediaStream | null;
  self: boolean;
}) {
  const element = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const showing = Boolean(stream && (person.camera || person.sharing));
  useEffect(() => {
    const video = element.current;
    if (!video) return;
    video.srcObject = stream ?? null;
    if (stream) void video.play().catch(() => setBlocked(true));
    return () => {
      video.srcObject = null;
    };
  }, [stream]);
  return (
    <article className={s.tile} aria-label={person.name}>
      <video
        ref={element}
        autoPlay
        playsInline
        muted={self}
        className={showing ? "" : s.audioOnly}
      />
      {!showing && <AvatarPortrait variant={person.avatar} />}
      <div className={s.caption}>
        {person.name}
        {person.avatarOnly && <span> · Simulated · avatar only</span>}
        {self ? " (you)" : ""} · {person.mic ? "Mic on" : "Muted"}
        {person.sharing ? " · Sharing" : ""}
      </div>
      {stream && blocked && !self && (
        <button
          type="button"
          className="btn btn-warning"
          onClick={() => {
            void element.current?.play().then(() => setBlocked(false));
          }}
        >
          Play media
        </button>
      )}
    </article>
  );
}

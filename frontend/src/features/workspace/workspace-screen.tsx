"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Crosshair,
  LayoutGrid,
  LogOut,
  Maximize,
  Minus,
  Plus,
  MapPin,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { io } from "socket.io-client";
import { Wordmark } from "@/components/wordmark";
import { AvatarPortrait } from "@/components/avatar-portrait";
import { Management } from "@/features/management/management";
import type { ManagementTarget } from "@/features/management/resources";
import { useResource } from "@/features/management/resources";
import type { Task } from "@/features/management/resources";
import { CollaborationTools, MessagesDesk } from "./collaboration-panel";
import { Calls } from "./calls";
import type { CallAction } from "./call-media";
import { Tasks } from "@/features/management/tasks";
import { Arcade, games } from "./arcade";
import type { ArcadeTransport, Cabinet, Game } from "./arcade";
import type {
  ChatIntent,
  ChatMessage,
  OfficePanel,
} from "./collaboration-types";
import { api, ApiError, isManagement, roleLabel } from "@/lib/api";
import type { Account, Employee } from "@/lib/api";
import { OfficeBridge, statusLabels } from "./model";
import type { Direction, Player, Station } from "./model";
import styles from "./workspace.module.css";

const OfficeCanvas = dynamic(() => import("./office-canvas"), { ssr: false });
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";
const directionButtons = [
  ["up", ArrowUp],
  ["left", ArrowLeft],
  ["down", ArrowDown],
  ["right", ArrowRight],
] as const;

type JoinResult =
  { ok: true; players: Player[] } | { ok: false; error: string };

export function WorkspaceScreen() {
  const router = useRouter();
  const [identity, setIdentity] = useState<{
    account: Account;
    employees: Employee[];
  }>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      api<Account>("/auth/me", options),
      api<Employee[]>("/users", options),
    ])
      .then(([account, employees]) => setIdentity({ account, employees }))
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        if (failure instanceof ApiError && failure.status === 401)
          router.replace("/login");
        else setError("Could not open the office. Reload to try again.");
      });
    return () => controller.abort();
  }, [router]);

  if (!identity) {
    return (
      <main className={styles.loading}>
        <Wordmark />
        <p role={error ? "alert" : "status"}>
          {error || "Opening the office…"}
        </p>
      </main>
    );
  }
  return <Office account={identity.account} employees={identity.employees} />;
}

function Office({
  account,
  employees,
}: {
  account: Account;
  employees: Employee[];
}) {
  const router = useRouter();
  const [nearby, setNearby] = useState<Station | null>(null);
  const [station, setStation] = useState<Station | null>(null);
  const [online, setOnline] = useState<Player[]>([]);
  const [state, setState] = useState<"connecting" | "connected" | "offline">(
    "connecting",
  );
  const [feedback, setFeedback] = useState("");
  const [seatPending, setSeatPending] = useState(false);
  const [panel, setPanel] = useState<OfficePanel | null>(null);
  const [management, setManagement] = useState<ManagementTarget | null>(null);
  const [section, setSection] = useState<
    "office" | "tasks" | "messages" | "meetings"
  >("office");
  const [personal, setPersonal] = useState(false);
  const [profileId, setProfileId] = useState<number | null>(null);
  const callSocket = useRef<CallAction | null>(null);
  const callAction: CallAction = useCallback(
    async (name, payload) =>
      callSocket.current?.(name, payload) ?? {
        ok: false,
        error: "Connect to the office first.",
      },
    [],
  );
  const showCalls = useCallback(() => {
    setSection("meetings");
    setPanel(null);
  }, []);
  const selectManagement = useCallback((target: ManagementTarget) => {
    setPanel(null);
    if (target.tab === "tasks") {
      setManagement(null);
      setPersonal(Boolean(target.mine));
      setSection("tasks");
    } else setManagement(target);
  }, []);
  const [intent, setIntent] = useState<ChatIntent | null>(null);
  const [helpId, setHelpId] = useState<number | null>(null);
  const [events] = useState(() => new EventTarget());
  const [artError, setArtError] = useState("");
  const [artReady, setArtReady] = useState(false);
  const [cabinet, setCabinet] = useState<Cabinet | null>(null);
  const gameSocket = useRef<ArcadeTransport | null>(null);
  const gameAction: ArcadeTransport = useCallback(
    async (action, index) =>
      gameSocket.current?.(action, index) ?? {
        ok: false,
        error: "Connect to the office first.",
      },
    [],
  );
  const officeElement = useRef<HTMLElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [demoStatus, setDemoStatus] = useState<{
    enabled: boolean;
    running: boolean;
  }>();
  const [view, setView] = useState<OfficeBridge["view"]>("overview");
  const [drawer, setDrawer] = useState<"people" | "stations">("people");
  const [retry, setRetry] = useState(0);
  const interact = (target: Station) => {
    if (
      target.kind === "memory" ||
      target.kind === "garden" ||
      target.kind === "tic"
    )
      setCabinet(target.kind);
    else setStation(target);
  };
  const [bridge] = useState(
    () =>
      new OfficeBridge(
        account.id,
        view,
        setNearby,
        interact,
        () => setArtReady(true),
        setArtError,
        setProfileId,
      ),
  );

  useEffect(() => bridge.setView(view), [bridge, view]);
  useEffect(() => bridge.setZoom(zoom), [bridge, zoom]);
  useEffect(() => {
    bridge.setSuspended(
      Boolean(management || cabinet || section !== "office" || profileId),
    );
  }, [bridge, management, cabinet, section, profileId]);
  useEffect(() => {
    const change = () =>
      setFullscreen(document.fullscreenElement === officeElement.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (!account.workspace.demo) return;
    const controller = new AbortController();
    const update = () =>
      void api<{ enabled: boolean; running: boolean }>("/demo", {
        signal: controller.signal,
      })
        .then(setDemoStatus)
        .catch(() => {});
    update();
    const changed = (event: Event) => {
      if ((event as CustomEvent<{ area: string }>).detail?.area === "demo")
        update();
    };
    events.addEventListener("management:changed", changed);
    events.addEventListener("office:connected", update);
    return () => {
      controller.abort();
      events.removeEventListener("management:changed", changed);
      events.removeEventListener("office:connected", update);
    };
  }, [account.workspace.demo, events]);
  async function expandOffice() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (officeElement.current?.requestFullscreen)
        await officeElement.current.requestFullscreen();
      else setFullscreen((value) => !value);
    } catch {
      setFullscreen((value) => !value);
    }
  }
  function adjustZoom(step: number) {
    setView("follow");
    setZoom((value) => Math.max(1, Math.min(2.5, value + step)));
  }
  useEffect(() => {
    const open = (event: Event) => {
      setHelpId((event as CustomEvent<number>).detail);
      setPanel("help");
    };
    const openManagement = (event: Event) => {
      setPanel(null);
      selectManagement((event as CustomEvent<ManagementTarget>).detail);
    };
    events.addEventListener("help:open", open);
    events.addEventListener("management:open", openManagement);
    return () => {
      events.removeEventListener("help:open", open);
      events.removeEventListener("management:open", openManagement);
    };
  }, [events, selectManagement]);
  useEffect(() => {
    const server = new URL(API_URL);
    const socket = io(`${server.origin}/workspace`, {
      path: `${server.pathname.replace(/\/$/, "")}/socket.io`,
      withCredentials: true,
      transports: ["websocket"],
      reconnectionAttempts: 8,
    });
    callSocket.current = async (name, payload) => {
      if (!bridge.live || !socket.connected)
        return { ok: false, error: "Connect to the office first." };
      try {
        return await socket.timeout(6500).emitWithAck(name, payload);
      } catch {
        return { ok: false, error: "The call service did not respond." };
      }
    };
    for (const name of [
      "call:invite",
      "call:state",
      "call:signal",
      "call:ended",
    ])
      socket.on(name, (detail) =>
        events.dispatchEvent(new CustomEvent(name, { detail })),
      );
    const refresh = () => setOnline(Array.from(bridge.players.values()));
    const snapshot = (players: Player[]) => {
      bridge.players.clear();
      for (const player of players) bridge.players.set(player.id, player);
      refresh();
    };
    const reset = () => {
      bridge.setConnected(false);
      bridge.held.clear();
      bridge.bubbles.clear();
      bridge.beacons.clear();
      setSeatPending(false);
      snapshot([]);
    };
    const update = (player: Player) => {
      bridge.players.set(player.id, player);
      refresh();
    };
    let lastActivity = 0;
    const activity = (event: Event) => {
      if (!event.isTrusted || !bridge.live || Date.now() - lastActivity < 7000)
        return;
      lastActivity = Date.now();
      socket.volatile.emit("presence:activity", { kind: "interaction" });
    };
    document.addEventListener("keydown", activity);
    document.addEventListener("pointerdown", activity);
    gameSocket.current = async (action, index) => {
      if (!socket.connected)
        return { ok: false, error: "Connect to the office first." };
      try {
        return await socket
          .timeout(3500)
          .emitWithAck(
            action === "move" ? "arcade:move" : "arcade:table",
            action === "move" ? { index } : { action },
          );
      } catch {
        return {
          ok: false,
          error: "The café table did not respond. Try again.",
        };
      }
    };
    socket.on("arcade:state", (detail: Game | null) =>
      events.dispatchEvent(new CustomEvent("arcade:state", { detail })),
    );
    bridge.setTransport(
      (input) => {
        socket.volatile.emit("player:move", input);
      },
      (deskId, action) => {
        setFeedback("");
        setSeatPending(true);
        socket
          .timeout(3500)
          .emit(
            "workstation:seat",
            { deskId, action },
            (error: Error | null, result?: { ok: boolean; error?: string }) => {
              setSeatPending(false);
              if (error || !result?.ok)
                setFeedback(
                  result?.error ??
                    "The workstation did not respond. Try again.",
                );
            },
          );
      },
    );
    socket.on("connect", () => {
      socket
        .timeout(5000)
        .emit(
          "workspace:join",
          { workspaceId: account.workspace.id },
          (error: Error | null, result?: JoinResult) => {
            if (error || !result?.ok) {
              reset();
              setState("offline");
              setFeedback(
                result && !result.ok
                  ? result.error
                  : "The office did not respond.",
              );
              return;
            }
            snapshot(result.players);
            bridge.setConnected(true);
            setState("connected");
            setFeedback("");
            events.dispatchEvent(new Event("office:connected"));
            void api<number[]>("/help-requests/beacons")
              .then((ids) => {
                if (socket.connected)
                  for (const id of ids) bridge.beacons.add(id);
              })
              .catch(() => {});
          },
        );
    });
    socket.on("player:moved", (player: Player) =>
      bridge.players.set(player.id, player),
    );
    socket.on("presence:updated", (player: Player) => {
      update(player);
      events.dispatchEvent(new Event("presence:match"));
    });
    socket.on("workspace:state", snapshot);
    socket.on("player:left", (id: number) => {
      bridge.players.delete(id);
      refresh();
      events.dispatchEvent(new Event("presence:match"));
    });
    socket.on("disconnect", () => {
      reset();
      events.dispatchEvent(
        new CustomEvent("call:ended", {
          detail: {
            reason: "Connection lost. Rejoin when the office reconnects.",
          },
        }),
      );
      events.dispatchEvent(new CustomEvent("arcade:state", { detail: null }));
      setState(socket.active ? "connecting" : "offline");
    });
    socket.on("connect_error", () => {
      setState(socket.active ? "connecting" : "offline");
      if (!socket.active)
        setFeedback("Sign in again to connect to this office.");
    });
    socket.io.on("reconnect_failed", () => {
      setState("offline");
      setFeedback("The connection could not be restored.");
    });
    socket.on("session:expired", () => router.replace("/login"));
    socket.on("chat:message", (message: ChatMessage) => {
      const sender = bridge.players.get(message.sender.id);
      const viewer = bridge.players.get(account.id);
      if (
        message.kind !== "direct" &&
        sender &&
        viewer &&
        sender.x >= 0 &&
        sender.room === viewer.room &&
        Math.hypot(sender.x - viewer.x, sender.y - viewer.y) <= 150
      )
        bridge.bubbles.set(message.sender.id, {
          text: message.body.replace(/\s+/g, " ").slice(0, 44),
          until: Date.now() + 4200,
        });
      events.dispatchEvent(new Event("chat:message"));
    });
    for (const name of ["chat:read", "help:changed", "notification:changed"])
      socket.on(name, () => events.dispatchEvent(new Event(name)));
    socket.on("management:changed", (detail) =>
      events.dispatchEvent(new CustomEvent("management:changed", { detail })),
    );
    socket.on(
      "help:beacon",
      ({ userId, active }: { userId: number; active: boolean }) => {
        if (active) bridge.beacons.add(userId);
        else bridge.beacons.delete(userId);
      },
    );
    return () => {
      document.removeEventListener("keydown", activity);
      document.removeEventListener("pointerdown", activity);
      gameSocket.current = null;
      callSocket.current = null;
      socket.removeAllListeners();
      socket.io.removeAllListeners();
      socket.disconnect();
      bridge.setConnected(false);
      bridge.players.clear();
      bridge.held.clear();
    };
  }, [account.id, account.workspace.id, bridge, events, retry, router]);

  const yourself = online.find((person) => person.id === account.id);
  const profile = employees.find((person) => person.id === profileId);
  const profilePresence = online.find((person) => person.id === profileId);

  async function signOut() {
    try {
      await api("/auth/logout", { method: "POST" });
      router.replace("/login");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401)
        router.replace("/login");
      else setFeedback("Sign-out did not complete. Try again.");
    }
  }

  function hold(event: PointerEvent<HTMLButtonElement>, direction: Direction) {
    event.currentTarget.setPointerCapture(event.pointerId);
    bridge.held.add(direction);
  }
  function holdKey(
    event: KeyboardEvent<HTMLButtonElement>,
    direction: Direction,
  ) {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (event.type === "keydown") bridge.held.add(direction);
    else bridge.held.delete(direction);
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link
          href="/workspace"
          className={styles.brand}
          aria-label="Workscape office"
        >
          <Wordmark />
        </Link>
        <div className={styles.headerActions}>
          <CollaborationTools
            account={account}
            employees={employees}
            bus={events}
            panel={panel}
            room={yourself?.room}
            intent={intent}
            onPanel={(next) => {
              if (next === "chat") {
                setPanel(null);
                setSection("messages");
                return;
              }
              if (next === "help") setHelpId(null);
              setPanel(next);
            }}
            onChat={(target) => {
              setIntent(target);
              setPanel(null);
              setSection("messages");
            }}
            helpId={helpId}
          />
          <Link className={styles.button} href="/account" aria-label="Profile">
            <UserRound size={16} aria-hidden="true" />{" "}
            <span className={styles.profileLabel}>Profile</span>
          </Link>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void signOut()}
          >
            <LogOut size={17} aria-hidden="true" />
          </button>
        </div>
      </header>
      <main className={styles.content}>
        <nav className={styles.workNav} aria-label="Workplace navigation">
          <button
            type="button"
            className={styles.button}
            aria-current={section === "office" ? "page" : undefined}
            onClick={() => {
              setPanel(null);
              setSection("office");
            }}
          >
            Virtual office
          </button>
          <button
            type="button"
            className={styles.button}
            aria-current={section === "tasks" ? "page" : undefined}
            onClick={() => {
              setPanel(null);
              selectManagement({ tab: "tasks" });
            }}
          >
            <LayoutGrid size={16} aria-hidden="true" /> Kanban board
          </button>
          <button
            type="button"
            className={styles.button}
            aria-current={section === "messages" ? "page" : undefined}
            onClick={() => {
              setPanel(null);
              setSection("messages");
            }}
          >
            Messages
          </button>
          <button
            type="button"
            className={styles.button}
            aria-current={section === "meetings" ? "page" : undefined}
            onClick={showCalls}
          >
            Meetings
          </button>
          {(
            [
              ["rooms", "Reservations"],
              ["focus", "Focus sessions"],
              ["announcements", "Announcements"],
              ...(isManagement(account.role)
                ? [["admin", "Management HQ"]]
                : []),
              ...(account.workspace.demo ? [["demo", "Demo controls"]] : []),
            ] as [ManagementTarget["tab"], string][]
          ).map(([tab, label]) => (
            <button
              type="button"
              className={styles.button}
              key={tab}
              onClick={() => {
                setPanel(null);
                selectManagement({ tab });
              }}
            >
              {label}
            </button>
          ))}
          {account.role === "administrator" && (
            <Link className={styles.button} href="/admin">
              Administrator portal
            </Link>
          )}
        </nav>
        {section === "tasks" && (
          <section className={styles.desk} aria-label="Project board">
            <h2>{personal ? "My tasks" : "Project board"}</h2>
            {personal && (
              <button
                type="button"
                className={styles.button}
                onClick={() => setPersonal(false)}
              >
                Show shared board
              </button>
            )}
            <Tasks
              key={String(personal)}
              personal={personal}
              account={account}
              employees={employees}
              bus={events}
            />
          </section>
        )}
        {section === "messages" && (
          <MessagesDesk
            account={account}
            employees={employees}
            bus={events}
            intent={intent}
            room={yourself?.room}
          />
        )}
        <Calls
          account={account}
          employees={employees}
          bus={events}
          send={callAction}
          visible={section === "meetings"}
          show={showCalls}
          room={yourself?.room}
        />
        <div hidden={section !== "office"}>
          <div className={styles.heading}>
            <div>
              <h1>{account.workspace.name}</h1>
              <p>
                <MapPin size={13} aria-hidden="true" />{" "}
                {yourself?.room ?? "Reception"}
                {account.workspace.demo && (
                  <span className={styles.demo}>
                    Demo workspace
                    {demoStatus && !demoStatus.enabled
                      ? " · Simulation paused"
                      : ""}
                  </span>
                )}
              </p>
            </div>
            <div className={styles.topActions}>
              <span className={styles.connection} role="status">
                <i
                  data-status={state === "connected" ? "available" : "offline"}
                />
                {state === "connected"
                  ? "Connected"
                  : state === "connecting"
                    ? "Connecting…"
                    : "Disconnected"}
              </span>
              <span className={styles.activity} aria-label="My availability">
                <i data-status={yourself?.status ?? "offline"} />{" "}
                {statusLabels[yourself?.status ?? "offline"]}
              </span>
            </div>
          </div>
          {feedback && (
            <p className={styles.feedback} role="alert">
              {feedback}
            </p>
          )}
          <div className={styles.layout}>
            <section
              ref={officeElement}
              className={`${styles.office} ${fullscreen ? styles.expanded : ""}`}
              aria-label="Office map"
            >
              <div className={styles.viewport} data-camera={view}>
                <OfficeCanvas bridge={bridge} />
                {!artReady && (
                  <p
                    className={styles.canvasNotice}
                    role={artError ? "alert" : "status"}
                  >
                    {artError || "Loading the office map…"}
                  </p>
                )}
                {nearby && state === "connected" && (
                  <button
                    type="button"
                    className={styles.interact}
                    onClick={() => interact(nearby)}
                  >
                    <kbd>E</kbd> {nearby.name}
                  </button>
                )}
                {state === "offline" && (
                  <button
                    type="button"
                    className={styles.interact}
                    onClick={() => {
                      setState("connecting");
                      setFeedback("");
                      setRetry((count) => count + 1);
                    }}
                  >
                    Reconnect
                  </button>
                )}
              </div>
              <div className={styles.toolbar}>
                <p className={styles.keys}>
                  <span>Click a floor tile to walk</span> <kbd>WASD</kbd>{" "}
                  <span>or</span> <kbd>↑ ↓ ← →</kbd> Move <kbd>E</kbd> Interact
                </p>
                <div className={styles.views} aria-label="Camera">
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Fit to view"
                    title="Fit to view"
                    aria-pressed={view === "overview"}
                    onClick={() => {
                      setView("overview");
                      setZoom(1);
                    }}
                  >
                    <LayoutGrid size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Follow my avatar"
                    title="Follow my avatar"
                    aria-pressed={view === "follow"}
                    onClick={() => setView("follow")}
                  >
                    <Crosshair size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Zoom out"
                    title="Zoom out"
                    disabled={view === "overview" || zoom <= 1}
                    onClick={() => adjustZoom(-0.25)}
                  >
                    <Minus size={17} />
                  </button>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Zoom in"
                    title="Zoom in"
                    disabled={zoom >= 2.5}
                    onClick={() => adjustZoom(0.25)}
                  >
                    <Plus size={17} />
                  </button>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                    title={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                    onClick={() => void expandOffice()}
                  >
                    <Maximize size={17} />
                  </button>
                </div>
                <div
                  className={styles.directions}
                  aria-label="Movement controls"
                >
                  {directionButtons.map(([direction, Icon]) => (
                    <button
                      key={direction}
                      type="button"
                      className={styles.iconButton}
                      aria-label={`Move ${direction}`}
                      onPointerDown={(event) => hold(event, direction)}
                      onPointerUp={() => bridge.held.delete(direction)}
                      onPointerCancel={() => bridge.held.delete(direction)}
                      onLostPointerCapture={() => bridge.held.delete(direction)}
                      onKeyDown={(event) => holdKey(event, direction)}
                      onKeyUp={(event) => holdKey(event, direction)}
                      onBlur={() => bridge.held.delete(direction)}
                    >
                      <Icon size={17} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </section>
            <aside
              className={styles.sidebar}
              aria-label="Workspace information"
            >
              {station ? (
                <StationPanel
                  key={station.key}
                  station={station}
                  close={() => setStation(null)}
                  openGame={setCabinet}
                  bus={events}
                  viewer={account}
                  seated={yourself?.seatId === station.key}
                  occupied={online.some(
                    (person) =>
                      person.id !== account.id && person.seatId === station.key,
                  )}
                  canUse={
                    state === "connected" &&
                    Boolean(
                      yourself &&
                      (yourself.seatId === station.key ||
                        (!yourself.seatId &&
                          Math.hypot(
                            yourself.x - station.x,
                            yourself.y - station.y,
                          ) <= 36)),
                    )
                  }
                  seatPending={seatPending}
                  changeSeat={bridge.seat}
                  openManagement={selectManagement}
                  openMeetings={showCalls}
                  openMessages={() => setSection("messages")}
                  requestAssistance={() => {
                    setHelpId(null);
                    setPanel("help");
                  }}
                />
              ) : (
                <>
                  <div className={styles.sideNav}>
                    <button
                      type="button"
                      aria-pressed={drawer === "people"}
                      onClick={() => setDrawer("people")}
                    >
                      <UsersRound size={16} aria-hidden="true" /> People
                    </button>
                    <button
                      type="button"
                      aria-pressed={drawer === "stations"}
                      onClick={() => setDrawer("stations")}
                    >
                      <MapPin size={16} aria-hidden="true" /> Rooms
                    </button>
                  </div>
                  {drawer === "people" ? (
                    <People
                      account={account}
                      employees={employees}
                      online={online}
                      onDirect={bridge.direct}
                    />
                  ) : (
                    <Rooms
                      online={online}
                      navigate={(key) => {
                        bridge.navigate(key);
                        setView("follow");
                      }}
                    />
                  )}
                </>
              )}
            </aside>
          </div>
        </div>
      </main>
      {management && (
        <Management
          target={management}
          account={account}
          employees={employees}
          bus={events}
          open={selectManagement}
          close={() => setManagement(null)}
        />
      )}
      {cabinet && (
        <Arcade
          cabinet={cabinet}
          close={() => setCabinet(null)}
          userId={account.id}
          bus={events}
          send={gameAction}
        />
      )}
      {profile && (
        <aside className={styles.profileCard} aria-label="Coworker profile">
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Close coworker profile"
            onClick={() => setProfileId(null)}
          >
            <X size={18} />
          </button>
          <AvatarPortrait variant={profile.avatar} />
          <h2>{profile.displayName}</h2>
          <p>{roleLabel(profile)}</p>
          {profile.bio && <p>{profile.bio}</p>}
          {profile.skills.length > 0 && (
            <p>{profile.skills.map((skill) => skill.name).join(", ")}</p>
          )}
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              setIntent({ userId: profile.id });
              setProfileId(null);
              setSection("messages");
            }}
          >
            Send message
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={!profilePresence || profilePresence.automated}
            onClick={() => {
              events.dispatchEvent(
                new CustomEvent("call:dial", { detail: profile.id }),
              );
              setProfileId(null);
            }}
          >
            Request a call
          </button>
        </aside>
      )}
    </div>
  );
}

function People({
  account,
  employees,
  online,
  onDirect,
}: {
  account: Account;
  employees: Employee[];
  online: Player[];
  onDirect: (id: number) => void;
}) {
  const people = new Map(online.map((player) => [player.id, player]));
  const sorted = employees.toSorted(
    (a, b) => Number(people.has(b.id)) - Number(people.has(a.id)),
  );
  return (
    <>
      <p className={styles.onlineCount}>{online.length} online</p>
      <ul className={styles.members}>
        {sorted.map((employee) => {
          const player = people.get(employee.id);
          const status = player?.status ?? "offline";
          return (
            <li key={employee.id} className={styles.member}>
              <AvatarPortrait variant={player?.variant ?? employee.avatar} />
              <div>
                <strong>
                  {employee.id !== account.id && employee.active ? (
                    <button
                      type="button"
                      className={styles.coworker}
                      onClick={() => onDirect(employee.id)}
                    >
                      {player?.name ?? employee.displayName}
                    </button>
                  ) : (
                    (player?.name ?? employee.displayName)
                  )}
                  {employee.id === account.id && <small> · You</small>}
                </strong>
                <p>
                  <i data-status={status} /> {statusLabels[status]}
                  {player?.seatId && " · Seated"}
                  {player && <span> · {player.room}</span>}
                </p>
                {employee.simulated && (
                  <p className={styles.accountKind}>
                    {player?.automated ? "Simulated employee" : "Demo account"}
                  </p>
                )}
                {isManagement(employee.role) && (
                  <p className={styles.accountKind}>{roleLabel(employee)}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const rooms = [
  ["Reception", "The Lobby", "reception"],
  ["Main workspace", "The Commons", "desk-1"],
  ["Management HQ", "Executive HQ", "hq-briefing"],
  ["Collaboration studio", "The Studio", "board"],
  ["Atlas meeting", "Atlas", "atlas"],
  ["Focus library", "The Library", "focus"],
  ["Café", "The Café", "cafe"],
];
function Rooms({
  online,
  navigate,
}: {
  online: Player[];
  navigate: (key: string) => void;
}) {
  return (
    <ul className={styles.rooms}>
      {rooms.map(([room, label, key]) => (
        <li key={room}>
          <button
            type="button"
            className={styles.button}
            onClick={() => navigate(key)}
          >
            {label}
          </button>
          <span
            aria-label={`${online.filter((player) => player.room === room).length} present`}
          >
            {online.filter((player) => player.room === room).length}
          </span>
        </li>
      ))}
    </ul>
  );
}

function StationPanel({
  station,
  close,
  openGame,
  bus,
  viewer,
  seated,
  occupied,
  canUse,
  seatPending,
  changeSeat,
  requestAssistance,
  openManagement,
  openMeetings,
  openMessages,
}: {
  station: Station;
  close: () => void;
  openGame: (cabinet: Cabinet) => void;
  bus: EventTarget;
  viewer: Account;
  seated: boolean;
  occupied: boolean;
  canUse: boolean;
  seatPending: boolean;
  changeSeat: OfficeBridge["seat"];
  requestAssistance: () => void;
  openManagement: (target: ManagementTarget) => void;
  openMeetings: () => void;
  openMessages: () => void;
}) {
  const executive = station.key === "desk-executive";
  const canSit =
    canUse &&
    (!executive ||
      (viewer.workspace.demo &&
        viewer.username === "demo_nauman_zafar" &&
        viewer.role === "administrator"));
  return (
    <section className={styles.station} aria-labelledby="station-title">
      <header>
        <h2 id="station-title">{station.name}</h2>
        <button
          type="button"
          className={styles.iconButton}
          onClick={close}
          aria-label="Close workstation"
        >
          <X size={17} aria-hidden="true" />
        </button>
      </header>
      {station.detail && <p>{station.detail}</p>}
      {(station.kind === "chat" ||
        station.kind === "cafe" ||
        station.kind === "board") && (
        <button type="button" className={styles.button} onClick={openMessages}>
          Open conversations
        </button>
      )}
      {station.kind === "cafe" && (
        <div className={styles.stationActions}>
          {(Object.keys(games) as Cabinet[]).map((cabinet) => (
            <button
              className={styles.button}
              type="button"
              key={cabinet}
              onClick={() => openGame(cabinet)}
            >
              {games[cabinet]}
            </button>
          ))}
        </div>
      )}
      {station.kind === "focus" && (
        <div className={styles.stationActions}>
          <button
            className={styles.primary}
            type="button"
            onClick={() => openManagement({ tab: "focus" })}
          >
            Open focus timer
          </button>
        </div>
      )}
      {(station.kind === "desk" || station.kind === "seat") && (
        <div className={styles.stationActions}>
          <button
            type="button"
            className={styles.primary}
            disabled={seatPending || !canSit || occupied}
            onClick={() => changeSeat(station.key, seated ? "stand" : "sit")}
          >
            {seated ? "Stand up" : "Sit here"}
          </button>
          <p role="status">
            {seated
              ? "Stand up to move."
              : executive && !canSit
                ? "Private seat for the Head of Workscape."
                : occupied
                  ? "This seat is occupied."
                  : !canUse
                    ? "Move closer to use this seat."
                    : ""}
          </p>
          {executive && isManagement(viewer.role) && (
            <>
              <button
                type="button"
                className={styles.button}
                onClick={() => openManagement({ tab: "admin" })}
              >
                Open HQ controls
              </button>
              <Link href="/account#directory-title" className={styles.button}>
                Employee directory <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </>
          )}
          {station.kind === "desk" && !executive && (
            <WorkstationTasks bus={bus} userId={viewer.id} />
          )}
          {station.kind === "desk" && (
            <button
              type="button"
              className={styles.button}
              onClick={() => openManagement({ tab: "tasks", mine: true })}
            >
              View my tasks
            </button>
          )}
          {station.kind === "desk" && !executive && (
            <button
              type="button"
              className={styles.button}
              onClick={requestAssistance}
            >
              Request assistance
            </button>
          )}
        </div>
      )}
      {station.kind === "board" && (
        <button
          type="button"
          className={styles.primary}
          onClick={() => openManagement({ tab: "tasks" })}
        >
          Open team board
        </button>
      )}
      {station.kind === "meeting" && (
        <div className={styles.stationActions}>
          <button
            type="button"
            className={styles.primary}
            onClick={() =>
              openManagement({
                tab: "rooms",
                room:
                  station.key === "hq-briefing" ? undefined : "Atlas meeting",
              })
            }
          >
            View reservations
          </button>
          {station.key !== "hq-briefing" && (
            <button
              type="button"
              className={styles.button}
              onClick={openMeetings}
            >
              Open live meeting
            </button>
          )}
        </div>
      )}
      {station.kind === "announcement" && (
        <button
          type="button"
          className={styles.primary}
          onClick={() => openManagement({ tab: "announcements" })}
        >
          Open announcements
        </button>
      )}
      {station.kind === "welcome" && (
        <div className={styles.stationActions}>
          <p>
            Move with WASD or the arrows, then press E near an amber marker.
          </p>
          <Link href="/account" className={styles.button}>
            Employee directory <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className={styles.button}
            onClick={() => openManagement({ tab: "announcements" })}
          >
            Read announcements
          </button>
        </div>
      )}
    </section>
  );
}

function WorkstationTasks({
  bus,
  userId,
}: {
  bus: EventTarget;
  userId: number;
}) {
  const board = useResource<Task[]>("/tasks", bus, "tasks");
  if (!board.data) return null;
  const work = board.data.filter(
    (task) => task.assigneeId === userId && task.status !== "done",
  );
  return (
    <p role="status">
      {work.length === 0
        ? "No open assignments."
        : `${work.length} open · ${work[0].title}`}
    </p>
  );
}

export type Availability = "available" | "working" | "focus" | "break" | "away";
export type Status = Availability | "meeting" | "offline";
export type Direction = "down" | "left" | "right" | "up";
export type Point = { x: number; y: number };

export const statusLabels: Record<Status, string> = {
  available: "Available",
  working: "Working",
  focus: "Focusing",
  break: "On break",
  away: "Away",
  meeting: "In meeting",
  offline: "Offline",
};

export const statusColors: Record<Status, number> = {
  available: 0xa8c682,
  working: 0xff9b90,
  focus: 0x9ed7e8,
  break: 0xffc263,
  away: 0xbcacc8,
  meeting: 0xceb5ec,
  offline: 0x9ba3ae,
};

export interface Player extends Point {
  id: number;
  workspaceId: number;
  direction: Direction;
  moving: boolean;
  name: string;
  simulated: boolean;
  automated?: boolean;
  executive?: boolean;
  focusing?: boolean;
  status: Exclude<Status, "offline">;
  room: string;
  variant: number;
  seatId: string | null;
}

export interface Station extends Point {
  key: string;
  name: string;
  kind:
    | "meeting"
    | "focus"
    | "cafe"
    | "welcome"
    | "board"
    | "chat"
    | "seat"
    | "desk"
    | "memory"
    | "garden"
    | "announcement"
    | "tic";
  detail: string;
}

export class OfficeBridge {
  live = false;
  zoom = 1;
  suspended = false;
  readonly players = new Map<number, Player>();
  readonly held = new Set<Direction>();
  private route: Point[] = [];
  destination?: string;
  readonly beacons = new Set<number>();
  readonly bubbles = new Map<number, { text: string; until: number }>();
  private sendMove?: (direction: Point) => void;
  private sendSeat?: (deskId: string, action: "sit" | "stand") => void;

  constructor(
    readonly userId: number,
    public view: "overview" | "follow",
    readonly nearby: (station: Station | null) => void,
    readonly interact: (station: Station) => void,
    readonly ready: () => void,
    readonly error: (message: string) => void,
    readonly direct: (userId: number) => void,
  ) {}

  setView(view: OfficeBridge["view"]) {
    this.view = view;
  }
  navigate(key: string) {
    this.destination = key;
  }
  setZoom(zoom: number) {
    this.zoom = zoom;
  }
  setSuspended(suspended: boolean) {
    this.suspended = suspended;
    if (suspended) {
      this.held.clear();
      this.clearRoute();
    }
  }
  setConnected(live: boolean) {
    this.live = live;
  }
  setTransport(
    move: (direction: Point) => void,
    seat: (deskId: string, action: "sit" | "stand") => void,
  ) {
    this.sendMove = move;
    this.sendSeat = seat;
  }
  move(direction: Point) {
    if (this.live && !this.players.get(this.userId)?.seatId)
      this.sendMove?.(direction);
  }
  setRoute(route: Point[]) {
    if (!this.players.get(this.userId)?.seatId) this.route = route;
  }
  clearRoute() {
    this.route = [];
  }
  routeDirection(current: Point) {
    while (
      this.route.length &&
      Math.hypot(this.route[0].x - current.x, this.route[0].y - current.y) < 1.25
    )
      this.route.shift();
    const next = this.route[0];
    if (!next) return { x: 0, y: 0 };
    const dx = next.x - current.x;
    const dy = next.y - current.y;
    // Match the server's maximum displacement so turns do not overshoot.
    const scale = Math.max(Math.hypot(dx, dy), 7.25);
    return { x: dx / scale, y: dy / scale };
  }
  seat = (deskId: string, action: "sit" | "stand") => {
    if (this.live) {
      if (action === "sit") this.clearRoute();
      this.sendSeat?.(deskId, action);
    }
  };
}

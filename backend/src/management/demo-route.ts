import { Injectable } from "@nestjs/common";
import { Role } from "../database/entities";
import type { AuthContext } from "../identity/session";
import { OfficeMap, Point } from "../workspace/office-map";
import { PresenceService } from "../workspace/presence.service";

@Injectable()
export class DemoRoute {
  private readonly size = 8;
  private grid?: boolean[];
  constructor(
    private readonly office: OfficeMap,
    private readonly presence: PresenceService,
  ) {}
  private get columns() {
    return Math.floor(this.office.dimensions.width / this.size);
  }
  private get rows() {
    return Math.floor(this.office.dimensions.height / this.size);
  }

  private point(index: number): Point {
    return {
      x: (index % this.columns) * this.size + 4,
      y: Math.floor(index / this.columns) * this.size + 4,
    };
  }
  private nearest(point: Point) {
    const x = Math.floor(point.x / this.size),
      y = Math.floor(point.y / this.size);
    return [-2, -1, 0, 1, 2]
      .flatMap((dy) =>
        [-2, -1, 0, 1, 2]
          .filter(
            (dx) =>
              x + dx >= 0 &&
              x + dx < this.columns &&
              y + dy >= 0 &&
              y + dy < this.rows,
          )
          .map((dx) => (y + dy) * this.columns + x + dx),
      )
      .sort((a, b) => {
        const first = this.point(a),
          second = this.point(b);
        return (
          Math.hypot(first.x - point.x, first.y - point.y) -
          Math.hypot(second.x - point.x, second.y - point.y)
        );
      });
  }
  between(auth: AuthContext, from: Point, to: Point): Point[] {
    this.grid ??= Array.from({ length: this.columns * this.rows }, (_, index) =>
      this.office.canStand(this.point(index), Role.Administrator),
    );
    const passable = (index: number) =>
      Boolean(
        this.grid?.[index] &&
        this.presence.canEnter(auth, this.office.roomAt(this.point(index))),
      );
    const start = this.nearest(from).find(passable),
      end = this.nearest(to).find(passable);
    if (start === undefined || end === undefined) return [];
    const trail = new Int32Array(this.grid.length).fill(-1);
    trail[start] = start;
    const queue = [start];
    for (let head = 0; head < queue.length && trail[end] < 0; head++) {
      const i = queue[head],
        x = i % this.columns;
      const next = [i - this.columns, i + this.columns];
      if (x > 0) next.push(i - 1);
      if (x + 1 < this.columns) next.push(i + 1);
      for (const candidate of next) {
        if (trail[candidate] !== -1 || !passable(candidate)) continue;
        trail[candidate] = i;
        queue.push(candidate);
      }
    }
    if (trail[end] < 0) return [];
    const last = this.point(end);
    const path =
      this.office.canStand(to, auth.role) &&
      this.presence.canEnter(auth, this.office.roomAt(to)) &&
      this.office.canStand(
        { x: (last.x + to.x) / 2, y: (last.y + to.y) / 2 },
        auth.role,
      )
        ? [to]
        : [];
    for (let i = end; i !== start; i = trail[i]) path.push(this.point(i));
    path.push(this.point(start));
    return path.reverse();
  }
}

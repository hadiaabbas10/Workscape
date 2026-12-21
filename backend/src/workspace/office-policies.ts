import { Injectable } from "@nestjs/common";
import { Role } from "../database/entities";
import { MANAGEMENT_HQ } from "./office-map";
import type { AuthContext } from "../identity/session";

export interface MeetingAccess {
  id: number;
  workspaceId: number;
  room: string;
  start: number;
  end: number;
  private: boolean;
  participantIds: number[];
}

@Injectable()
export class OfficePolicies {
  private readonly schedules = new Map<number, MeetingAccess[]>();
  private readonly focusing = new Map<string, number>();

  replaceMeetings(workspaceId: number, meetings: MeetingAccess[]) {
    this.schedules.set(workspaceId, meetings);
  }

  meeting(workspaceId: number, room: string) {
    const now = Date.now();
    return this.schedules
      .get(workspaceId)
      ?.find((row) => row.room === room && row.start <= now && now < row.end);
  }

  canEnter(
    auth: Pick<
      AuthContext,
      "workspaceId" | "userId" | "role" | "demo" | "executive"
    >,
    room: string,
    restricted: boolean,
  ) {
    if (room === MANAGEMENT_HQ) return true;
    const meeting = this.meeting(auth.workspaceId, room);
    if (meeting?.private) return meeting.participantIds.includes(auth.userId);
    if (meeting?.participantIds.includes(auth.userId)) return true;
    return !restricted || auth.role === Role.Administrator;
  }

  setFocus(workspaceId: number, userId: number, end?: number) {
    const key = `${workspaceId}:${userId}`;
    if (end) this.focusing.set(key, end);
    else this.focusing.delete(key);
  }

  inFocus(workspaceId: number, userId: number) {
    return (this.focusing.get(`${workspaceId}:${userId}`) ?? 0) > Date.now();
  }
}

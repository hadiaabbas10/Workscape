import { Global, Injectable, Module } from "@nestjs/common";
import type { Player } from "./presence.service";

export type Audience =
  | { workspaceId: number; userIds: number[] }
  | { workspaceId: number; room: string; channelKey?: string }
  | { workspaceId: number };

export interface RealtimeEvent {
  audience: Audience;
  name:
    | "chat:message"
    | "chat:read"
    | "help:changed"
    | "help:beacon"
    | "notification:changed"
    | "arcade:state"
    | "management:changed";
  payload: unknown;
}

@Injectable()
export class RealtimeEvents {
  private deliver?: (event: RealtimeEvent) => void;
  private profile?: (id: number, variant: number, name: string) => void;
  private presence?: (
    player: Player,
    priorRoom?: string,
    offline?: boolean,
  ) => void;

  attach(
    deliver: (event: RealtimeEvent) => void,
    profile: (id: number, variant: number, name: string) => void,
    presence: (player: Player, priorRoom?: string, offline?: boolean) => void,
  ) {
    this.deliver = deliver;
    this.profile = profile;
    this.presence = presence;
    return () => {
      this.deliver = undefined;
      this.profile = undefined;
      this.presence = undefined;
    };
  }

  emit(audience: Audience, name: RealtimeEvent["name"], payload: unknown) {
    this.deliver?.({ audience, name, payload });
  }

  profileChanged(id: number, variant: number, name: string) {
    this.profile?.(id, variant, name);
  }

  playerChanged(player: Player, priorRoom?: string, offline?: boolean) {
    this.presence?.(player, priorRoom, offline);
  }
}

@Global()
@Module({ providers: [RealtimeEvents], exports: [RealtimeEvents] })
export class RealtimeEventsModule {}

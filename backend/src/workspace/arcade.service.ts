import { Injectable } from "@nestjs/common";
import type { AuthContext } from "../identity/session";
import { PresenceService } from "./presence.service";
import { RealtimeEvents } from "./realtime-events";

type Mark = "X" | "O";
type Participant = { id: number; name: string; mark: Mark };
type Game = {
  players: Participant[];
  board: (Mark | null)[];
  turn: Mark;
  result: Mark | "draw" | null;
  replay: number[];
};
const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const blank = () => Array<Mark | null>(9).fill(null);

@Injectable()
export class ArcadeService {
  private readonly tables = new Map<number, Game>();
  constructor(
    private readonly presence: PresenceService,
    private readonly events: RealtimeEvents,
  ) {}

  act(
    auth: AuthContext,
    action: "join" | "leave" | "move" | "replay",
    index?: number,
  ) {
    const { workspaceId, userId } = auth;
    const current = this.tables.get(workspaceId);
    if (action === "leave") {
      this.leave(workspaceId, userId);
      return { ok: true, game: null };
    }
    const player = this.presence
      .live(workspaceId)
      .find((person) => person.id === userId && !person.automated);
    if (player?.room !== "Café")
      return {
        ok: false,
        error: "Enter the café to play at the shared table.",
      };
    const game: Game = current ?? {
      players: [],
      board: blank(),
      turn: "X",
      result: null,
      replay: [],
    };
    const member = game.players.find((person) => person.id === userId);
    if (action === "join") {
      if (member) return { ok: true, game };
      if (game.players.length >= 2)
        return {
          ok: false,
          error: "Both seats are taken. Try again when the table is free.",
        };
      game.players.push({
        id: userId,
        name: player.name,
        mark: game.players[0]?.mark === "X" ? "O" : "X",
      });
      this.tables.set(workspaceId, game);
    } else {
      if (!member || game.players.length !== 2)
        return { ok: false, error: "Two café players must join this table." };
      if (action === "replay") {
        if (!game.result)
          return {
            ok: false,
            error: "Finish the round before asking to replay.",
          };
        if (!game.replay.includes(userId)) game.replay.push(userId);
        if (game.replay.length === 2) this.reset(game);
      } else {
        if (
          game.result ||
          member.mark !== game.turn ||
          index === undefined ||
          game.board[index] !== null
        ) {
          return { ok: false, error: "Choose an open square on your turn." };
        }
        game.board[index] = member.mark;
        if (
          lines.some((line) =>
            line.every((cell) => game.board[cell] === member.mark),
          )
        )
          game.result = member.mark;
        else if (game.board.every(Boolean)) game.result = "draw";
        else game.turn = member.mark === "X" ? "O" : "X";
      }
    }
    this.publish(workspaceId, game);
    return { ok: true, game };
  }

  leave(workspaceId: number, userId: number) {
    const game = this.tables.get(workspaceId);
    if (!game?.players.some((player) => player.id === userId)) return;
    game.players = game.players.filter((player) => player.id !== userId);
    if (!game.players.length) this.tables.delete(workspaceId);
    else {
      this.reset(game);
      this.publish(workspaceId, game);
    }
    this.events.emit({ workspaceId, userIds: [userId] }, "arcade:state", null);
  }

  private reset(game: Game) {
    game.board = blank();
    game.result = null;
    game.replay = [];
    game.turn = "X";
  }

  private publish(workspaceId: number, game: Game) {
    this.events.emit(
      { workspaceId, userIds: game.players.map((player) => player.id) },
      "arcade:state",
      {
        ...game,
        players: game.players.map((person) => ({ ...person })),
        board: [...game.board],
        replay: [...game.replay],
      },
    );
  }
}

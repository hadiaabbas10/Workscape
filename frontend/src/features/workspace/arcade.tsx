import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import s from "./arcade.module.css";

export type Cabinet = "memory" | "garden" | "tic";
type Mark = "X" | "O";
export type Game = {
  players: { id: number; name: string; mark: Mark }[];
  board: (Mark | null)[];
  turn: Mark;
  result: Mark | "draw" | null;
  replay: number[];
};
export type ArcadeReply =
  { ok: true; game: Game | null } | { ok: false; error: string };
export type ArcadeTransport = (
  action: "join" | "leave" | "replay" | "move",
  index?: number,
) => Promise<ArcadeReply>;
export const games = {
  memory: "Memory cabinet",
  garden: "Pixel garden",
  tic: "Tic-tac-toe",
} as const;

export function Arcade({
  cabinet,
  close,
  userId,
  bus,
  send,
}: {
  cabinet: Cabinet;
  close: () => void;
  userId: number;
  bus: EventTarget;
  send: ArcadeTransport;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      aria-labelledby="arcade-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2 id="arcade-title">{games[cabinet]}</h2>
        <button type="button" onClick={close}>
          Exit game
        </button>
      </header>
      {cabinet === "memory" ? (
        <Memory />
      ) : cabinet === "garden" ? (
        <Garden />
      ) : (
        <Table userId={userId} bus={bus} send={send} />
      )}
    </dialog>
  );
}
const tokens = ["Sun", "Leaf", "Moon", "Cloud", "Star", "Flower"];
const glyphs = ["◆", "✦", "◒", "■", "✶", "✿"];

function shuffled() {
  const cards = [...tokens.keys(), ...tokens.keys()];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
function Memory() {
  const [cards, setCards] = useState(shuffled);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const won = matched.length === cards.length;
  function pick(index: number) {
    if (open.length === 2 || open.includes(index) || matched.includes(index))
      return;
    if (open.length && cards[open[0]] === cards[index]) {
      setMatched([...matched, open[0], index]);
      setOpen([]);
    } else setOpen([...open, index]);
  }
  return (
    <>
      <p role="status">
        {won
          ? "All pairs matched."
          : open.length === 2
            ? "Different cards. Turn them back when ready."
            : matched.length / 2 + " / " + tokens.length + " pairs matched"}
      </p>
      <div className={s.memory}>
        {cards.map((face, i) => {
          const visible = matched.includes(i) || open.includes(i);
          return (
            <button
              key={i}
              type="button"
              data-face={visible ? face : undefined}
              aria-label={
                visible
                  ? tokens[face] + " card " + (i + 1)
                  : "Hidden card " + (i + 1)
              }
              disabled={
                matched.includes(i) || open.includes(i) || open.length === 2
              }
              onClick={() => pick(i)}
            >
              {visible ? glyphs[face] : "?"}
            </button>
          );
        })}
      </div>
      <footer>
        {open.length === 2 && (
          <button type="button" onClick={() => setOpen([])}>
            Turn cards back
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setCards(shuffled());
            setMatched([]);
            setOpen([]);
          }}
        >
          New round
        </button>
      </footer>
    </>
  );
}

const plants = ["empty", "sprout", "bloom"] as const;
function Garden() {
  const [beds, setBeds] = useState<number[]>(() => Array(20).fill(0));
  const [watered, setWatered] = useState(false);
  function tend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBeds((values) => values.map((value) => (value === 1 ? 2 : value)));
    setWatered(true);
  }
  return (
    <form onSubmit={tend}>
      <p>
        Choose a bed to plant a seed. Water the garden to bring the sprouts into
        bloom.
      </p>
      <div className={s.garden}>
        {beds.map((stage, i) => (
          <button
            key={i}
            type="button"
            data-plant={plants[stage]}
            aria-label={"Garden bed " + (i + 1) + ", " + plants[stage]}
            onClick={() => {
              setWatered(false);
              setBeds((values) =>
                values.map((value, index) =>
                  i === index ? (value + 1) % 3 : value,
                ),
              );
            }}
          >
            <span aria-hidden="true" />
          </button>
        ))}
      </div>
      {watered && <p role="status">Garden watered.</p>}
      <footer>
        <button type="submit">Water garden</button>
        <button
          type="button"
          onClick={() => {
            setBeds(Array(20).fill(0));
            setWatered(false);
          }}
        >
          Start fresh
        </button>
      </footer>
    </form>
  );
}
function Table({
  userId,
  bus,
  send,
}: {
  userId: number;
  bus: EventTarget;
  send: ArcadeTransport;
}) {
  const [game, setGame] = useState<Game | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const update = (event: Event) =>
      setGame((event as CustomEvent<Game | null>).detail);
    bus.addEventListener("arcade:state", update);
    return () => {
      bus.removeEventListener("arcade:state", update);
      void send("leave");
    };
  }, [bus, send]);
  async function play(action: "join" | "replay" | "move", index?: number) {
    setBusy(true);
    setError("");
    const reply = await send(action, index);
    if (reply.ok) {
      if (action === "join") setGame(reply.game);
    } else setError(reply.error);
    setBusy(false);
  }
  const own = game?.players.find((player) => player.id === userId);
  const opponent = game?.players.find((player) => player.id !== userId);
  const yours = game?.turn === own?.mark;
  return (
    <>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      {!game && (
        <>
          <p>
            Join the café table. A coworker in the café can take the other seat.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void play("join")}
          >
            Join table
          </button>
        </>
      )}
      {game && (
        <>
          <p>
            {game.players
              .map((player) => player.name + " (" + player.mark + ")")
              .join(" · ")}
          </p>
          <p role="status">
            {game.result === "draw"
              ? "Draw."
              : game.result
                ? game.players.find((player) => player.mark === game.result)
                    ?.name + " won the round."
                : !opponent
                  ? "Waiting for another player…"
                  : yours
                    ? "Your turn"
                    : opponent.name + "’s turn"}
          </p>
          <div className={s.table}>
            {game.board.map((mark, index) => (
              <button
                type="button"
                key={index}
                data-mark={mark ?? undefined}
                aria-label={"Square " + (index + 1) + (mark ? ", " + mark : "")}
                disabled={
                  busy || !!mark || !opponent || !yours || !!game.result
                }
                onClick={() => void play("move", index)}
              >
                {mark ?? ""}
              </button>
            ))}
          </div>
          {game.result && (
            <footer>
              <button
                type="button"
                disabled={busy || game.replay.includes(userId)}
                onClick={() => void play("replay")}
              >
                {game.replay.includes(userId)
                  ? "Waiting for replay"
                  : "Play another round"}
              </button>
            </footer>
          )}
        </>
      )}
    </>
  );
}

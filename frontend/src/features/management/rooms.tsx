import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { dateLabel, localDate, useAction, useResource } from "./resources";
import type { Booking, Context, Room, RoomData } from "./resources";
import styles from "./management.module.css";

export function Rooms({
  account,
  employees,
  bus,
  initialRoom,
}: Context & { initialRoom?: string }) {
  const schedule = useResource<RoomData>("/rooms", bus, "rooms", 7000);
  const action = useAction(schedule.reload);
  const [selection, setSelection] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 7000);
    return () => window.clearInterval(timer);
  }, []);
  const [form, setForm] = useState<{ room: Room; booking?: Booking }>();
  const people = new Map(
    employees.map((employee) => [employee.id, employee.displayName]),
  );
  const rooms = schedule.data?.rooms ?? [];
  const selected =
    selection ||
    rooms.find((room) => room.mapRoom === initialRoom)?.id.toString() ||
    "all";
  const reservations = (schedule.data?.bookings ?? []).filter(
    (booking) => selected === "all" || booking.roomId === Number(selected),
  );
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get("title")).trim();
    const start = new Date(String(fields.get("startAt")));
    const end = new Date(String(fields.get("endAt")));
    const participants = fields.getAll("participant").map(Number);
    if (title.length < 3)
      return action.setError("Meeting title needs at least 3 characters.");
    if (!(end > start))
      return action.setError("End time must be after the start time.");
    if (!form.booking && start.getTime() < Date.now())
      return action.setError("Choose a start time in the future.");
    if (participants.length + 1 > form.room.capacity)
      return action.setError("This room does not have enough seats.");
    void action.run(
      "/rooms/" +
        form.room.id +
        "/bookings" +
        (form.booking ? "/" + form.booking.id : ""),
      form.booking ? "PATCH" : "POST",
      {
        title,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        participants,
        private: fields.has("private"),
      },
      () => setForm(undefined),
    );
  }
  return (
    <>
      {schedule.error && <p role="alert">{schedule.error}</p>}
      {action.error && (
        <p className={styles.error} role="alert">
          {action.error}
        </p>
      )}
      <div className={styles.grid}>
        {rooms
          .filter((room) => !room.archived)
          .map((room) => (
            <section className={styles.item} key={room.id}>
              <small className={styles.state} data-state={room.state}>
                {room.state}
              </small>
              <h3>{room.name}</h3>
              <p>
                {room.occupancy} present · Capacity {room.capacity}
              </p>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.button}
                  aria-pressed={Number(selected) === room.id}
                  onClick={() => setSelection(String(room.id))}
                >
                  Schedule
                </button>
                {room.enabled && (
                  <button
                    type="button"
                    className={styles.primary}
                    onClick={() => setForm({ room })}
                  >
                    Book {room.name}
                  </button>
                )}
              </div>
            </section>
          ))}
      </div>
      {form && (
        <form
          className={styles.form}
          key={form.room.id + ":" + (form.booking?.id ?? "new")}
          onSubmit={save}
        >
          <h3>
            {form.booking ? "Edit reservation" : "Reserve " + form.room.name}
          </h3>
          <label>
            Meeting title
            <input
              className="form-control"
              name="title"
              minLength={3}
              maxLength={110}
              required
              defaultValue={form.booking?.title}
            />
          </label>
          <div className={styles.filters}>
            <label>
              Start time
              <input
                className="form-control"
                name="startAt"
                type="datetime-local"
                required
                defaultValue={localDate(form.booking?.startAt)}
              />
            </label>
            <label>
              End time
              <input
                className="form-control"
                name="endAt"
                type="datetime-local"
                required
                defaultValue={localDate(form.booking?.endAt)}
              />
            </label>
          </div>
          <fieldset className={styles.checks}>
            <legend>Participants · {form.room.capacity - 1} guest seats</legend>
            {employees
              .filter(
                (person) =>
                  person.active &&
                  person.id !== (form.booking?.organizerId ?? account.id),
              )
              .map((person) => (
                <label key={person.id}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    name="participant"
                    value={person.id}
                    defaultChecked={form.booking?.participants.includes(
                      person.id,
                    )}
                  />{" "}
                  {person.displayName}
                </label>
              ))}
          </fieldset>
          <label className={styles.inline}>
            <input
              className="form-check-input"
              name="private"
              type="checkbox"
              defaultChecked={form.booking?.private}
            />{" "}
            Private meeting · participants only
          </label>
          <div className={styles.actions}>
            <button className={styles.primary} disabled={action.pending}>
              Save reservation
            </button>
            <button
              className={styles.button}
              type="button"
              onClick={() => setForm(undefined)}
            >
              Close form
            </button>
          </div>
        </form>
      )}
      {schedule.data && (
        <>
          <div className={styles.split}>
            <h3>Reservation schedule</h3>
            <label>
              Filter by room
              <select
                className="form-select"
                value={selected}
                onChange={(event) => setSelection(event.target.value || "all")}
              >
                <option value="all">All rooms</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                    {room.archived ? " (archived)" : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ul className={styles.list}>
            {reservations.map((booking) => {
              const room = rooms.find((item) => item.id === booking.roomId);
              const manage =
                booking.organizerId === account.id ||
                account.role === "administrator";
              const upcoming =
                !booking.cancelledAt && new Date(booking.endAt).getTime() > now;
              return (
                <li className={styles.item} key={booking.id}>
                  <div className={styles.split}>
                    <h4>{booking.title}</h4>
                    <span className={styles.muted}>
                      {booking.cancelledAt
                        ? "Cancelled"
                        : booking.private
                          ? "Private"
                          : "Open"}
                    </span>
                  </div>
                  <p>
                    {room?.name} · {dateLabel(booking.startAt)} –{" "}
                    {dateLabel(booking.endAt)}
                  </p>
                  {booking.participants.length > 0 && (
                    <p className={styles.muted}>
                      {booking.participants
                        .map((id) => people.get(id))
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                  {room && manage && upcoming && (
                    <div className={styles.actions}>
                      {room.enabled &&
                        new Date(booking.startAt).getTime() > now && (
                          <button
                            type="button"
                            className={styles.button}
                            onClick={() => setForm({ room, booking })}
                          >
                            Edit reservation
                          </button>
                        )}
                      <button
                        type="button"
                        className={styles.danger}
                        disabled={action.pending}
                        onClick={() => {
                          if (window.confirm("Cancel this reservation?"))
                            void action.run(
                              "/rooms/" + room.id + "/bookings/" + booking.id,
                              "DELETE",
                            );
                        }}
                      >
                        Cancel reservation
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
            {reservations.length === 0 && (
              <li className={styles.muted}>
                No reservations for this selection.
              </li>
            )}
          </ul>
        </>
      )}
    </>
  );
}

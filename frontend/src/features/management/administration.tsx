import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AvatarPortrait } from "@/components/avatar-portrait";
import { isManagement, roleLabel } from "@/lib/api";
import type { Employee } from "@/lib/api";
import { dateLabel, useAction, useResource } from "./resources";
import type { Context, Room, RoomData } from "./resources";
import styles from "./management.module.css";
import { WorkspaceInvitations } from "./workspace-invitations";

type Analytics = {
  tasks: { status: string; count: number }[];
  help: { status: string; count: number }[];
  rooms: {
    name: string;
    reservations: number;
    occupancy: number;
    capacity: number;
  }[];
  online: number;
  availability: Record<string, number>;
  agents: number;
  focusCompleted: number;
};

function Chart({
  title,
  values,
}: {
  title: string;
  values: { label: string; count: number }[];
}) {
  return (
    <section className={styles.item} aria-label={title}>
      <h3>{title}</h3>
      <div className={styles.chart} aria-hidden="true">
        <ResponsiveContainer width="100%" height={185} minWidth={1}>
          <BarChart data={values} margin={{ left: -27, top: 10, right: 5 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--muted)", fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: "var(--border)", opacity: 0.5 }}
              contentStyle={{
                background: "var(--field)",
                borderColor: "var(--border)",
              }}
            />
            <Bar
              dataKey="count"
              fill="var(--amber)"
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className={styles.chartValues}>
        {values.map((value) => (
          <li key={value.label}>
            {value.label} <strong>{value.count}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Administration({
  account,
  bus,
  onBookings,
}: Pick<Context, "account" | "bus"> & { onBookings: () => void }) {
  const admin = account.role === "administrator";
  const stats = useResource<Analytics>("/admin/analytics", bus, "all", 7000);
  const employees = useResource<Employee[]>("/users", bus, "employees");
  const rooms = useResource<RoomData>("/rooms", bus, "rooms");
  const employeeAction = useAction(employees.reload);
  return (
    <>
      {!account.workspace.demo && isManagement(account.role) && (
        <WorkspaceInvitations />
      )}
      {stats.error && <p role="alert">{stats.error}</p>}
      {stats.data && (
        <>
          <div className={styles.metrics}>
            <div>
              <strong>{stats.data.online}</strong> Employees online
            </div>
            {account.workspace.demo && (
              <div>
                <strong>{stats.data.agents}</strong> Simulated employees
              </div>
            )}
            <div>
              <strong>{stats.data.focusCompleted}</strong> Focus sessions
              completed
            </div>
          </div>
          <div className={styles.grid}>
            <Chart
              title="Employee availability"
              values={[
                ["Available", "available"],
                ["Working", "working"],
                ["In meeting", "meeting"],
                ["Focusing", "focus"],
                ["On break", "break"],
                ["Away", "away"],
              ].map(([label, status]) => ({
                label,
                count: stats.data?.availability?.[status] ?? 0,
              }))}
            />
            <Chart
              title="Task completion"
              values={[
                ["To Do", "todo"],
                ["In Progress", "in_progress"],
                ["In Review", "in_review"],
                ["Completed", "done"],
              ].map(([label, status]) => ({
                label,
                count:
                  stats.data?.tasks.find((row) => row.status === status)
                    ?.count ?? 0,
              }))}
            />
            <Chart
              title="Help request resolution"
              values={[
                ["Pending", "pending"],
                ["Active", "accepted"],
                ["In progress", "in_progress"],
                ["Resolved", "resolved"],
                ["Cancelled", "cancelled"],
              ].map(([label, status]) => ({
                label,
                count:
                  stats.data?.help.find((row) => row.status === status)
                    ?.count ?? 0,
              }))}
            />
            <Chart
              title="Current room occupancy"
              values={stats.data.rooms.map((room) => ({
                label: room.name,
                count: room.occupancy,
              }))}
            />
          </div>
        </>
      )}
      <h3>Employees</h3>
      {(employees.error || employeeAction.error) && (
        <p className={styles.error} role="alert">
          {employeeAction.error || employees.error}
        </p>
      )}
      <ul className={styles.list}>
        {(employees.data ?? []).map((person) => (
          <li className={styles.item} key={person.id}>
            <div className={styles.split}>
              <div className={styles.person}>
                <AvatarPortrait variant={person.avatar} />
                <div>
                  <h4>{person.displayName}</h4>
                  <p className={styles.muted}>
                    {person.active ? "Active" : "Deactivated"}
                    {" · " + roleLabel(person)}
                    {person.simulated && " · Demo account"}
                  </p>
                </div>
              </div>
              {admin && (
                <div className={styles.actions}>
                  <label
                    className="visually-hidden"
                    htmlFor={"employee-role-" + person.id}
                  >
                    Role for {person.displayName}
                  </label>
                  <select
                    id={"employee-role-" + person.id}
                    className="form-select"
                    value={person.role}
                    disabled={
                      employeeAction.pending || person.id === account.id
                    }
                    onChange={(event) =>
                      void employeeAction.run(
                        "/users/" + person.id + "/role",
                        "PATCH",
                        { role: event.target.value },
                      )
                    }
                  >
                    <option value="employee">Employee</option>
                    <option value="manager">Manager</option>
                    <option value="administrator">Administrator</option>
                  </select>
                  <button
                    type="button"
                    className={styles.button}
                    disabled={
                      employeeAction.pending || person.id === account.id
                    }
                    onClick={() =>
                      void employeeAction.run(
                        "/users/" + person.id + "/status",
                        "PATCH",
                        { active: !person.active },
                      )
                    }
                  >
                    {person.active ? "Deactivate" : "Activate"}
                    <span className="visually-hidden">
                      {" "}
                      {person.displayName}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className={styles.split}>
        <h3>{admin ? "Room settings" : "Meeting reservations"}</h3>
        <button type="button" className={styles.button} onClick={onBookings}>
          Manage reservations
        </button>
      </div>
      {rooms.error && <p role="alert">{rooms.error}</p>}
      {admin && (
        <div className={styles.grid}>
          {(rooms.data?.rooms ?? [])
            .filter((room) => !room.archived)
            .map((room) => (
              <RoomSettings
                key={[room.id, room.name, room.capacity, room.enabled].join(
                  ":",
                )}
                room={room}
                reload={() => {
                  rooms.reload();
                  stats.reload();
                }}
              />
            ))}
        </div>
      )}
      <h3>Workspace announcements</h3>
      <Announcements account={account} bus={bus} />
    </>
  );
}

function RoomSettings({ room, reload }: { room: Room; reload: () => void }) {
  const action = useAction(reload);
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void action.run("/rooms/" + room.id, "PATCH", {
          name: fields.get("name"),
          capacity: Number(fields.get("capacity")),
          enabled: fields.has("enabled"),
        });
      }}
    >
      <h4>{room.mapRoom}</h4>
      <label>
        Room name
        <input
          className="form-control"
          name="name"
          defaultValue={room.name}
          required
          minLength={3}
          maxLength={80}
        />
      </label>
      <label>
        Capacity
        <input
          className="form-control"
          name="capacity"
          type="number"
          min={2}
          max={24}
          defaultValue={room.capacity}
          required
        />
      </label>
      <label className={styles.inline}>
        <input
          className="form-check-input"
          name="enabled"
          type="checkbox"
          defaultChecked={room.enabled}
        />{" "}
        Accept reservations
      </label>
      {action.error && (
        <p className={styles.error} role="alert">
          {action.error}
        </p>
      )}
      <button className={styles.button} disabled={action.pending}>
        Save room settings
      </button>
    </form>
  );
}

type Announcement = {
  id: number;
  title: string;
  body: string;
  createdAt: string;
};
export function Announcements({
  account,
  bus,
}: Pick<Context, "account" | "bus">) {
  const bulletin = useResource<Announcement[]>(
    "/announcements",
    bus,
    "announcements",
  );
  const action = useAction(bulletin.reload);
  return (
    <>
      {(bulletin.error || action.error) && (
        <p className={styles.error} role="alert">
          {action.error || bulletin.error}
        </p>
      )}
      {isManagement(account.role) && (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fields = new FormData(form);
            void action.run(
              "/announcements",
              "POST",
              { title: fields.get("title"), body: fields.get("body") },
              () => form.reset(),
            );
          }}
        >
          <label>
            Announcement title
            <input
              className="form-control"
              name="title"
              required
              minLength={3}
              maxLength={100}
            />
          </label>
          <label>
            Message
            <textarea
              className="form-control"
              name="body"
              required
              minLength={3}
              maxLength={500}
              rows={3}
            />
          </label>
          <div>
            <button className={styles.primary} disabled={action.pending}>
              Publish announcement
            </button>
          </div>
        </form>
      )}
      <ul className={styles.list}>
        {bulletin.data?.length === 0 && (
          <li className={styles.muted}>No announcements yet.</li>
        )}
        {bulletin.data?.map((post) => (
          <li className={styles.item} key={post.id}>
            <h4>{post.title}</h4>
            <p>{post.body}</p>
            <time className={styles.muted} dateTime={post.createdAt}>
              {dateLabel(post.createdAt)}
            </time>
          </li>
        ))}
      </ul>
    </>
  );
}

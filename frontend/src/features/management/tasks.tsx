import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  DragOverlay,
  rectIntersection,
} from "@dnd-kit/core";
import { GripVertical, MessageSquare } from "lucide-react";
import { AvatarPortrait } from "@/components/avatar-portrait";
import { api, isManagement } from "@/lib/api";
import type { Skill } from "@/lib/api";
import {
  columns,
  dateLabel,
  localDate,
  priorities,
  useAction,
  useResource,
} from "./resources";
import type { Context, Task, TaskStatus } from "./resources";
import styles from "./management.module.css";

export function Tasks({
  account,
  employees,
  bus,
  personal,
}: Context & { personal?: boolean }) {
  const board = useResource<Task[]>("/tasks", bus, "tasks");
  const action = useAction(board.reload);
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const manager = isManagement(account.role);
  const [drag, setDrag] = useState<number | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const [query, setQuery] = useState("");
  const [assignee, setAssignee] = useState(personal ? String(account.id) : "");
  const [priority, setPriority] = useState("");
  const [stage, setStage] = useState("");
  const people = new Map(
    employees.map((employee) => [employee.id, employee.displayName]),
  );
  const tasks = (board.data ?? []).filter(
    (task) =>
      (!query ||
        [
          task.title,
          task.description,
          people.get(task.assigneeId ?? 0) ?? "",
        ].some((value) =>
          value.toLowerCase().includes(query.toLowerCase().trim()),
        )) &&
      (!assignee || task.assigneeId === Number(assignee)) &&
      (!priority || task.priority === priority) &&
      (!stage || task.status === stage),
  );
  const complete = tasks.filter((task) => task.status === "done").length;
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get("title")).trim();
    if (title.length < 3)
      return action.setError("Task title needs at least 3 characters.");
    const due = fields.get("dueAt");
    void action.run(
      editing && editing !== "new" ? "/tasks/" + editing.id : "/tasks",
      editing === "new" ? "POST" : "PATCH",
      {
        title,
        description: fields.get("description"),
        priority: fields.get("priority"),
        assigneeId: Number(fields.get("assigneeId")) || null,
        dueAt: due ? new Date(String(due)).toISOString() : null,
        labels: String(fields.get("labels") ?? "")
          .split(",")
          .map((label) => label.trim())
          .filter(Boolean),
      },
      () => setEditing(null),
    );
  }

  return (
    <>
      <div className={styles.split}>
        <div className={styles.progress}>
          <strong>
            {complete} of {tasks.length} completed
          </strong>
          <progress
            value={complete}
            max={tasks.length || 1}
            aria-label="Task progress"
          />
        </div>
        <button
          type="button"
          className={styles.primary}
          onClick={() => {
            setChoice(null);
            setEditing("new");
          }}
        >
          New task
        </button>
      </div>
      {board.error && <p role="alert">{board.error}</p>}
      {action.error && (
        <p className={styles.error} role="alert">
          {action.error}
        </p>
      )}
      {editing && (
        <form
          className={styles.form}
          onSubmit={save}
          key={editing === "new" ? "new" : editing.id}
        >
          <h3>{editing === "new" ? "New task" : "Edit task"}</h3>
          <label>
            Task title
            <input
              className="form-control"
              name="title"
              required
              minLength={3}
              maxLength={110}
              defaultValue={editing === "new" ? "" : editing.title}
            />
          </label>
          <label>
            Description
            <textarea
              className="form-control"
              name="description"
              rows={2}
              maxLength={1200}
              defaultValue={editing === "new" ? "" : editing.description}
            />
          </label>
          <div className={styles.filters}>
            <label>
              Priority
              <select
                className="form-select"
                name="priority"
                defaultValue={editing === "new" ? "normal" : editing.priority}
              >
                {priorities.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label>
              Assignee
              <select
                className="form-select"
                name="assigneeId"
                aria-label="Assignee"
                value={
                  choice ??
                  String(
                    editing === "new"
                      ? personal
                        ? account.id
                        : ""
                      : (editing.assigneeId ?? ""),
                  )
                }
                onChange={(event) => setChoice(event.currentTarget.value)}
              >
                <option value="">Unassigned</option>
                {employees
                  .filter(
                    (person) =>
                      (person.active &&
                        (manager || person.id === account.id)) ||
                      (editing !== "new" && editing.assigneeId === person.id),
                  )
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.displayName}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Deadline
              <input
                className="form-control"
                type="datetime-local"
                name="dueAt"
                defaultValue={editing === "new" ? "" : localDate(editing.dueAt)}
              />
            </label>
          </div>
          <label>
            Labels{" "}
            <input
              className="form-control"
              name="labels"
              maxLength={149}
              placeholder="Design, Release"
              defaultValue={
                editing === "new" ? "" : (editing.labels ?? []).join(", ")
              }
            />
          </label>
          {manager && (
            <Recommendations
              key={editing === "new" ? "new" : editing.id}
              bus={bus}
              choose={(id) => setChoice(String(id))}
            />
          )}
          <div className={styles.actions}>
            <button className={styles.primary} disabled={action.pending}>
              Save task
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className={styles.filters}>
        <label>
          Search tasks
          <input
            className="form-control"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Title, description or assignee"
          />
        </label>
        <label>
          Filter by assignee
          <select
            className="form-select"
            value={assignee}
            onChange={(event) => setAssignee(event.target.value)}
          >
            <option value="">All assignees</option>
            {employees.map((person) => (
              <option key={person.id} value={person.id}>
                {person.displayName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Filter by priority
          <select
            className="form-select"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            <option value="">All priorities</option>
            {priorities.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Filter by status
          <select
            className="form-select"
            value={stage}
            onChange={(event) => setStage(event.target.value)}
          >
            <option value="">All statuses</option>
            {columns.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!board.data && !board.error && <p role="status">Loading tasks…</p>}
      <DndContext
        sensors={sensors}
        collisionDetection={rectIntersection}
        onDragStart={(event) => setDrag(Number(event.active.id))}
        onDragCancel={() => setDrag(null)}
        onDragEnd={({ active, over }) => {
          setDrag(null);
          const task = tasks.find((row) => row.id === Number(active.id));
          const next = columns.find(([id]) => id === over?.id)?.[0];
          if (
            task &&
            next &&
            task.status !== next &&
            !action.pending &&
            (manager ||
              task.creatorId === account.id ||
              task.assigneeId === account.id)
          )
            void action.run("/tasks/" + task.id, "PATCH", { status: next });
        }}
      >
        <div className={styles.kanban}>
          {columns.map(([status, label]) => {
            const group = tasks.filter((task) => task.status === status);
            return (
              <TaskColumn id={status} label={label} key={status}>
                <h3>
                  {label} <span>{group.length}</span>
                </h3>
                {group.length === 0 && <p className={styles.muted}>No tasks</p>}
                {group.map((task) => {
                  const edit = manager || task.creatorId === account.id;
                  return (
                    <TaskCard
                      id={task.id}
                      key={task.id}
                      title={task.title}
                      movable={edit || task.assigneeId === account.id}
                    >
                      <small
                        className={styles.priority}
                        data-priority={task.priority}
                      >
                        {
                          { urgent: "High", normal: "Medium", low: "Low" }[
                            task.priority
                          ]
                        }
                        {task.demoGenerated && " · Simulated"}
                      </small>
                      <h4>{task.title}</h4>
                      {task.description && <p>{task.description}</p>}
                      {Boolean(task.labels?.length) && (
                        <div className={styles.tags}>
                          {task.labels.map((label) => (
                            <span key={label}>{label}</span>
                          ))}
                        </div>
                      )}
                      <div className={styles.assigned}>
                        {employees.some(
                          (person) => person.id === task.assigneeId,
                        ) && (
                          <AvatarPortrait
                            variant={
                              employees.find(
                                (person) => person.id === task.assigneeId,
                              )!.avatar
                            }
                          />
                        )}
                        {task.assigneeId
                          ? (people.get(task.assigneeId) ?? "Former employee")
                          : "Unassigned"}
                        {task.dueAt && (
                          <time dateTime={task.dueAt}>
                            Due {dateLabel(task.dueAt)}
                          </time>
                        )}
                      </div>
                      <TaskComments taskId={task.id} bus={bus} />
                      {(edit || task.assigneeId === account.id) && (
                        <label>
                          <span className="visually-hidden">
                            Status for {task.title}
                          </span>
                          <select
                            className="form-select"
                            aria-label={"Status for " + task.title}
                            value={status}
                            disabled={action.pending}
                            onChange={(event) =>
                              void action.run("/tasks/" + task.id, "PATCH", {
                                status: event.target.value,
                              })
                            }
                          >
                            {columns.map(([key, display]) => (
                              <option key={key} value={key}>
                                {display}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {edit && (
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.button}
                            onClick={() => {
                              setChoice(null);
                              setEditing(task);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={styles.danger}
                            disabled={action.pending}
                            onClick={() => {
                              if (window.confirm("Delete this task?"))
                                void action.run("/tasks/" + task.id, "DELETE");
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                      {task.reviewedAt && (
                        <p className={styles.muted}>
                          Reviewed by{" "}
                          {people.get(task.reviewerId ?? 0) ?? "Management"}
                        </p>
                      )}
                      {manager &&
                        (status === "done" || status === "in_review") &&
                        !task.reviewedAt && (
                          <button
                            type="button"
                            className={styles.button}
                            disabled={action.pending}
                            onClick={() =>
                              void action.run(
                                "/tasks/" + task.id + "/review",
                                "POST",
                              )
                            }
                          >
                            {status === "in_review"
                              ? "Approve and complete"
                              : "Mark reviewed"}
                          </button>
                        )}
                    </TaskCard>
                  );
                })}
              </TaskColumn>
            );
          })}
        </div>
        <DragOverlay>
          {drag != null && (
            <div className={styles.dragPreview}>
              {tasks.find((task) => task.id === drag)?.title}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}

function TaskColumn({
  id,
  label,
  children,
}: {
  id: TaskStatus;
  label: string;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section
      className={styles.column}
      ref={setNodeRef}
      data-column={id}
      data-target={isOver}
      aria-label={label}
    >
      {children}
    </section>
  );
}
function TaskCard({
  id,
  title,
  movable,
  children,
}: {
  id: number;
  title: string;
  movable: boolean;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({ id, disabled: !movable });
  return (
    <article
      className={styles.item}
      ref={setNodeRef}
      data-dragging={isDragging}
    >
      {movable && (
        <button
          ref={setActivatorNodeRef}
          className={styles.dragHandle}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={"Drag " + title}
        >
          <GripVertical size={17} />
        </button>
      )}
      {children}
    </article>
  );
}
function TaskComments({ taskId, bus }: { taskId: number; bus: EventTarget }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        className={styles.button}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <MessageSquare size={14} /> Comments
      </button>
      {open && <CommentThread taskId={taskId} bus={bus} />}
    </div>
  );
}
function CommentThread({ taskId, bus }: { taskId: number; bus: EventTarget }) {
  const resource = useResource<
    { id: number; body: string; author: string; createdAt: string }[]
  >("/tasks/" + taskId + "/comments", bus, "tasks");
  const action = useAction(resource.reload);
  const [draft, setDraft] = useState("");
  return (
    <form
      className={styles.comments}
      onSubmit={(event) => {
        event.preventDefault();
        if (draft.trim())
          void action.run(
            "/tasks/" + taskId + "/comments",
            "POST",
            { body: draft.trim() },
            () => setDraft(""),
          );
      }}
    >
      {(resource.error || action.error) && (
        <p role="alert">{resource.error || action.error}</p>
      )}
      {resource.data?.map((comment) => (
        <div key={comment.id}>
          <strong>{comment.author}</strong>
          <small>{dateLabel(comment.createdAt)}</small>
          <p>{comment.body}</p>
        </div>
      ))}
      <label>
        Task comment
        <textarea
          className="form-control"
          required
          maxLength={1200}
          rows={2}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </label>
      <button
        type="submit"
        className={styles.button}
        disabled={action.pending || !draft.trim()}
      >
        Post comment
      </button>
    </form>
  );
}

type Candidate = {
  id: number;
  name: string;
  skillMatch: boolean;
  openTasks: number;
};
function Recommendations({
  bus,
  choose,
}: {
  bus: EventTarget;
  choose: (id: number) => void;
}) {
  const skills = useResource<Skill[]>("/skills", bus, "skills");
  const [skill, setSkill] = useState("");
  const [result, setResult] = useState<Candidate[]>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function recommend() {
    setPending(true);
    setError("");
    try {
      setResult(
        await api<Candidate[]>(
          "/tasks/recommendations?skillId=" + encodeURIComponent(skill),
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Recommendations could not load.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <fieldset className={styles.form}>
      <legend>Recommend an assignee</legend>
      <div className={styles.actions}>
        <label>
          Relevant skill
          <select
            className="form-select"
            aria-label="Relevant skill"
            value={skill}
            disabled={pending}
            onChange={(event) => {
              setSkill(event.target.value);
              setResult(undefined);
            }}
          >
            <option value="">Choose a skill</option>
            {skills.data?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={styles.button}
          disabled={!skill || pending}
          onClick={() => void recommend()}
        >
          Find candidates
        </button>
      </div>
      {(error || skills.error) && (
        <p className={styles.error} role="alert">
          {error || skills.error}
        </p>
      )}
      {result?.length === 0 && <p>No active employee candidates.</p>}
      {result?.map((person) => (
        <button
          key={person.id}
          type="button"
          className={styles.button}
          onClick={() => choose(person.id)}
        >
          {person.name} · {person.skillMatch ? "Skill match" : "Other skills"} ·{" "}
          {person.openTasks} open
        </button>
      ))}
    </fieldset>
  );
}

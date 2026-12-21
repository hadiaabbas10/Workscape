import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Relation,
  UpdateDateColumn,
} from "typeorm";
import { User, Workspace } from "../database/entities";

export type TaskStatus = "todo" | "in_progress" | "in_review" | "done";
export type TaskPriority = "low" | "normal" | "urgent";
export type FocusStatus = "running" | "paused" | "completed" | "cancelled";

@Entity("work_tasks")
export class WorkTask {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "workspace_id" }) workspaceId!: number;
  @ManyToOne(() => Workspace)
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;
  @Column({ name: "creator_id" }) creatorId!: number;
  @ManyToOne(() => User)
  @JoinColumn({ name: "creator_id" })
  creator!: Relation<User>;
  @Column({ name: "assignee_id", type: "integer", nullable: true })
  assigneeId!: number | null;
  @ManyToOne(() => User)
  @JoinColumn({ name: "assignee_id" })
  assignee!: Relation<User> | null;
  @Column({ length: 110 }) title!: string;
  @Column({ length: 1200, default: "" }) description!: string;
  @Column({ type: "varchar", length: 10 }) priority!: TaskPriority;
  @Column({ type: "varchar", length: 16, default: "todo" }) status!: TaskStatus;
  @Column({ name: "due_at", type: "timestamptz", nullable: true })
  dueAt!: Date | null;
  @Column({ name: "reviewer_id", type: "integer", nullable: true })
  reviewerId!: number | null;
  @ManyToOne(() => User, { onDelete: "SET NULL" })
  @JoinColumn({ name: "reviewer_id" })
  reviewer!: Relation<User> | null;
  @Column({ name: "reviewed_at", type: "timestamptz", nullable: true })
  reviewedAt!: Date | null;
  @Column({ name: "demo_generated", default: false }) demoGenerated!: boolean;
  @Column({ type: "text", array: true, default: () => "'{}'" })
  labels!: string[];
  @Column({ name: "demo_key", type: "varchar", length: 80, nullable: true })
  demoKey!: string | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
@Entity("task_comments")
export class TaskComment {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "task_id" }) taskId!: number;
  @ManyToOne(() => WorkTask, { onDelete: "CASCADE" })
  @JoinColumn({ name: "task_id" })
  task!: Relation<WorkTask>;
  @Column({ name: "author_id" }) authorId!: number;
  @ManyToOne(() => User)
  @JoinColumn({ name: "author_id" })
  author!: Relation<User>;
  @Column({ length: 1200 }) body!: string;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
@Entity("meeting_rooms")
export class MeetingRoom {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "workspace_id" }) workspaceId!: number;
  @ManyToOne(() => Workspace)
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;
  @Column({ name: "map_room", length: 70 }) mapRoom!: string;
  @Column({ length: 80 }) name!: string;
  @Column() capacity!: number;
  @Column({ default: true }) enabled!: boolean;
  @OneToMany(() => Booking, (booking) => booking.room) bookings!: Relation<
    Booking[]
  >;
}
@Entity("bookings")
export class Booking {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "room_id" }) roomId!: number;
  @ManyToOne(() => MeetingRoom, (room) => room.bookings)
  @JoinColumn({ name: "room_id" })
  room!: Relation<MeetingRoom>;
  @Column({ name: "organizer_id" }) organizerId!: number;
  @ManyToOne(() => User)
  @JoinColumn({ name: "organizer_id" })
  organizer!: Relation<User>;
  @Column({ length: 110 }) title!: string;
  @Column({ type: "varchar", length: 600, default: "" }) agenda!: string;
  @Column({ name: "start_at", type: "timestamptz" }) startAt!: Date;
  @Column({ name: "end_at", type: "timestamptz" }) endAt!: Date;
  @Column({ default: false }) private!: boolean;
  @Column({ name: "cancelled_at", type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;
  @Column({ name: "demo_generated", default: false }) demoGenerated!: boolean;
  @OneToMany(() => BookingParticipant, (person) => person.booking)
  participants!: Relation<BookingParticipant[]>;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
@Entity("booking_participants")
export class BookingParticipant {
  @PrimaryColumn({ name: "booking_id", type: "integer" }) bookingId!: number;
  @ManyToOne(() => Booking, (booking) => booking.participants)
  @JoinColumn({ name: "booking_id" })
  booking!: Relation<Booking>;
  @PrimaryColumn({ name: "user_id", type: "integer" }) userId!: number;
  @ManyToOne(() => User) @JoinColumn({ name: "user_id" }) user!: Relation<User>;
}
@Entity("focus_sessions")
export class FocusSession {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "workspace_id" }) workspaceId!: number;
  @ManyToOne(() => Workspace)
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;
  @Column({ name: "user_id" }) userId!: number;
  @ManyToOne(() => User) @JoinColumn({ name: "user_id" }) user!: Relation<User>;
  @Column({ name: "task_id", type: "integer", nullable: true }) taskId!:
    number | null;
  @ManyToOne(() => WorkTask)
  @JoinColumn({ name: "task_id" })
  task!: Relation<WorkTask> | null;
  @Column({ name: "duration_ms" }) durationMs!: number;
  @Column({ name: "remaining_ms" }) remainingMs!: number;
  @Column({ type: "varchar", length: 12 }) status!: FocusStatus;
  @Column({ name: "ends_at", type: "timestamptz", nullable: true })
  endsAt!: Date | null;
  @Column({ name: "finished_at", type: "timestamptz", nullable: true })
  finishedAt!: Date | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
@Entity("announcements")
export class Announcement {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "workspace_id" }) workspaceId!: number;
  @ManyToOne(() => Workspace)
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;
  @Column({ name: "author_id" }) authorId!: number;
  @ManyToOne(() => User)
  @JoinColumn({ name: "author_id" })
  author!: Relation<User>;
  @Column({ length: 100 }) title!: string;
  @Column({ length: 500 }) body!: string;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
export const managementEntities = [
  WorkTask,
  TaskComment,
  MeetingRoom,
  Booking,
  BookingParticipant,
  FocusSession,
  Announcement,
];

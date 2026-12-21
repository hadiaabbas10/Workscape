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
} from "typeorm";
import { Skill, User, Workspace } from "../database/entities";

export type ChannelKind = "workspace" | "room" | "direct";
export type HelpStatus =
  "pending" | "accepted" | "in_progress" | "resolved" | "cancelled";
export type Priority = "low" | "normal" | "urgent";
export type NotificationKind =
  | "help_requested"
  | "help_accepted"
  | "help_resolved"
  | "task_assigned"
  | "meeting_booked"
  | "meeting_changed"
  | "meeting_cancelled"
  | "announcement";

@Entity("conversations")
export class Conversation {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "workspace_id" }) workspaceId!: number;
  @ManyToOne(() => Workspace, { onDelete: "CASCADE" })
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;
  @Column({ type: "varchar", length: 12 }) kind!: ChannelKind;
  @Column({ name: "channel_key", length: 90 }) channelKey!: string;
  @Column({ type: "varchar", length: 70, nullable: true }) room!: string | null;
  @OneToMany(() => ConversationMember, (member) => member.conversation)
  members!: Relation<ConversationMember[]>;
}

@Entity("conversation_members")
export class ConversationMember {
  @PrimaryColumn({ name: "conversation_id", type: "integer" })
  conversationId!: number;
  @ManyToOne(() => Conversation, (conversation) => conversation.members, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "conversation_id" })
  conversation!: Relation<Conversation>;
  @PrimaryColumn({ name: "user_id", type: "integer" }) userId!: number;
  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<User>;
  @Column({ name: "last_read_id", default: 0 }) lastReadId!: number;
}

@Entity("messages")
export class Message {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "conversation_id" }) conversationId!: number;
  @ManyToOne(() => Conversation, { onDelete: "CASCADE" })
  @JoinColumn({ name: "conversation_id" })
  conversation!: Relation<Conversation>;
  @Column({ name: "sender_id" }) senderId!: number;
  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "sender_id" })
  sender!: Relation<User>;
  @Column({ length: 1000 }) body!: string;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}

@Entity("help_requests")
export class HelpRequest {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "workspace_id" }) workspaceId!: number;
  @ManyToOne(() => Workspace, { onDelete: "CASCADE" })
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;
  @Column({ name: "requester_id" }) requesterId!: number;
  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "requester_id" })
  requester!: Relation<User>;
  @Column({ name: "skill_id" }) skillId!: number;
  @ManyToOne(() => Skill, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "skill_id" })
  skill!: Relation<Skill>;
  @Column({ name: "helper_id", type: "integer", nullable: true }) helperId!:
    number | null;
  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "helper_id" })
  helper!: Relation<User> | null;
  @Column({ name: "conversation_id", type: "integer", nullable: true })
  conversationId!: number | null;
  @ManyToOne(() => Conversation, { onDelete: "SET NULL" })
  @JoinColumn({ name: "conversation_id" })
  conversation!: Relation<Conversation> | null;
  @Column({ length: 800 }) description!: string;
  @Column({ type: "varchar", length: 12 }) priority!: Priority;
  @Column({ type: "varchar", length: 16, default: "pending" })
  status!: HelpStatus;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
  @OneToMany(() => HelpCandidate, (candidate) => candidate.request)
  candidates!: Relation<HelpCandidate[]>;
}

@Entity("help_candidates")
export class HelpCandidate {
  @PrimaryColumn({ name: "request_id", type: "integer" }) requestId!: number;
  @ManyToOne(() => HelpRequest, (request) => request.candidates, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "request_id" })
  request!: Relation<HelpRequest>;
  @PrimaryColumn({ name: "user_id", type: "integer" }) userId!: number;
  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<User>;
  @Column() rank!: number;
  @Column({ default: false }) rejected!: boolean;
}

@Entity("help_history")
export class HelpHistory {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "request_id" }) requestId!: number;
  @ManyToOne(() => HelpRequest, { onDelete: "CASCADE" })
  @JoinColumn({ name: "request_id" })
  request!: Relation<HelpRequest>;
  @Column({ name: "actor_id" }) actorId!: number;
  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "actor_id" })
  actor!: Relation<User>;
  @Column({ type: "varchar", length: 16 }) action!: string;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}

@Entity("notifications")
export class Notification {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "workspace_id" }) workspaceId!: number;
  @ManyToOne(() => Workspace, { onDelete: "CASCADE" })
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;
  @Column({ name: "user_id" }) userId!: number;
  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<User>;
  @Column({ name: "request_id", type: "integer", nullable: true }) requestId!:
    number | null;
  @Column({ name: "subject_id", type: "integer", nullable: true }) subjectId!:
    number | null;
  @ManyToOne(() => HelpRequest, { onDelete: "CASCADE" })
  @JoinColumn({ name: "request_id" })
  request!: Relation<HelpRequest>;
  @Column({ type: "varchar", length: 24 }) kind!: NotificationKind;
  @Column({ length: 180 }) message!: string;
  @Column({ name: "read_at", type: "timestamptz", nullable: true })
  readAt!: Date | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
export const collaborationEntities = [
  Conversation,
  ConversationMember,
  Message,
  HelpRequest,
  HelpCandidate,
  HelpHistory,
  Notification,
];

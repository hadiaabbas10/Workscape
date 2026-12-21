import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Relation,
} from "typeorm";

export enum Role {
  Employee = "employee",
  Manager = "manager",
  Administrator = "administrator",
}

export const isManagement = (role: Role) =>
  role === Role.Manager || role === Role.Administrator;

@Entity("users")
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "varchar", length: 20, unique: true })
  username!: string;

  @Column({ type: "varchar", length: 254, unique: true })
  email!: string;

  @Column({ name: "password_hash", type: "varchar", length: 60, select: false })
  passwordHash!: string;

  @Column({ default: false })
  simulated!: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @OneToOne(() => Profile, (profile) => profile.user)
  profile!: Relation<Profile>;

  @OneToMany(() => WorkspaceMembership, (membership) => membership.user)
  memberships!: Relation<WorkspaceMembership[]>;

  @ManyToMany(() => Skill, (skill) => skill.users)
  @JoinTable({
    name: "user_skills",
    joinColumn: {
      name: "user_id",
      foreignKeyConstraintName: "fk_user_skills_user",
    },
    inverseJoinColumn: {
      name: "skill_id",
      foreignKeyConstraintName: "fk_user_skills_skill",
    },
  })
  skills!: Relation<Skill[]>;
}

@Entity("profiles")
export class Profile {
  @PrimaryColumn({ name: "user_id", type: "integer" })
  userId!: number;

  @OneToOne(() => User, (user) => user.profile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<User>;

  @Column({ name: "display_name", type: "varchar", length: 70 })
  displayName!: string;

  @Column({ type: "varchar", length: 280, default: "" })
  bio!: string;

  @Column({ type: "smallint", default: 0 })
  avatar!: number;
}

@Entity("workspaces")
export class Workspace {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "varchar", length: 40, unique: true })
  slug!: string;

  @Column({ type: "varchar", length: 80 })
  name!: string;

  @Column({ default: false })
  demo!: boolean;

  @OneToMany(() => WorkspaceMembership, (membership) => membership.workspace)
  memberships!: Relation<WorkspaceMembership[]>;
}

@Entity("workspace_memberships")
@Index("ix_memberships_workspace", ["workspaceId", "active"])
export class WorkspaceMembership {
  @PrimaryColumn({ name: "workspace_id", type: "integer" })
  workspaceId!: number;

  @PrimaryColumn({ name: "user_id", type: "integer" })
  userId!: number;

  @ManyToOne(() => Workspace, (workspace) => workspace.memberships, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;

  @ManyToOne(() => User, (user) => user.memberships, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: Relation<User>;

  @Column({ type: "varchar", length: 15, default: Role.Employee })
  role!: Role;

  @Column({ default: true })
  active!: boolean;
}

@Entity("skills")
export class Skill {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "varchar", length: 55, unique: true })
  name!: string;

  @ManyToMany(() => User, (user) => user.skills)
  users!: Relation<User[]>;
}

@Entity("auth_sessions")
@Index("ix_auth_sessions_expires_at", ["expiresAt"])
export class AuthSession {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "integer" })
  userId!: number;

  @Column({ name: "workspace_id", type: "integer" })
  workspaceId!: number;

  @ManyToOne(() => WorkspaceMembership, { onDelete: "CASCADE" })
  @JoinColumn([
    { name: "workspace_id", referencedColumnName: "workspaceId" },
    { name: "user_id", referencedColumnName: "userId" },
  ])
  membership!: Relation<WorkspaceMembership>;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;
}

@Entity("workspace_invitations")
@Index("ix_workspace_invitations_workspace", ["workspaceId", "createdAt"])
export class WorkspaceInvitation {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "workspace_id", type: "integer" })
  workspaceId!: number;

  @ManyToOne(() => Workspace, { onDelete: "CASCADE" })
  @JoinColumn({ name: "workspace_id" })
  workspace!: Relation<Workspace>;

  @Column({ name: "created_by", type: "integer" })
  createdBy!: number;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "created_by" })
  creator!: Relation<User>;

  @Column({ name: "token_hash", type: "char", length: 64, unique: true, select: false })
  tokenHash!: string;

  @Column({ name: "max_uses", type: "smallint", default: 1 })
  maxUses!: number;

  @Column({ name: "use_count", type: "smallint", default: 0 })
  useCount!: number;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}

export const identityEntities = [
  User,
  Profile,
  Workspace,
  WorkspaceMembership,
  Skill,
  AuthSession,
  WorkspaceInvitation,
];

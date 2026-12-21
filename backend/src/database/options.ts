import { DataSourceOptions } from "typeorm";
import { identityEntities } from "./entities";
import { Identity1760000000000 } from "./migrations/1760000000000-Identity";
import { Collaboration1760000000001 } from "./migrations/1760000000001-Collaboration";
import { collaborationEntities } from "../collaboration/entities";
import { managementEntities } from "../management/entities";
import { Management1760000000002 } from "./migrations/1760000000002-Management";
import { DemoDisplayName1760000000003 } from "./migrations/1760000000003-DemoDisplayName";
import { ManagementHq1760000000004 } from "./migrations/1760000000004-ManagementHq";
import { CollaborationDesk1760000000005 } from "./migrations/1760000000005-CollaborationDesk";
import { WorkspaceInvitations1760000000006 } from "./migrations/1760000000006-WorkspaceInvitations";
import { MeetingAgenda1760000000007 } from "./migrations/1760000000007-MeetingAgenda";
import { DemoStarterSkills1760000000008 } from "./migrations/1760000000008-DemoStarterSkills";

export function databaseOptions(env: NodeJS.ProcessEnv): DataSourceOptions {
  const missing = ["DB_NAME", "DB_USER", "DB_PASSWORD"].filter(
    (name) => !env[name],
  );
  if (missing.length) {
    throw new Error(
      `Missing database settings: ${missing.join(", ")}. Configure backend/.env.`,
    );
  }
  const port = Number(env.DB_PORT ?? 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("DB_PORT must be a valid TCP port.");
  }
  return {
    type: "postgres",
    host: env.DB_HOST ?? "127.0.0.1",
    port,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    entities: [
      ...identityEntities,
      ...collaborationEntities,
      ...managementEntities,
    ],
    migrations: [
      Identity1760000000000,
      Collaboration1760000000001,
      Management1760000000002,
      DemoDisplayName1760000000003,
      ManagementHq1760000000004,
      CollaborationDesk1760000000005,
      WorkspaceInvitations1760000000006,
      MeetingAgenda1760000000007,
      DemoStarterSkills1760000000008,
    ],
    synchronize: false,
    connectTimeoutMS: 5000,
  };
}

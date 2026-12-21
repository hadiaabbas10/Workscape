import { MigrationInterface, QueryRunner } from "typeorm";

export class WorkspaceInvitations1760000000006 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      CREATE TABLE workspace_invitations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        workspace_id integer NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        created_by integer NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        token_hash char(64) NOT NULL UNIQUE,
        max_uses smallint NOT NULL DEFAULT 1 CHECK (max_uses BETWEEN 1 AND 50),
        use_count smallint NOT NULL DEFAULT 0 CHECK (use_count BETWEEN 0 AND max_uses),
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_workspace_invitations_workspace
        ON workspace_invitations(workspace_id, created_at DESC);
    `);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query("DROP TABLE workspace_invitations");
  }
}

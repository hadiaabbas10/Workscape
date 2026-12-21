import { MigrationInterface, QueryRunner } from "typeorm";

export class ManagementHq1760000000004 implements MigrationInterface {
  async up(query: QueryRunner) {
    await query.query(`
      ALTER TABLE workspace_memberships DROP CONSTRAINT workspace_memberships_role_check;
      ALTER TABLE workspace_memberships ADD CONSTRAINT workspace_memberships_role_check
        CHECK (role IN ('employee', 'manager', 'administrator'));
      UPDATE workspace_memberships m SET role='manager' FROM users u, workspaces w
        WHERE m.user_id=u.id AND m.workspace_id=w.id AND w.demo AND u.simulated
          AND u.username='demo_abdullah' AND m.role='employee';
      UPDATE profiles p SET avatar=5 FROM users u
        WHERE p.user_id=u.id AND u.simulated AND u.username='demo_nauman_zafar';
      ALTER TABLE work_tasks ADD COLUMN reviewer_id integer REFERENCES users(id) ON DELETE SET NULL;
      ALTER TABLE work_tasks ADD COLUMN reviewed_at timestamptz;
    `);
  }

  async down(query: QueryRunner) {
    await query.query(`
      ALTER TABLE work_tasks DROP COLUMN reviewed_at, DROP COLUMN reviewer_id;
      UPDATE workspace_memberships SET role='employee' WHERE role='manager';
      ALTER TABLE workspace_memberships DROP CONSTRAINT workspace_memberships_role_check;
      ALTER TABLE workspace_memberships ADD CONSTRAINT workspace_memberships_role_check
        CHECK (role IN ('employee', 'administrator'));
    `);
  }
}

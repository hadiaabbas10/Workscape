import { MigrationInterface, QueryRunner } from "typeorm";
import people from "../demo-people.json";

const starterSkills = people.find(
  (person) => person.username === "hadia",
)!.skills;

export class DemoStarterSkills1760000000008 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      "INSERT INTO skills (name) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING",
      [starterSkills],
    );
    await queryRunner.query(
      `INSERT INTO user_skills (user_id, skill_id)
       SELECT u.id, s.id FROM users u
       JOIN workspace_memberships m ON m.user_id = u.id
       JOIN workspaces w ON w.id = m.workspace_id AND w.demo AND w.slug = 'demo'
       JOIN skills s ON s.name = ANY($1::text[])
       WHERE u.username = 'demo_hadia' AND u.simulated
         AND NOT EXISTS (
           SELECT 1 FROM workspace_memberships other
           JOIN workspaces ow ON ow.id = other.workspace_id
           WHERE other.user_id = u.id AND NOT ow.demo
         )
       ON CONFLICT DO NOTHING`,
      [starterSkills],
    );
  }

  async down(): Promise<void> {
    // Seeded skills may have been adopted by employees. Keep their selections.
  }
}

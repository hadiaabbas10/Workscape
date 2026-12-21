import { MigrationInterface, QueryRunner } from "typeorm";

export class DemoDisplayName1760000000003 implements MigrationInterface {
  async up(query: QueryRunner) {
    await this.rename(query, "Shahmir", "Shahmeer");
  }

  async down(query: QueryRunner) {
    await this.rename(query, "Shahmeer", "Shahmir");
  }

  private async rename(query: QueryRunner, previous: string, next: string) {
    await query.query(
      "UPDATE profiles AS p SET display_name=$1 FROM users AS u WHERE p.user_id=u.id AND u.simulated AND u.username='demo_shahmir' AND p.display_name=$2",
      [next, previous],
    );
  }
}

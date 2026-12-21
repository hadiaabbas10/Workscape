import { MigrationInterface, QueryRunner } from "typeorm";

export class MeetingAgenda1760000000007 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      "ALTER TABLE bookings ADD COLUMN agenda varchar(600) NOT NULL DEFAULT ''",
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("ALTER TABLE bookings DROP COLUMN agenda");
  }
}

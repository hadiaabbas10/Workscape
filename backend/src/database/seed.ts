import * as bcrypt from "bcrypt";
import { In } from "typeorm";
import database from "./data-source";
import {
  Profile,
  Role,
  Skill,
  User,
  Workspace,
  WorkspaceMembership,
} from "./entities";
import people from "./demo-people.json";
import { validNewPassword } from "../identity/validation";
import { universityDemoEnabled } from "../identity/demo-access";

async function seed() {
  if (!universityDemoEnabled())
    throw new Error(
      "Demo accounts can only be seeded in the university environment.",
    );
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!password || !validNewPassword(password)) {
    throw new Error(
      "Set SEED_DEMO_PASSWORD locally to a password meeting the registration policy.",
    );
  }

  await database.initialize();
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    await database.transaction(async (manager) => {
      const demo = await manager.findOneByOrFail(Workspace, {
        slug: "demo",
        demo: true,
      });
      for (const [avatar, person] of people.entries()) {
        const username = `demo_${person.username}`;
        const email = `${person.username}@demo.workscape.invalid`;
        const existing = await manager.findOne(User, {
          where: [{ email }, { username }],
        });
        if (
          existing &&
          (!existing.simulated ||
            existing.email !== email ||
            existing.username !== username)
        ) {
          throw new Error(
            `Demo identity conflicts with another account: ${username}`,
          );
        }
        const user =
          existing ??
          manager.create(User, { username, email, simulated: true });
        user.passwordHash = passwordHash;
        user.skills = await manager.findBy(Skill, { name: In(person.skills) });
        await manager.save(user);
        await manager.upsert(
          Profile,
          {
            userId: user.id,
            displayName: person.name,
            ...(existing ? {} : { avatar }),
          },
          ["userId"],
        );
        await manager.upsert(
          WorkspaceMembership,
          {
            userId: user.id,
            workspaceId: demo.id,
            role: person.administrator ? Role.Administrator : Role.Employee,
            active: true,
          },
          ["workspaceId", "userId"],
        );
      }
    });
    console.log("Seeded six demo accounts in Workscape Demo.");
  } finally {
    await database.destroy();
  }
}

void seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Demo seed failed.");
  process.exitCode = 1;
});

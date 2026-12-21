import database from "./data-source";
import { Role, User, Workspace, WorkspaceMembership } from "./entities";

async function grantAdmin() {
  const username = process.argv[2]?.trim().toLowerCase();
  if (!username)
    throw new Error("Pass the username of a registered live account.");
  await database.initialize();
  try {
    const user = await database.manager.findOneByOrFail(User, {
      username,
      simulated: false,
    });
    const workspace = await database.manager.findOneByOrFail(Workspace, {
      slug: "main",
      demo: false,
    });
    const result = await database.manager.update(
      WorkspaceMembership,
      {
        userId: user.id,
        workspaceId: workspace.id,
        active: true,
      },
      { role: Role.Administrator },
    );
    if (!result.affected)
      throw new Error(
        "The account does not have an active live workspace membership.",
      );
    console.log(`Granted Administrator to ${username} in ${workspace.name}.`);
  } finally {
    await database.destroy();
  }
}

void grantAdmin().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Grant failed.");
  process.exitCode = 1;
});

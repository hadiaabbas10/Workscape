require("reflect-metadata");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const request = require("supertest");
const { DataSource } = require("typeorm");
const { AppModule } = require("../dist/app.module");
const { configureHttp } = require("../dist/http");

const origin = "http://localhost:3000";
const password = "OfficeDesk7!";
const api = "/api";

test("identity endpoints against a migrated PostgreSQL test database", async (t) => {
  assert.match(
    process.env.DB_NAME ?? "",
    /_test$/,
    "Use a separate database with a name ending in _test.",
  );
  assert.ok(
    process.env.SEED_DEMO_PASSWORD,
    "Seed the separate database before running this test.",
  );
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  configureHttp(app, origin);
  await app.init();
  const http = request(app.getHttpServer());
  const employee = request.agent(app.getHttpServer());
  const admin = request.agent(app.getHttpServer());
  const demo = request.agent(app.getHttpServer());
  const db = app.get(DataSource);
  const suffix = randomBytes(4).toString("hex");
  const signup = (name) => ({
    displayName: "حدیہ عباس",
    username: name + suffix,
    email: name + suffix + "@example.org",
    password,
    confirmPassword: password,
  });
  const person = signup("emp_");
  const lead = signup("lead_");
  let personId;
  let leadId;
  let employeeCookie;

  try {
    await t.test(
      "CORS, Helmet, request IDs and unauthenticated 401",
      async () => {
        await http
          .get(api + "/auth/me")
          .set("Origin", origin)
          .expect(401)
          .expect("Access-Control-Allow-Origin", origin)
          .expect("Access-Control-Allow-Credentials", "true")
          .expect("X-Content-Type-Options", "nosniff")
          .expect("X-Request-Id", /^[0-9a-f-]{36}$/);
        await http
          .options(api + "/auth/login")
          .set("Origin", origin)
          .set("Access-Control-Request-Method", "POST")
          .expect(204);
        await http
          .post(api + "/auth/login")
          .set("Origin", "https://outside.example")
          .expect(403);
      },
    );

    await t.test("rejects bad fields and mass assignment", async () => {
      const invalid = await http
        .post(api + "/auth/register")
        .send({
          ...person,
          email: "invalid",
          username: "2bad",
          displayName: "17",
          password: "short",
          role: "admin",
          extra: "unexpected",
        })
        .expect(400);
      for (const field of [
        "email",
        "username",
        "displayName",
        "password",
        "confirmPassword",
        "role",
        "extra",
      ]) {
        assert.ok(invalid.body.fields[field], field);
      }
      await http
        .post(api + "/auth/register")
        .send({
          ...person,
          password: "Aa1!" + "✨".repeat(23),
          confirmPassword: "Aa1!" + "✨".repeat(23),
        })
        .expect(400);
    });

    await t.test(
      "concurrent registrations enforce uniqueness and persist only bcrypt hashes",
      async () => {
        const attempts = await Promise.all([
          http.post(api + "/auth/register").send(person),
          http.post(api + "/auth/register").send(person),
        ]);
        assert.deepEqual(
          attempts.map((result) => result.status).sort(),
          [201, 409],
        );
        const created = attempts.find((result) => result.status === 201);
        personId = created.body.id;
        assert.deepEqual(Object.keys(created.body).sort(), [
          "displayName",
          "id",
          "username",
        ]);
        const [row] = await db.query(
          "SELECT password_hash FROM users WHERE id = $1",
          [personId],
        );
        assert.match(row.password_hash, /^\$2[ab]\$12\$/);
        assert.notEqual(row.password_hash, password);
        const other = await http
          .post(api + "/auth/register")
          .send(lead)
          .expect(201);
        leadId = other.body.id;
        await db.query(
          "UPDATE workspace_memberships SET role = 'administrator' WHERE user_id = $1",
          [leadId],
        );
      },
    );

    await t.test(
      "login creates a protected, browser-readable session with current database roles",
      async () => {
        await employee
          .post(api + "/auth/login")
          .send({ identifier: person.username, password: "Wrong9!" })
          .expect(401);
        const loggedIn = await employee
          .post(api + "/auth/login")
          .send({ identifier: person.email, password })
          .expect(200);
        employeeCookie = loggedIn.headers["set-cookie"][0].split(";")[0];
        assert.match(loggedIn.headers["set-cookie"][0], /HttpOnly/);
        assert.match(loggedIn.headers["set-cookie"][0], /SameSite=Strict/);
        assert.equal(loggedIn.body.token, undefined);
        const me = await employee.get(api + "/auth/me").expect(200);
        assert.equal(me.body.displayName, person.displayName);
        assert.equal(me.body.role, "employee");
        assert.equal(me.body.passwordHash, undefined);
        await admin
          .post(api + "/auth/login")
          .send({ identifier: lead.username, password })
          .expect(200);
        await employee
          .patch(api + "/users/me")
          .send({ role: "administrator" })
          .expect(400);
        await employee
          .patch(api + "/users/" + leadId + "/role")
          .send({ role: "employee" })
          .expect(403);
        await admin
          .patch(api + "/users/" + leadId + "/status")
          .send({ active: false })
          .expect(403);
        await employee.get(api + "/users/1e2").expect(400);
        await employee.get(api + "/users?skillId=2.5").expect(400);
        await employee.get(api + "/users/2147483647").expect(404);
      },
    );

    await t.test(
      "profile and many-to-many skills persist, and the directory stays workspace scoped",
      async () => {
        await employee
          .patch(api + "/users/me")
          .send({})
          .expect(200);
        await employee
          .patch(api + "/users/me")
          .send({ displayName: "Hadia Test", bio: "  Works on SQL  " })
          .expect(200)
          .expect((response) =>
            assert.equal(response.body.bio, "Works on SQL"),
          );
        const skills = await employee.get(api + "/skills").expect(200);
        const skillIds = skills.body
          .filter((skill) => ["PostgreSQL", "SQL"].includes(skill.name))
          .map((skill) => skill.id);
        await employee
          .put(api + "/users/me/skills")
          .send({ skillIds: [2147483647] })
          .expect(400);
        await employee
          .put(api + "/users/me/skills")
          .send({ skillIds })
          .expect(200);
        const directory = await employee
          .get(api + "/users")
          .query({ q: person.username, skillId: skillIds[0] })
          .expect(200);
        assert.equal(directory.body.length, 1);
        assert.equal(directory.body[0].skills.length, 2);
        assert.equal(directory.body[0].email, undefined);
        await demo
          .post(api + "/auth/login")
          .send({
            identifier: "demo_nauman_zafar",
            password: process.env.SEED_DEMO_PASSWORD,
            workspace: "demo",
          })
          .expect(200);
        const demoMe = await demo.get(api + "/auth/me").expect(200);
        assert.equal(demoMe.body.role, "administrator");
        assert.equal(demoMe.body.workspace.demo, true);
        await demo.get(api + "/users/" + personId).expect(404);
        await demo
          .patch(api + "/users/" + personId + "/status")
          .send({ active: false })
          .expect(404);
        const demoPeople = await demo.get(api + "/users").expect(200);
        assert.deepEqual(
          demoPeople.body.map((user) => user.displayName).sort(),
          ["Abdullah", "Ali Haider", "Fatima", "Hadia Abbas", "Nauman Zafar", "Shahmir"],
        );
      },
    );

    await t.test(
      "role changes take effect immediately and deactivation and logout revoke sessions",
      async () => {
        await admin
          .patch(api + "/users/" + personId + "/role")
          .send({ role: "administrator" })
          .expect(200);
        await employee
          .get(api + "/auth/me")
          .expect(200)
          .expect((response) =>
            assert.equal(response.body.role, "administrator"),
          );
        await admin
          .patch(api + "/users/" + personId + "/status")
          .send({ active: false })
          .expect(200);
        await employee.get(api + "/auth/me").expect(401);
        await employee
          .post(api + "/auth/login")
          .send({ identifier: person.username, password })
          .expect(401);
        await admin
          .patch(api + "/users/" + personId + "/status")
          .send({ active: true })
          .expect(200);
        await http
          .get(api + "/auth/me")
          .set("Cookie", employeeCookie)
          .expect(401);
        const reconnected = await employee
          .post(api + "/auth/login")
          .send({ identifier: person.username, password })
          .expect(200);
        const newCookie = reconnected.headers["set-cookie"][0].split(";")[0];
        await employee.post(api + "/auth/logout").expect(204);
        await http
          .get(api + "/auth/me")
          .set("Cookie", newCookie)
          .expect(401);
        await demo.post(api + "/auth/logout").expect(204);
      },
    );
  } finally {
    await db.query("DELETE FROM users WHERE username IN ($1, $2)", [
      person.username,
      lead.username,
    ]);
    await app.close();
  }
});

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { plainToInstance } = require("class-transformer");
const { validate } = require("class-validator");
const {
  DirectoryQuery,
  RegisterDto,
  UpdateProfileDto,
} = require("../dist/identity/dto");
const {
  PositiveIdPipe,
  validNewPassword,
} = require("../dist/identity/validation");

require("reflect-metadata");

test("normalizes account identity fields while preserving the password exactly", async () => {
  const dto = plainToInstance(RegisterDto, {
    username: "  Hadia_TEST  ",
    email: " Hadia@Example.org ",
    displayName: " حدیہ عباس ",
    password: "TeamDesk9!✨",
    confirmPassword: "TeamDesk9!✨",
  });
  assert.equal(dto.username, "hadia_test");
  assert.equal(dto.email, "hadia@example.org");
  assert.equal(dto.displayName, "حدیہ عباس");
  assert.equal(dto.password, "TeamDesk9!✨");
  assert.deepEqual(await validate(dto), []);
});

test("rejects missing complexity, trailing whitespace, NUL and Unicode beyond bcrypt’s byte limit", () => {
  assert.equal(validNewPassword("Password1!"), true);
  assert.equal(validNewPassword("password1!"), false);
  assert.equal(validNewPassword("Password1!\n"), false);
  assert.equal(validNewPassword("Password1!\0"), false);
  assert.equal(validNewPassword("Aa1!" + "✨".repeat(23)), false);
});

test("explicit query and ID conversion reject non-integer and out-of-range values", async () => {
  const pipe = new PositiveIdPipe();
  assert.equal(pipe.transform("37"), 37);
  for (const value of ["0", "2.5", "1e2", "-1", "2147483648", "abc"]) {
    assert.throws(() => pipe.transform(value), /positive integer/);
    const dto = plainToInstance(DirectoryQuery, { skillId: value });
    assert.equal((await validate(dto))[0]?.property, "skillId");
  }
  assert.deepEqual(
    await validate(plainToInstance(DirectoryQuery, { skillId: "12" })),
    [],
  );
});

test("the profile DTO accepts empty patches and rejects null values", async () => {
  assert.deepEqual(await validate(plainToInstance(UpdateProfileDto, {})), []);
  assert.equal(
    (
      await validate(plainToInstance(UpdateProfileDto, { displayName: null }))
    )[0]?.property,
    "displayName",
  );
});

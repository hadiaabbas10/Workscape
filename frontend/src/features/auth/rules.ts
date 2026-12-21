export type Mode = "login" | "register";
export type Field =
  | "displayName"
  | "username"
  | "email"
  | "identifier"
  | "password"
  | "confirmPassword"
  | "workspace";
export type Values = Record<Field, string>;

export const initialValues: Values = {
  displayName: "",
  username: "",
  email: "",
  identifier: "",
  password: "",
  confirmPassword: "",
  workspace: "main",
};

export const fieldsByMode: Record<Mode, Field[]> = {
  login: ["identifier", "password", "workspace"],
  register: ["displayName", "username", "email", "password", "confirmPassword"],
};

const USERNAME = /^[A-Za-z][A-Za-z0-9_]{2,19}$/;
const PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])\S{8,64}$/;
const DISPLAY_NAME = /^(?=.*\p{L})[\p{L}\p{M}\p{N} .'\u2019-]+$/u;
const LOGIN_IDENTIFIER = /^[^\s]{3,254}$/;
const EMAIL = /^[^\s@]+@[^\s@]+$/;

export function validateField(
  field: Field,
  values: Values,
  mode: Mode,
): string {
  const value = values[field];
  switch (field) {
    case "displayName": {
      const trimmed = value.trim();
      if (
        trimmed.length < 2 ||
        trimmed.length > 70 ||
        !DISPLAY_NAME.test(trimmed)
      ) {
        return "Enter a name of 2–70 characters using letters and ordinary name punctuation.";
      }
      break;
    }
    case "username":
      if (!USERNAME.test(value.trim()))
        return "Use 3–20 letters, digits or underscores. Start with a letter.";
      break;
    case "email":
      if (value.trim().length > 254 || !EMAIL.test(value.trim()))
        return "Enter a valid email address.";
      break;
    case "identifier":
      if (!LOGIN_IDENTIFIER.test(value.trim()))
        return "Enter your username or email address.";
      break;
    case "password":
      if (!value) return "Enter your password.";
      if (
        value.length > 64 ||
        new TextEncoder().encode(value).length > 72 ||
        value.includes("\0")
      ) {
        return "Use at most 64 characters and 72 UTF-8 bytes.";
      }
      if (mode === "register" && PASSWORD.exec(value)?.[0] !== value) {
        return "Use at least 8 characters, including uppercase, lowercase, a digit and a symbol, with no spaces.";
      }
      break;
    case "confirmPassword":
      if (!value || value !== values.password)
        return "Enter the same password again.";
      break;
    case "workspace":
      if (value !== "main" && value !== "demo") return "Choose a workspace.";
  }
  return "";
}

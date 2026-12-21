"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, InputHTMLAttributes } from "react";
import { api, ApiError } from "@/lib/api";
import { fieldsByMode, initialValues, validateField } from "./rules";
import type { Field, Mode } from "./rules";
import styles from "./auth.module.css";

type TextField = Exclude<Field, "workspace">;

const inputs: Record<
  TextField,
  InputHTMLAttributes<HTMLInputElement> & { label: string }
> = {
  displayName: {
    label: "Display name",
    autoComplete: "name",
    minLength: 2,
    maxLength: 70,
    placeholder: "e.g. Ayesha Khan",
  },
  username: {
    label: "Username",
    autoComplete: "username",
    minLength: 3,
    maxLength: 20,
    pattern: "[A-Za-z][A-Za-z0-9_]{2,19}",
    placeholder: "ayesha_khan",
  },
  email: {
    label: "Email address",
    type: "email",
    autoComplete: "email",
    maxLength: 254,
    placeholder: "you@example.com",
  },
  identifier: {
    label: "Username or email",
    autoComplete: "username",
    minLength: 3,
    maxLength: 254,
    placeholder: "Enter your username or email",
  },
  password: {
    label: "Password",
    maxLength: 64,
    placeholder: "Enter your password",
  },
  confirmPassword: {
    label: "Confirm password",
    autoComplete: "new-password",
    maxLength: 64,
    placeholder: "Enter your password again",
  },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const registering = mode === "register";
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [invitationWorkspace, setInvitationWorkspace] = useState("");
  const [invitationError, setInvitationError] = useState("");
  const pending = useRef(false);
  const invitationToken = useRef("");
  const edited = useRef(new Set<Field>());
  const activeFields = fieldsByMode[mode];

  useEffect(() => {
    if (!registering) return;
    const address = new URL(window.location.href);
    const token = address.searchParams.get("invite");
    if (!token) return;
    invitationToken.current = token;
    address.searchParams.delete("invite");
    window.history.replaceState(null, "", address.pathname);
    let active = true;
    void api<{ workspace: string }>("/invitations/preview", {
      method: "POST",
      body: JSON.stringify({ token }),
    }).then(result => {
      if (active) setInvitationWorkspace(result.workspace);
    }).catch(failure => {
      if (active) setInvitationError(failure instanceof ApiError ? failure.message : "This invitation could not be verified.");
    });
    return () => { active = false; };
  }, [registering]);

  function update(field: Field, value: string) {
    edited.current.add(field);
    setValues((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({
      ...previous,
      [field]: [],
      ...(field === "password" ? { confirmPassword: [] } : {}),
    }));
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const normalized = {
      ...values,
      displayName: values.displayName.trim(),
      username: values.username.trim(),
      email: values.email.trim(),
      identifier: values.identifier.trim(),
    };
    setValues(normalized);
    setTouched(Object.fromEntries(activeFields.map((field) => [field, true])));
    setFieldErrors({});
    setError("");
    setNotice("");

    if (registering && invitationToken.current && !invitationWorkspace) {
      setError(invitationError || "Verify the workspace invitation before creating your account.");
      return;
    }

    for (const field of activeFields) {
      const element = form.elements.namedItem(field);
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement
      ) {
        element.value = normalized[field];
        element.setCustomValidity(validateField(field, normalized, mode));
      }
    }
    if (!form.checkValidity()) {
      const messages: Record<string, string[]> = {};
      let firstInvalid: HTMLInputElement | HTMLSelectElement | undefined;
      for (const field of activeFields) {
        const element = form.elements.namedItem(field);
        if (
          (element instanceof HTMLInputElement ||
            element instanceof HTMLSelectElement) &&
          !element.validity.valid
        ) {
          messages[field] = [element.validationMessage];
          firstInvalid ??= element;
        }
      }
      setFieldErrors(messages);
      firstInvalid?.focus();
      return;
    }

    pending.current = true;
    setBusy(true);
    try {
      if (registering) {
        const { displayName, username, email, password, confirmPassword } =
          normalized;
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({
            displayName,
            username,
            email,
            password,
            confirmPassword,
            ...(invitationToken.current
              ? { invitationToken: invitationToken.current }
              : {}),
          }),
        });
        try {
          await api("/auth/login", {
            method: "POST",
            body: JSON.stringify({ identifier: username, password }),
          });
        } catch {
          setNotice("Your account was created. Sign in to continue.");
          return;
        }
      } else {
        const { identifier, password, workspace } = normalized;
        await api("/auth/login", {
          method: "POST",
          body: JSON.stringify({ identifier, password, workspace }),
        });
      }
      router.replace("/account");
    } catch (failure) {
      if (failure instanceof ApiError) {
        setError(failure.message);
        setFieldErrors(failure.fields);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function renderField(name: TextField) {
    const { label, ...input } = inputs[name];
    const isPassword = name === "password" || name === "confirmPassword";
    const fieldError =
      fieldErrors[name]?.[0] ||
      (touched[name] ? validateField(name, values, mode) : "");
    const showHint = registering && name === "password";
    const description = fieldError
      ? `${name}-error`
      : showHint
        ? "password-hint"
        : undefined;
    return (
      <div className={styles.field}>
        <label className="form-label" htmlFor={name}>
          {label}
        </label>
        <div className={styles.inputWrap}>
          <input
            {...input}
            id={name}
            name={name}
            required
            className={`form-control ${styles.input} ${name === "password" ? styles.hasAction : ""}`}
            minLength={isPassword && registering ? 8 : input.minLength}
            type={
              isPassword
                ? visible
                  ? "text"
                  : "password"
                : (input.type ?? "text")
            }
            autoComplete={
              name === "password"
                ? registering
                  ? "new-password"
                  : "current-password"
                : input.autoComplete
            }
            spellCheck={false}
            autoCapitalize={name === "displayName" ? "words" : "none"}
            value={values[name]}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={description}
            onChange={(event) => {
              event.currentTarget.setCustomValidity("");
              update(name, event.currentTarget.value);
            }}
            onBlur={() => {
              if (edited.current.has(name)) {
                setTouched((previous) => ({ ...previous, [name]: true }));
              }
            }}
          />
          {name === "password" && (
            <button
              type="button"
              className={styles.inputAction}
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "Hide passwords" : "Show passwords"}
            >
              {visible ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
        {fieldError && (
          <span className={styles.fieldError} id={`${name}-error`}>
            {fieldError}
          </span>
        )}
        {showHint && !fieldError && (
          <span className={styles.hint} id="password-hint">
            8+ characters with a capital, lowercase, number and symbol.
          </span>
        )}
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {registering ? (
        <>
          {(invitationWorkspace || invitationError) && (
            <p className={styles.notice} role={invitationError ? "alert" : "status"}>
              {invitationError || (invitationWorkspace ? `Employee invitation · ${invitationWorkspace}` : "Verifying workspace invitation…")}
            </p>
          )}
          <div className={styles.fieldsTwo}>
            {renderField("displayName")}
            {renderField("username")}
          </div>
          {renderField("email")}
          {renderField("password")}
          {renderField("confirmPassword")}
        </>
      ) : (
        <>
          {renderField("identifier")}
          {renderField("password")}
          <div className={styles.field}>
            <label className="form-label" htmlFor="workspace">
              Workspace
            </label>
            <select
              id="workspace"
              name="workspace"
              required
              className={`form-select ${styles.input}`}
              value={values.workspace}
              onChange={(event) =>
                update("workspace", event.currentTarget.value)
              }
            >
              <option value="main">Workscape Office</option>
              <option value="demo">Workscape Demo</option>
            </select>
          </div>
        </>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
      <button
        className={styles.submit}
        type="submit"
        disabled={busy || Boolean(notice)}
      >
        {busy
          ? "Please wait…"
          : registering
            ? "Create my account"
            : "Enter workspace"}
        {!busy && <ArrowRight size={18} aria-hidden="true" />}
      </button>
    </form>
  );
}

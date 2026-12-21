"use client";

import { LogOut, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError, roleLabel } from "@/lib/api";
import type { Account, Employee, Role, Skill } from "@/lib/api";
import { initialValues, validateField } from "@/features/auth/rules";
import { Wordmark } from "@/components/wordmark";
import { AvatarPortrait, avatarOptions } from "@/components/avatar-portrait";
import styles from "./account.module.css";

function errorText(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "Something went wrong. Try again.";
}

export function AccountPage() {
  const router = useRouter();
  const [account, setAccount] = useState<Account>();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loadError, setLoadError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      api<Account>("/auth/me", options),
      api<Skill[]>("/skills", options),
    ])
      .then(([user, available]) => {
        setAccount(user);
        setSkills(available);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401)
          router.replace("/login");
        else setLoadError(errorText(error));
      });
    return () => controller.abort();
  }, [router]);

  async function logout() {
    setLeaving(true);
    setLogoutError("");
    try {
      await api("/auth/logout", { method: "POST" });
      router.replace("/login");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401)
        router.replace("/login");
      else setLogoutError(errorText(error));
    } finally {
      setLeaving(false);
    }
  }

  if (!account) {
    return (
      <main className={styles.content}>
        {loadError ? (
          <p role="alert">{loadError}</p>
        ) : (
          <p role="status">Loading your account…</p>
        )}
      </main>
    );
  }
  return (
    <>
      <header className={styles.header}>
        <Wordmark />
        <div className={styles.headerActions}>
          {account.role === "administrator" && (
            <Link className={styles.secondaryAction} href="/admin">
              Administrator portal
            </Link>
          )}
          <Link className={styles.action} href="/workspace">
            Open office
          </Link>
          <button
            className={styles.secondaryAction}
            onClick={logout}
            disabled={leaving}
          >
            <LogOut size={15} aria-hidden="true" />{" "}
            {leaving ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </header>
      <main className={styles.content}>
        <p className={styles.workspace}>
          {account.workspace.name} · {roleLabel(account)}
        </p>
        <h1 className={styles.title}>
          Workspace<span aria-hidden="true">.</span>
        </h1>
        {logoutError && <p role="alert">{logoutError}</p>}
        {account.workspace.demo && (
          <p className={styles.demo}>
            Demo workspace. Seeded employees are simulated.
          </p>
        )}
        <div className={styles.columns}>
          <Directory account={account} skills={skills} />
          <ProfileEditor
            account={account}
            skills={skills}
            onUpdated={setAccount}
          />
        </div>
      </main>
    </>
  );
}

function ProfileEditor({
  account,
  skills,
  onUpdated,
}: {
  account: Account;
  skills: Skill[];
  onUpdated: (account: Account) => void;
}) {
  const [displayName, setDisplayName] = useState(account.displayName);
  const [bio, setBio] = useState(account.bio);
  const [avatar, setAvatar] = useState(account.avatar);
  const [selected, setSelected] = useState(() =>
    account.skills.map((skill) => skill.id),
  );
  const [busy, setBusy] = useState<"profile" | "skills" | "">("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(
    event: FormEvent<HTMLFormElement>,
    section: "profile" | "skills",
  ) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    if (section === "profile") {
      const issue = validateField(
        "displayName",
        { ...initialValues, displayName },
        "register",
      );
      if (issue) {
        setError(issue);
        return;
      }
    }
    setBusy(section);
    try {
      const updated =
        section === "profile"
          ? await api<Account>("/users/me", {
              method: "PATCH",
              body: JSON.stringify({
                displayName: displayName.trim(),
                bio: bio.trim(),
                avatar,
              }),
            })
          : await api<Account>("/users/me/skills", {
              method: "PUT",
              body: JSON.stringify({ skillIds: selected }),
            });
      if (section === "profile") {
        setDisplayName(updated.displayName);
        setBio(updated.bio);
        setAvatar(updated.avatar);
      }
      onUpdated(updated);
      setNotice(section === "profile" ? "Profile saved." : "Skills saved.");
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy("");
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="profile-title">
      <h2 id="profile-title">Your profile</h2>
      <p className={styles.secondary}>
        @{account.username} · {account.email}
      </p>
      <form
        onSubmit={(event) => submit(event, "profile")}
        className={styles.form}
      >
        <label className="form-label" htmlFor="profile-name">
          Display name
        </label>
        <input
          id="profile-name"
          className="form-control"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          required
          minLength={2}
          maxLength={70}
        />
        <label className="form-label" htmlFor="profile-bio">
          Bio
        </label>
        <textarea
          id="profile-bio"
          className="form-control"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={280}
          rows={3}
        />
        <fieldset className={styles.appearances}>
          <legend>Avatar appearance</legend>
          {avatarOptions.map((appearance, index) => (
            <button
              type="button"
              key={appearance}
              aria-label={appearance}
              title={appearance}
              aria-pressed={avatar === index}
              onClick={() => setAvatar(index)}
            >
              <AvatarPortrait variant={index} />
            </button>
          ))}
          <p className={styles.secondary}>{avatarOptions[avatar]}</p>
        </fieldset>
        <button className={styles.action} disabled={Boolean(busy)}>
          {busy === "profile" ? "Saving…" : "Save profile"}
        </button>
      </form>
      <form
        onSubmit={(event) => submit(event, "skills")}
        className={styles.form}
      >
        <fieldset className={styles.skills}>
          <legend>Skills</legend>
          {skills.map((skill) => (
            <label className="form-check" key={skill.id}>
              <input
                className="form-check-input"
                type="checkbox"
                checked={selected.includes(skill.id)}
                onChange={(event) =>
                  setSelected(
                    event.target.checked
                      ? [...selected, skill.id]
                      : selected.filter((id) => id !== skill.id),
                  )
                }
              />
              {skill.name}
            </label>
          ))}
        </fieldset>
        <button className={styles.action} disabled={Boolean(busy)}>
          {busy === "skills" ? "Saving…" : "Save skills"}
        </button>
      </form>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className={styles.feedback} role="status">
          {notice}
        </p>
      )}
    </section>
  );
}

function Directory({ account, skills }: { account: Account; skills: Skill[] }) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState("");
  const [skill, setSkill] = useState("");
  const [filters, setFilters] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<number>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<Employee[]>(`/users${filters ? `?${filters}` : ""}`, {
      signal: controller.signal,
    })
      .then((results) => {
        setEmployees(results);
        setError("");
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters]);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new URLSearchParams();
    if (search.trim()) query.set("q", search.trim());
    if (skill) query.set("skillId", skill);
    const next = query.toString();
    if (next === filters) return;
    setLoading(true);
    setFilters(next);
  }

  async function update(
    employee: Employee,
    change: { role: Role } | { active: boolean },
  ) {
    setBusy(employee.id);
    setError("");
    const action = "role" in change ? "role" : "status";
    try {
      const updated = await api<Employee>(`/users/${employee.id}/${action}`, {
        method: "PATCH",
        body: JSON.stringify(change),
      });
      setEmployees((previous) =>
        previous.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="directory-title">
      <h2 id="directory-title">People</h2>
      <form className={styles.search} onSubmit={apply}>
        <label className="visually-hidden" htmlFor="people-search">
          Find a coworker
        </label>
        <input
          className="form-control"
          id="people-search"
          type="search"
          placeholder="Find a coworker"
          maxLength={70}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <label className="visually-hidden" htmlFor="people-skill">
          Filter by skill
        </label>
        <select
          className="form-select"
          id="people-skill"
          value={skill}
          onChange={(event) => setSkill(event.target.value)}
        >
          <option value="">All skills</option>
          {skills.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <button className={styles.action} aria-label="Search directory">
          <Search size={18} aria-hidden="true" />
        </button>
      </form>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Loading people…</p>
      ) : (
        employees.length === 0 && !error && <p>No matching coworkers.</p>
      )}
      {!loading && (
        <ul className={styles.people}>
          {employees.map((employee) => (
            <li className={styles.person} key={employee.id}>
              <div className={styles.personIdentity}>
                <span aria-hidden="true" className={styles.initials}>
                  {employee.displayName
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((name) => Array.from(name)[0])
                    .join("")}
                </span>
                <div className={styles.personDetails}>
                  <strong>{employee.displayName}</strong>
                  <p className={styles.secondary}>
                    @{employee.username} ·{" "}
                    {employee.active ? (
                      roleLabel(employee)
                    ) : (
                      <span className={styles.inactive}>Inactive</span>
                    )}
                  </p>
                  {employee.bio && (
                    <p className={styles.secondary}>{employee.bio}</p>
                  )}
                  {employee.skills.length > 0 && (
                    <small>
                      {employee.skills.map((item) => item.name).join(" · ")}
                    </small>
                  )}
                </div>
              </div>
              {account.role === "administrator" &&
                account.id !== employee.id && (
                  <div className={styles.controls}>
                    <select
                      className="form-select form-select-sm"
                      aria-label={`Role for ${employee.displayName}`}
                      disabled={busy !== undefined}
                      value={employee.role}
                      onChange={(event) =>
                        void update(employee, {
                          role: event.target.value as Role,
                        })
                      }
                    >
                      <option value="employee">Employee</option>
                      <option value="manager">Manager</option>
                      <option value="administrator">Administrator</option>
                    </select>
                    <button
                      type="button"
                      className={styles.secondaryAction}
                      disabled={busy !== undefined}
                      onClick={() =>
                        void update(employee, { active: !employee.active })
                      }
                    >
                      {employee.active ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly fields: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError("Could not reach Workscape. Try again in a moment.", 0);
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const fallback =
      response.status === 429
        ? "Too many attempts. Wait a minute and try again."
        : "The request could not be completed.";
    throw new ApiError(
      typeof body?.message === "string" && response.status !== 429
        ? body.message
        : fallback,
      response.status,
      body?.fields ?? {},
    );
  }
  return body as T;
}

export type Skill = { id: number; name: string };
export type Role = "employee" | "manager" | "administrator";
export const isManagement = (role: Role) =>
  role === "manager" || role === "administrator";
export function roleLabel(
  employee: Pick<Employee, "role" | "username" | "simulated">,
) {
  if (employee.role === "administrator")
    return employee.simulated && employee.username === "demo_nauman_zafar"
      ? "Head of Workscape · Administrator and Manager"
      : "Administrator";
  return employee.role === "manager" ? "Manager" : "Employee";
}

export interface Employee {
  avatar: number;
  id: number;
  username: string;
  displayName: string;
  bio: string;
  simulated: boolean;
  active: boolean;
  role: Role;
  skills: Skill[];
}

export interface Account extends Employee {
  email: string;
  workspace: { id: number; slug: string; name: string; demo: boolean };
}

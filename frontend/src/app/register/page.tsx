import type { Metadata } from "next";
import { AuthPage } from "@/features/auth/auth-page";

export const metadata: Metadata = {
  title: "Create an account",
  referrer: "no-referrer",
};

export default function RegisterPage() {
  return <AuthPage mode="register" />;
}

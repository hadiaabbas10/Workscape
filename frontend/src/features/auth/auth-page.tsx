import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Wordmark } from "@/components/wordmark";
import { AuthForm } from "./auth-form";
import type { Mode } from "./rules";
import styles from "./auth.module.css";

export function AuthPage({ mode }: { mode: Mode }) {
  const registering = mode === "register";
  return (
    <div className={styles.frame}>
      <header className={styles.top}>
        <Link
          className={styles.brand}
          href="/login"
          aria-label="Workscape sign in"
        >
          <Wordmark />
        </Link>
        <Link
          className={styles.switchLink}
          href={registering ? "/login" : "/register"}
        >
          {registering ? "Sign in" : "Create account"}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </header>
      <main className={styles.split}>
        <div className={styles.hero} aria-hidden="true">
          <div className={styles.scene}>
            <Image
              src="/night-office.webp"
              alt=""
              fill
              preload
              sizes="(max-width: 760px) 100vw, 55vw"
              className={styles.heroImage}
            />
            <span className={styles.monitor} />
            <span className={styles.windows} />
            <span className={styles.cityGlow} />
          </div>
        </div>
        <section className={styles.formPosition} aria-labelledby="auth-title">
          <div className={styles.formInner}>
            <h1 id="auth-title" className={styles.title}>
              {registering ? "Create your account" : "Clock in"}
              <span aria-hidden="true">.</span>
            </h1>
            <AuthForm key={mode} mode={mode} />
          </div>
        </section>
      </main>
    </div>
  );
}

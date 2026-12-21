import { Wordmark } from "@/components/wordmark";
import styles from "@/features/auth/auth.module.css";

export default function Loading() {
  return (
    <main className={styles.routeLoader}>
      <Wordmark />
      <p role="status">Opening Workscape…</p>
    </main>
  );
}

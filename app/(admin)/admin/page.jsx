import { workflowRole } from "../../../core/auth/permissions.js";
import { notFound } from "next/navigation";
import { getCurrentUser } from "../../../core/auth/session.js";
import { ModerationPanel } from "../../../admin/moderation-panel.jsx";

import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (workflowRole(user) !== "admin") notFound();
  return (
    <main className={styles.container}>
      <ModerationPanel />
    </main>
  );
}

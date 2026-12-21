import type { Metadata } from "next";
import { WorkspaceScreen } from "@/features/workspace/workspace-screen";

export const metadata: Metadata = { title: "Office" };

export default function WorkspacePage() {
  return <WorkspaceScreen />;
}

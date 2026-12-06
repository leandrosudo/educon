import type { ReactNode } from "react";
import Shell from "@/app/components/Shell";
import { requireProfile } from "@/services/auth";

export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { profile } = await requireProfile();
  return <Shell profile={profile}>{children}</Shell>;
}

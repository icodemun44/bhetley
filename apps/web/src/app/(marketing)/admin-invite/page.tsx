import type { Metadata } from "next";
import { AdminInviteAcceptPage } from "@/features/admin-invite/AdminInviteAcceptPage";

export const metadata: Metadata = {
  title: "Admin invite",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : null;
  return <AdminInviteAcceptPage token={token} />;
}

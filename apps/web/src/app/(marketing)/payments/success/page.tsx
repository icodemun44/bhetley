import type { Metadata } from "next";
import { TransactionReturnPage } from "@/features/payments/TransactionReturnPage";

export const metadata: Metadata = {
  title: "Payment successful",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const data = typeof params.data === "string" ? params.data : null;
  return <TransactionReturnPage variant="payments" outcome="success" data={data} />;
}

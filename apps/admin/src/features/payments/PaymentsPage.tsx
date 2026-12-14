import { useState, type FormEvent } from "react";
import { PaymentStatus } from "@nepchat/types";
import type { AdminPaymentAttempt } from "@nepchat/client";
import {
  Badge,
  type BadgeVariant,
  Button,
  Form,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@nepchat/design-system";
import { useApiClient, useInfiniteCursorPage } from "@nepchat/hooks";

function badgeVariantForStatus(status: string): BadgeVariant {
  if (status === PaymentStatus.Success) return "success";
  if (status === PaymentStatus.Failed || status === PaymentStatus.Expired) return "danger";
  return "warning";
}

export function PaymentsPage() {
  const apiClient = useApiClient();
  const [userIdInput, setUserIdInput] = useState("");
  const [transactionUuidInput, setTransactionUuidInput] = useState("");
  const [query, setQuery] = useState<{ userId?: string; transactionUuid?: string }>({});

  const hasQuery = Boolean(query.userId || query.transactionUuid);

  const { items, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteCursorPage<AdminPaymentAttempt>({
      queryKey: ["admin-payments", query],
      fetchPage: (cursor) => apiClient.admin.listPayments(query, cursor),
      enabled: hasQuery,
    });

  function handleSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setQuery({
      ...(userIdInput.trim() ? { userId: userIdInput.trim() } : {}),
      ...(transactionUuidInput.trim() ? { transactionUuid: transactionUuidInput.trim() } : {}),
    });
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Payments
        </h1>
        <p className="text-muted-foreground">
          Look up a payment attempt by user id or eSewa transaction UUID.
        </p>
      </div>

      <Form onSubmit={handleSearch} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="User ID"
          value={userIdInput}
          onChange={(event) => setUserIdInput(event.target.value)}
        />
        <Input
          label="Transaction UUID"
          value={transactionUuidInput}
          onChange={(event) => setTransactionUuidInput(event.target.value)}
        />
        <Button type="submit" isLoading={hasQuery && isLoading} className="sm:col-span-2 sm:w-fit">
          Search
        </Button>
      </Form>

      {hasQuery && isLoading && <p>Loading payments...</p>}
      {hasQuery && isError && (
        <p role="alert" className="text-destructive">
          Could not load payments.
        </p>
      )}

      {(!hasQuery || (!isLoading && !isError)) && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Transaction</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Initiated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  {query.userId || query.transactionUuid
                    ? "No payment attempts match this search."
                    : "Search by user id or transaction UUID to see payment attempts."}
                </TableCell>
              </TableRow>
            )}
            {items.map((attempt) => (
              <TableRow key={attempt.id}>
                <TableCell className="font-mono text-xs">{attempt.transactionUuid}</TableCell>
                <TableCell>{attempt.plan}</TableCell>
                <TableCell>NPR {attempt.amountNpr}</TableCell>
                <TableCell>
                  <Badge variant={badgeVariantForStatus(attempt.status)}>{attempt.status}</Badge>
                </TableCell>
                <TableCell>{new Date(attempt.initiatedAt).toLocaleString()}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {hasNextPage && (
        <Button
          variant="secondary"
          onClick={fetchNextPage}
          isLoading={isFetchingNextPage}
          className="self-start"
        >
          Load more
        </Button>
      )}
    </section>
  );
}

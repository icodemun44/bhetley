import type { AdminAuditLogEntry } from "@nepchat/client";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@nepchat/design-system";
import { useApiClient, useInfiniteCursorPage } from "@nepchat/hooks";

function describeAction(action: string): string {
  return action
    .toLowerCase()
    .split("_")
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join(" ");
}

export function AuditLogPage() {
  const apiClient = useApiClient();

  const { items, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteCursorPage<AdminAuditLogEntry>({
      queryKey: ["admin-audit-log"],
      fetchPage: (cursor) => apiClient.admin.listAuditLog(cursor),
    });

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Audit log
        </h1>
        <p className="text-muted-foreground">
          Every destructive admin action is recorded here and cannot be edited or deleted.
        </p>
      </div>

      {isLoading && <p>Loading the audit log...</p>}
      {isError && (
        <p role="alert" className="text-destructive">
          Could not load the audit log.
        </p>
      )}

      {!isLoading && !isError && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Action</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>When</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  No admin actions recorded yet.
                </TableCell>
              </TableRow>
            )}
            {items.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>{describeAction(entry.action)}</TableCell>
                <TableCell>{entry.actorNickname ?? entry.actorUserId}</TableCell>
                <TableCell className="font-mono text-xs">
                  {entry.targetType}: {entry.targetId}
                </TableCell>
                <TableCell>{new Date(entry.createdAt).toLocaleString()}</TableCell>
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

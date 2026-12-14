import type { AdminModerationEvent } from "@nepchat/client";
import {
  Badge,
  type BadgeVariant,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@nepchat/design-system";
import { useApiClient, useInfiniteCursorPage } from "@nepchat/hooks";

function badgeVariantForType(type: string): BadgeVariant {
  if (type === "FRAME_FLAGGED" || type === "TEXT_FLAGGED") return "danger";
  if (type === "SAMPLING_MISSING") return "warning";
  return "neutral";
}

function describeType(type: string): string {
  return type
    .toLowerCase()
    .split("_")
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join(" ");
}

export function ModerationLogPage() {
  const apiClient = useApiClient();

  const { items, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteCursorPage<AdminModerationEvent>({
      queryKey: ["admin-moderation-events"],
      fetchPage: (cursor) => apiClient.admin.listModerationEvents(cursor),
    });

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Moderation
        </h1>
        <p className="text-muted-foreground">
          Automated signals from reports, flagged text, flagged video frames, and missing frame
          samples. These are not reviewed automatically — use Users or Reports to act on a
          participant.
        </p>
      </div>

      {isLoading && <p>Loading moderation events...</p>}
      {isError && (
        <p role="alert" className="text-destructive">
          Could not load moderation events.
        </p>
      )}

      {!isLoading && !isError && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Participant</TableHead>
              <TableHead>Session</TableHead>
              <TableHead>Detail</TableHead>
              <TableHead>When</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No moderation events recorded yet.
                </TableCell>
              </TableRow>
            )}
            {items.map((event) => (
              <TableRow key={event.id}>
                <TableCell>
                  <Badge variant={badgeVariantForType(event.type)}>
                    {describeType(event.type)}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">{event.participantId}</TableCell>
                <TableCell className="font-mono text-xs">{event.chatSessionId ?? "—"}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {event.detail ?? "—"}
                </TableCell>
                <TableCell>{new Date(event.createdAt).toLocaleString()}</TableCell>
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

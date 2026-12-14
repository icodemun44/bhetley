import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ReportStatus } from "@nepchat/types";
import type { AdminReportSummary } from "@nepchat/client";
import {
  Badge,
  type BadgeVariant,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@nepchat/design-system";
import { useApiClient, useInfiniteCursorPage } from "@nepchat/hooks";

const STATUS_FILTERS: { label: string; value: ReportStatus | null }[] = [
  { label: "All", value: null },
  { label: "Open", value: ReportStatus.Open },
  { label: "Under review", value: ReportStatus.UnderReview },
  { label: "Action taken", value: ReportStatus.ActionTaken },
  { label: "Dismissed", value: ReportStatus.Dismissed },
];

const REVIEW_OPTIONS: { label: string; value: ReportStatus }[] = [
  { label: "Mark under review", value: ReportStatus.UnderReview },
  { label: "Action taken", value: ReportStatus.ActionTaken },
  { label: "Dismiss", value: ReportStatus.Dismissed },
];

function badgeVariantForStatus(status: string): BadgeVariant {
  if (status === ReportStatus.Open) return "warning";
  if (status === ReportStatus.UnderReview) return "warning";
  if (status === ReportStatus.ActionTaken) return "success";
  return "neutral";
}

const VALID_STATUS_FILTERS: readonly ReportStatus[] = [
  ReportStatus.Open,
  ReportStatus.UnderReview,
  ReportStatus.ActionTaken,
  ReportStatus.Dismissed,
];

function statusFromSearchParams(searchParams: URLSearchParams): ReportStatus | null {
  const value = searchParams.get("status");
  return VALID_STATUS_FILTERS.includes(value as ReportStatus) ? (value as ReportStatus) : null;
}

export function ReportsPage() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const statusFilter = statusFromSearchParams(searchParams);
  const [reviewing, setReviewing] = useState<AdminReportSummary | null>(null);
  const [reviewStatus, setReviewStatus] = useState<ReportStatus>(ReportStatus.UnderReview);
  const [notes, setNotes] = useState("");

  const { items, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteCursorPage<AdminReportSummary>({
      queryKey: ["admin-reports", statusFilter],
      fetchPage: (cursor) => apiClient.admin.listReports(statusFilter ?? undefined, cursor),
    });

  const reviewMutation = useMutation({
    mutationFn: (input: { reportId: string; status: ReportStatus; notes: string }) =>
      apiClient.admin.reviewReport(input.reportId, input.status, input.notes || undefined),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
      setReviewing(null);
      setNotes("");
    },
  });

  function openReview(report: AdminReportSummary): void {
    const currentStatusIsAnOutcome = REVIEW_OPTIONS.some(
      (option) => option.value === report.status,
    );
    setReviewing(report);
    setReviewStatus(
      currentStatusIsAnOutcome ? (report.status as ReportStatus) : ReportStatus.UnderReview,
    );
    setNotes(report.resolutionNotes ?? "");
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Reports
        </h1>
        <p className="text-muted-foreground">
          Review reports filed by participants and take action against the reported user.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => (
          <Button
            key={filter.label}
            variant={statusFilter === filter.value ? "primary" : "secondary"}
            size="sm"
            onClick={() =>
              setSearchParams(filter.value ? { status: filter.value } : {}, { replace: true })
            }
          >
            {filter.label}
          </Button>
        ))}
      </div>

      {isLoading && <p>Loading reports...</p>}
      {isError && (
        <p role="alert" className="text-destructive">
          Could not load reports.
        </p>
      )}

      {!isLoading && !isError && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Reported participant</TableHead>
              <TableHead>Filed</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No reports match this filter.
                </TableCell>
              </TableRow>
            )}
            {items.map((report) => (
              <TableRow key={report.id}>
                <TableCell>{report.reason}</TableCell>
                <TableCell>
                  <Badge variant={badgeVariantForStatus(report.status)}>{report.status}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">{report.reportedParticipantId}</TableCell>
                <TableCell>{new Date(report.createdAt).toLocaleString()}</TableCell>
                <TableCell>
                  <Button size="sm" variant="secondary" onClick={() => openReview(report)}>
                    Review
                  </Button>
                </TableCell>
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

      <Dialog open={reviewing !== null} onOpenChange={(open) => !open && setReviewing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review report</DialogTitle>
          </DialogHeader>

          {reviewing && (
            <div className="flex flex-col gap-4">
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Reason</dt>
                <dd className="text-foreground">{reviewing.reason}</dd>
                <dt className="text-muted-foreground">Details</dt>
                <dd className="text-foreground">{reviewing.details ?? "—"}</dd>
                <dt className="text-muted-foreground">Reported</dt>
                <dd className="break-all font-mono text-xs text-foreground">
                  {reviewing.reportedParticipantId}
                </dd>
              </dl>

              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-semibold text-foreground">Outcome</legend>
                {REVIEW_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-foreground has-[:checked]:border-primary"
                  >
                    <input
                      type="radio"
                      name="review-status"
                      value={option.value}
                      checked={reviewStatus === option.value}
                      onChange={() => setReviewStatus(option.value)}
                      className="size-4 accent-primary"
                    />
                    {option.label}
                  </label>
                ))}
              </fieldset>

              <label className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Resolution notes (optional)
                </span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  placeholder="What did you find, and what action was taken?"
                />
              </label>

              {reviewMutation.isError && (
                <p role="alert" className="text-sm text-destructive">
                  Could not save this review. Try again.
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setReviewing(null)}>
              Cancel
            </Button>
            <Button
              isLoading={reviewMutation.isPending}
              onClick={() =>
                reviewing &&
                reviewMutation.mutate({ reportId: reviewing.id, status: reviewStatus, notes })
              }
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

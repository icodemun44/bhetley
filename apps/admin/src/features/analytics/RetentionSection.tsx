import type { AnalyticsRetentionBucket, AnalyticsRetentionResult } from "@nepchat/client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@nepchat/design-system";
import { formatCount, formatPercent } from "./format";

export interface RetentionSectionProps {
  retention: AnalyticsRetentionResult;
}

function BucketRow({ label, bucket }: { label: string; bucket: AnalyticsRetentionBucket }) {
  return (
    <TableRow>
      <TableCell className="font-medium text-foreground">{label}</TableCell>
      <TableCell>{formatPercent(bucket.rate)}</TableCell>
      <TableCell className="text-muted-foreground">
        {bucket.rate === null
          ? "No historical data yet"
          : `${formatCount(bucket.returned)} of ${formatCount(bucket.eligibleCohortSize)}`}
      </TableCell>
    </TableRow>
  );
}

export function RetentionSection({ retention }: RetentionSectionProps) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="font-display text-xl font-normal text-foreground">Retention</h2>
        <p className="text-sm text-muted-foreground">
          Returning users: {formatPercent(retention.returningUsersPct)} · cohort size{" "}
          {formatCount(retention.cohortSize)}
        </p>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Window</TableHead>
            <TableHead>Rate</TableHead>
            <TableHead>Eligible cohort</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <BucketRow label="D1" bucket={retention.d1} />
          <BucketRow label="D7" bucket={retention.d7} />
          <BucketRow label="D30" bucket={retention.d30} />
        </TableBody>
      </Table>
    </div>
  );
}

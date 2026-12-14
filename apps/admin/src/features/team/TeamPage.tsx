import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AdminInviteSummary } from "@nepchat/client";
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

function inviteStatus(invite: AdminInviteSummary): { label: string; variant: BadgeVariant } {
  if (invite.acceptedAt) return { label: "Accepted", variant: "success" };
  if (invite.revokedAt) return { label: "Revoked", variant: "neutral" };
  if (new Date(invite.expiresAt) < new Date()) return { label: "Expired", variant: "neutral" };
  return { label: "Pending", variant: "warning" };
}

export function TeamPage() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [emailInput, setEmailInput] = useState("");
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const { items, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteCursorPage<AdminInviteSummary>({
      queryKey: ["admin-invites"],
      fetchPage: (cursor) => apiClient.admin.listInvites(cursor),
    });

  const sendMutation = useMutation({
    mutationFn: (email: string) => apiClient.admin.sendInvite(email),
    onSuccess: (result) => {
      setLastInviteUrl(result.inviteUrl);
      setEmailInput("");
      void queryClient.invalidateQueries({ queryKey: ["admin-invites"] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (inviteId: string) => apiClient.admin.revokeInvite(inviteId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-invites"] });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!emailInput.trim()) return;
    setLastInviteUrl(null);
    sendMutation.mutate(emailInput.trim());
  }

  async function handleCopy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("Copied to clipboard.");
    } catch {
      setCopyStatus("Could not copy automatically. Copy the link manually.");
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">Team</h1>
        <p className="text-muted-foreground">
          Invite a new admin by email. There is no email delivery wired up yet, so share the
          generated link with them directly (Slack, WhatsApp, etc).
        </p>
      </div>

      <Form onSubmit={handleSubmit} className="max-w-md">
        <Input
          label="Email address"
          type="email"
          value={emailInput}
          onChange={(event) => setEmailInput(event.target.value)}
          placeholder="teammate@example.com"
        />
        <Button type="submit" isLoading={sendMutation.isPending}>
          Send invite
        </Button>
        {sendMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            Could not send this invite. It may already belong to an admin.
          </p>
        )}
      </Form>

      {lastInviteUrl && (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
          <p className="text-sm font-semibold text-foreground">Invite link (share this):</p>
          <code className="break-all rounded bg-muted px-2 py-1 text-xs text-foreground">
            {lastInviteUrl}
          </code>
          <Button
            size="sm"
            variant="secondary"
            className="self-start"
            onClick={() => void handleCopy(lastInviteUrl)}
          >
            Copy link
          </Button>
          {copyStatus && (
            <p role="status" className="text-xs text-muted-foreground">
              {copyStatus}
            </p>
          )}
        </div>
      )}

      {isLoading && <p>Loading invites...</p>}
      {isError && (
        <p role="alert" className="text-destructive">
          Could not load invites.
        </p>
      )}

      {!isLoading && !isError && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Invited by</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No invites sent yet.
                </TableCell>
              </TableRow>
            )}
            {items.map((invite) => {
              const status = inviteStatus(invite);
              return (
                <TableRow key={invite.id}>
                  <TableCell>{invite.email}</TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell>{invite.invitedByNickname ?? "—"}</TableCell>
                  <TableCell>{new Date(invite.expiresAt).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {status.label === "Pending" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        isLoading={
                          revokeMutation.isPending && revokeMutation.variables === invite.id
                        }
                        onClick={() => revokeMutation.mutate(invite.id)}
                      >
                        Revoke
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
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

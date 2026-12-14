import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AccountStatus } from "@nepchat/types";
import type { AdminUserSummary } from "@nepchat/client";
import {
  Badge,
  type BadgeVariant,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { useAdminIdentity } from "../auth/AdminIdentity";

function badgeVariantForStatus(status: string): BadgeVariant {
  if (status === AccountStatus.Active) return "success";
  if (status === AccountStatus.Suspended) return "warning";
  if (status === AccountStatus.Banned) return "danger";
  return "neutral";
}

interface PendingAction {
  user: AdminUserSummary;
  status: AccountStatus;
}

export function UsersPage() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const identity = useAdminIdentity();

  const [nicknameInput, setNicknameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [query, setQuery] = useState<{ nickname?: string; phone?: string; email?: string }>({});
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const { items, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteCursorPage<AdminUserSummary>({
      queryKey: ["admin-users", query],
      fetchPage: (cursor) => apiClient.admin.searchUsers(query, cursor),
    });

  const statusMutation = useMutation({
    mutationFn: (input: { userId: string; status: AccountStatus }) =>
      apiClient.admin.setUserStatus(input.userId, input.status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setPendingAction(null);
    },
  });

  function handleSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setQuery({
      ...(nicknameInput.trim() ? { nickname: nicknameInput.trim() } : {}),
      ...(phoneInput.trim() ? { phone: phoneInput.trim() } : {}),
      ...(emailInput.trim() ? { email: emailInput.trim() } : {}),
    });
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">Users</h1>
        <p className="text-muted-foreground">
          Search by nickname, phone, or email. Suspend or ban an account when needed.
        </p>
      </div>

      <Form onSubmit={handleSearch} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          label="Nickname"
          value={nicknameInput}
          onChange={(event) => setNicknameInput(event.target.value)}
          placeholder="partial match"
        />
        <Input
          label="Phone"
          type="tel"
          value={phoneInput}
          onChange={(event) => setPhoneInput(event.target.value)}
          placeholder="+977..."
        />
        <Input
          label="Email"
          type="email"
          value={emailInput}
          onChange={(event) => setEmailInput(event.target.value)}
          placeholder="exact match"
        />
        <Button type="submit" isLoading={isLoading} className="sm:col-span-3 sm:w-fit">
          Search
        </Button>
      </Form>

      {isLoading && <p>Loading users...</p>}
      {isError && (
        <p role="alert" className="text-destructive">
          Could not load users.
        </p>
      )}

      {!isLoading && !isError && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nickname</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No users match this search.
                </TableCell>
              </TableRow>
            )}
            {items.map((user) => (
              <TableRow key={user.id}>
                <TableCell>{user.nickname ?? "—"}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {user.phone ?? user.email ?? "—"}
                </TableCell>
                <TableCell>{user.role}</TableCell>
                <TableCell>
                  <Badge variant={badgeVariantForStatus(user.status)}>{user.status}</Badge>
                </TableCell>
                <TableCell>
                  {user.id === identity.id ? (
                    <span className="text-xs text-muted-foreground">This is you</span>
                  ) : (
                    <div className="flex gap-2">
                      {user.status !== AccountStatus.Active && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setPendingAction({ user, status: AccountStatus.Active })}
                        >
                          Reinstate
                        </Button>
                      )}
                      {user.status !== AccountStatus.Suspended && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setPendingAction({ user, status: AccountStatus.Suspended })
                          }
                        >
                          Suspend
                        </Button>
                      )}
                      {user.status !== AccountStatus.Banned && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setPendingAction({ user, status: AccountStatus.Banned })}
                        >
                          Ban
                        </Button>
                      )}
                    </div>
                  )}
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

      <Dialog
        open={pendingAction !== null}
        onOpenChange={(open) => !open && setPendingAction(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingAction?.status === AccountStatus.Banned && "Ban this user?"}
              {pendingAction?.status === AccountStatus.Suspended && "Suspend this user?"}
              {pendingAction?.status === AccountStatus.Active && "Reinstate this user?"}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {pendingAction?.user.nickname ?? pendingAction?.user.id}
            {pendingAction?.status !== AccountStatus.Active &&
              " will be signed out of every device immediately."}
          </p>
          {statusMutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              Could not update this account. Try again.
            </p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingAction(null)}>
              Cancel
            </Button>
            <Button
              variant={pendingAction?.status === AccountStatus.Banned ? "danger" : "primary"}
              isLoading={statusMutation.isPending}
              onClick={() =>
                pendingAction &&
                statusMutation.mutate({
                  userId: pendingAction.user.id,
                  status: pendingAction.status,
                })
              }
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiRequestError } from "@nepchat/client";
import { ApiErrorCode } from "@nepchat/types";
import { Button, Form, Input } from "@nepchat/design-system";
import { useApiClient } from "@nepchat/hooks";

const SECONDS_PER_MINUTE = 60;
const PLATFORM_CONFIG_QUERY_KEY = ["platform-config"];

export function PlatformConfigPage() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [minutesInput, setMinutesInput] = useState("");

  const configQuery = useQuery({
    queryKey: PLATFORM_CONFIG_QUERY_KEY,
    queryFn: () => apiClient.usage.getPlatformConfig(),
  });

  const updateMutation = useMutation({
    mutationFn: (freeDailySeconds: number) =>
      apiClient.usage.updatePlatformConfig(freeDailySeconds),
    onSuccess: (result) => {
      queryClient.setQueryData(PLATFORM_CONFIG_QUERY_KEY, result);
      setMinutesInput("");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const minutes = Number(minutesInput);
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    updateMutation.mutate(Math.round(minutes * SECONDS_PER_MINUTE));
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Usage limit</h1>
        <p className="text-muted-foreground">
          Free daily video chat time before a guest or member is asked to subscribe or watch an ad
          for more time. Takes effect immediately, no deploy required.
        </p>
      </div>

      {configQuery.isPending && <p>Loading current limit...</p>}

      {configQuery.isError && (
        <p role="alert" className="text-destructive">
          {describeError(configQuery.error)}
        </p>
      )}

      {configQuery.isSuccess && (
        <>
          <p className="text-foreground">
            Current limit:{" "}
            <strong>{minutesFromSeconds(configQuery.data.freeDailySeconds)} minutes</strong> per day
            ({configQuery.data.freeDailySeconds} seconds)
          </p>

          <Form onSubmit={handleSubmit} className="max-w-xs">
            <Input
              label="New daily limit (minutes)"
              type="number"
              min={1}
              step={1}
              value={minutesInput}
              onChange={(event) => setMinutesInput(event.target.value)}
              placeholder={String(minutesFromSeconds(configQuery.data.freeDailySeconds))}
            />
            <Button type="submit" isLoading={updateMutation.isPending}>
              Save
            </Button>
            {updateMutation.isSuccess && (
              <p role="status" className="text-sm text-success">
                Updated.
              </p>
            )}
            {updateMutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {describeError(updateMutation.error)}
              </p>
            )}
          </Form>
        </>
      )}
    </section>
  );
}

function minutesFromSeconds(seconds: number): number {
  return Math.round(seconds / SECONDS_PER_MINUTE);
}

function describeError(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.code === ApiErrorCode.Unauthorized) return "Sign in as an admin to manage this.";
    if (error.code === ApiErrorCode.Forbidden) return "Your account does not have admin access.";
    return error.message;
  }
  return "Something went wrong. Try again.";
}

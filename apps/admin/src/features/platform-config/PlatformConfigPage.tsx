import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiRequestError, type SponsorBannerConfig } from "@nepchat/client";
import { ApiErrorCode } from "@nepchat/types";
import { Button, Form, Input } from "@nepchat/design-system";
import { useApiClient } from "@nepchat/hooks";

const SECONDS_PER_MINUTE = 60;
const PLATFORM_CONFIG_QUERY_KEY = ["platform-config"];
const SPONSOR_BANNER_QUERY_KEY = ["sponsor-banner"];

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

      <SponsorBannerSection />
    </section>
  );
}

function SponsorBannerSection() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const [text, setText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  const bannerQuery = useQuery({
    queryKey: SPONSOR_BANNER_QUERY_KEY,
    queryFn: () => apiClient.usage.getSponsorBanner(),
  });

  useEffect(() => {
    if (!bannerQuery.data) return;
    setEnabled(bannerQuery.data.enabled);
    setText(bannerQuery.data.text ?? "");
    setLinkUrl(bannerQuery.data.linkUrl ?? "");
  }, [bannerQuery.data]);

  const updateMutation = useMutation({
    mutationFn: (input: SponsorBannerConfig) => apiClient.usage.updateSponsorBanner(input),
    onSuccess: (result) => {
      queryClient.setQueryData(SPONSOR_BANNER_QUERY_KEY, result);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    updateMutation.mutate({
      enabled,
      text: text.trim() ? text.trim() : null,
      linkUrl: linkUrl.trim() ? linkUrl.trim() : null,
    });
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Sponsor banner</h2>
        <p className="text-muted-foreground">
          Shown on the chat lobby screen when enabled. No ad network is connected - this is a direct
          sponsorship placement you control.
        </p>
      </div>

      {bannerQuery.isPending && <p>Loading current banner...</p>}
      {bannerQuery.isError && (
        <p role="alert" className="text-destructive">
          Could not load the sponsor banner.
        </p>
      )}

      {bannerQuery.isSuccess && (
        <Form onSubmit={handleSubmit} className="max-w-md">
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              className="size-4 rounded border-input accent-primary"
            />
            Show the banner
          </label>
          <Input
            label="Banner text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Sponsored by..."
            maxLength={200}
          />
          <Input
            label="Link URL"
            type="url"
            value={linkUrl}
            onChange={(event) => setLinkUrl(event.target.value)}
            placeholder="https://sponsor.example.com"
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
              Could not save the banner. Try again.
            </p>
          )}
        </Form>
      )}
    </div>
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

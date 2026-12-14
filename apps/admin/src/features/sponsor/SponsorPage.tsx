import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type SponsorBannerConfig } from "@nepchat/client";
import { SponsorBannerSlot } from "@nepchat/types";
import { Button, Form, Input } from "@nepchat/design-system";
import { useApiClient } from "@nepchat/hooks";
import { describeError } from "../../lib/describe-error";

const SPONSOR_BANNERS_QUERY_KEY = ["sponsor-banners"];

export function SponsorPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Sponsor banners
        </h1>
        <p className="text-muted-foreground">
          Manage the sponsor banners shown to guests and members across the app.
        </p>
      </div>

      <SponsorBannerSection
        slot={SponsorBannerSlot.Lobby}
        title="Sponsor banner — Chat lobby"
        description="Shown on the chat lobby screen, before someone starts a chat. Highest visibility — every guest and member sees this before every attempt."
      />
      <SponsorBannerSection
        slot={SponsorBannerSlot.Chat}
        title="Sponsor banner — In text chat"
        description="Shown inside a text chat while it's empty, and disappears once either person sends a message. Lower volume, more captive moment — a good slot to price separately from the lobby."
      />
    </section>
  );
}

interface SponsorBannerSectionProps {
  slot: SponsorBannerSlot;
  title: string;
  description: string;
}

function SponsorBannerSection({ slot, title, description }: SponsorBannerSectionProps) {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const [text, setText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  const bannersQuery = useQuery({
    queryKey: SPONSOR_BANNERS_QUERY_KEY,
    queryFn: () => apiClient.usage.getSponsorBanners(),
  });
  const banner = bannersQuery.data?.[slot];

  useEffect(() => {
    if (!banner) return;
    setEnabled(banner.enabled);
    setText(banner.text ?? "");
    setLinkUrl(banner.linkUrl ?? "");
  }, [banner]);

  const updateMutation = useMutation({
    mutationFn: (input: SponsorBannerConfig) => apiClient.usage.updateSponsorBanner(slot, input),
    onSuccess: (result) => {
      queryClient.setQueryData(
        SPONSOR_BANNERS_QUERY_KEY,
        (current: Record<SponsorBannerSlot, SponsorBannerConfig> | undefined) =>
          current ? { ...current, [slot]: result } : current,
      );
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
    <div className="flex flex-col gap-4 border-t border-border pt-6 first:border-t-0 first:pt-0">
      <div>
        <h2 className="text-xl font-bold text-foreground">{title}</h2>
        <p className="text-muted-foreground">{description}</p>
      </div>

      {bannersQuery.isPending && <p>Loading current banner...</p>}
      {bannersQuery.isError && (
        <p role="alert" className="text-destructive">
          {describeError(bannersQuery.error)}
        </p>
      )}

      {bannersQuery.isSuccess && (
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
              {describeError(updateMutation.error)}
            </p>
          )}
        </Form>
      )}
    </div>
  );
}

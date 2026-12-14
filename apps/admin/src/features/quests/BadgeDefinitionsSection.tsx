import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BadgeDefinition, BadgeDefinitionInput } from "@bhetly/client";
import { BADGE_ICON_NAMES } from "@bhetly/types";
import { AchievementBadge, Button, cn, Form, Input } from "@bhetly/design-system";
import { useApiClient } from "@bhetly/hooks";
import { describeError } from "../../lib/describe-error";
import {
  BADGE_DEFINITIONS_QUERY_KEY,
  BADGE_KINDS,
  BADGE_SHAPES,
  selectClassName,
} from "./quest-admin-shared";
import { BadgeDesignStudio } from "./BadgeDesignStudio";

export function BadgeDefinitionsSection() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState(BADGE_KINDS[0] as string);
  const [titleKey, setTitleKey] = useState("");
  const [descriptionKey, setDescriptionKey] = useState("");
  const [iconKey, setIconKey] = useState("");
  const [requirementValue, setRequirementValue] = useState("");
  const [shape, setShape] = useState<(typeof BADGE_SHAPES)[number] | null>(null);
  const [backgroundColor, setBackgroundColor] = useState("#B4362A");
  const [borderColor, setBorderColor] = useState("");
  const [iconName, setIconName] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isStudioOpen, setIsStudioOpen] = useState(false);

  const badgesQuery = useQuery({
    queryKey: BADGE_DEFINITIONS_QUERY_KEY,
    queryFn: () => apiClient.questsAdmin.listBadges(),
  });

  const createMutation = useMutation({
    mutationFn: (input: BadgeDefinitionInput) => apiClient.questsAdmin.createBadge(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BADGE_DEFINITIONS_QUERY_KEY });
      setShape(null);
      setImageUrl(null);
      setIconName("");
      setIsStudioOpen(false);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiClient.questsAdmin.updateBadge(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BADGE_DEFINITIONS_QUERY_KEY }),
  });

  async function handleStudioSave(blob: Blob): Promise<void> {
    setIsUploadingImage(true);
    setUploadError(null);
    try {
      const file = new File([blob], "badge-design.png", { type: "image/png" });
      const result = await apiClient.questsAdmin.uploadBadgeImage(file);
      setImageUrl(result.url);
      setIsStudioOpen(false);
    } catch (error) {
      setUploadError(describeError(error));
    } finally {
      setIsUploadingImage(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const isAutoEvaluated = kind === "MILESTONE" || kind === "STREAK";
    createMutation.mutate({
      kind,
      titleKey: titleKey.trim(),
      descriptionKey: descriptionKey.trim(),
      iconKey: iconKey.trim(),
      requirement:
        isAutoEvaluated && requirementValue.trim()
          ? {
              type: kind === "MILESTONE" ? "LEVEL" : "STREAK_DAYS",
              value: Number(requirementValue),
            }
          : null,
      shape,
      backgroundColor: shape ? backgroundColor : null,
      borderColor: shape && borderColor ? borderColor : null,
      iconName: shape && !imageUrl && iconName ? iconName : null,
      imageUrl,
    });
  }

  const previewLabel = titleKey.trim() || "Preview";

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Badge definitions
        </h1>
        <p className="text-muted-foreground">
          Milestone/Streak badges auto-award once the requirement is met. Seasonal/Custom badges are
          only awarded manually, from the Grants page.
        </p>
      </div>

      <Form onSubmit={handleSubmit} className="max-w-lg">
        <label className="flex flex-col gap-1 text-sm text-foreground">
          Kind
          <select
            className={selectClassName}
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            {BADGE_KINDS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <Input
          label="Title key"
          value={titleKey}
          onChange={(event) => setTitleKey(event.target.value)}
          placeholder="quests.badge.example.title"
          required
        />
        <Input
          label="Description key"
          value={descriptionKey}
          onChange={(event) => setDescriptionKey(event.target.value)}
          placeholder="quests.badge.example.description"
          required
        />
        <Input
          label="Icon key"
          value={iconKey}
          onChange={(event) => setIconKey(event.target.value)}
          placeholder="quests.badge.example.icon"
          required
        />
        {(kind === "MILESTONE" || kind === "STREAK") && (
          <Input
            label={kind === "MILESTONE" ? "Required level" : "Required streak days"}
            type="number"
            min={1}
            value={requirementValue}
            onChange={(event) => setRequirementValue(event.target.value)}
          />
        )}

        <div className="flex flex-col gap-2 rounded-md border border-border p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground">Appearance (optional)</span>
            <AchievementBadge
              shape={shape}
              backgroundColor={shape ? backgroundColor : null}
              borderColor={shape && borderColor ? borderColor : null}
              iconName={shape && !imageUrl ? iconName || null : null}
              imageUrl={imageUrl}
              label={previewLabel}
              size="lg"
            />
          </div>

          <span id="badge-shape-label" className="text-sm text-foreground">
            Shape
          </span>
          <div role="group" aria-labelledby="badge-shape-label" className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={shape === null}
              onClick={() => setShape(null)}
              className={cn(
                "rounded-md border px-2.5 py-1.5 text-xs font-medium",
                shape === null
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground",
              )}
            >
              None (text only)
            </button>
            {BADGE_SHAPES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={shape === value}
                onClick={() => setShape(value)}
                className={cn(
                  "rounded-md border px-2.5 py-1.5 text-xs font-medium",
                  shape === value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground",
                )}
              >
                {value}
              </button>
            ))}
          </div>

          {shape && (
            <>
              <div className="flex gap-4">
                <label className="flex flex-col gap-1 text-sm text-foreground">
                  Background color
                  <input
                    type="color"
                    value={backgroundColor}
                    onChange={(event) => setBackgroundColor(event.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-foreground">
                  Border color
                  <input
                    type="color"
                    value={borderColor || "#000000"}
                    onChange={(event) => setBorderColor(event.target.value)}
                  />
                </label>
              </div>

              {!imageUrl && (
                <label className="flex flex-col gap-1 text-sm text-foreground">
                  Icon
                  <select
                    className={selectClassName}
                    value={iconName}
                    onChange={(event) => setIconName(event.target.value)}
                  >
                    <option value="">None</option>
                    {BADGE_ICON_NAMES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {isStudioOpen ? (
                <BadgeDesignStudio
                  shape={shape}
                  backgroundColor={backgroundColor}
                  borderColor={borderColor || null}
                  onCancel={() => setIsStudioOpen(false)}
                  onSave={(blob) => handleStudioSave(blob)}
                  isSaving={isUploadingImage}
                />
              ) : (
                <Button type="button" variant="secondary" onClick={() => setIsStudioOpen(true)}>
                  {imageUrl ? "Edit custom artwork" : "Open Design Studio (custom artwork)"}
                </Button>
              )}
              {uploadError && (
                <p role="alert" className="text-sm text-destructive">
                  {uploadError}
                </p>
              )}
              {imageUrl && !isStudioOpen && (
                <button
                  type="button"
                  onClick={() => setImageUrl(null)}
                  className="self-start text-sm text-destructive underline"
                >
                  Remove image
                </button>
              )}
            </>
          )}
        </div>

        <Button type="submit" isLoading={createMutation.isPending}>
          Create badge
        </Button>
        {createMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {describeError(createMutation.error)}
          </p>
        )}
      </Form>

      {badgesQuery.isPending && <p>Loading badges...</p>}
      {badgesQuery.isError && (
        <p role="alert" className="text-destructive">
          {describeError(badgesQuery.error)}
        </p>
      )}
      {badgesQuery.isSuccess && (
        <ul className="flex flex-col gap-2">
          {badgesQuery.data.map((badge: BadgeDefinition) => (
            <li
              key={badge.id}
              className="flex items-center justify-between gap-4 rounded-md border border-border p-3 text-sm"
            >
              <div className="flex items-center gap-3">
                <AchievementBadge
                  shape={badge.shape}
                  backgroundColor={badge.backgroundColor}
                  borderColor={badge.borderColor}
                  iconName={badge.iconName}
                  imageUrl={badge.imageUrl}
                  label={badge.titleKey}
                  size="sm"
                />
                <div>
                  <p className="font-bold text-foreground">
                    {badge.kind} · {badge.titleKey}
                  </p>
                  <p className="text-muted-foreground">
                    {badge.requirement
                      ? `${badge.requirement.type} >= ${badge.requirement.value}`
                      : "manual grant only"}{" "}
                    · {badge.isActive ? "active" : "retired"} · id: {badge.id}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                isLoading={toggleMutation.isPending}
                onClick={() => toggleMutation.mutate({ id: badge.id, isActive: !badge.isActive })}
              >
                {badge.isActive ? "Retire" : "Reactivate"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

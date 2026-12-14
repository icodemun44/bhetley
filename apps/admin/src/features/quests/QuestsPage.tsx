import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BadgeDefinition,
  BadgeDefinitionInput,
  ConversationPrompt,
  ConversationPromptInput,
  QuestSeason,
  QuestSeasonInput,
  QuestTemplate,
  QuestTemplateInput,
} from "@bhetly/client";
import { BADGE_ICON_NAMES } from "@bhetly/types";
import { AchievementBadge, Button, cn, Form, Input } from "@bhetly/design-system";
import { useApiClient } from "@bhetly/hooks";
import { describeError } from "../../lib/describe-error";
import { BadgeDesignStudio } from "./BadgeDesignStudio";

const QUEST_TEMPLATES_QUERY_KEY = ["admin-quest-templates"];
const CONVERSATION_PROMPTS_QUERY_KEY = ["admin-conversation-prompts"];
const BADGE_DEFINITIONS_QUERY_KEY = ["admin-badge-definitions"];
const QUEST_SEASONS_QUERY_KEY = ["admin-quest-seasons"];

const QUEST_CATEGORIES = [
  "SESSION_COUNT",
  "DURATION",
  "DISTINCT_PARTNERS",
  "TEXT_MESSAGE",
  "SOCIAL",
];
const PROMPT_CATEGORIES = ["CULTURE", "LOCAL", "DEBATE", "ICEBREAKER"];
const BADGE_KINDS = ["MILESTONE", "STREAK", "SEASONAL", "CUSTOM"];

const selectClassName =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground";

export function QuestsPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">Quests</h1>
        <p className="text-muted-foreground">
          Manage quest templates, conversation prompts, and badge definitions. Changes go live for
          users within one cache TTL — no deploy needed.
        </p>
      </div>

      <QuestSeasonsSection />
      <QuestTemplatesSection />
      <ConversationPromptsSection />
      <BadgeDefinitionsSection />
    </section>
  );
}

function QuestSeasonsSection() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [titleKey, setTitleKey] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const seasonsQuery = useQuery({
    queryKey: QUEST_SEASONS_QUERY_KEY,
    queryFn: () => apiClient.questsAdmin.listSeasons(),
  });

  const createMutation = useMutation({
    mutationFn: (input: QuestSeasonInput) => apiClient.questsAdmin.createSeason(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUEST_SEASONS_QUERY_KEY }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiClient.questsAdmin.updateSeason(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUEST_SEASONS_QUERY_KEY }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!startDate || !endDate) return;
    createMutation.mutate({
      titleKey: titleKey.trim(),
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
    });
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6 first:border-t-0 first:pt-0">
      <div>
        <h2 className="text-xl font-bold text-foreground">Seasons / chapters</h2>
        <p className="text-muted-foreground">
          Festival chapters (Tihar, Dashain, ...) with their own date range. Assign quest templates,
          prompts, and badges to a season via the "Season ID" field on each — copy the id from the
          list below.
        </p>
      </div>

      <Form onSubmit={handleSubmit} className="max-w-lg">
        <Input
          label="Title key"
          value={titleKey}
          onChange={(event) => setTitleKey(event.target.value)}
          placeholder="quests.season.tihar.title"
          required
        />
        <Input
          label="Start date"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          required
        />
        <Input
          label="End date"
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          required
        />
        <Button type="submit" isLoading={createMutation.isPending}>
          Create season
        </Button>
        {createMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {describeError(createMutation.error)}
          </p>
        )}
      </Form>

      {seasonsQuery.isPending && <p>Loading seasons...</p>}
      {seasonsQuery.isError && (
        <p role="alert" className="text-destructive">
          {describeError(seasonsQuery.error)}
        </p>
      )}
      {seasonsQuery.isSuccess && (
        <ul className="flex flex-col gap-2">
          {seasonsQuery.data.map((season: QuestSeason) => (
            <li
              key={season.id}
              className="flex items-center justify-between gap-4 rounded-md border border-border p-3 text-sm"
            >
              <div>
                <p className="font-bold text-foreground">{season.titleKey}</p>
                <p className="text-muted-foreground">
                  {new Date(season.startDate).toLocaleDateString()} –{" "}
                  {new Date(season.endDate).toLocaleDateString()} ·{" "}
                  {season.isActive ? "active" : "retired"} · id: {season.id}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                isLoading={toggleMutation.isPending}
                onClick={() => toggleMutation.mutate({ id: season.id, isActive: !season.isActive })}
              >
                {season.isActive ? "Retire" : "Reactivate"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QuestTemplatesSection() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState(QUEST_CATEGORIES[0] as string);
  const [titleKey, setTitleKey] = useState("");
  const [descriptionKey, setDescriptionKey] = useState("");
  const [targetCount, setTargetCount] = useState("1");
  const [xpReward, setXpReward] = useState("0");
  const [coinReward, setCoinReward] = useState("0");
  const [premiumCoinBonus, setPremiumCoinBonus] = useState("0");
  const [seasonId, setSeasonId] = useState("");

  const templatesQuery = useQuery({
    queryKey: QUEST_TEMPLATES_QUERY_KEY,
    queryFn: () => apiClient.questsAdmin.listTemplates(),
  });

  const createMutation = useMutation({
    mutationFn: (input: QuestTemplateInput) => apiClient.questsAdmin.createTemplate(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUEST_TEMPLATES_QUERY_KEY }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiClient.questsAdmin.updateTemplate(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUEST_TEMPLATES_QUERY_KEY }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    createMutation.mutate({
      category,
      titleKey: titleKey.trim(),
      descriptionKey: descriptionKey.trim(),
      targetCount: Number(targetCount),
      xpReward: Number(xpReward),
      coinReward: Number(coinReward),
      premiumCoinBonus: Number(premiumCoinBonus),
      seasonId: seasonId.trim() ? seasonId.trim() : null,
    });
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6 first:border-t-0 first:pt-0">
      <div>
        <h2 className="text-xl font-bold text-foreground">Quest templates</h2>
        <p className="text-muted-foreground">
          The daily deck picks 3 active templates per user per day.
        </p>
      </div>

      <Form onSubmit={handleSubmit} className="max-w-lg">
        <label className="flex flex-col gap-1 text-sm text-foreground">
          Category
          <select
            className={selectClassName}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {QUEST_CATEGORIES.map((value) => (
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
          placeholder="quests.template.example.title"
          required
        />
        <Input
          label="Description key"
          value={descriptionKey}
          onChange={(event) => setDescriptionKey(event.target.value)}
          placeholder="quests.template.example.description"
          required
        />
        <Input
          label="Target count"
          type="number"
          min={1}
          value={targetCount}
          onChange={(event) => setTargetCount(event.target.value)}
        />
        <Input
          label="XP reward"
          type="number"
          min={0}
          value={xpReward}
          onChange={(event) => setXpReward(event.target.value)}
        />
        <Input
          label="Coin reward"
          type="number"
          min={0}
          value={coinReward}
          onChange={(event) => setCoinReward(event.target.value)}
        />
        <Input
          label="Premium bonus coins"
          type="number"
          min={0}
          value={premiumCoinBonus}
          onChange={(event) => setPremiumCoinBonus(event.target.value)}
        />
        <Input
          label="Season ID (optional)"
          value={seasonId}
          onChange={(event) => setSeasonId(event.target.value)}
          placeholder="Copy from the Seasons list above"
        />
        <Button type="submit" isLoading={createMutation.isPending}>
          Create template
        </Button>
        {createMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {describeError(createMutation.error)}
          </p>
        )}
      </Form>

      {templatesQuery.isPending && <p>Loading templates...</p>}
      {templatesQuery.isError && (
        <p role="alert" className="text-destructive">
          {describeError(templatesQuery.error)}
        </p>
      )}
      {templatesQuery.isSuccess && (
        <ul className="flex flex-col gap-2">
          {templatesQuery.data.map((template: QuestTemplate) => (
            <li
              key={template.id}
              className="flex items-center justify-between gap-4 rounded-md border border-border p-3 text-sm"
            >
              <div>
                <p className="font-bold text-foreground">
                  {template.category} — {template.titleKey}
                </p>
                <p className="text-muted-foreground">
                  target {template.targetCount} · {template.xpReward} xp · {template.coinReward}
                  {template.premiumCoinBonus > 0 && ` (+${template.premiumCoinBonus} premium)`}{" "}
                  coins · {template.isActive ? "active" : "retired"}
                  {template.seasonId && ` · season: ${template.seasonId}`}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                isLoading={toggleMutation.isPending}
                onClick={() =>
                  toggleMutation.mutate({ id: template.id, isActive: !template.isActive })
                }
              >
                {template.isActive ? "Retire" : "Reactivate"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ConversationPromptsSection() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState(PROMPT_CATEGORIES[0] as string);
  const [textKey, setTextKey] = useState("");

  const promptsQuery = useQuery({
    queryKey: CONVERSATION_PROMPTS_QUERY_KEY,
    queryFn: () => apiClient.questsAdmin.listPrompts(),
  });

  const createMutation = useMutation({
    mutationFn: (input: ConversationPromptInput) => apiClient.questsAdmin.createPrompt(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONVERSATION_PROMPTS_QUERY_KEY }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiClient.questsAdmin.updatePrompt(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONVERSATION_PROMPTS_QUERY_KEY }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    createMutation.mutate({ category, textKey: textKey.trim() });
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Conversation prompts</h2>
        <p className="text-muted-foreground">
          Shown on match as the Bhetley Challenge card. Text keys resolve through the web app's i18n
          catalogs.
        </p>
      </div>

      <Form onSubmit={handleSubmit} className="max-w-lg">
        <label className="flex flex-col gap-1 text-sm text-foreground">
          Category
          <select
            className={selectClassName}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {PROMPT_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <Input
          label="Text key"
          value={textKey}
          onChange={(event) => setTextKey(event.target.value)}
          placeholder="quests.prompt.example"
          required
        />
        <Button type="submit" isLoading={createMutation.isPending}>
          Create prompt
        </Button>
        {createMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {describeError(createMutation.error)}
          </p>
        )}
      </Form>

      {promptsQuery.isPending && <p>Loading prompts...</p>}
      {promptsQuery.isError && (
        <p role="alert" className="text-destructive">
          {describeError(promptsQuery.error)}
        </p>
      )}
      {promptsQuery.isSuccess && (
        <ul className="flex flex-col gap-2">
          {promptsQuery.data.map((prompt: ConversationPrompt) => (
            <li
              key={prompt.id}
              className="flex items-center justify-between gap-4 rounded-md border border-border p-3 text-sm"
            >
              <div>
                <p className="font-bold text-foreground">
                  {prompt.category} — {prompt.textKey}
                </p>
                <p className="text-muted-foreground">
                  {prompt.city ?? "any city"} · {prompt.isActive ? "active" : "retired"}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                isLoading={toggleMutation.isPending}
                onClick={() => toggleMutation.mutate({ id: prompt.id, isActive: !prompt.isActive })}
              >
                {prompt.isActive ? "Retire" : "Reactivate"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const BADGE_SHAPES = ["CIRCLE", "HEXAGON", "SHIELD", "STAR", "ROUNDED_SQUARE"] as const;

function BadgeDefinitionsSection() {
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
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Badge definitions</h2>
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
    </div>
  );
}

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QuestTemplate, QuestTemplateInput } from "@bhetly/client";
import { Button, Form, Input } from "@bhetly/design-system";
import { useApiClient } from "@bhetly/hooks";
import { describeError } from "../../lib/describe-error";
import { QUEST_CATEGORIES, QUEST_TEMPLATES_QUERY_KEY, selectClassName } from "./quest-admin-shared";

export function QuestTemplatesSection() {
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
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Quest templates
        </h1>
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
          placeholder="Copy from the Seasons page"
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
                  {template.category} · {template.titleKey}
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
    </section>
  );
}

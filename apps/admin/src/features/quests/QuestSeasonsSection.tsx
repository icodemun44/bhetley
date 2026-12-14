import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QuestSeason, QuestSeasonInput } from "@bhetly/client";
import { Button, Form, Input } from "@bhetly/design-system";
import { useApiClient } from "@bhetly/hooks";
import { describeError } from "../../lib/describe-error";
import { QUEST_SEASONS_QUERY_KEY } from "./quest-admin-shared";

export function QuestSeasonsSection() {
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
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Seasons / chapters
        </h1>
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
    </section>
  );
}

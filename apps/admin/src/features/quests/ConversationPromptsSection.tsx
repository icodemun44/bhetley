import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ConversationPrompt, ConversationPromptInput } from "@bhetly/client";
import { Button, Form, Input } from "@bhetly/design-system";
import { useApiClient } from "@bhetly/hooks";
import { describeError } from "../../lib/describe-error";
import {
  CONVERSATION_PROMPTS_QUERY_KEY,
  PROMPT_CATEGORIES,
  selectClassName,
} from "./quest-admin-shared";

export function ConversationPromptsSection() {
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
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Conversation prompts
        </h1>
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
                  {prompt.category} · {prompt.textKey}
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
    </section>
  );
}

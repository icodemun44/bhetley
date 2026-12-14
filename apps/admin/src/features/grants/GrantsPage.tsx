import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { SubscriptionPlan } from "@nepchat/types";
import { Button, Form, Input } from "@nepchat/design-system";
import { useApiClient } from "@nepchat/hooks";
import { describeError } from "../../lib/describe-error";

const SECONDS_PER_MINUTE = 60;

export function GrantsPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">Grants</h1>
        <p className="text-muted-foreground">
          Give a specific account a subscription, coins, or bonus daily call time.
        </p>
      </div>

      <SubscriptionGrantSection />
      <CoinsGrantSection />
      <BonusTimeGrantSection />
    </section>
  );
}

function SubscriptionGrantSection() {
  const apiClient = useApiClient();
  const [email, setEmail] = useState("");
  const [durationDays, setDurationDays] = useState("30");

  const grantMutation = useMutation({
    mutationFn: () =>
      apiClient.admin.grantSubscription(
        email,
        SubscriptionPlan.PremiumMonthly,
        Number(durationDays),
      ),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    grantMutation.mutate();
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6 first:border-t-0 first:pt-0">
      <div>
        <h2 className="text-xl font-bold text-foreground">Grant a subscription</h2>
        <p className="text-muted-foreground">
          Activates or extends premium for this account, bypassing payment.
        </p>
      </div>
      <Form onSubmit={handleSubmit} className="max-w-sm">
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Input
          label="Duration (days)"
          type="number"
          min={1}
          value={durationDays}
          onChange={(event) => setDurationDays(event.target.value)}
        />
        <Button type="submit" isLoading={grantMutation.isPending}>
          Grant subscription
        </Button>
        {grantMutation.isSuccess && (
          <p role="status" className="text-sm text-success">
            Granted.
          </p>
        )}
        {grantMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {describeError(grantMutation.error)}
          </p>
        )}
      </Form>
    </div>
  );
}

function CoinsGrantSection() {
  const apiClient = useApiClient();
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("100");

  const grantMutation = useMutation({
    mutationFn: () => apiClient.admin.grantCoins(email, Number(amount)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    grantMutation.mutate();
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Grant coins</h2>
        <p className="text-muted-foreground">Adds coins directly to this account's wallet.</p>
      </div>
      <Form onSubmit={handleSubmit} className="max-w-sm">
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Input
          label="Coins"
          type="number"
          min={1}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
        <Button type="submit" isLoading={grantMutation.isPending}>
          Grant coins
        </Button>
        {grantMutation.isSuccess && (
          <p role="status" className="text-sm text-success">
            Granted.
          </p>
        )}
        {grantMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {describeError(grantMutation.error)}
          </p>
        )}
      </Form>
    </div>
  );
}

function BonusTimeGrantSection() {
  const apiClient = useApiClient();
  const [email, setEmail] = useState("");
  const [minutesPerDay, setMinutesPerDay] = useState("30");
  const [days, setDays] = useState("1");

  const grantMutation = useMutation({
    mutationFn: () =>
      apiClient.admin.grantBonusTime(
        email,
        Math.round(Number(minutesPerDay) * SECONDS_PER_MINUTE),
        Number(days),
      ),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    grantMutation.mutate();
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Grant bonus call time</h2>
        <p className="text-muted-foreground">
          Adds extra daily video/text chat time on top of the free limit, for the given number of
          days starting today.
        </p>
      </div>
      <Form onSubmit={handleSubmit} className="max-w-sm">
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Input
          label="Bonus minutes per day"
          type="number"
          min={1}
          value={minutesPerDay}
          onChange={(event) => setMinutesPerDay(event.target.value)}
        />
        <Input
          label="Number of days"
          type="number"
          min={1}
          value={days}
          onChange={(event) => setDays(event.target.value)}
        />
        <Button type="submit" isLoading={grantMutation.isPending}>
          Grant bonus time
        </Button>
        {grantMutation.isSuccess && (
          <p role="status" className="text-sm text-success">
            Granted.
          </p>
        )}
        {grantMutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {describeError(grantMutation.error)}
          </p>
        )}
      </Form>
    </div>
  );
}

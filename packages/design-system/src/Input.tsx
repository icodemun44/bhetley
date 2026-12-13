import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "./lib/cn.js";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  hint?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, className, ...rest },
  ref,
) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-semibold text-foreground" htmlFor={inputId}>
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        className={cn(
          "h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-[invalid=true]:border-destructive",
          className,
        )}
        aria-invalid={error !== undefined}
        {...(describedBy ? { "aria-describedby": describedBy } : {})}
        {...rest}
      />
      {hint !== undefined && (
        <span className="text-xs text-muted-foreground" id={hintId}>
          {hint}
        </span>
      )}
      {error !== undefined && (
        <span className="text-xs text-destructive" id={errorId} role="alert">
          {error}
        </span>
      )}
    </div>
  );
});

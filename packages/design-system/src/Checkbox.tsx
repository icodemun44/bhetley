import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "./lib/cn.js";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type"> {
  label: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, className, ...rest },
  ref,
) {
  const inputId = useId();

  return (
    <label
      htmlFor={inputId}
      className="flex cursor-pointer items-start gap-2.5 text-sm text-muted-foreground"
    >
      <input
        ref={ref}
        id={inputId}
        type="checkbox"
        className={cn(
          "mt-0.5 size-4 shrink-0 rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          className,
        )}
        {...rest}
      />
      {label}
    </label>
  );
});

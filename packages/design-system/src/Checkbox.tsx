import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { Check } from "lucide-react";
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
      className="group flex cursor-pointer items-start gap-3 text-sm text-foreground"
    >
      <span className="relative mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-[7px] border-[1.5px] border-input bg-card transition-colors group-has-[:checked]:border-primary group-has-[:checked]:bg-primary group-has-[:focus-visible]:ring-2 group-has-[:focus-visible]:ring-ring group-has-[:focus-visible]:ring-offset-2 group-has-[:focus-visible]:ring-offset-background">
        <Check
          size={15}
          strokeWidth={3}
          aria-hidden="true"
          className="text-primary-foreground opacity-0 group-has-[:checked]:opacity-100"
        />
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className={cn("absolute inset-0 size-full cursor-pointer opacity-0", className)}
          {...rest}
        />
      </span>
      {label}
    </label>
  );
});

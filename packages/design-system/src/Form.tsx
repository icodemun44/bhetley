import type { FormHTMLAttributes, ReactNode } from "react";
import { cn } from "./lib/cn.js";

export interface FormProps extends FormHTMLAttributes<HTMLFormElement> {
  children: ReactNode;
}

export function Form({ className, children, ...rest }: FormProps) {
  return (
    <form className={cn("flex flex-col gap-4", className)} {...rest}>
      {children}
    </form>
  );
}

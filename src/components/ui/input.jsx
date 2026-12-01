import { useFieldControl } from "@/components/shared/FieldContext.jsx";
import { farmDateLabel } from "@/lib/farmDate.js";
import * as React from "react"

import { cn } from "@/lib/utils"

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  const field = useFieldControl(props);
  const input = (
    <input
      type={type}
      className={cn(
        "flex h-11 w-full rounded-lg border border-input bg-card px-3 py-1 text-base text-foreground transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-primary/60 focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ",
        className
      )}
      ref={ref}
      {...field}
      {...props} />
  );
  if (type !== "date") return input;
  return (
    <span className="farm-date-field">
      {input}
      <span className="farm-date-label" aria-hidden="true">
        {props.value ? farmDateLabel(props.value) : "Choose date"}
      </span>
    </span>
  );
})
Input.displayName = "Input"

export { Input }

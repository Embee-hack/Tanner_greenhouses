import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function RecordActions({
  onEdit,
  onDelete,
  editLabel = "Edit",
  deleteLabel = "Delete",
  extraActions = [],
  align = "end",
  ariaLabel = "Record actions",
  inline = false,
}) {
  const hasPrimaryActions = Boolean(onEdit || onDelete);
  if (inline) return <div className="flex flex-wrap items-center gap-2" aria-label={ariaLabel}>
    {extraActions.map((action, index) => { const Icon = action.icon; return <Button type="button" key={action.key || action.label || index} variant={action.destructive ? 'destructive' : 'outline'} onClick={action.onSelect}>{Icon && <Icon />}{action.label}</Button>; })}
    {onEdit && <Button type="button" onClick={onEdit}><Pencil />{editLabel}</Button>}
    {onDelete && <Button type="button" variant="destructive" onClick={onDelete}><Trash2 />{deleteLabel}</Button>}
  </div>;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 rounded-lg text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          aria-label={ariaLabel}
          onClick={(event) => event.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-44">
        {extraActions.map((action, index) => {
          const Icon = action.icon;
          return (
            <DropdownMenuItem
              key={action.key || action.label || index}
              onSelect={action.onSelect}
              className={action.destructive ? "text-danger focus:text-danger" : undefined}
            >
              {Icon ? <Icon className="h-4 w-4" /> : null}
              {action.label}
            </DropdownMenuItem>
          );
        })}
        {extraActions.length > 0 && hasPrimaryActions ? <DropdownMenuSeparator /> : null}
        {onEdit ? (
          <DropdownMenuItem onSelect={() => requestAnimationFrame(() => onEdit())}>
            <Pencil className="h-4 w-4" />
            {editLabel}
          </DropdownMenuItem>
        ) : null}
        {onDelete ? (
          <DropdownMenuItem onSelect={() => requestAnimationFrame(() => onDelete())} className="text-danger focus:text-danger">
            <Trash2 className="h-4 w-4" />
            {deleteLabel}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function EmptyGridPlaceholder() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
      <p className="text-sm">No services open</p>
      <p className="text-xs">Click a dock icon to open one</p>
    </div>
  );
}

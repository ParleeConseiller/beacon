import { DropDirection } from '@shared/layout-tree';
import { cn } from '../../lib/cn';

interface DropZonePreviewProps {
  direction: DropDirection;
}

const ZONE_CLASSNAMES: Record<DropDirection, string> = {
  [DropDirection.Top]: 'inset-x-0 top-0 h-1/2',
  [DropDirection.Bottom]: 'inset-x-0 bottom-0 h-1/2',
  [DropDirection.Left]: 'inset-y-0 left-0 w-1/2',
  [DropDirection.Right]: 'inset-y-0 right-0 w-1/2',
  [DropDirection.OuterTop]: 'inset-x-0 top-0 h-[15%]',
  [DropDirection.OuterBottom]: 'inset-x-0 bottom-0 h-[15%]',
  [DropDirection.OuterLeft]: 'inset-y-0 left-0 w-[15%]',
  [DropDirection.OuterRight]: 'inset-y-0 right-0 w-[15%]',
  [DropDirection.Center]: 'inset-2',
};

/** Accent-colored preview box showing where a dragged tile would land. Geometry semantics
 *  (which zone maps to which box) come entirely from determineDropDirection in layout-tree.ts. */
export function DropZonePreview({ direction }: DropZonePreviewProps) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute rounded-md border-2 border-accent bg-accent/25',
        ZONE_CLASSNAMES[direction],
      )}
    />
  );
}

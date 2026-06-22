import { SERVICE_ICONS_RAW } from '../../assets/services/raw';
import { cn } from '../../lib/cn';

interface ServiceIconProps {
  iconId: string;
  borderColor?: string;
  internalColor?: string;
  className?: string;
}

/** Renders a service's icon as real inline SVG (not <img src>), so the icon's own
 *  `var(--service-icon-border/internal, currentColor)` references can pick up these per-service
 *  colors — an <img>-loaded SVG is an isolated document that no host CSS can reach into. Falls
 *  back to `currentColor` for both when unset, i.e. today's default look (inherits the button's
 *  text color class). */
export function ServiceIcon({ iconId, borderColor, internalColor, className }: ServiceIconProps) {
  const markup = SERVICE_ICONS_RAW[iconId];
  if (!markup) return null;

  return (
    <span
      aria-hidden="true"
      className={cn('service-icon inline-block', className)}
      style={
        {
          '--service-icon-border': borderColor,
          '--service-icon-internal': internalColor,
        } as React.CSSProperties
      }
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

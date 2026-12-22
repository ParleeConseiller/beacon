import { RotateCw } from 'lucide-react';
import { useLoadErrorStore } from '../../stores/useLoadErrorStore';
import { useWarmPoolStore } from '../../stores/useWarmPoolStore';
import { Button } from '../ui/button';

interface LoadErrorOverlayProps {
  warmKey: string;
  serviceName: string;
}

export function LoadErrorOverlay({ warmKey, serviceName }: LoadErrorOverlayProps) {
  const error = useLoadErrorStore((state) => state.errors[warmKey]);
  if (!error) return null;

  return (
    <div
      role="alert"
      className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background p-4 text-center"
    >
      <p className="text-sm text-foreground">
        {error.kind === 'crashed' ? `${serviceName} stopped working` : `${serviceName} couldn't load`}
      </p>
      {error.detail && <p className="text-xs text-muted-foreground">{error.detail}</p>}
      <Button
        variant="outline"
        className="h-8"
        onClick={() => useWarmPoolStore.getState().getWebviewRef(warmKey)?.reload()}
      >
        <RotateCw className="h-3.5 w-3.5" />
        Reload
      </Button>
    </div>
  );
}

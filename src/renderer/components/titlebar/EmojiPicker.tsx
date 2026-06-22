import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';

const EMOJI_OPTIONS = [
  '🏠', '💼', '👤', '👥', '🎮', '📚', '💬', '📧',
  '📅', '🤖', '⭐', '🔥', '🚀', '💡', '🎯', '📌',
  '🔒', '🌐', '💰', '🎨', '🎵', '📷', '🛠️', '❤️',
  '✅', '⚡', '🌙', '☀️', '🍕', '✈️', '🏖️', '🎓',
];

interface EmojiPickerProps {
  value: string | undefined;
  onChange: (icon: string | undefined) => void;
  children: React.ReactNode;
}

/** Popover-based emoji picker for a tab's icon. `children` is the trigger element — typically the
 *  tab's current icon glyph or a placeholder, already living inside the tab pill's `no-drag`
 *  region. */
export function EmojiPicker({ value, onChange, children }: EmojiPickerProps) {
  return (
    <Popover>
      <PopoverTrigger asChild onClick={(event) => event.stopPropagation()}>
        {children}
      </PopoverTrigger>
      <PopoverContent className="w-56">
        <div className="grid grid-cols-8 gap-1">
          {EMOJI_OPTIONS.map((emoji) => (
            <button
              key={emoji}
              onClick={() => onChange(emoji)}
              className="flex h-6 w-6 items-center justify-center rounded text-sm hover:bg-glass-hover"
            >
              {emoji}
            </button>
          ))}
        </div>
        {value && (
          <button
            onClick={() => onChange(undefined)}
            className="mt-2 w-full rounded px-2 py-1 text-xs text-muted-foreground hover:bg-glass-hover hover:text-foreground"
          >
            Remove icon
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useTabsStore } from '../../stores/useTabsStore';
import { cn } from '../../lib/cn';
import { EmojiPicker } from './EmojiPicker';

/** Tab pills + "+" button, rendered inside TitleBar's draggable strip. `no-drag` is applied to
 *  each interactive element individually (not to this component's root container) — a `flex`
 *  root div with no explicit width is still a block-level box that expands to fill its parent,
 *  so putting `no-drag` there would have covered the entire empty space around the pills too,
 *  not just the pills themselves, making most of the title bar undraggable. `inline-flex` here
 *  keeps the root shrink-wrapped to its content so there's no such "invisible" no-drag area. */
const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties;

export function TabBar() {
  const tabs = useTabsStore((state) => state.tabs);
  const activeTabId = useTabsStore((state) => state.activeTabId);
  const createTab = useTabsStore((state) => state.createTab);
  const closeTab = useTabsStore((state) => state.closeTab);
  const switchTab = useTabsStore((state) => state.switchTab);
  const renameTab = useTabsStore((state) => state.renameTab);
  const setTabIcon = useTabsStore((state) => state.setTabIcon);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  function startEditing(tabId: string, currentName: string): void {
    setEditingId(tabId);
    setEditValue(currentName);
  }

  function commitEdit(tabId: string): void {
    if (editValue.trim()) renameTab(tabId, editValue.trim());
    setEditingId(null);
  }

  return (
    <div className="inline-flex h-full items-center gap-1">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            onClick={() => switchTab(tab.id)}
            onDoubleClick={() => startEditing(tab.id, tab.name)}
            style={noDrag}
            className={cn(
              'group flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs transition-colors',
              isActive ? 'bg-glass-hover text-foreground' : 'text-muted-foreground hover:bg-glass-hover/60',
            )}
          >
            <EmojiPicker value={tab.icon} onChange={(icon) => setTabIcon(tab.id, icon)}>
              <span
                role="button"
                aria-label={`Set icon for ${tab.name}`}
                className={cn(
                  'flex h-4 w-4 flex-shrink-0 items-center justify-center text-sm leading-none',
                  !tab.icon && 'rounded-full border border-dashed border-current opacity-40',
                )}
              >
                {tab.icon ?? ''}
              </span>
            </EmojiPicker>
            {editingId === tab.id ? (
              <input
                autoFocus
                value={editValue}
                onChange={(event) => setEditValue(event.target.value)}
                onBlur={() => commitEdit(tab.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitEdit(tab.id);
                  if (event.key === 'Escape') setEditingId(null);
                }}
                className="w-20 bg-transparent text-xs text-foreground outline-none"
              />
            ) : (
              <span className="max-w-[120px] truncate">{tab.name}</span>
            )}
            {tabs.length > 1 && (
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  closeTab(tab.id);
                }}
                aria-label={`Close ${tab.name}`}
                className="opacity-0 transition-opacity group-hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
      <button
        onClick={() => createTab()}
        aria-label="New tab"
        style={noDrag}
        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-glass-hover hover:text-foreground"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

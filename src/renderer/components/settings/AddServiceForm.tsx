import { useState, type FormEvent } from 'react';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { SERVICE_ICONS } from '../../assets/services';
import { useServicesStore } from '../../stores/useServicesStore';

export function AddServiceForm() {
  const services = useServicesStore((state) => state.services);
  const addService = useServicesStore((state) => state.addService);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [icon, setIcon] = useState('');

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    if (!name.trim() || !url.trim()) return;

    addService({
      name: name.trim(),
      url: url.trim(),
      icon,
      enabled: true,
      preload: true,
      order: services.length,
      isCustom: true,
    });

    setName('');
    setUrl('');
    setIcon('');
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 border-t border-glass-border pt-3">
      <p className="text-xs font-medium text-muted-foreground">Add a custom service</p>
      <Input placeholder="Name" value={name} onChange={(event) => setName(event.target.value)} />
      <Input
        placeholder="https://..."
        value={url}
        onChange={(event) => setUrl(event.target.value)}
      />
      <select
        value={icon}
        onChange={(event) => setIcon(event.target.value)}
        className="h-9 rounded-lg border border-glass-border bg-glass-hover px-3 text-sm text-foreground"
      >
        <option value="">No icon (use initials)</option>
        {Object.keys(SERVICE_ICONS).map((key) => (
          <option key={key} value={key}>
            {key}
          </option>
        ))}
      </select>
      <Button type="submit" disabled={!name.trim() || !url.trim()}>
        Add service
      </Button>
    </form>
  );
}

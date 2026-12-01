import React, { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button';
import { AVAILABLE_ICON_NAMES, getLucideIcon } from '../../../shared/ui/IconMap';
import { Input } from '../../../shared/ui/Input';
import { Modal } from '../../../shared/ui/Modal';
import { cn } from '../../../shared/utils/cn';
import type { Workspace } from '../schema';
import type { WorkspaceDraftInput } from '../store';

interface WorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  editingWorkspace?: Workspace | null;
  onSubmit: (draft: WorkspaceDraftInput) => void;
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  open,
  onClose,
  editingWorkspace,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('LayoutGrid');
  const [error, setError] = useState('');

  const editingWsId = editingWorkspace?.id ?? null;

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingWorkspace) {
      setName(editingWorkspace.name);
      setIcon(editingWorkspace.icon);
    } else {
      setName('');
      setIcon('LayoutGrid');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingWsId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('نام فضای کاری الزامی است.');
      return;
    }
    onSubmit({ name: cleanName.slice(0, 40), icon });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingWorkspace ? 'ویرایش فضای کاری' : 'فضای کاری جدید'}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="نام فضای کاری"
          placeholder="مثلاً پروژه‌ها یا ترید"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={error}
          autoFocus
        />

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-ink-secondary">
            آیکون
          </span>
          <div className="grid max-h-40 grid-cols-6 gap-1.5 overflow-y-auto rounded-xl border border-border bg-surface-subtle/60 p-2">
            {AVAILABLE_ICON_NAMES.map((iconName) => {
              const IconComp = getLucideIcon(iconName);
              return (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setIcon(iconName)}
                  title={iconName}
                  className={cn(
                    'flex h-9 items-center justify-center rounded-lg border transition cursor-pointer',
                    icon === iconName
                      ? 'border-accent-border bg-accent-soft text-accent-ink'
                      : 'border-border bg-surface text-ink-muted hover:text-ink'
                  )}
                >
                  <IconComp className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            انصراف
          </Button>
          <Button variant="primary" type="submit">
            {editingWorkspace ? 'ذخیره' : 'ایجاد فضای کاری'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

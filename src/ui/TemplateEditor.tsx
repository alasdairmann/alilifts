import { useState } from 'react';
import type { Template } from '../shared/model';
import { put, remove } from '../store';
import { Dialog, Sheet } from './common';
import { Editor } from './Editor';
import { IconX } from './icons';

export function TemplateEditor({ initial, isNew, onClose }: { initial: Template; isNew?: boolean; onClose: () => void }) {
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(!!isNew);
  const [ask, setAsk] = useState<null | 'discard' | 'delete'>(null);
  const save = async () => {
    await put('templates', { ...draft, name: draft.name.trim() || 'New Template' });
    onClose();
  };
  return (
    <Sheet>
      <Editor
        mode="template"
        value={draft}
        onChange={(v) => {
          setDraft(v);
          setDirty(true);
        }}
        bar={
          <div className="editor-bar">
            <button aria-label="Close" onClick={() => (dirty ? setAsk('discard') : onClose())}>
              <IconX />
            </button>
            <div className="clock">{isNew ? 'New Template' : 'Edit Template'}</div>
            <button className="btn primary sm" onClick={save}>
              Save
            </button>
          </div>
        }
        footer={
          !isNew && (
            <button className="btn danger block" onClick={() => setAsk('delete')}>
              Delete Template
            </button>
          )
        }
      />
      {ask === 'discard' && (
        <Dialog
          title="Discard changes?"
          onClose={() => setAsk(null)}
          actions={[
            { label: 'Discard', kind: 'danger', onClick: onClose },
            { label: 'Keep Editing', onClick: () => setAsk(null) },
          ]}
        />
      )}
      {ask === 'delete' && (
        <Dialog
          title={`Delete ${initial.name}?`}
          text="Past workouts started from it are kept."
          onClose={() => setAsk(null)}
          actions={[
            {
              label: 'Delete Template',
              kind: 'danger',
              onClick: () => {
                void remove('templates', initial);
                onClose();
              },
            },
            { label: 'Cancel', onClick: () => setAsk(null) },
          ]}
        />
      )}
    </Sheet>
  );
}

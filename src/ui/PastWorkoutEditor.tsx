import { useState } from 'react';
import type { Workout } from '../shared/model';
import { put, remove } from '../store';
import { Dialog, Sheet, fmtDateTime, fmtMinutes } from './common';
import { Editor } from './Editor';
import { GymTags } from './Gyms';
import { IconCal, IconClock, IconX } from './icons';

export function PastWorkoutEditor({ initial, onClose }: { initial: Workout; onClose: () => void }) {
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [ask, setAsk] = useState<null | 'discard' | 'delete'>(null);
  return (
    <Sheet>
      <Editor
        mode="past"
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
            <div className="clock">Edit Workout</div>
            <button
              className="btn primary sm"
              onClick={async () => {
                if (dirty) await put('workouts', draft);
                onClose();
              }}
            >
              Save
            </button>
          </div>
        }
        titleExtra={
          <>
            <GymTags
              value={draft.gym}
              onChange={(gym) => {
                setDraft({ ...draft, gym });
                setDirty(true);
              }}
            />
            <div className="meta-line">
              <IconCal /> {fmtDateTime(draft.startedAt)}
            </div>
            <div className="meta-line">
              <IconClock /> {fmtMinutes(draft.durationMinutes)}
            </div>
          </>
        }
        footer={
          <button className="btn danger block" onClick={() => setAsk('delete')}>
            Delete Workout
          </button>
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
          title="Delete workout?"
          onClose={() => setAsk(null)}
          actions={[
            {
              label: 'Delete Workout',
              kind: 'danger',
              onClick: () => {
                void remove('workouts', initial);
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

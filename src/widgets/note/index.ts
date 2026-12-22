import { defineWidget } from '../../sdk';
import { noteManifest } from './manifest';
import type { NoteWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { NoteEditor } from './Editor';

export default defineWidget<NoteWidgetData>({
  manifest: noteManifest,
  defaultData: {
    content: 'Keep it simple, make it tactile.',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: NoteEditor,
});

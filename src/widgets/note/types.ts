export type NoteFont = 'sans' | 'serif' | 'mono';

export interface NoteWidgetData {
  title?: string;
  content: string;
  footer?: string;
  paper?: 'white' | 'butter';
  font?: NoteFont;
}

export type EditorFileName = 'index.html' | 'styles.css' | 'script.js';

export type EditorLanguage = 'html' | 'css' | 'javascript';

export type EditorYTextKey = 'html' | 'css' | 'javascript';

export const FILE_TO_YTEXT_KEY: Record<EditorFileName, EditorYTextKey> = {
  'index.html': 'html',
  'styles.css': 'css',
  'script.js': 'javascript',
};

export interface EditorFile {
  name: EditorFileName;
  language: EditorLanguage;
  yTextKey: EditorYTextKey;
  label: string;
  content: string;
}

export interface EditorState {
  activeFile: EditorFileName;
  files: Record<EditorFileName, EditorFile>;
  theme: 'vs-dark' | 'light';
  fontSize: number;
}

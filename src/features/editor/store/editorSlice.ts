import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { EditorFile, EditorFileName, EditorState } from '../types/editor_types';

/**
 * Los archivos del editor inician vacíos en el cliente para evitar que el frontend
 * inserte plantillas por defecto o duplique texto en Y.Text.
 * La hidratación inicial ocurre exclusivamente en el backend al inicializar la sesión desde ArchivoProyecto.
 */
const DEFAULT_FILES: Record<EditorFileName, EditorFile> = {
  'index.html': {
    name: 'index.html',
    language: 'html',
    yTextKey: 'html',
    label: 'index.html',
    content: '',
  },
  'styles.css': {
    name: 'styles.css',
    language: 'css',
    yTextKey: 'css',
    label: 'styles.css',
    content: '',
  },
  'script.js': {
    name: 'script.js',
    language: 'javascript',
    yTextKey: 'javascript',
    label: 'script.js',
    content: '',
  },
};

const initialState: EditorState = {
  activeFile: 'index.html',
  files: DEFAULT_FILES,
  theme: 'vs-dark',
  fontSize: 14,
};

export const editorSlice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    setActiveFile: (state, action: PayloadAction<EditorFileName>) => {
      state.activeFile = action.payload;
    },
    updateFileContent: (
      state,
      action: PayloadAction<{ fileName: EditorFileName; content: string }>
    ) => {
      const { fileName, content } = action.payload;
      if (state.files[fileName] && state.files[fileName].content !== content) {
        state.files[fileName].content = content;
      }
    },
    setEditorTheme: (state, action: PayloadAction<'vs-dark' | 'light'>) => {
      state.theme = action.payload;
    },
    resetEditorFiles: (state) => {
      state.files = DEFAULT_FILES;
      state.activeFile = 'index.html';
    },
  },
});

export const {
  setActiveFile,
  updateFileContent,
  setEditorTheme,
  resetEditorFiles,
} = editorSlice.actions;

export const editorReducer = editorSlice.reducer;
export default editorReducer;

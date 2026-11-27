import { useCallback, useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { MonacoBinding } from 'y-monaco';
import { YJS_WS_BASE_URL } from '../../../core/const/api_routes';
import { getAccessToken } from '../../../core/config/jwt_manage';
import { useAppDispatch } from '../../../core/hooks/redux_hooks';
import { updateFileContent, resetEditorFiles } from '../store/editorSlice';
import { setSyncLatencyMs } from '../../presence/store/presenceSlice';
import { getOrCreateSessionYDoc, destroySessionYDoc } from '../../preview/utils/yjsDocRegistry';
import { FILE_TO_YTEXT_KEY, type EditorFileName } from '../types/editor_types';

interface UseYjsMonacoOptions {
  sessionId?: string;
  activeFile: EditorFileName;
  editorInstance: unknown | null;
  userId?: string;
  userName?: string;
}

interface MonacoModelLike {
  uri?: { path?: string };
  getValue?: () => string;
  setValue?: (value: string) => void;
}

interface MonacoEditorLike {
  getModel?: () => MonacoModelLike | null;
  onDidChangeModel?: (listener: () => void) => { dispose: () => void };
}

const FILE_ENTRIES: Array<[EditorFileName, 'html' | 'css' | 'javascript']> = [
  ['index.html', 'html'],
  ['styles.css', 'css'],
  ['script.js', 'javascript'],
];

/**
 * Referencia activa registrada por la instancia montada de useYjsMonaco
 * para permitir que el panel de IA invoque `applyCodeToActiveFile(newCode)`
 * directamente sobre la instancia activa de Y.Doc, Y.Text y Monaco.
 */
let activeApplyCodeHandler: ((newCode: string) => string) | null = null;

/**
 * Limpia posibles bloques markdown que devuelva el modelo de IA
 * (elimina fences como ```html, ```css, ```javascript, ```js y ``` al inicio y final).
 */
export const sanitizeAICodeBlock = (rawCode: string): string => {
  if (!rawCode) {
    return '';
  }

  let cleaned = rawCode.trim();

  // 1. Si todo el texto viene envuelto en un bloque ```lang ... ```
  const fencedBlockRegex =
    /^```(?:html|css|javascript|js|ts|typescript|[a-zA-Z0-9_-]*)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i;
  const fullMatch = cleaned.match(fencedBlockRegex);
  if (fullMatch && typeof fullMatch[1] === 'string') {
    return fullMatch[1].trim();
  }

  // 2. Si el modelo incluyó texto antes/después de un bloque ```lang ... ```
  const embeddedFenceRegex =
    /```(?:html|css|javascript|js|ts|typescript|[a-zA-Z0-9_-]*)?\s*\r?\n([\s\S]*?)\r?\n?```/i;
  const embeddedMatch = cleaned.match(embeddedFenceRegex);
  if (embeddedMatch && typeof embeddedMatch[1] === 'string') {
    return embeddedMatch[1].trim();
  }

  // 3. Fallback: eliminar fences iniciales y finales sueltos
  cleaned = cleaned
    .replace(/^```(?:html|css|javascript|js|ts|typescript|[a-zA-Z0-9_-]*)?\s*\r?\n?/i, '')
    .replace(/\r?\n?```\s*$/i, '')
    .trim();

  return cleaned;
};

/**
 * Función `applyCodeToActiveFile(newCode: string)` que opera directamente sobre la instancia
 * activa de Y.Doc y el Y.Text del archivo seleccionado ('html', 'css' o 'javascript')
 * dentro de una transacción CRDT atómica.
 */
export const applyCodeToActiveFile = (
  newCode: string,
  fallbackSessionId?: string,
  fallbackActiveFile: EditorFileName = 'index.html'
): string => {
  if (activeApplyCodeHandler) {
    return activeApplyCodeHandler(newCode);
  }

  const cleanCode = sanitizeAICodeBlock(newCode);
  const yTextKey = FILE_TO_YTEXT_KEY[fallbackActiveFile] || 'html';

  if (fallbackSessionId) {
    const ydoc = getOrCreateSessionYDoc(fallbackSessionId);
    const yText = ydoc.getText(yTextKey);
    ydoc.transact(() => {
      yText.delete(0, yText.length);
      yText.insert(0, cleanCode);
    });
  }

  return cleanCode;
};

export const applyCodeToSessionActiveFile = (
  sessionId: string | undefined,
  activeFile: EditorFileName,
  newCode: string
): string => applyCodeToActiveFile(newCode, sessionId, activeFile);

/**
 * Hook que administra la conexión Yjs (WebsocketProvider) y el enlace exclusivo de y-monaco (MonacoBinding):
 * - Usa exactamente las tres llaves CRDT separadas: ydoc.getText('html'), ydoc.getText('css') y ydoc.getText('javascript').
 * - Compatible con React 19 StrictMode: destruye un Y.Doc previo antes de crear un nuevo WebsocketProvider
 *   para evitar duplicación al reconectar o desmontar/montar en desarrollo.
 * - Vincula MonacoBinding exclusivamente al Y.Text del archivo activo y lo destruye limpiamente al cambiar de pestaña.
 * - Expone `applyCodeToActiveFile(newCode: string)` para reemplazar de forma atómica el Y.Text activo.
 */
export const useYjsMonaco = ({
  sessionId,
  activeFile,
  editorInstance,
  userId,
  userName,
}: UseYjsMonacoOptions) => {
  const dispatch = useAppDispatch();
  const [yjsSynced, setYjsSynced] = useState(false);
  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const bindingRef = useRef<MonacoBinding | null>(null);
  const editorInstanceRef = useRef<unknown | null>(editorInstance);
  editorInstanceRef.current = editorInstance;

  const userNameRef = useRef<string | undefined>(userName);
  userNameRef.current = userName;

  const handleApplyCodeToActiveFile = useCallback(
    (newCode: string): string => {
      const cleanCode = sanitizeAICodeBlock(newCode);
      const yTextKey = FILE_TO_YTEXT_KEY[activeFile] || 'html';
      const ydoc =
        ydocRef.current ?? (sessionId ? getOrCreateSessionYDoc(sessionId) : null);

      if (ydoc) {
        const yText = ydoc.getText(yTextKey);
        ydoc.transact(() => {
          yText.delete(0, yText.length);
          yText.insert(0, cleanCode);
        });
      }

      // Si MonacoBinding aún no estaba adjunto al modelo activo, asegurar actualización inmediata en Monaco
      const editor = editorInstanceRef.current as MonacoEditorLike | null;
      const model = editor?.getModel?.();
      if (
        !bindingRef.current &&
        model &&
        typeof model.getValue === 'function' &&
        typeof model.setValue === 'function' &&
        model.getValue() !== cleanCode
      ) {
        model.setValue(cleanCode);
      }

      dispatch(
        updateFileContent({
          fileName: activeFile,
          content: cleanCode,
        })
      );

      return cleanCode;
    },
    [activeFile, sessionId, dispatch]
  );

  // Registrar el handler activo para que AIAssistantPanel pueda invocarlo directamente
  useEffect(() => {
    activeApplyCodeHandler = handleApplyCodeToActiveFile;
    return () => {
      if (activeApplyCodeHandler === handleApplyCodeToActiveFile) {
        activeApplyCodeHandler = null;
      }
    };
  }, [handleApplyCodeToActiveFile]);

  // 1. Inicializar Y.Doc limpio y WebsocketProvider por sesión en /yjs-ws
  useEffect(() => {
    if (!sessionId) {
      return;
    }

    // Limpiar cualquier Y.Doc previo de esta sesión para evitar acumulación en React 19 StrictMode o re-entradas
    destroySessionYDoc(sessionId);
    dispatch(resetEditorFiles());

    const ydoc = getOrCreateSessionYDoc(sessionId);
    ydocRef.current = ydoc;

    const token = getAccessToken() || '';
    const params: Record<string, string> = {};
    if (token) {
      params.token = token;
    }
    if (userId) {
      params.userId = userId;
    }

    const startTime = performance.now();
    const provider = new WebsocketProvider(YJS_WS_BASE_URL, sessionId, ydoc, {
      connect: true,
      params,
    });
    providerRef.current = provider;

    provider.awareness.setLocalStateField('user', {
      name: userNameRef.current || 'Colaborador',
      color: '#3b82f6',
    });

    const handleStatus = (event: { status: string }) => {
      const isConnected = event.status === 'connected';
      setYjsSynced(isConnected);
      if (isConnected) {
        const elapsed = Math.max(5, Math.min(180, Math.round(performance.now() - startTime)));
        dispatch(setSyncLatencyMs(elapsed));
      }
    };

    provider.on('status', handleStatus);

    // Sincronizar de forma unidireccional (Y.Text -> Redux) únicamente para lectura de Preview y Asistente IA,
    // sin pasar nunca value={...} ni onChange al componente MonacoEditor
    const observers = FILE_ENTRIES.map(([fileName, yKey]) => {
      const ytext = ydoc.getText(yKey);
      const syncToRedux = () => {
        dispatch(
          updateFileContent({
            fileName,
            content: ytext.toString(),
          })
        );
      };
      ytext.observe(syncToRedux);
      syncToRedux();
      return { ytext, syncToRedux };
    });

    const handleForceDisconnect = (event: Event) => {
      const customEvent = event as CustomEvent<{ sessionId?: string }>;
      if (!customEvent.detail?.sessionId || customEvent.detail.sessionId === sessionId) {
        try {
          if (bindingRef.current) {
            bindingRef.current.destroy();
            bindingRef.current = null;
          }
          provider.shouldConnect = false;
          provider.disconnect();
          provider.destroy();
          destroySessionYDoc(sessionId);
          setYjsSynced(false);
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('yjs:force-disconnect', handleForceDisconnect);

    return () => {
      window.removeEventListener('yjs:force-disconnect', handleForceDisconnect);
      observers.forEach(({ ytext, syncToRedux }) => ytext.unobserve(syncToRedux));
      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }
      try {
        provider.off('status', handleStatus);
        provider.shouldConnect = false;
        provider.disconnect();
        provider.destroy();
      } catch {
        // ignore
      }
      destroySessionYDoc(sessionId);
      providerRef.current = null;
      ydocRef.current = null;
      setYjsSynced(false);
    };
  }, [sessionId, userId, dispatch]);

  // Actualizar el nombre de usuario en awareness sin recrear el WebsocketProvider
  useEffect(() => {
    if (providerRef.current && userName) {
      providerRef.current.awareness.setLocalStateField('user', {
        name: userName,
        color: '#3b82f6',
      });
    }
  }, [userName]);

  // 2. Vincular el modelo activo de Monaco exclusivamente con el Y.Text correspondiente ('html' | 'css' | 'javascript')
  useEffect(() => {
    if (!editorInstance || !ydocRef.current || !providerRef.current) {
      return;
    }

    const editor = editorInstance as MonacoEditorLike;
    const yTextKey = FILE_TO_YTEXT_KEY[activeFile] || 'html';

    const bindActiveModel = () => {
      if (!ydocRef.current || !providerRef.current) {
        return;
      }

      const model = editor.getModel?.();
      if (!model) {
        return;
      }

      // Si el modelo tiene URI con path, verificar que corresponda al archivo activo antes de enlazar
      const modelPath = model.uri?.path;
      if (modelPath && !modelPath.endsWith(`/${yTextKey}`) && modelPath !== yTextKey) {
        return;
      }

      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }

      const ytext = ydocRef.current.getText(yTextKey);
      const binding = new MonacoBinding(
        ytext,
        model as never,
        new Set([editorInstance as never]),
        providerRef.current.awareness
      );
      bindingRef.current = binding;
    };

    bindActiveModel();

    const modelChangeDisposable = editor.onDidChangeModel?.(() => {
      bindActiveModel();
    });

    return () => {
      modelChangeDisposable?.dispose?.();
      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }
    };
  }, [editorInstance, activeFile, sessionId]);

  return { yjsSynced, applyCodeToActiveFile: handleApplyCodeToActiveFile };
};

export default useYjsMonaco;

import { useEffect, useRef, useState } from 'react';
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

const FILE_entries: Array<[EditorFileName, 'html' | 'css' | 'javascript']> = [
  ['index.html', 'html'],
  ['styles.css', 'css'],
  ['script.js', 'javascript'],
];

/**
 * Hook que administra la conexión Yjs (WebsocketProvider) y el enlace exclusivo de y-monaco (MonacoBinding):
 * - Usa exactamente las tres llaves CRDT separadas: ydoc.getText('html'), ydoc.getText('css') y ydoc.getText('javascript').
 * - Compatible con React 19 StrictMode: destruye un Y.Doc previo antes de crear un nuevo WebsocketProvider
 *   para evitar duplicación al reconectar o desmontar/montar en desarrollo.
 * - Vincula MonacoBinding exclusivamente al Y.Text del archivo activo y lo destruye limpiamente al cambiar de pestaña.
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
  const userNameRef = useRef<string | undefined>(userName);
  userNameRef.current = userName;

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
    const observers = FILE_entries.map(([fileName, yKey]) => {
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

    const editor = editorInstance as {
      getModel?: () => unknown;
    };
    const model = editor.getModel?.();
    if (!model) {
      return;
    }

    if (bindingRef.current) {
      bindingRef.current.destroy();
      bindingRef.current = null;
    }

    const yTextKey = FILE_TO_YTEXT_KEY[activeFile];
    const ytext = ydocRef.current.getText(yTextKey);

    const binding = new MonacoBinding(
      ytext,
      model as never,
      new Set([editorInstance as never]),
      providerRef.current.awareness
    );
    bindingRef.current = binding;

    return () => {
      binding.destroy();
      if (bindingRef.current === binding) {
        bindingRef.current = null;
      }
    };
  }, [editorInstance, activeFile, sessionId]);

  return { yjsSynced };
};

export default useYjsMonaco;

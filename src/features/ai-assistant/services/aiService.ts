import api from '../../../core/config/api_manage';
import { API_ROUTES } from '../../../core/const/api_routes';
import type { SuccessResponse } from '../../../core/model/success_response';
import type { AISuggestPayload, AISuggestionModel } from '../types/ai_types';
import type { EditorLanguage } from '../../editor/types/editor_types';

const normalizeLanguage = (lang?: string): EditorLanguage => {
  const normalized = (lang || 'html').toLowerCase().trim();
  if (normalized === 'css') return 'css';
  if (normalized === 'javascript' || normalized === 'js') return 'javascript';
  return 'html';
};

export const aiService = {
  suggestCode: async (payload: AISuggestPayload): Promise<AISuggestionModel> => {
    const validLanguage = normalizeLanguage(payload.lenguaje);
    const safeContext =
      typeof payload.contextoCodigo === 'string' && payload.contextoCodigo.trim().length > 0
        ? payload.contextoCodigo
        : `/* Código ${validLanguage} */`;
    const safePrompt =
      typeof payload.promptUsuario === 'string' && payload.promptUsuario.trim().length > 0
        ? payload.promptUsuario.trim()
        : `Optimiza y mejora el siguiente código ${validLanguage.toUpperCase()}.`;

    const requestBody: AISuggestPayload = {
      contextoCodigo: safeContext,
      lenguaje: validLanguage,
      promptUsuario: safePrompt,
      ...(payload.sesionId ? { sesionId: payload.sesionId } : {}),
    };

    const response = await api.post<
      SuccessResponse<AISuggestionModel> & {
        body?: { data?: AISuggestionModel; message?: string };
        sugerencia?: string;
        respuesta?: string;
      }
    >(API_ROUTES.AI_SUGGEST, requestBody, {
      timeout: 125000,
    });

    const raw = response.data;
    const rawData =
      raw?.data ??
      raw?.body?.data ??
      (typeof raw === 'object' && raw !== null && ('sugerencia' in raw || 'respuesta' in raw)
        ? (raw as unknown as Partial<AISuggestionModel>)
        : null);

    const rawRecord = rawData as unknown as Record<string, unknown> | null;

    const textResult =
      rawData?.sugerencia ||
      rawData?.respuesta ||
      (typeof rawRecord?.response === 'string' ? String(rawRecord.response) : '') ||
      (typeof raw?.sugerencia === 'string' ? raw.sugerencia : '') ||
      (typeof raw?.respuesta === 'string' ? raw.respuesta : '');

    if (!rawData && !textResult) {
      throw new Error(
        raw?.message || raw?.body?.message || 'No se pudo obtener la sugerencia de IA'
      );
    }

    return {
      id: rawData?.id || `ai-${Date.now()}`,
      sesionId: rawData?.sesionId || payload.sesionId || '',
      usuarioId: rawData?.usuarioId || '',
      prompt: rawData?.prompt || safePrompt,
      respuesta: textResult,
      sugerencia: textResult,
      lenguaje: normalizeLanguage(rawData?.lenguaje || validLanguage),
      createdAt: rawData?.createdAt || new Date().toISOString(),
    };
  },
};

export default aiService;

import React, { useState } from 'react';
import {
  Paper,
  Box,
  Typography,
  TextField,
  Button,
  Alert,
  AlertTitle,
  CircularProgress,
  Chip,
  LinearProgress,
} from '@mui/material';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import { useAppDispatch, useAppSelector } from '../../../core/hooks/redux_hooks';
import {
  requestAISuggestion,
  clearAISuggestion,
  clearAIError,
  handleApiError,
  AI_RATE_LIMIT_ALERT_MESSAGE,
} from '../store/aiSlice';
import { updateFileContent } from '../../editor/store/editorSlice';
import { getOrCreateSessionYDoc } from '../../preview/utils/yjsDocRegistry';
import { SuggestionDiff } from './SuggestionDiff';
import type { EditorLanguage } from '../../editor/types/editor_types';

interface AIAssistantPanelProps {
  sessionId?: string;
}

const normalizeEditorLanguage = (lang?: string): EditorLanguage => {
  const lower = (lang || 'html').toLowerCase().trim();
  if (lower === 'css') return 'css';
  if (lower === 'javascript' || lower === 'js') return 'javascript';
  return 'html';
};

/**
 * Panel de Asistencia mediante Inteligencia Artificial (HU-16 y HU-27).
 * Envía exactamente los campos exigidos por ai.validator.ts (contextoCodigo, lenguaje, promptUsuario),
 * muestra indicador de carga mientras responde qwen2.5-coder:7b y renderiza el texto/código devuelto.
 */
export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({ sessionId }) => {
  const dispatch = useAppDispatch();
  const { activeFile, files } = useAppSelector((state) => state.editor);
  const { currentSuggestion, loading, error, isRateLimited } = useAppSelector(
    (state) => state.aiAssistant
  );
  const [promptUsuario, setPromptUsuario] = useState('');
  const [appliedSuccess, setAppliedSuccess] = useState(false);

  const currentFile = files[activeFile];
  const validLanguage = normalizeEditorLanguage(currentFile?.language);

  const handleRequestSuggestion = async (event?: React.FormEvent) => {
    if (event) {
      event.preventDefault();
    }
    if (loading) {
      return;
    }

    setAppliedSuccess(false);
    dispatch(clearAIError());

    const safeContext =
      typeof currentFile?.content === 'string' && currentFile.content.trim().length > 0
        ? currentFile.content
        : `/* Archivo ${activeFile} */`;

    const safePrompt =
      promptUsuario.trim().length > 0
        ? promptUsuario.trim()
        : `Optimiza y completa el código ${validLanguage.toUpperCase()} siguiendo buenas prácticas.`;

    const resultAction = await dispatch(
      requestAISuggestion({
        contextoCodigo: safeContext,
        lenguaje: validLanguage,
        promptUsuario: safePrompt,
        ...(sessionId ? { sesionId: sessionId } : {}),
      })
    );

    if (requestAISuggestion.rejected.match(resultAction)) {
      dispatch(
        handleApiError(
          resultAction.payload || AI_RATE_LIMIT_ALERT_MESSAGE
        )
      );
    }
  };

  const handleApplyToEditor = (suggestedCode: string) => {
    if (!suggestedCode) return;

    dispatch(
      updateFileContent({
        fileName: activeFile,
        content: suggestedCode,
      })
    );

    if (sessionId) {
      const ydoc = getOrCreateSessionYDoc(sessionId);
      const ytext = ydoc.getText(activeFile);
      ydoc.transact(() => {
        ytext.delete(0, ytext.length);
        ytext.insert(0, suggestedCode);
      });
    }

    dispatch(clearAISuggestion());
    setAppliedSuccess(true);
  };

  const suggestedText =
    currentSuggestion?.sugerencia || currentSuggestion?.respuesta || '';

  return (
    <Paper
      elevation={3}
      sx={{
        p: 3,
        borderRadius: 3,
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoAwesomeRoundedIcon color="secondary" />
          <Typography variant="subtitle1" fontWeight={700}>
            Asistente de Código con IA (qwen2.5-coder:7b)
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Chip
            size="small"
            color={isRateLimited ? 'warning' : 'default'}
            variant="outlined"
            label="Límite: 5 pet./min"
          />
          <Chip
            size="small"
            color="secondary"
            variant="outlined"
            label={`Contexto: ${currentFile.label} (${validLanguage.toUpperCase()})`}
          />
        </Box>
      </Box>

      <Box
        component="form"
        onSubmit={handleRequestSuggestion}
        sx={{ display: 'flex', gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}
      >
        <TextField
          fullWidth
          size="small"
          label="Instrucción para la IA"
          placeholder="Ej: Agrega validación de formulario o mejora el diseño..."
          value={promptUsuario}
          onChange={(e) => setPromptUsuario(e.target.value)}
          disabled={loading}
        />
        <Button
          type="submit"
          variant="contained"
          color="secondary"
          startIcon={
            loading ? <CircularProgress size={18} color="inherit" /> : <AutoAwesomeRoundedIcon />
          }
          disabled={loading}
          sx={{ borderRadius: 2, px: 2.5, textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
        >
          {loading ? 'Generando con IA...' : 'Pedir Sugerencia IA'}
        </Button>
      </Box>

      {loading && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <LinearProgress color="secondary" sx={{ borderRadius: 1 }} />
          <Typography variant="caption" color="text.secondary">
            Consultando modelo local <strong>qwen2.5-coder:7b</strong> en Ollama... Esto puede tardar unos segundos.
          </Typography>
        </Box>
      )}

      {error && (
        <Alert
          severity={isRateLimited ? 'warning' : 'error'}
          onClose={() => dispatch(clearAIError())}
        >
          {isRateLimited && (
            <AlertTitle>Límite de Peticiones Excedido (429 Too Many Requests)</AlertTitle>
          )}
          {error}
        </Alert>
      )}

      {appliedSuccess && (
        <Alert severity="success" onClose={() => setAppliedSuccess(false)}>
          ¡Sugerencia de IA aplicada exitosamente al editor ({currentFile.label})!
        </Alert>
      )}

      {currentSuggestion && suggestedText && (
        <SuggestionDiff
          originalCode={currentFile.content}
          suggestedCode={suggestedText}
          language={currentSuggestion.lenguaje || validLanguage}
          onApply={handleApplyToEditor}
          onDismiss={() => dispatch(clearAISuggestion())}
        />
      )}
    </Paper>
  );
};

export default AIAssistantPanel;

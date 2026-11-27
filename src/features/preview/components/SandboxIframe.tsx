import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';

export const SANDBOX_IFRAME_DEBOUNCE_MS = 300;

interface SandboxIframeProps {
  srcDoc: string;
  title?: string;
  refreshKey?: number;
}

/**
 * Componente SandboxIframe que ejecuta la vista previa aislada con sandbox="allow-scripts"
 * e inyecta el documento consolidado mediante el atributo srcDoc con un debounce de 300 ms
 * para evitar recargas intermedias del iframe durante la sincronización CRDT (HU-15).
 */
export const SandboxIframe: React.FC<SandboxIframeProps> = ({
  srcDoc,
  title = 'Vista Previa del Proyecto (Sandbox)',
  refreshKey = 0,
}) => {
  const [debouncedSrcDoc, setDebouncedSrcDoc] = useState<string>(srcDoc);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSrcDoc(srcDoc);
    }, SANDBOX_IFRAME_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [srcDoc]);

  return (
    <Box
      sx={{
        width: '100%',
        height: 420,
        bgcolor: '#ffffff',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <iframe
        key={refreshKey}
        title={title}
        sandbox="allow-scripts"
        srcDoc={debouncedSrcDoc}
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
          backgroundColor: '#ffffff',
        }}
      />
    </Box>
  );
};

export default SandboxIframe;

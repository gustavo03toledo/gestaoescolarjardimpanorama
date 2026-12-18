import React, { useEffect, useState } from 'react';

interface GlobalLoadingOverlayProps {
  blocking: boolean;
  hasAnyActivity: boolean;
  message: string;
}

export const GlobalLoadingOverlay: React.FC<GlobalLoadingOverlayProps> = ({
  blocking,
  hasAnyActivity,
  message
}) => {
  const [segundos, setSegundos] = useState(0);

  useEffect(() => {
    if (!blocking) {
      setSegundos(0);
      return;
    }
    setSegundos(0);
    const timer = window.setInterval(() => {
      setSegundos((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [blocking]);

  if (!blocking && !hasAnyActivity) {
    return null;
  }

  return (
    <>
      {/* Barra superior animada para qualquer atividade de rede */}
      <div
        className="fixed top-0 inset-x-0 h-1 z-[75] overflow-hidden bg-emerald-100/70 pointer-events-none no-print"
        aria-hidden="true"
      >
        <div className="h-full w-1/3 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 animate-sbf-indeterminate" />
      </div>

      {/* Overlay bloqueador de cliques para operacoes ativas */}
      {blocking && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-busy="true"
          aria-live="assertive"
          className="fixed inset-0 z-[70] bg-slate-900/45 backdrop-blur-[2px] cursor-wait flex items-center justify-center p-4 no-print select-none"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 text-center space-y-4">
            <div className="relative mx-auto w-12 h-12 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-emerald-100" />
              <div className="absolute inset-0 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" />
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-sm font-extrabold text-slate-900">
                Processando, aguarde...
              </h3>
              <p className="text-xs font-medium text-slate-700 leading-relaxed">
                {message || 'Comunicando com o servidor do Google Drive...'}
              </p>
            </div>

            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full w-2/5 rounded-full bg-emerald-600 animate-sbf-indeterminate" />
            </div>

            <div className="text-[11px] text-slate-500 space-y-0.5">
              <div>Não clique novamente nem feche esta aba.</div>
              {segundos >= 2 && (
                <div className="font-mono font-semibold text-emerald-700">
                  Em andamento há {segundos}s...
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

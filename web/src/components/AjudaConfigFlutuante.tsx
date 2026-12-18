import React, { useEffect, useRef } from 'react';
import { HelpCircle, X } from 'lucide-react';

export interface AjudaConfigProps {
  id: string;
  abertoId: string | null;
  onToggle: (id: string) => void;
  titulo: string;
  oqueConfigurar: string;
  oqueFaz: string;
  dica?: string;
  alinhamento?: 'left' | 'right';
}

export const AjudaConfigFlutuante: React.FC<AjudaConfigProps> = ({
  id,
  abertoId,
  onToggle,
  titulo,
  oqueConfigurar,
  oqueFaz,
  dica,
  alinhamento = 'right'
}) => {
  const aberto = abertoId === id;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;

    function handleClickFora(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onToggle(id);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onToggle(id);
      }
    }

    document.addEventListener('mousedown', handleClickFora);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickFora);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [aberto, id, onToggle]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={aberto}
        aria-label={`Ajuda sobre ${titulo}`}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${
          aberto
            ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
            : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
        }`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
        <span>Ajuda</span>
      </button>

      {aberto && (
        <div
          role="dialog"
          aria-label={`Ajuda: ${titulo}`}
          className={`absolute top-full mt-2 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-sky-200 shadow-xl p-3.5 text-xs text-slate-700 space-y-2.5 ${
            alinhamento === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="font-bold text-slate-900 flex items-center gap-1.5 leading-snug">
              <HelpCircle className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>{titulo}</span>
            </div>
            <button
              type="button"
              onClick={() => onToggle(id)}
              className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              title="Fechar ajuda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wide text-sky-800">
              O que configurar
            </div>
            <p className="leading-relaxed text-slate-700">{oqueConfigurar}</p>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
              O que isso faz
            </div>
            <p className="leading-relaxed text-slate-700">{oqueFaz}</p>
          </div>

          {dica && (
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
              <strong>Dica:</strong> {dica}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

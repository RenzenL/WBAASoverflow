import React, { useState } from 'react';
import { ImageOff, Image as ImageIcon } from 'lucide-react';

interface DiagramSlotProps {
  questionId: string;
}

export const DiagramSlot: React.FC<DiagramSlotProps> = ({ questionId }) => {
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'missing'>('loading');
  const src = `/diagrams/${questionId}.png`;

  return (
    <div className="my-3">
      {imgStatus !== 'missing' && (
        <div
          className={`rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 inline-block max-w-full ${
            imgStatus === 'loading' ? 'hidden' : 'block'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Reference Figure ({questionId}.png)</span>
          </div>
          <img
            src={src}
            alt={`Diagram for ${questionId}`}
            className="max-h-72 max-w-full object-contain rounded bg-white p-1"
            onLoad={() => setImgStatus('loaded')}
            onError={() => setImgStatus('missing')}
          />
        </div>
      )}

      {imgStatus === 'missing' && (
        <div className="rounded-lg border border-dashed border-amber-300 dark:border-amber-700/80 bg-amber-50/70 dark:bg-amber-950/25 px-4 py-3 flex items-start gap-3">
          <div className="mt-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 p-1.5 text-amber-700 dark:text-amber-300">
            <ImageOff className="w-4 h-4" />
          </div>
          <div className="text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-2 font-medium text-amber-900 dark:text-amber-200">
              <span>Diagram Placeholder</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200">
                Image Pending
              </span>
            </div>
            <p className="text-amber-800/90 dark:text-amber-300/80 mt-1">
              Drop a cropped figure at{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono text-[11px]">
                public/diagrams/{questionId}.png
              </code>{' '}
              to render it here automatically.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

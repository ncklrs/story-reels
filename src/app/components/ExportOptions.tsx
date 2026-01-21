'use client';

import { useState } from 'react';
import { FormatSelector, FormatConfig } from './FormatSelector';

interface ExportOptionsProps {
  campaignId: string;
  onExport: (format: FormatConfig) => Promise<void>;
  existingExports?: Array<{
    id: string;
    format: FormatConfig;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    videoUrl?: string;
    createdAt: string;
  }>;
}

export function ExportOptions({ campaignId, onExport, existingExports = [] }: ExportOptionsProps) {
  const [selectedFormat, setSelectedFormat] = useState<FormatConfig>({
    aspectRatio: '16:9',
    resolution: '1080p',
  });
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await onExport(selectedFormat);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <FormatSelector value={selectedFormat} onChange={setSelectedFormat} />

      <div>
        <button
          onClick={handleExport}
          disabled={isExporting}
          className="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
        >
          {isExporting ? 'Starting Export...' : 'Export Video'}
        </button>
      </div>

      {/* Existing Exports */}
      {existingExports.length > 0 && (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
            Previous Exports
          </h4>
          <div className="space-y-2">
            {existingExports.map((exp) => (
              <div
                key={exp.id}
                className="p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      {exp.format.aspectRatio} • {exp.format.resolution}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                      {new Date(exp.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {exp.status === 'completed' && exp.videoUrl && (
                      <a
                        href={exp.videoUrl}
                        download
                        className="px-3 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-medium"
                      >
                        Download
                      </a>
                    )}
                    {exp.status === 'processing' && (
                      <span className="px-3 py-1 bg-yellow-100 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-300 rounded-lg text-xs font-medium">
                        Processing...
                      </span>
                    )}
                    {exp.status === 'failed' && (
                      <span className="px-3 py-1 bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-300 rounded-lg text-xs font-medium">
                        Failed
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

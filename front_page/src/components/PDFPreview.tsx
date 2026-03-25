import React, { useState, useEffect } from 'react';

interface PDFPreviewProps {
  url: string;
  scale?: number;
}

const PDFPreview: React.FC<PDFPreviewProps> = ({ url }) => {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log('PDFPreview: URL 发生变化:', url);
    setError(null);
  }, [url]);

  // 如果没有 URL
  if (!url) {
    return (
      <div className="h-full flex items-center justify-center text-gray-500">
        <div className="text-center">
          <div className="text-4xl mb-2">📄</div>
          <p>暂无 PDF 预览</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center text-red-600">
        <div className="text-center">
          <div className="text-4xl mb-2">❌</div>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-500">
      {/* PDF iframe */}
      <div className="flex-1 overflow-hidden bg-white">
        <iframe
          src={`${url}&t=${Date.now()}`}
          className="w-full h-full border-0"
          title="PDF Preview"
        />
      </div>
    </div>
  );
};

export default PDFPreview;

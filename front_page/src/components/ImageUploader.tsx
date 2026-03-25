import { useRef, useState } from 'react';

interface ImageUploaderProps {
  questionId: string;
  images: string[];
  onImageReplace: (imageIndex: number, newImageName: string) => void;
}

export default function ImageUploader({
  questionId,
  images,
  onImageReplace,
}: ImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileSelect = (imageIndex: number) => {
    setCurrentIndex(imageIndex);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && currentIndex !== null) {
      setIsUploading(true);
      try {
        // 上传文件到后端
        const formData = new FormData();
        formData.append('image', file);
        formData.append('questionId', questionId);
        formData.append('imageIndex', currentIndex.toString());
        
        const response = await fetch('/api/upload-image', {
          method: 'POST',
          body: formData,
        });
        
        if (response.ok) {
          const data = await response.json();
          onImageReplace(currentIndex, data.filename);
        } else {
          alert('图片上传失败');
        }
      } catch (error) {
        alert(`图片上传出错：${error instanceof Error ? error.message : '未知错误'}`);
      } finally {
        setIsUploading(false);
      }
    }
    event.target.value = '';
  };

  if (images.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>该题目暂无图片</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {images.map((img, index) => (
        <div
          key={img} // 使用图片名称作为 key，确保更换图片后重新渲染
          className="border border-gray-300 rounded-lg p-3 bg-white"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-sm">图片 {index + 1}</span>
            <button
              onClick={() => handleFileSelect(index)}
              disabled={isUploading}
              className="text-xs bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700 disabled:bg-gray-400"
            >
              {isUploading ? '上传中...' : '更换'}
            </button>
          </div>
          <div className="text-xs text-gray-600 truncate" title={img}>
            {img}
          </div>
          <div className="mt-2 h-32 bg-gray-100 rounded border border-gray-200 flex items-center justify-center overflow-hidden" key={`preview-${img}`}>
            <img
              key={img} // 添加 key 强制重新加载
              src={`/api/image/${img}?t=${Date.now()}`} // 添加时间戳防止缓存
              alt={`图片 ${index + 1}`}
              className="max-w-full max-h-full object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
                (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
              }}
            />
            <span className="text-gray-400 text-sm hidden">预览区域</span>
          </div>
        </div>
      ))}
    </div>
  );
}

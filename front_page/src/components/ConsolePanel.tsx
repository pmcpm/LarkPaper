import { useRef, useEffect } from 'react';
import { useAppStore } from '../store/appStore';

export default function ConsolePanel() {
  const { consoleOutput, clearConsole } = useAppStore();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [consoleOutput]);

  return (
    <div className="h-48 bg-gray-900 text-green-400 font-mono text-sm border-t border-gray-700 flex flex-col">
      <div className="h-8 bg-gray-800 flex items-center justify-between px-4 border-b border-gray-700">
        <span className="font-semibold">控制台输出</span>
        <button
          onClick={clearConsole}
          className="text-xs px-2 py-1 hover:bg-gray-700 rounded transition-colors"
        >
          清空
        </button>
      </div>
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto p-2"
      >
        {consoleOutput.length === 0 ? (
          <div className="text-gray-500 italic">暂无输出...</div>
        ) : (
          consoleOutput.map((line, index) => (
            <div key={index} className="whitespace-pre-wrap">
              {line}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

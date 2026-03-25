import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { useAppStore } from '../store/appStore';
import ConfigPanel from '../components/ConfigPanel';
import PDFPreview from '../components/PDFPreview';

export default function GeneratorPage() {
  const navigate = useNavigate();
  const { examConfig, isTeacherVersion, toggleVersion, addConsoleOutput, questions, consoleOutput } = useAppStore();
  const [texCode, setTexCode] = useState('\\documentclass{USTBExam}\n\\begin{document}\nHello World!\n\\end{document}');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false); // 是否正在生成中
  const [userModified, setUserModified] = useState(false);
  const [lastGeneratedVersion, setLastGeneratedVersion] = useState<boolean | null>(null);
  const [lastGeneratedConfig, setLastGeneratedConfig] = useState<typeof examConfig | null>(null);

  // 编译生成函数 - 始终使用当前的 texCode 和 config 重新生成
  const handleGenerate = useCallback(async (showConsole = true) => {
    if (isGenerating || questions.length === 0) return;
    
    setIsGenerating(true);
    
    if (showConsole) {
      addConsoleOutput('=== 开始生成试卷 ===');
    }
    
    try {
      // 始终传递当前的 texCode（无论是否标记为用户修改）
      const response = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examConfig,
          isTeacherVersion,
          questions,
          customTexCode: userModified ? texCode : null // 如果用户修改了 Tex，则传递自定义 Tex
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (showConsole) {
          addConsoleOutput('[1/1] ✅ TeX 生成并编译成功！');
          addConsoleOutput(`📄 PDF 文件已生成：${data.filename}`);
        }
        setPdfUrl(`/api/pdf/${data.filename}?t=${Date.now()}`);
        // 只有当用户没有修改 Tex 时，才更新 TexCode（自动同步）
        // 如果用户修改了 Tex，保持用户的修改不变
        if (!userModified) {
          setTexCode(data.texCode);
        }
        // 重新生成后，清除用户修改标记（因为已经应用了当前 Tex）
        setUserModified(false);
        setLastGeneratedVersion(isTeacherVersion);
        setLastGeneratedConfig(JSON.parse(JSON.stringify(examConfig)));
      } else {
        throw new Error('编译失败');
      }
      
    } catch (error) {
      if (showConsole) {
        addConsoleOutput(`❌ 错误：${error instanceof Error ? error.message : '未知错误'}`);
      }
      console.error('编译错误:', error);
    } finally {
      setIsGenerating(false);
    }
  }, [examConfig, isTeacherVersion, questions, texCode, userModified, isGenerating, addConsoleOutput]);

  // 页面加载时，如果有题目数据，则自动生成 (不等待 PDF URL)
  useEffect(() => {
    if (questions.length > 0 && !isGenerating) {
      // 延迟一点执行，确保组件已完全挂载
      const timer = setTimeout(() => {
        handleGenerate(true);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [questions.length]);

  // 检查配置是否发生变化
  useEffect(() => {
    if (lastGeneratedConfig && JSON.stringify(examConfig) !== JSON.stringify(lastGeneratedConfig)) {
      setUserModified(true);
    }
  }, [examConfig, lastGeneratedConfig]);

  // 监听版本切换，如果与上次生成的版本不同，则标记需要重新生成
  useEffect(() => {
    if (lastGeneratedVersion !== null && lastGeneratedVersion !== isTeacherVersion) {
      setUserModified(true);
    }
  }, [isTeacherVersion, lastGeneratedVersion]);

  // 检查是否正在处理
  useEffect(() => {
    const isProcessingInDataManager = consoleOutput.some(line => 
      line.includes('开始从飞书导入数据') && !line.includes('数据导入完成') && !line.includes('编译失败')
    );
    
    if (isProcessingInDataManager && questions.length === 0) {
      const confirmSwitch = window.confirm(
        '⚠️ 数据管理页面正在处理飞书数据导入和 TeX 编译，确定要切换吗？\n\n这可能会导致处理中断。'
      );
      if (!confirmSwitch) {
        navigate('/datamanager');
      }
    }
  }, [consoleOutput, questions.length, navigate]);



  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* 顶部配置面板 */}
      <ConfigPanel />

      {/* 中间内容区 - 分左右两栏 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左侧 TeX 代码编辑器 */}
        <div className="flex-1 flex flex-col border-r border-gray-300">
          <div className="h-10 bg-gray-100 border-b border-gray-300 flex items-center justify-between px-4">
            <span className="font-semibold">TeX 代码</span>
            <div className="flex items-center gap-4">
              {isGenerating && (
                <span className="text-xs text-blue-600 flex items-center gap-1">
                  <span className="animate-spin">⚙️</span> 生成中...
                </span>
              )}
              {!isGenerating && (
                <button
                  onClick={() => handleGenerate(true)}
                  disabled={isGenerating || questions.length === 0}
                  className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 flex items-center gap-1"
                  title="强制重新生成试卷（如果修改了 Tex 代码，将使用修改后的版本）"
                >
                  🔄 重新生成
                </button>
              )}
              {userModified && !isGenerating && (
                <span className="text-xs text-orange-600 flex items-center gap-1">
                  <span>●</span> 已修改
                </span>
              )}
              <div className="flex items-center gap-2">
                <label className="text-sm">学生版</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  value={isTeacherVersion ? 1 : 0}
                  onChange={toggleVersion}
                  className="w-24"
                />
                <label className="text-sm">教师版</label>
              </div>
            </div>
          </div>
          <div className="flex-1 overflow-auto">
            <Editor
              height="100%"
              defaultLanguage="latex"
              value={texCode}
              onChange={(value) => {
                setTexCode(value || '');
                setUserModified(true);
              }}
              theme="vs-light"
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                wordWrap: 'on',
              }}
            />
          </div>
        </div>

        {/* 右侧 PDF 预览 */}
        <div className="flex-1 flex flex-col">
          <div className="h-10 bg-gray-100 border-b border-gray-300 flex items-center px-4">
            <span className="font-semibold">PDF 预览</span>
            <div className="ml-auto flex items-center gap-2">
              {pdfUrl && !isGenerating && (
                <button
                  onClick={() => handleGenerate(true)}
                  className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                  title="刷新 PDF 预览"
                >
                  🔄 刷新
                </button>
              )}
              {pdfUrl && !isGenerating && (
                <button
                  onClick={() => window.open(pdfUrl, '_blank')}
                  className="text-sm text-blue-600 hover:underline"
                >
                  打开 PDF
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 flex flex-col">
            {pdfUrl ? (
              <PDFPreview url={pdfUrl} scale={1.5} />
            ) : isGenerating ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-500">
                <div className="text-6xl mb-2 animate-spin">⚙️</div>
                <p className="text-sm">正在生成试卷...</p>
              </div>
            ) : questions.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-500">
                <div className="text-6xl mb-2">📄</div>
                <p className="text-sm">请先在数据管理页面导入题目</p>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-500">
                <div className="text-6xl mb-2">📄</div>
                <p className="text-sm">点击上方"重新生成"按钮生成试卷</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

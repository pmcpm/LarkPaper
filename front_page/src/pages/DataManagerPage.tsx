import { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useAppStore, Question } from '../store/appStore';
import QuestionTable from '../components/QuestionTable';
import ImageUploader from '../components/ImageUploader';

export default function DataManagerPage() {
  const navigate = useNavigate();
  const { 
    questions, 
    setQuestions, 
    reorderQuestions, 
    updateQuestion, 
    addConsoleOutput,
    feishuCredentials,
    updateFeishuCredentials,
    examConfig
  } = useAppStore();
  
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [localAppId, setLocalAppId] = useState(feishuCredentials.appId);
  const [localAppSecret, setLocalAppSecret] = useState(feishuCredentials.appSecret);
  const [localAppToken, setLocalAppToken] = useState(feishuCredentials.appToken);
  const [localTableId, setLocalTableId] = useState(feishuCredentials.tableId);
  const consoleEndRef = useRef<HTMLDivElement>(null);

  // 动态获取选中的题目（确保总是获取最新版本）
  const selectedQuestion = useMemo(() => 
    questions.find(q => q.id === selectedQuestionId),
    [questions, selectedQuestionId]
  );

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    if (consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [useAppStore.getState().consoleOutput]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = questions.findIndex((q) => q.id === active.id);
      const newIndex = questions.findIndex((q) => q.id === over.id);
      
      reorderQuestions(oldIndex, newIndex);
      addConsoleOutput(`调整题目顺序：从 ${oldIndex + 1} 移动到 ${newIndex + 1}`);
    }
  };

  const handleImageReplace = (questionId: string, imageIndex: number, newImageName: string) => {
    const question = questions.find((q) => q.id === questionId);
    if (question) {
      const newImages = [...question.images];
      newImages[imageIndex] = newImageName;
      updateQuestion(questionId, { images: newImages });
      addConsoleOutput(`更新题目图片：${newImageName}`);
    }
  };

  const handleSelectQuestion = (question: Question) => {
    setSelectedQuestionId(question.id);
  };

  // 从飞书导入数据
  const handleImportFromFeishu = async () => {
    if (isProcessing) return;
    
    // 验证必填参数
    if (!localAppId || !localAppSecret || !localAppToken || !localTableId) {
      addConsoleOutput('❌ 错误：请填写完整的飞书凭证（appId, appSecret, appToken, tableId）');
      return;
    }
    
    // 保存飞书凭证
    updateFeishuCredentials({
      appId: localAppId,
      appSecret: localAppSecret,
      appToken: localAppToken,
      tableId: localTableId
    });
    
    setIsProcessing(true);
    addConsoleOutput('=== 开始从飞书导入数据 ===');
    
    try {
      // 第一步：获取飞书数据
      addConsoleOutput('[1/3] 正在连接飞书多维表格...');
      addConsoleOutput(`请求 URL: /api/fetch-feishu`);
      addConsoleOutput(`请求参数：appId=${localAppId}, tableId=${localTableId}`);
      
      const fetchResponse = await fetch('/api/fetch-feishu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appId: localAppId,
          appSecret: localAppSecret,
          appToken: localAppToken,
          tableId: localTableId,
          workspaceDir: 'exam_workspace'
        })
      });

      addConsoleOutput(`响应状态：${fetchResponse.status}`);
      addConsoleOutput(`响应头 Content-Type: ${fetchResponse.headers.get('content-type')}`);
      const responseText = await fetchResponse.text();
      addConsoleOutput(`响应内容长度：${responseText.length}`);
      if (responseText.length > 0) {
        addConsoleOutput(`响应内容：${responseText.substring(0, 200)}`);
      } else {
        addConsoleOutput(`⚠️ 警告：响应内容为空`);
        addConsoleOutput(`📋 后端可能发生了未处理的异常，请查看后端终端日志`);
      }
      
      let fetchData;
      try {
        fetchData = JSON.parse(responseText);
      } catch (error) {
        const e = error as Error;
        throw new Error(`响应不是有效的 JSON: ${e.message}\n原始响应：${responseText}`);
      }
      
      if (!fetchResponse.ok || !fetchData.success) {
        const errorMsg = fetchData.error || `HTTP 错误：${fetchResponse.status}`;
        addConsoleOutput(`❌ 飞书 API 返回错误：${errorMsg}`);
        throw new Error(errorMsg);
      }
      
      if (fetchData.questions) {
        addConsoleOutput(`[1/2] ✅ 成功获取 ${fetchData.questions.length} 道题目`);
        setQuestions(fetchData.questions);
        addConsoleOutput(`[2/2] ✅ 数据导入完成！`);
        addConsoleOutput(`💡 提示：请点击上方"生成试卷"按钮开始处理`);
      } else {
        throw new Error('飞书数据解析失败');
      }

    } catch (error) {
      addConsoleOutput(`❌ 错误：${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // 生成试卷（编译 TeX）
  const handleGenerateExam = async () => {
    if (questions.length === 0) {
      addConsoleOutput('❌ 错误：没有题目数据，请先从飞书导入');
      return;
    }

    setIsProcessing(true);
    addConsoleOutput('=== 开始生成试卷 ===');
    
    try {
      addConsoleOutput('[1/3] 正在生成 TeX 文件...');
      const compileResponse = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examConfig,
          isTeacherVersion: true,
          questions: questions
        })
      });

      if (compileResponse.ok) {
        const compileData = await compileResponse.json();
        if (compileData.success) {
          addConsoleOutput(`[1/3] ✅ TeX 文件生成成功`);
          addConsoleOutput(`[2/3] 正在编译 PDF...`);
          addConsoleOutput(`[3/3] ✅ 试卷生成完成！`);
          addConsoleOutput(`📄 文件：${compileData.filename}`);
          addConsoleOutput('✅ 请前往"生成试卷"页面查看预览和编辑');
          
          // 导航到生成页面
          navigate('/generator');
        } else {
          throw new Error(compileData.error || '编译失败');
        }
      } else {
        throw new Error(`HTTP ${compileResponse.status}`);
      }
    } catch (error) {
      addConsoleOutput(`❌ 生成失败：${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // 导出题目
  const handleExport = async () => {
    if (isProcessing) return;
    
    setIsProcessing(true);
    addConsoleOutput('=== 开始导出试卷 ===');
    
    try {
      const response = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examConfig,
          isTeacherVersion: false
        })
      });

      if (response.ok) {
        addConsoleOutput('✅ 试卷导出完成！');
      } else {
        throw new Error('导出失败');
      }
    } catch (error) {
      addConsoleOutput(`❌ 导出错误：${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* 顶部标题栏 */}
      <div className="h-14 bg-white border-b border-gray-300 flex items-center justify-between px-6">
        <h1 className="text-2xl font-bold">题目数据管理</h1>
        <div className="flex items-center gap-4">
          <button
            onClick={handleImportFromFeishu}
            disabled={isProcessing}
            className={`px-4 py-2 rounded transition-colors ${
              isProcessing 
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-green-600 hover:bg-green-700 text-white'
            }`}
          >
            {isProcessing ? '处理中...' : '从飞书导入'}
          </button>
          <button
            onClick={handleGenerateExam}
            disabled={isProcessing || questions.length === 0}
            className={`px-4 py-2 rounded transition-colors ${
              isProcessing || questions.length === 0
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-purple-600 hover:bg-purple-700 text-white'
            }`}
          >
            生成试卷
          </button>
          <button
            onClick={handleExport}
            disabled={isProcessing}
            className={`px-4 py-2 rounded transition-colors ${
              isProcessing 
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            导出题目
          </button>
        </div>
      </div>

      {/* 主体内容 */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* 飞书凭证配置区域 */}
        <div className="h-auto max-h-48 overflow-y-auto bg-white border-b border-gray-300 p-4">
          <h3 className="font-bold text-lg mb-3">飞书凭证配置</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">APP ID</label>
              <input
                type="text"
                value={localAppId}
                onChange={(e) => setLocalAppId(e.target.value)}
                className="w-full px-2 py-1 border rounded text-sm"
                placeholder="cli_xxxxxxxxxxxxx"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">APP Secret</label>
              <input
                type="password"
                value={localAppSecret}
                onChange={(e) => setLocalAppSecret(e.target.value)}
                className="w-full px-2 py-1 border rounded text-sm"
                placeholder="请输入密钥"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">BITABLE APP TOKEN</label>
              <input
                type="text"
                value={localAppToken}
                onChange={(e) => setLocalAppToken(e.target.value)}
                className="w-full px-2 py-1 border rounded text-sm"
                placeholder="请输入多维表格 Token"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">BITABLE TABLE ID</label>
              <input
                type="text"
                value={localTableId}
                onChange={(e) => setLocalTableId(e.target.value)}
                className="w-full px-2 py-1 border rounded text-sm"
                placeholder="tblxxxxxxxxxxxxx"
              />
            </div>
          </div>
        </div>

        {/* 题目列表和图片管理 */}
        <div className="flex-1 flex overflow-hidden">
          {/* 左侧题目列表 */}
          <div className="flex-1 flex flex-col">
            <div className="flex-1 overflow-auto p-4">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={questions.map((q) => q.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <QuestionTable
                    questions={questions}
                    onSelectQuestion={handleSelectQuestion}
                  />
                </SortableContext>
              </DndContext>
            </div>
          </div>

          {/* 右侧图片管理 */}
          {selectedQuestion && (
            <div className="w-96 border-l border-gray-300 bg-gray-50 p-4 overflow-y-auto" key={`img-manager-${selectedQuestion.id}-${selectedQuestion.images.length}-${new Date().getTime() % 10000}`}>
              <h2 className="font-bold text-lg mb-4">图片管理</h2>
              <div className="text-sm text-gray-600 mb-4">
                题目类型：{selectedQuestion.type}
              </div>
              <ImageUploader
                questionId={selectedQuestion.id}
                images={selectedQuestion.images}
                onImageReplace={(index, name) =>
                  handleImageReplace(selectedQuestion.id, index, name)
                }
              />
            </div>
          )}
        </div>

        {/* 底部控制台 */}
        <div className="h-48 bg-gray-900 text-green-400 font-mono text-sm border-t border-gray-700 flex flex-col">
          <div className="h-8 bg-gray-800 flex items-center justify-between px-4 border-b border-gray-700">
            <span className="font-semibold">飞书导入控制台</span>
            <button
              onClick={() => window.location.reload()}
              className="text-xs px-2 py-1 hover:bg-gray-700 rounded transition-colors"
            >
              清空
            </button>
          </div>
          <div
            className="flex-1 overflow-y-auto p-2"
          >
            {useAppStore.getState().consoleOutput.length === 0 ? (
              <div className="text-gray-500 italic">暂无输出...</div>
            ) : (
              useAppStore.getState().consoleOutput.map((line, index) => (
                <div key={index} className="whitespace-pre-wrap">
                  {line}
                </div>
              ))
            )}
            <div ref={consoleEndRef} />
          </div>
        </div>
      </div>
    </div>
  );
}

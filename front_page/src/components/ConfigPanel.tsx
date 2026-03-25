import { useAppStore } from '../store/appStore';

export default function ConfigPanel() {
  const { examConfig, updateExamConfig } = useAppStore();

  return (
    <div className="h-auto max-h-48 overflow-y-auto bg-white border-b border-gray-300 p-4">
      {/* 考试配置表单 */}
      <div className="grid grid-cols-4 gap-3 mb-4">
        <div>
          <label className="block text-sm font-medium mb-1">年份</label>
          <input
            type="text"
            value={examConfig.year}
            onChange={(e) => updateExamConfig({ year: e.target.value })}
            className="w-full px-2 py-1 border rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">学期</label>
          <select
            value={examConfig.semester}
            onChange={(e) => updateExamConfig({ semester: e.target.value })}
            className="w-full px-2 py-1 border rounded text-sm"
          >
            <option value="一">一</option>
            <option value="二">二</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">副标题</label>
          <input
            type="text"
            value={examConfig.sub_title}
            onChange={(e) => updateExamConfig({ sub_title: e.target.value })}
            className="w-full px-2 py-1 border rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">课程</label>
          <input
            type="text"
            value={examConfig.course}
            onChange={(e) => updateExamConfig({ course: e.target.value })}
            className="w-full px-2 py-1 border rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">命题人</label>
          <input
            type="text"
            value={examConfig.setter}
            onChange={(e) => updateExamConfig({ setter: e.target.value })}
            className="w-full px-2 py-1 border rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">审题人</label>
          <input
            type="text"
            value={examConfig.reviewer}
            onChange={(e) => updateExamConfig({ reviewer: e.target.value })}
            className="w-full px-2 py-1 border rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">考试时间</label>
          <input
            type="text"
            value={examConfig.time}
            onChange={(e) => updateExamConfig({ time: e.target.value })}
            className="w-full px-2 py-1 border rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">总分</label>
          <input
            type="text"
            value={examConfig.total_score}
            onChange={(e) => updateExamConfig({ total_score: e.target.value })}
            className="w-full px-2 py-1 border rounded text-sm"
          />
        </div>
      </div>
    </div>
  );
}

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Question } from '../store/appStore';

interface QuestionTableProps {
  questions: Question[];
  onSelectQuestion: (question: Question) => void;
}

interface QuestionRowProps {
  question: Question;
  index: number;
  onSelect: (question: Question) => void;
}

function QuestionRow({ question, index, onSelect }: QuestionRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: question.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`hover:bg-blue-50 cursor-pointer ${isDragging ? 'bg-blue-100' : ''}`}
      onClick={() => onSelect(question)}
    >
      <td
        className="px-4 py-3 border-b border-gray-200 cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <div className="flex items-center">
          <span className="text-gray-400 mr-2">⋮⋮</span>
          <span className="font-medium">{index + 1}</span>
        </div>
      </td>
      <td className="px-4 py-3 border-b border-gray-200">
        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-sm">
          {question.type}
        </span>
      </td>
      <td className="px-4 py-3 border-b border-gray-200 max-w-md">
        <div className="truncate text-sm" title={question.problem}>
          {question.problem.substring(0, 100)}
          {question.problem.length > 100 && '...'}
        </div>
      </td>
      <td className="px-4 py-3 border-b border-gray-200">
        <span className="text-sm text-gray-600">{question.kaodian || '-'}</span>
      </td>
      <td className="px-4 py-3 border-b border-gray-200">
        <div className="flex gap-2">
          {question.images.map((img, idx) => (
            <div key={img} className="relative w-12 h-12">
              <img
                src={`/api/image/${img}?t=${Date.now()}`}
                alt={`图片 ${idx + 1}`}
                className="w-full h-full object-cover rounded border border-gray-300 hover:scale-150 transition-transform cursor-pointer bg-white"
                title={img}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                  (e.target as HTMLImageElement).parentElement?.querySelector('div')?.classList.remove('hidden');
                }}
              />
              <div className="absolute inset-0 flex items-center justify-center bg-gray-200 rounded border border-gray-300 text-xs text-gray-500 hidden">
                图片 {idx + 1}
              </div>
            </div>
          ))}
          {question.images.length === 0 && (
            <span className="text-gray-400 text-sm">无图片</span>
          )}
        </div>
      </td>
      <td className="px-4 py-3 border-b border-gray-200">
        <span className="text-sm font-medium">{question.ans || '-'}</span>
      </td>
    </tr>
  );
}

export default function QuestionTable({
  questions,
  onSelectQuestion,
}: QuestionTableProps) {
  if (questions.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <div className="text-center">
          <p className="text-lg mb-2">暂无题目数据</p>
          <p className="text-sm">请点击"从飞书导入"按钮获取题目</p>
        </div>
      </div>
    );
  }

  // 使用题目数据的签名作为 key，确保内容变化时刷新
  return (
    <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden" key={`qtable-${questions.length}`}>
      <table className="w-full">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
              拖拽
            </th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
              类型
            </th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
              题目
            </th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
              考点
            </th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
              图片
            </th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
              答案
            </th>
          </tr>
        </thead>
        <tbody>
          {questions.map((question, index) => (
            <QuestionRow
              key={`${question.id}-v${new Date().getTime()}`}
              question={question}
              index={index}
              onSelect={onSelectQuestion}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

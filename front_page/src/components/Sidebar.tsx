import { useNavigate, useLocation } from 'react-router-dom';
import { useAppStore } from '../store/appStore';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { setPage } = useAppStore();

  const menuItems = [
    {
      key: 'datamanager',
      label: '数据管理',
      icon: '📊',
      path: '/datamanager',
    },
    {
      key: 'generator',
      label: '试卷生成',
      icon: '📝',
      path: '/generator',
    },
  ];

  const handleClick = (page: 'generator' | 'datamanager', path: string) => {
    setPage(page);
    navigate(path);
  };

  return (
    <div
      className={`h-full bg-gray-800 text-white transition-all duration-300 flex flex-col ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* 顶部标题 */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-gray-700">
        {!collapsed && <span className="font-bold text-lg">试卷生成系统</span>}
        <button
          onClick={onToggle}
          className="p-1 hover:bg-gray-700 rounded transition-colors"
        >
          {collapsed ? '→' : '←'}
        </button>
      </div>

      {/* 菜单项 */}
      <div className="flex-1 py-4">
        {menuItems.map((item) => (
          <button
            key={item.key}
            onClick={() => handleClick(item.key as 'generator' | 'datamanager', item.path)}
            className={`w-full flex items-center px-4 py-3 hover:bg-gray-700 transition-colors ${
              location.pathname === item.path ? 'bg-gray-700 border-l-4 border-blue-500' : ''
            }`}
          >
            <span className="text-xl">{item.icon}</span>
            {!collapsed && (
              <span className="ml-3">{item.label}</span>
            )}
          </button>
        ))}
      </div>

      {/* 底部信息 */}
      {!collapsed && (
        <div className="p-4 border-t border-gray-700 text-sm text-gray-400">
          <p>版本：v1.0.0</p>
        </div>
      )}
    </div>
  );
}

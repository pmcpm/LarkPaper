import Sidebar from './Sidebar';
import { useAppStore } from '../store/appStore';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { sidebarCollapsed, toggleSidebar } = useAppStore();

  const handleToggle = () => {
    toggleSidebar();
  };

  return (
    <div className="h-screen flex overflow-hidden">
      <Sidebar collapsed={sidebarCollapsed} onToggle={handleToggle} />
      <div className="flex-1 flex flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
}

import { create } from 'zustand';

export interface ExamConfig {
  sub_title: string;
  year: string;
  semester: string; // 新增：学期
  course: string;
  setter: string;
  reviewer: string;
  time: string;
  total_score: string;
}

export interface FeishuCredentials {
  appId: string;
  appSecret: string;
  appToken: string;
  tableId: string;
}

// 从 localStorage 加载数据
const loadFromStorage = <T,>(key: string, defaultValue: T): T => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
};

// 保存数据到 localStorage
const saveToStorage = <T,>(key: string, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略存储错误
  }
};

export interface Question {
  id: string;
  type: string;
  problem: string;
  ans: string;
  kaodian: string;
  analysis: string;
  commentary: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  images: string[];
}

interface AppState {
  // 配置
  examConfig: ExamConfig;
  feishuCredentials: FeishuCredentials;
  
  // 数据
  questions: Question[];
  
  // UI 状态
  isTeacherVersion: boolean;
  activePage: 'generator' | 'datamanager';
  sidebarCollapsed: boolean;
  
  // 控制台输出
  consoleOutput: string[];
  
  // 动作
  updateExamConfig: (config: Partial<ExamConfig>) => void;
  updateFeishuCredentials: (credentials: Partial<FeishuCredentials>) => void;
  setQuestions: (questions: Question[]) => void;
  updateQuestion: (id: string, updates: Partial<Question>) => void;
  reorderQuestions: (fromIndex: number, toIndex: number) => void;
  toggleVersion: () => void;
  setPage: (page: 'generator' | 'datamanager') => void;
  toggleSidebar: () => void;
  addConsoleOutput: (message: string) => void;
  clearConsole: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  // 初始状态 - 从 localStorage 加载
  examConfig: loadFromStorage<ExamConfig>('examConfig', {
    sub_title: '测试用例',
    year: '2026',
    semester: '一', // 默认为第一学期
    course: '微积分 AI',
    setter: '经管学院讲师团',
    reviewer: 'Midgardsormr',
    time: '120 分钟',
    total_score: '100 分',
  }),
  feishuCredentials: loadFromStorage<FeishuCredentials>('feishuCredentials', {
    appId: '',
    appSecret: '',
    appToken: '',
    tableId: '',
  }),
  questions: [],
  isTeacherVersion: true,
  activePage: 'generator',
  sidebarCollapsed: false,
  consoleOutput: [],
  
  // 动作实现
  updateExamConfig: (config) =>
    set((state) => {
      const newConfig = { ...state.examConfig, ...config };
      saveToStorage('examConfig', newConfig);
      return { examConfig: newConfig };
    }),
  
  updateFeishuCredentials: (credentials) =>
    set((state) => {
      const newCredentials = { ...state.feishuCredentials, ...credentials };
      saveToStorage('feishuCredentials', newCredentials);
      return { feishuCredentials: newCredentials };
    }),
  
  setQuestions: (questions) => set({ questions }),
  
  updateQuestion: (id, updates) =>
    set((state) => ({
      questions: state.questions.map((q) =>
        q.id === id ? { ...q, ...updates } : q
      ),
    })),
  
  reorderQuestions: (fromIndex, toIndex) =>
    set((state) => {
      const newQuestions = [...state.questions];
      const [removed] = newQuestions.splice(fromIndex, 1);
      newQuestions.splice(toIndex, 0, removed);
      return { questions: newQuestions };
    }),
  
  toggleVersion: () =>
    set((state) => ({ isTeacherVersion: !state.isTeacherVersion })),
  
  setPage: (page) => set({ activePage: page }),
  
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  
  addConsoleOutput: (message) =>
    set((state) => ({
      consoleOutput: [...state.consoleOutput, `[${new Date().toLocaleTimeString()}] ${message}`],
    })),
  
  clearConsole: () => set({ consoleOutput: [] }),
}));

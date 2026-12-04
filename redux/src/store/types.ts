// store/types.ts - Application Store Type Definitions

/**
 * User Profile Types
 */
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: 'admin' | 'user' | 'guest';
  preferences: {
    theme: 'light' | 'dark' | 'auto';
    notifications: boolean;
    language: string;
    timezone: string;
  };
}

export interface UserStats {
  loginCount: number;
  lastLogin: string | null;
  projectsCreated: number;
  tasksCompleted: number;
}

/**
 * Project Management Types
 */
export interface Project {
  id: string;
  name: string;
  description: string;
  status: 'planning' | 'active' | 'completed' | 'archived';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  createdAt: string;
  updatedAt: string;
  tags: string[];
  progress: number;
}

export interface ProjectsState {
  items: Project[];
  activeProjectId: string | null;
  filter: 'all' | 'planning' | 'active' | 'completed' | 'archived';
  sortBy: 'name' | 'createdAt' | 'updatedAt' | 'priority';
  searchQuery: string;
}

/**
 * Task Management Types
 */
export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: 'todo' | 'inprogress' | 'review' | 'done';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assignedTo: string;
  createdAt: string;
  dueDate: string | null;
  tags: string[];
  timeEstimate: number; // hours
  timeSpent: number; // hours
}

export interface TasksState {
  items: Task[];
  filter: 'all' | 'todo' | 'inprogress' | 'review' | 'done';
  groupBy: 'status' | 'priority' | 'project' | 'assignee';
}

/**
 * UI State Types
 */
export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
  timestamp: string;
  read: boolean;
}

export interface Modal {
  isOpen: boolean;
  type: 'createProject' | 'editProject' | 'createTask' | null;
  data: any;
}

export interface UIState {
  activeTab: 'dashboard' | 'projects' | 'devtools';
  sidebarOpen: boolean;
  loading: boolean;
  notifications: Notification[];
  modal: Modal;
}

/**
 * Root Application State
 */
export interface AppState {
  user: {
    profile: UserProfile;
    stats: UserStats;
  };
  projects: ProjectsState;
  tasks: TasksState;
  ui: UIState;
}

/**
 * Root store type used with `useStore<AppStore>()`.
 */
export type AppStore = AppState;

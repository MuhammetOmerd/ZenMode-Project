import React, { createContext, useContext, useState, ReactNode } from 'react';

// --- Types ---
export type User = {
  id: string;
  name: string;
  role: string;
  email: string;
  avatar: string;
  bio: string;
  status: string;
};

export type Notification = {
  id: number;
  type: 'message' | 'alert' | 'task' | 'success' | 'reminder';
  sender: string;
  content: string;
  time: string;
  read: boolean;
  avatar?: string;
  action?: string;
};

export type Log = {
  id: number;
  title: string;
  project: string;
  time: string;
  duration: string;
  durationMs: number;
  status: 'completed' | 'in-progress' | 'pending';
  type: 'work' | 'meeting' | 'break';
};

export type Workspace = {
  id: number;
  name: string;
  color: string;
  members: number;
  lastActive: string;
  tasks: number;
  health: number;
  healthStatus: string;
  memberAvatars: string[];
  channels: string[];
};

export type Task = {
  id: number;
  title: string;
  project: string;
  status: 'In Progress' | 'Completed' | 'High Priority' | 'Planning';
  dueDate: string;
  color: string;
};

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  department: string;
  avatar: string;
  status: 'online' | 'offline' | 'in-meeting';
};

export type ChatMessage = {
  id: number;
  senderId: string;
  text: string;
  time: string;
  imageUrl?: string;
  channel?: string;
};

interface AppContextType {
  user: User;
  setUser: React.Dispatch<React.SetStateAction<User>>;
  notifications: Notification[];
  setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: number) => void;
  logs: Log[];
  setLogs: React.Dispatch<React.SetStateAction<Log[]>>;
  addLog: (log: Omit<Log, 'id'>) => void;
  updateLog: (id: number, log: Partial<Log>) => void;
  deleteLog: (id: number) => void;
  workspaces: Workspace[];
  setWorkspaces: React.Dispatch<React.SetStateAction<Workspace[]>>;
  addWorkspace: (ws: Omit<Workspace, 'id'>) => void;
  updateWorkspace: (id: number, ws: Partial<Workspace>) => void;
  deleteWorkspace: (id: number) => void;
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  addTask: (task: Omit<Task, 'id'>) => void;
  updateTask: (id: number, task: Partial<Task>) => void;
  deleteTask: (id: number) => void;
  teamMembers: TeamMember[];
  setTeamMembers: React.Dispatch<React.SetStateAction<TeamMember[]>>;
  
  workspaceMessages: Record<number, ChatMessage[]>;
  addWorkspaceMessage: (workspaceId: number, message: Omit<ChatMessage, 'id'>) => void;
  
  // UI State
  currentView: string;
  setCurrentView: (view: string) => void;
  isSidebarCollapsed: boolean;
  setIsSidebarCollapsed: (collapsed: boolean) => void;
  imageToEdit: string | null;
  setImageToEdit: (url: string | null) => void;
  activeWorkspaceId: number | null;
  setActiveWorkspaceId: (id: number | null) => void;
  activeWorkspaceTab: string;
  setActiveWorkspaceTab: (tab: string) => void;
  activeWorkspaceChannel: string;
  setActiveWorkspaceChannel: (channel: string) => void;
  
  // Modals
  activeModal: string | null;
  setActiveModal: (modal: string | null) => void;
  modalData: unknown;
  setModalData: (data: unknown) => void;
  isAdmin: boolean;
  setIsAdmin: React.Dispatch<React.SetStateAction<boolean>>;
  toggleRole: () => void;
}

const defaultUser: User = {
  id: 'u1',
  name: 'Alex Morgan',
  role: 'Senior Product Designer',
  email: 'alex.morgan@example.com',
  avatar: 'https://picsum.photos/seed/alex/200/200',
  bio: 'Passionate product designer focused on creating intuitive and beautiful user experiences.',
  status: 'Focusing on backend optimization for Q4.',
};

const initialNotifications: Notification[] = [
  { id: 1, type: 'message', sender: 'Sarah Jenkins', content: 'Left a comment on your design file.', time: '10 mins ago', read: false, avatar: 'https://picsum.photos/seed/sarah/100/100' },
  { id: 2, type: 'alert', sender: 'System', content: 'Your weekly report is ready to view.', time: '1 hour ago', read: false },
  { id: 3, type: 'task', sender: 'David Chen', content: 'Assigned you a new task: "Update landing page copy".', time: '3 hours ago', read: true, avatar: 'https://picsum.photos/seed/david/100/100' },
  { id: 4, type: 'success', sender: 'Project Manager', content: 'Approved your pull request for the new feature.', time: 'Yesterday', read: true },
  { id: 5, type: 'reminder', sender: 'System', content: 'Daily Report Pending. Due in 2 hours.', time: '2 hours ago', read: false, action: 'Submit Now' },
];

const initialLogs: Log[] = [
  { id: 1, title: 'Morning Standup', project: 'Internal', time: '09:00 AM - 09:30 AM', duration: '30m', durationMs: 1800000, status: 'completed', type: 'meeting' },
  { id: 2, title: 'Design System Review', project: 'Website Redesign', time: '09:30 AM - 11:00 AM', duration: '1h 30m', durationMs: 5400000, status: 'completed', type: 'work' },
  { id: 3, title: 'Client Feedback Implementation', project: 'Mobile App', time: '11:15 AM - 01:00 PM', duration: '1h 45m', durationMs: 6300000, status: 'in-progress', type: 'work' },
  { id: 4, title: 'Lunch Break', project: 'Personal', time: '01:00 PM - 02:00 PM', duration: '1h', durationMs: 3600000, status: 'pending', type: 'break' },
];

const initialWorkspaces: Workspace[] = [
  { id: 1, name: 'Marketing Team', color: 'bg-blue-500', members: 15, lastActive: 'Created 2 months ago', tasks: 24, health: 92, healthStatus: 'Excellent', memberAvatars: ['https://picsum.photos/seed/sarah/100/100', 'https://picsum.photos/seed/david/100/100', 'https://picsum.photos/seed/emily/100/100'], channels: ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { id: 2, name: 'Dev Squad Alpha', color: 'bg-purple-500', members: 11, lastActive: 'Updated 2 hours ago', tasks: 45, health: 83, healthStatus: 'Good', memberAvatars: ['https://picsum.photos/seed/michael/100/100', 'https://picsum.photos/seed/jessica/100/100', 'https://picsum.photos/seed/alex/100/100'], channels: ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { id: 3, name: 'Sales Dept', color: 'bg-blue-600', members: 18, lastActive: 'Active now', tasks: 12, health: 76, healthStatus: 'Needs Focus', memberAvatars: ['https://picsum.photos/seed/john/100/100', 'https://picsum.photos/seed/jane/100/100', 'https://picsum.photos/seed/bob/100/100'], channels: ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { id: 4, name: 'Design Team', color: 'bg-rose-500', members: 9, lastActive: 'Created 5 days ago', tasks: 8, health: 95, healthStatus: 'Excellent', memberAvatars: ['https://picsum.photos/seed/alice/100/100', 'https://picsum.photos/seed/charlie/100/100', 'https://picsum.photos/seed/dave/100/100'], channels: ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { id: 5, name: 'HR & Culture', color: 'bg-emerald-500', members: 8, lastActive: 'Updated today', tasks: 5, health: 98, healthStatus: 'Excellent', memberAvatars: ['https://picsum.photos/seed/eve/100/100', 'https://picsum.photos/seed/frank/100/100', 'https://picsum.photos/seed/grace/100/100'], channels: ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { id: 6, name: 'Customer Support', color: 'bg-indigo-500', members: 23, lastActive: 'Updated 1 hour ago', tasks: 30, health: 82, healthStatus: 'Good', memberAvatars: ['https://picsum.photos/seed/heidi/100/100', 'https://picsum.photos/seed/ivan/100/100', 'https://picsum.photos/seed/judy/100/100'], channels: ['general', 'daily-updates', 'project-alpha', 'announcements'] },
];

const initialTasks: Task[] = [
  { id: 1, title: 'Design System Updates', project: 'Website Redesign', status: 'In Progress', dueDate: 'Today, 5:00 PM', color: 'bg-indigo-500' },
  { id: 2, title: 'Client Presentation Deck', project: 'Q3 Marketing Plan', status: 'Completed', dueDate: 'Yesterday', color: 'bg-emerald-500' },
  { id: 3, title: 'Fix Navigation Bug', project: 'Mobile App Launch', status: 'High Priority', dueDate: 'Tomorrow', color: 'bg-rose-500' },
];

const initialTeamMembers: TeamMember[] = [
  { id: 't1', name: 'Sarah Jenkins', role: 'Senior Developer', department: 'Engineering', avatar: 'https://picsum.photos/seed/sarah/100/100', status: 'online' },
  { id: 't2', name: 'David Chen', role: 'Marketing Lead', department: 'Marketing', avatar: 'https://picsum.photos/seed/david/100/100', status: 'in-meeting' },
  { id: 't3', name: 'Emily Carter', role: 'Project Manager', department: 'Product', avatar: 'https://picsum.photos/seed/emily/100/100', status: 'online' },
  { id: 't4', name: 'Michael Ross', role: 'Frontend Engineer', department: 'Engineering', avatar: 'https://picsum.photos/seed/michael/100/100', status: 'offline' },
  { id: 't5', name: 'Jessica Wong', role: 'UX Researcher', department: 'Design', avatar: 'https://picsum.photos/seed/jessica/100/100', status: 'online' },
];

const initialWorkspaceMessages: Record<number, ChatMessage[]> = {
  1: [
    { id: 1, senderId: 't1', text: 'Hey team, how is the new feature coming along?', time: '10:00 AM' },
    { id: 2, senderId: 't2', text: 'Almost done! Just finishing up the tests.', time: '10:05 AM' },
    { id: 3, senderId: 't3', text: 'Great, let me know when it is ready for review.', time: '10:15 AM' }
  ]
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>(defaultUser);
  const [notifications, setNotifications] = useState<Notification[]>(initialNotifications);
  const [logs, setLogs] = useState<Log[]>(initialLogs);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(initialWorkspaces);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(initialTeamMembers);
  const [workspaceMessages, setWorkspaceMessages] = useState<Record<number, ChatMessage[]>>(initialWorkspaceMessages);
  
  const [currentView, setCurrentView] = useState('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [imageToEdit, setImageToEdit] = useState<string | null>(null);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<number | null>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<string>('Overview');
  const [activeWorkspaceChannel, setActiveWorkspaceChannel] = useState<string>('project-alpha');
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [modalData, setModalData] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const toggleRole = () => setIsAdmin(!isAdmin);

  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const markNotificationRead = (id: number) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const addLog = (log: Omit<Log, 'id'>) => {
    setLogs(prev => [...prev, { ...log, id: Date.now() }]);
  };

  const updateLog = (id: number, updatedLog: Partial<Log>) => {
    setLogs(prev => prev.map(log => log.id === id ? { ...log, ...updatedLog } : log));
  };

  const deleteLog = (id: number) => {
    setLogs(prev => prev.filter(log => log.id !== id));
  };

  const addWorkspace = (ws: Omit<Workspace, 'id'>) => {
    setWorkspaces(prev => [...prev, { ...ws, id: Date.now() }]);
  };

  const updateWorkspace = (id: number, updatedWs: Partial<Workspace>) => {
    setWorkspaces(prev => prev.map(ws => ws.id === id ? { ...ws, ...updatedWs } : ws));
  };

  const deleteWorkspace = (id: number) => {
    setWorkspaces(prev => prev.filter(ws => ws.id !== id));
  };

  const addTask = (task: Omit<Task, 'id'>) => {
    setTasks(prev => [...prev, { ...task, id: Date.now() }]);
  };

  const updateTask = (id: number, updatedTask: Partial<Task>) => {
    setTasks(prev => prev.map(task => task.id === id ? { ...task, ...updatedTask } : task));
  };

  const deleteTask = (id: number) => {
    setTasks(prev => prev.filter(task => task.id !== id));
  };

  const addWorkspaceMessage = (workspaceId: number, message: Omit<ChatMessage, 'id'>) => {
    setWorkspaceMessages(prev => {
      const currentMessages = prev[workspaceId] || [];
      return {
        ...prev,
        [workspaceId]: [...currentMessages, { ...message, id: Date.now() }]
      };
    });
  };

  return (
    <AppContext.Provider value={{
      user, setUser,
      notifications, setNotifications, markAllNotificationsRead, markNotificationRead,
      logs, setLogs, addLog, updateLog, deleteLog,
      workspaces, setWorkspaces, addWorkspace, updateWorkspace, deleteWorkspace,
      tasks, setTasks, addTask, updateTask, deleteTask,
      teamMembers, setTeamMembers,
      workspaceMessages, addWorkspaceMessage,
      currentView, setCurrentView,
      isSidebarCollapsed, setIsSidebarCollapsed,
      imageToEdit, setImageToEdit,
      activeWorkspaceId, setActiveWorkspaceId,
      activeWorkspaceTab, setActiveWorkspaceTab,
      activeWorkspaceChannel, setActiveWorkspaceChannel,
      activeModal, setActiveModal,
      modalData, setModalData,
      isAdmin, setIsAdmin, toggleRole
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
}

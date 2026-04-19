import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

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

const initialLogs: Log[] = [];

const initialWorkspaces: Workspace[] = [];

const initialTasks: Task[] = [];

const initialTeamMembers: TeamMember[] = [];

const initialWorkspaceMessages: Record<number, ChatMessage[]> = {};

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

  // Fetch tasks from API on mount
  useEffect(() => {
    fetch('http://localhost:8000/api/tasks', {
      headers: {
        'Authorization': `Bearer temp_token_${user.id}` // Temporary fake auth token for user ID
      }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          // Map backend TaskResponse format to frontend Task format
          const mappedTasks = data.map((t: any) => ({
            id: t.id,
            title: t.title,
            project: t.description || 'General', // map description back to project
            status: (t.status === 'todo' ? 'Planning' : t.status === 'completed' ? 'Completed' : 'In Progress') as 'In Progress' | 'Completed' | 'High Priority' | 'Planning',
            dueDate: t.due_date ? new Date(t.due_date).toLocaleString() : 'No date',
            color: 'bg-indigo-500'
          }));
          setTasks(mappedTasks);
        }
      })
      .catch(err => console.error("Failed to fetch tasks:", err));
  }, [user.id]);

  // Fetch workspaces (teams) from API when auth or admin state changes
  useEffect(() => {
    fetch(`http://localhost:8000/api/teams?is_admin=${isAdmin}`, {
      headers: {
        'Authorization': `Bearer temp_token_${user.id}` // Temporary fake auth token for user ID
      }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setWorkspaces(data);
        }
      })
      .catch(err => console.error("Failed to fetch teams:", err));
  }, [user.id, isAdmin]);

  // Fetch daily logs from API on mount
  useEffect(() => {
    fetch('http://localhost:8000/api/daily-logs', {
      headers: {
        'Authorization': `Bearer temp_token_${user.id}`
      }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setLogs(data);
        }
      })
      .catch(err => console.error("Failed to fetch logs:", err));
  }, [user.id]);

  // Fetch team members from API on mount
  useEffect(() => {
    fetch('http://localhost:8000/api/profiles', {
      headers: { 'Authorization': `Bearer temp_token_${user.id}` }
    })
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setTeamMembers(data); })
      .catch(err => console.error("Failed to fetch team members:", err));
  }, [user.id]);

  // Fetch notifications from API on mount
  useEffect(() => {
    fetch('http://localhost:8000/api/notifications', {
      headers: { 'Authorization': `Bearer temp_token_${user.id}` }
    })
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setNotifications(data); })
      .catch(err => console.error("Failed to fetch notifications:", err));
  }, [user.id]);

  // Fetch workspace messages from API on mount
  useEffect(() => {
    fetch('http://localhost:8000/api/messages', {
      headers: { 'Authorization': `Bearer temp_token_${user.id}` }
    })
      .then(res => res.json())
      .then((data: Record<string, any[]>) => {
        // Backend keys are strings, convert to number
        const converted: Record<number, any[]> = {};
        Object.keys(data).forEach(k => { converted[Number(k)] = data[k]; });
        setWorkspaceMessages(converted);
      })
      .catch(err => console.error("Failed to fetch workspace messages:", err));
  }, [user.id]);

  const toggleRole = () => setIsAdmin(!isAdmin);

  const markAllNotificationsRead = async () => {
    try {
      await fetch('http://localhost:8000/api/notifications/read-all', {
        method: 'PUT',
        headers: { 'Authorization': `Bearer temp_token_${user.id}` }
      });
    } catch (err) { console.error(err); }
    setNotifications((prev: Notification[]) => prev.map(n => ({ ...n, read: true })));
  };

  const markNotificationRead = async (id: number) => {
    try {
      await fetch(`http://localhost:8000/api/notifications/${id}/read`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer temp_token_${user.id}` }
      });
    } catch (err) { console.error(err); }
    setNotifications((prev: Notification[]) => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const addLog = async (log: Omit<Log, 'id'>) => {
    try {
      const response = await fetch('http://localhost:8000/api/daily-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(log)
      });
      if (response.ok) {
        const newLog = await response.json();
        setLogs(prev => [...prev, newLog]);
      }
    } catch (err) {
      console.error("Failed to add log:", err);
    }
  };

  const updateLog = async (id: number, updatedLog: Partial<Log>) => {
    try {
      const response = await fetch(`http://localhost:8000/api/daily-logs/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedLog)
      });
      if (response.ok) {
        setLogs(prev => prev.map(log => log.id === id ? { ...log, ...updatedLog } : log));
      }
    } catch (err) {
      console.error("Failed to update log:", err);
    }
  };

  const deleteLog = async (id: number) => {
    try {
      const response = await fetch(`http://localhost:8000/api/daily-logs/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        setLogs(prev => prev.filter(log => log.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete log:", err);
    }
  };

  const addWorkspace = async (ws: Omit<Workspace, 'id'>) => {
    try {
      const response = await fetch('http://localhost:8000/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ws)
      });
      if (response.ok) {
        const newWs = await response.json();
        setWorkspaces(prev => [...prev, newWs]);
      }
    } catch (err) {
      console.error("Failed to add workspace", err);
    }
  };

  const updateWorkspace = async (id: number, updatedWs: Partial<Workspace>) => {
    try {
      const response = await fetch(`http://localhost:8000/api/teams/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedWs)
      });
      if (response.ok) {
        setWorkspaces(prev => prev.map(ws => ws.id === id ? { ...ws, ...updatedWs } : ws));
      }
    } catch (err) {
      console.error("Failed to update workspace", err);
    }
  };

  const deleteWorkspace = async (id: number) => {
    try {
      const response = await fetch(`http://localhost:8000/api/teams/${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        setWorkspaces(prev => prev.filter(ws => ws.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete workspace", err);
    }
  };

  const addTask = async (task: Omit<Task, 'id'>) => {
    try {
      // Map frontend Task format to backend TaskCreate format
      const payload = {
        title: task.title,
        description: task.project,
        priority: task.status === 'High Priority' ? 'high' : 'medium',
        difficulty_level: 5,
        due_date: null,
        team_id: "default_team"
      };

      const response = await fetch('http://localhost:8000/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer temp_token_${user.id}`
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error('API Error');

      const newBackendTask = await response.json();

      const newFrontendTask: Task = {
        id: newBackendTask.id, // Store uuid string despite TS complaining about number, it usually works in JS until types are strict
        title: newBackendTask.title,
        project: newBackendTask.description || 'General',
        status: task.status,
        dueDate: task.dueDate,
        color: task.color
      };

      setTasks(prev => [...prev, newFrontendTask]);
    } catch (err) {
      console.error("Failed to add task:", err);
      // Fallback update UI anyway in case backend is down
      setTasks(prev => [...prev, { ...task, id: Date.now() as any }]);
    }
  };

  const updateTask = async (id: number, updatedTask: Partial<Task>) => {
    try {
      const payload: any = {};
      if (updatedTask.title) payload.title = updatedTask.title;
      if (updatedTask.project) payload.description = updatedTask.project;
      if (updatedTask.status === 'Completed') payload.status = 'completed';
      else if (updatedTask.status) payload.status = 'in_progress';

      const response = await fetch(`http://localhost:8000/api/tasks/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer temp_token_${user.id}`
        },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        setTasks(prev => prev.map(task => task.id === id ? { ...task, ...updatedTask } : task));
      }
    } catch (err) {
      console.error("Failed to update task:", err);
      setTasks(prev => prev.map(task => task.id === id ? { ...task, ...updatedTask } : task));
    }
  };

  const deleteTask = async (id: number) => {
    try {
      const response = await fetch(`http://localhost:8000/api/tasks/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer temp_token_${user.id}`
        }
      });
      if (response.ok) {
        setTasks(prev => prev.filter(task => task.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete task:", err);
      setTasks(prev => prev.filter(task => task.id !== id));
    }
  };

  const addWorkspaceMessage = async (workspaceId: number, message: Omit<ChatMessage, 'id'>) => {
    try {
      const response = await fetch(`http://localhost:8000/api/messages/${workspaceId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message)
      });
      const newMsg = await response.json();
      setWorkspaceMessages((prev: Record<number, ChatMessage[]>) => {
        const currentMessages = prev[workspaceId] || [];
        return { ...prev, [workspaceId]: [...currentMessages, newMsg] };
      });
    } catch (err) {
      console.error("Failed to add workspace message", err);
    }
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

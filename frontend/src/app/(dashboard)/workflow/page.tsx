'use client'
// v2
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Play, BrainCircuit, AlertTriangle, ArrowRight, MoreHorizontal, ZoomIn, ZoomOut, Maximize, Maximize2, Activity, X, Users, ListTodo, Lightbulb, Loader2, CheckCircle2, Clock, Zap, Sparkles, Plus, Trash2, MousePointer, Pen, StickyNote, Link2, GripVertical, Save, Edit3, ChevronDown, Map, BarChart2, GitFork } from 'lucide-react';
import { useMultiApi } from '@/components/shared/hooks/useApi';
import { workflowApi, dashboardApi, tasksApi } from '@/components/shared/lib/api';
import { useCanvas } from '@/components/shared/hooks/useCanvas';
import { useToast } from '@/components/shared/Toast';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useWebSocket, usePagePresence } from '@/hooks/useWebSocket'

interface WorkflowNode {
  id: string
  name: string
  department_name?: string
  phase?: number
  phase_label?: string
  progress?: number
  status?: string
  note?: string
  x?: number
  y?: number
}

interface WorkflowDep {
  id: string
  source_id: string
  target_id: string
  stroke_color?: string
  is_dashed?: boolean
  label?: string
};

interface WorkflowDashboardData {
  nodes?: WorkflowNode[];
  dependencies?: WorkflowDep[];
  bottlenecks?: any[];
  stats?: any[];
  velocity?: any[];
  aiInsights?: any[];
  aiSuggestions?: any[];
  summary?: any;
  tasks?: any[];
}

export default function WorkflowPage() {
  const { showToast } = useToast();
  const { activeWorkspace } = useWorkspaceStore();
  const teamId = activeWorkspace?.id || '';

  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulationResult, setSimulationResult] = useState<string | null>(null);
  const canvas = useCanvas();

  // Interactive states
  const [localNodes, setLocalNodes] = useState<WorkflowNode[]>([]);
  const [localDeps, setLocalDeps] = useState<WorkflowDep[]>([]);
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', department_name: '', progress: 0, status: '', note: '' });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [arrowMode, setArrowMode] = useState(false);
  const [arrowSource, setArrowSource] = useState<string | null>(null);
  const [arrowMouse, setArrowMouse] = useState({ x: 0, y: 0 });
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId?: string; depId?: string } | null>(null);
  const [showNewNodeDialog, setShowNewNodeDialog] = useState(false);
  const [newNodePos, setNewNodePos] = useState({ x: 200, y: 200 });
  const [newNodeForm, setNewNodeForm] = useState({ name: '', team: '', phase: 1 });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [statsCollapsed, setStatsCollapsed] = useState(false);
  const transformRef = useRef<HTMLDivElement | null>(null);

  // ── Real-time: announce this page ────────────────────────────────
  usePagePresence('/workflow');

  // ── Real-time: workflow events ───────────────────────────────────
  useWebSocket('workflow.node.created', (payload) => {
    const node = payload as WorkflowNode;
    setLocalNodes((prev: WorkflowNode[]) => [...prev, node]);
  });

  useWebSocket('workflow.node.updated', (payload) => {
    const updated = payload as WorkflowNode;
    setLocalNodes((prev: WorkflowNode[]) =>
      prev.map((n) => (n.id === updated.id ? updated : n)),
    );
  });

  useWebSocket('workflow.node.deleted', (payload) => {
    const { node_id } = payload as { node_id: string };
    setLocalNodes((prev: WorkflowNode[]) => prev.filter((n) => n.id !== node_id));
  });

  useWebSocket('workflow.dependency.created', (payload) => {
    const dep = payload as WorkflowDep;
    setLocalDeps((prev: WorkflowDep[]) => [...prev, dep]);
  });

  useWebSocket('workflow.dependency.deleted', (payload) => {
    const { dep_id } = payload as { dep_id: string };
    setLocalDeps((prev: WorkflowDep[]) => prev.filter((d) => d.id !== dep_id));
  });

  const { data, loading, error } = useMultiApi(
    teamId
      ? {
          nodes:         () => workflowApi.getNodes(teamId),
          dependencies:  () => workflowApi.getDependencies(teamId),
          bottlenecks:   () => workflowApi.getBottlenecks(teamId),
          stats:         () => workflowApi.getStats(teamId),
          velocity:      () => workflowApi.getVelocity(teamId),
          aiInsights:    () => workflowApi.getAiInsights(teamId),
          aiSuggestions: () => workflowApi.getAiSuggestions(teamId),
          summary:       () => dashboardApi.getSummary(teamId),
          tasks:         () => tasksApi.getAll(teamId),
        }
      : {
          nodes: () => Promise.resolve([]),
          dependencies: () => Promise.resolve([]),
          bottlenecks: () => Promise.resolve([]),
          stats: () => Promise.resolve([]),
          velocity: () => Promise.resolve([]),
          aiInsights: () => Promise.resolve([]),
          aiSuggestions: () => Promise.resolve([]),
          summary: () => Promise.resolve(null),
          tasks: () => Promise.resolve([]),
        },
    [teamId],
  );

  const dashboardData = data as WorkflowDashboardData;
  const nodes = dashboardData.nodes || [];
  const dependencies = dashboardData.dependencies || [];
  const bottlenecks = dashboardData.bottlenecks || [];
  const stats = dashboardData.stats || [];
  const velocity = dashboardData.velocity || [];
  const aiInsights = dashboardData.aiInsights || [];
  const aiSuggestions = dashboardData.aiSuggestions || [];
  const allTasks = dashboardData.tasks || [];
  const mainInsight = aiInsights[0];

  // Sync local nodes/deps from server data (must be before early returns)
  useEffect(() => { if (nodes.length) setLocalNodes(nodes); }, [JSON.stringify(nodes)]);
  useEffect(() => { if (dependencies.length) setLocalDeps(dependencies); }, [JSON.stringify(dependencies)]);

  // Fullscreen tracking
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Escape parent p-8 padding so the workflow canvas uses full space
  useEffect(() => {
    const main = document.querySelector('main') as HTMLElement | null;
    if (!main) return;
    const prevPadding = main.style.padding;
    const prevOverflow = main.style.overflow;
    main.style.padding = '0';
    main.style.overflow = 'hidden';
    return () => {
      main.style.padding = prevPadding;
      main.style.overflow = prevOverflow;
    };
  }, []);

  const toggleFullscreen = () => {
    const devErr = (err: unknown) => { if (process.env.NODE_ENV !== 'production') console.error(err) }
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(devErr);
    } else {
      document.exitFullscreen().catch(devErr);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="animate-spin text-slate-500" size={32} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={32} className="text-red-400 mx-auto mb-2" />
          <p className="text-slate-500 text-sm">Veriler yüklenirken hata oluştu</p>
          <p className="text-slate-500 text-xs mt-1">{error}</p>
        </div>
      </div>
    );
  }

  // Helper: compute SVG path between two nodes
  const computePath = (from: WorkflowNode, to: WorkflowNode) => {
    const fx = (from.x ?? 0) + 100, fy = (from.y ?? 0) + 50;
    const tx = (to.x ?? 0) + 100, ty = (to.y ?? 0) + 50;
    const cx = (fx + tx) / 2;
    return `M ${fx} ${fy} C ${cx} ${fy}, ${cx} ${ty}, ${tx} ${ty}`;
  };

  // Drag handlers
  const handleNodePointerDown = (e: any, nodeId: string) => {
    if (arrowMode) { handleArrowClick(nodeId); return; }
    if (e.button !== 0) return;
    e.stopPropagation();
    const node = localNodes.find(n => n.id === nodeId);
    if (!node) return;
    const rect = transformRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = (e.clientX - rect.left) / canvas.zoom;
    const my = (e.clientY - rect.top) / canvas.zoom;
    setDragOffset({ x: mx - (node.x ?? 0), y: my - (node.y ?? 0) });
    setDragNodeId(nodeId);
    (e.target).setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: any) => {
    if (arrowMode && arrowSource) {
      const rect = transformRef.current?.getBoundingClientRect();
      if (rect) setArrowMouse({ x: (e.clientX - rect.left) / canvas.zoom, y: (e.clientY - rect.top) / canvas.zoom });
    }
    if (!dragNodeId) return;
    const rect = transformRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = (e.clientX - rect.left) / canvas.zoom;
    const my = (e.clientY - rect.top) / canvas.zoom;
    const nx = Math.max(0, mx - dragOffset.x);
    const ny = Math.max(0, my - dragOffset.y);
    setDragPos({ x: nx, y: ny });
  };

  const handleCanvasPointerUp = () => {
    if (dragNodeId && dragPos) {
      const { x, y } = dragPos;
      setLocalNodes(prev => prev.map(n => n.id === dragNodeId ? { ...n, x, y } : n));
      workflowApi.updateNode(dragNodeId, { x: Math.round(x), y: Math.round(y) }, teamId).catch(
        err => { if (process.env.NODE_ENV !== 'production') console.error('[Workflow] Node drag save failed:', err) }
      );
      setDragPos(null);
      setDragNodeId(null);
    } else if (dragNodeId) {
      setDragNodeId(null);
    }
  };

  // Arrow drawing
  const handleArrowClick = async (nodeId: string) => {
    if (!arrowSource) { setArrowSource(nodeId); return; }
    if (arrowSource === nodeId) { setArrowSource(null); return; }
    try {
      const from = localNodes.find(n => n.id === arrowSource);
      const to = localNodes.find(n => n.id === nodeId);
      if (from && to) {
        const pathData = computePath(from, to);
        const dep = await workflowApi.createDependency({ source_id: arrowSource, target_id: nodeId }, teamId);
        setLocalDeps(prev => [...prev, dep]);
        showToast('Bağımlılık başarıyla eklendi.', 'success');
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[Workflow] Bağımlılık oluşturulamadı:', err)
      showToast('Bağımlılık eklenirken hata oluştu.', 'error');
    }
    setArrowSource(null);
  };

  // Inline editing
  const startEditing = (node: WorkflowNode & { note?: string }) => {
    setEditingNodeId(node.id);
    setEditForm({
      name: node.name,
      department_name: node.department_name || '',
      progress: node.progress ?? 0,
      status: node.status ?? 'on_track',
      note: node.note || '',
    });
  };

  const saveEditing = async () => {
    if (!editingNodeId) return;
    try {
      const updated = await workflowApi.updateNode(editingNodeId, editForm, teamId);
      setLocalNodes(prev => prev.map(n => n.id === editingNodeId ? { ...n, ...updated } : n));
      showToast('Değişiklikler kaydedildi.', 'success');
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[Workflow] Node save failed:', err)
      showToast('Kaydedilirken hata oluştu.', 'error');
    }
    setEditingNodeId(null);
  };

  // Create new node
  const createNode = async () => {
    const id = 'node-' + Date.now();
    try {
      const node = await workflowApi.createNode({ name: newNodeForm.name || 'Yeni Node', department_name: newNodeForm.team || 'Atanmamış', x: Math.round(newNodePos.x), y: Math.round(newNodePos.y), status: 'on_track', progress: 0 }, teamId);
      setLocalNodes(prev => [...prev, node]);
      showToast('Kutup (Node) başarıyla oluşturuldu.', 'success');
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[Workflow] Node create failed:', err)
      showToast('Kutup oluşturulamadı.', 'error');
    }
    setShowNewNodeDialog(false);
    setNewNodeForm({ name: '', team: '', phase: 1 });
  };

  // Delete node or dependency
  const deleteNode = async (nodeId: string) => {
    try {
      await workflowApi.deleteNode(nodeId, teamId);
      setLocalNodes(prev => prev.filter(n => n.id !== nodeId));
      setLocalDeps(prev => prev.filter(d => d.source_id !== nodeId && d.target_id !== nodeId));
      showToast('Kutup başarıyla silindi.', 'success');
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[Workflow] Node delete failed:', err)
      showToast('Silinirken hata oluştu.', 'error');
    }
    setContextMenu(null);
  };

  const deleteDep = async (depId: string) => {
    try {
      await workflowApi.deleteDependency(depId, teamId);
      setLocalDeps(prev => prev.filter(d => d.id !== depId));
      showToast('Bağımlılık silindi.', 'info');
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[Workflow] Dep delete failed:', err)
      showToast('Silinirken hata oluştu.', 'error');
    }
    setContextMenu(null);
  };

  // Context menu
  const handleNodeContextMenu = (e: any, nodeId: string) => {
    e.preventDefault(); e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId });
  };

  const handleDepClick = (e: any, depId: string) => {
    e.preventDefault(); e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, depId });
  };

  // Double-click on canvas to add new node
  const handleCanvasDblClick = (e: any) => {
    if ((e.target).dataset.canvasBg !== 'true') return;
    const rect = transformRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / canvas.zoom;
    const y = (e.clientY - rect.top) / canvas.zoom;
    setNewNodePos({ x, y });
    setShowNewNodeDialog(true);
  };

  const getNodeBorderColor = (status?: string) => {
    switch (status) {
      case 'completed': return 'border-emerald-500';
      case 'in-progress': return 'border-blue-500';
      case 'blocked': return 'border-red-500';
      default: return 'border-slate-700';
    }
  };

  const getNodeBarColor = (status?: string) => {
    switch (status) {
      case 'completed': return 'bg-emerald-500/100';
      case 'in-progress': return 'bg-blue-500/100';
      case 'blocked': return 'bg-red-500/100';
      default: return 'bg-slate-600';
    }
  };

  const getPhaseTextColor = (status?: string) => {
    switch (status) {
      case 'completed': return 'text-emerald-600';
      case 'in-progress': return 'text-blue-600';
      case 'blocked': return 'text-red-600';
      default: return 'text-slate-500';
    }
  };

  const getStatusLabel = (status?: string) => {
    switch (status) {
      case 'completed': return 'Tamamlandı';
      case 'in-progress': return 'Devam Ediyor';
      case 'blocked': return 'Engellendi';
      default: return 'Bekliyor';
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'completed': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'in-progress': return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
      case 'blocked': return 'bg-red-500/10 text-red-400 border-red-500/30';
      default: return 'bg-slate-100 text-slate-500 border-slate-700';
    }
  };

  const runSimulation = () => {
    setSimulationRunning(true);
    setSimulationResult(null);
    showToast('Simülasyon çalıştırılıyor...', 'info');
    setTimeout(() => {
      const blocked = nodes.filter(n => n.status === 'blocked').length;
      const totalProgress = nodes.reduce((s, n) => s + (n.progress ?? 0), 0);
      const avgProgress = nodes.length > 0 ? Math.round(totalProgress / nodes.length) : 0;
      const result = `Simülasyon tamamlandı: ${blocked} engelli node, ortalama ilerleme %${avgProgress}. ` +
        `Proje tahmini tamamlanma: ${blocked > 0 ? '~3 hafta gecikme riski' : 'Hedef içinde'}.`;
      setSimulationResult(result);
      showToast(result, 'success');
      setSimulationRunning(false);
    }, 2000);
  };

  const TABS = [
    { id: 'dependency-map', label: 'Bağımlılık Haritası', icon: Map },
    { id: 'gantt', label: 'Gantt Görünümü', icon: BarChart2 },
    { id: 'bottleneck-list', label: 'Darboğaz Listesi', icon: AlertTriangle },
    { id: 'ai-insights', label: 'YZ İçgörüleri', icon: BrainCircuit, badge: 'Yeni' },
  ];

  // ─────────────────────────────────────────────────
  // Tab Content Renderers
  // ─────────────────────────────────────────────────

  const renderDependencyMap = () => (
    <div
      ref={canvas.containerRef}
      className="flex-1 relative bg-slate-50 overflow-hidden select-none"
      style={{ cursor: arrowMode ? 'crosshair' : dragNodeId ? 'grabbing' : 'grab' }}
      {...canvas.handlers}
      onPointerMove={(e) => { canvas.handlers.onPointerMove(e); handleCanvasPointerMove(e); }}
      onPointerUp={(e) => { canvas.handlers.onPointerUp(e); handleCanvasPointerUp(); }}
      onContextMenu={e => e.preventDefault()}
      onDoubleClick={handleCanvasDblClick}
      onClick={() => setContextMenu(null)}
    >
      {/* Background Grid — slate-300 dots, scales with zoom/pan */}
      <div
        className="absolute pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, #94a3b8 1.2px, transparent 1.2px)',
          backgroundSize: `${24 * canvas.zoom}px ${24 * canvas.zoom}px`,
          backgroundPosition: `${canvas.panX}px ${canvas.panY}px`,
          inset: 0,
          opacity: 0.45,
        }}
      />

      {/* Pan target */}
      <div data-canvas-bg="true" className="absolute inset-0" style={{ zIndex: 0 }} />

      {/* Toolbar */}
      <div className="absolute top-4 left-4 flex items-center gap-1 z-20 bg-slate-50 border border-slate-200 rounded-xl shadow-lg p-1">
        <button
          onClick={() => { setArrowMode(false); setArrowSource(null); }}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${!arrowMode ? 'bg-violet-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
          title="Seç & Taşı"
        >
          <MousePointer size={14} />
        </button>
        <button
          onClick={() => setArrowMode(!arrowMode)}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${arrowMode ? 'bg-violet-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
          title="Ok Çiz"
        >
          <Link2 size={14} />
        </button>
        <div className="w-px h-5 bg-slate-700 mx-0.5" />
        <button
          onClick={() => { setNewNodePos({ x: 400, y: 300 }); setShowNewNodeDialog(true); }}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors"
          title="Yeni Node Ekle"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Arrow mode indicator */}
      {arrowMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-violet-600 text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg shadow-lg flex items-center gap-2">
          <Link2 size={12} />
          {arrowSource ? 'Hedef node\'a tıklayın' : 'Kaynak node\'a tıklayın'}
          <button onClick={() => { setArrowMode(false); setArrowSource(null); }} className="ml-1 hover:bg-violet-700 rounded p-0.5"><X size={12} /></button>
        </div>
      )}

      {/* Transform container */}
      <div
        ref={transformRef}
        className="absolute origin-top-left pointer-events-none"
        style={{
          transform: `translate(${canvas.panX}px, ${canvas.panY}px) scale(${canvas.zoom})`,
          width: '2000px',
          height: '1200px',
        }}
      >
        {/* SVG dependency lines */}
        <svg className="absolute inset-0 w-full h-full" style={{ zIndex: 5 }}>
          <defs>
            <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" />
            </marker>
            <marker id="arrowhead-red" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" fill="#ef4444" />
            </marker>
          </defs>
          {localDeps.map(dep => {
            const fromBase = localNodes.find(n => n.id === dep.source_id);
            const toBase = localNodes.find(n => n.id === dep.target_id);
            if (!fromBase || !toBase) return null;
            const from = (dragNodeId === fromBase.id && dragPos) ? { ...fromBase, ...dragPos } : fromBase;
            const to = (dragNodeId === toBase.id && dragPos) ? { ...toBase, ...dragPos } : toBase;
            const pathD = computePath(from, to);
            return (
              <path
                key={dep.id}
                d={pathD}
                fill="none"
                stroke={dep.stroke_color || '#3b82f6'}
                strokeWidth="2.5"
                strokeDasharray={dep.is_dashed ? '6 4' : undefined}
                markerEnd={dep.stroke_color === '#ef4444' ? 'url(#arrowhead-red)' : 'url(#arrowhead)'}
                className="pointer-events-auto cursor-pointer hover:stroke-[4] transition-all"
                onClick={(e) => handleDepClick(e, dep.id)}
                style={{ pointerEvents: 'stroke' }}
              />
            );
          })}
          {/* Temp arrow while drawing */}
          {arrowMode && arrowSource && (() => {
            const src = localNodes.find(n => n.id === arrowSource);
            if (!src) return null;
            const sx = (src.x ?? 0) + 100, sy = (src.y ?? 0) + 50;
            return <line x1={sx} y1={sy} x2={arrowMouse.x} y2={arrowMouse.y} stroke="#3b82f6" strokeWidth="2" strokeDasharray="6 4" markerEnd="url(#arrowhead)" />;
          })()}
        </svg>

        {/* Nodes */}
        {localNodes.map(node => {
          const isBlocked = node.status === 'blocked';
          const isInProgress = node.status === 'in-progress';
          const isPending = node.status === 'pending';
          const isEditing = editingNodeId === node.id;
          const isArrowSrc = arrowSource === node.id;
          return (
            <div
              key={node.id}
              onPointerDown={(e) => handleNodePointerDown(e, node.id)}
              onDoubleClick={(e) => { e.stopPropagation(); startEditing(node); }}
              onContextMenu={(e) => handleNodeContextMenu(e, node.id)}
              className={`absolute w-[200px] bg-slate-50 border-2 ${getNodeBorderColor(node.status)} p-4 rounded-xl shadow-sm pointer-events-auto
                ${isBlocked ? 'ring-4 ring-red-500/10' : ''}
                ${isInProgress ? 'ring-4 ring-blue-500/10' : ''}
                ${isPending ? 'opacity-70' : ''}
                ${isArrowSrc ? 'ring-4 ring-blue-500/30 border-blue-500' : ''}
                ${dragNodeId === node.id ? 'shadow-xl scale-105 z-50 transition-none' : 'hover:-translate-y-0.5 transition-[box-shadow,transform,opacity,border-color,ring] duration-150'}
                cursor-grab active:cursor-grabbing
              `}
              style={{ top: `${dragNodeId === node.id && dragPos ? dragPos.y : node.y}px`, left: `${dragNodeId === node.id && dragPos ? dragPos.x : node.x}px`, zIndex: dragNodeId === node.id ? 50 : 10, willChange: dragNodeId === node.id ? 'top, left' : 'auto' }}
            >
              {/* Drag handle indicator */}
              <div className="absolute -top-1 left-1/2 -translate-x-1/2 opacity-0 hover:opacity-50 transition-opacity">
                <GripVertical size={12} className="text-slate-500" />
              </div>

              {isEditing ? (
                /* Inline Edit Form */
                <div className="space-y-2" onClick={e => e.stopPropagation()}>
                  <input value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} className="w-full text-[13px] font-semibold text-slate-900 border border-slate-700 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="İsim" />
                  <input value={editForm.department_name} onChange={e => setEditForm(p => ({ ...p, department_name: e.target.value }))} className="w-full text-[11px] text-slate-500 border border-slate-700 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ekip" />
                  <div className="flex gap-1">
                    <input type="number" min={0} max={100} value={editForm.progress} onChange={e => setEditForm(p => ({ ...p, progress: +e.target.value }))} className="w-16 text-[11px] border border-slate-700 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <select value={editForm.status} onChange={e => setEditForm(p => ({ ...p, status: e.target.value }))} className="flex-1 text-[11px] border border-slate-700 rounded-lg px-1 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="pending">Bekliyor</option>
                      <option value="in-progress">Devam Ediyor</option>
                      <option value="completed">Tamamlandı</option>
                      <option value="blocked">Engellendi</option>
                    </select>
                  </div>
                  <textarea value={editForm.note} onChange={e => setEditForm(p => ({ ...p, note: e.target.value }))} className="w-full text-[11px] text-slate-500 border border-slate-700 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" rows={2} placeholder="Not ekle..." />
                  <div className="flex gap-1">
                    <button onClick={saveEditing} className="flex-1 py-1 bg-violet-600 text-white text-[10px] font-semibold rounded-lg hover:bg-violet-700 flex items-center justify-center gap-1"><Save size={10} /> Kaydet</button>
                    <button onClick={() => setEditingNodeId(null)} className="px-2 py-1 bg-slate-100 text-slate-500 text-[10px] font-semibold rounded-lg hover:bg-slate-700"><X size={10} /></button>
                  </div>
                </div>
              ) : (
                /* Normal display */
                <>
                  <div className="flex justify-between items-start mb-2">
                    <span className={`text-[10px] font-bold ${getPhaseTextColor(node.status)} uppercase tracking-wider`}>{node.phase_label}</span>
                    <button onClick={(e) => { e.stopPropagation(); startEditing(node); }} className="p-1 rounded hover:bg-slate-100 transition-colors opacity-0 group-hover:opacity-100"><Edit3 size={12} className="text-slate-500" /></button>
                  </div>
                  <h4 className="text-[14px] font-semibold text-slate-900 mb-1">{node.name}</h4>
                  <p className="text-[11px] text-slate-500 mb-3">{node.department_name} &bull; {node.progress}%</p>
                  <div className="h-1.5 w-full bg-slate-50 border border-slate-200 rounded-full overflow-hidden">
                    <div className={`h-full ${getNodeBarColor(node.status)} rounded-full transition-all`} style={{ width: `${node.progress}%` }} />
                  </div>
                  {(node).note && (
                    <div className="mt-2 p-1.5 bg-amber-500/10 border border-amber-500/20 rounded-md">
                      <p className="text-[10px] text-amber-400 leading-snug flex items-start gap-1"><StickyNote size={10} className="shrink-0 mt-0.5" /> {(node).note}</p>
                    </div>
                  )}
                  {isBlocked && (
                    <p className="text-[10px] font-semibold text-red-600 flex items-center gap-1 mt-2">
                      <AlertTriangle size={10} /> Güvenlik tarafından engellendi
                    </p>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div className="fixed z-50 bg-white border border-slate-700 rounded-xl shadow-2xl py-1 min-w-[160px]" style={{ left: contextMenu.x, top: contextMenu.y }}>
          {contextMenu.nodeId && (
            <>
              <button onClick={() => { const n = localNodes.find(nd => nd.id === contextMenu.nodeId); if (n) startEditing(n); setContextMenu(null); }} className="w-full px-3 py-2 text-left text-[12px] font-medium text-slate-600 hover:bg-slate-100 flex items-center gap-2"><Edit3 size={12} /> Düzenle</button>
              <button onClick={() => (contextMenu.nodeId ? deleteNode(contextMenu.nodeId) : undefined)} className="w-full px-3 py-2 text-left text-[12px] font-medium text-red-600 hover:bg-red-500/100/10 flex items-center gap-2"><Trash2 size={12} /> Sil</button>
            </>
          )}
          {contextMenu.depId && (
            <button onClick={() => (contextMenu.depId ? deleteDep(contextMenu.depId) : undefined)} className="w-full px-3 py-2 text-left text-[12px] font-medium text-red-600 hover:bg-red-500/100/10 flex items-center gap-2"><Trash2 size={12} /> Bağlantıyı Sil</button>
          )}
        </div>
      )}

      {/* New Node Dialog */}
      {showNewNodeDialog && (
        <>
          <div className="absolute inset-0 bg-zinc-900/20 z-30" onClick={() => setShowNewNodeDialog(false)} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 bg-slate-50 border border-slate-700 rounded-2xl shadow-2xl p-5 w-[280px]">
            <h3 className="text-[14px] font-semibold text-slate-900 mb-3 flex items-center gap-2"><Plus size={14} className="text-blue-500" /> Yeni Node Oluştur</h3>
            <div className="space-y-2">
              <input value={newNodeForm.name} onChange={e => setNewNodeForm(p => ({ ...p, name: e.target.value }))} className="w-full text-[12px] border border-slate-700 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Node adı" autoFocus />
              <input value={newNodeForm.team} onChange={e => setNewNodeForm(p => ({ ...p, team: e.target.value }))} className="w-full text-[12px] border border-slate-700 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ekip adı" />
              <select value={newNodeForm.phase} onChange={e => setNewNodeForm(p => ({ ...p, phase: +e.target.value }))} className="w-full text-[12px] border border-slate-700 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value={1}>Faz 1</option><option value={2}>Faz 2</option><option value={3}>Faz 3</option><option value={4}>Faz 4</option>
              </select>
              <div className="flex gap-2 pt-1">
                <button onClick={createNode} className="flex-1 py-2 bg-violet-600 text-white text-[12px] font-semibold rounded-lg hover:bg-violet-700">Oluştur</button>
                <button onClick={() => setShowNewNodeDialog(false)} className="px-4 py-2 bg-slate-100 text-slate-500 text-[12px] font-semibold rounded-lg hover:bg-slate-700">İptal</button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Inline Edit Panel - clicking blocked node */}
      {selectedNode && (() => {
        const node = localNodes.find(n => n.id === selectedNode);
        if (!node) return null;
        return (
          <>
            <div className="absolute inset-0 bg-zinc-900/20 backdrop-blur-[2px] z-30 transition-opacity" onClick={() => setSelectedNode(null)} />
            <div className="absolute top-0 right-0 bottom-0 w-[400px] bg-slate-50 border-l border-slate-200 shadow-2xl z-40 animate-in slide-in-from-right-8 duration-300 flex flex-col">
              <div className="flex justify-between items-center p-5 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="bg-red-500/10 text-red-600 border border-red-500/20 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">Kritik Darboğaz</span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{node.phase_label}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{node.name}</h3>
                </div>
                <button onClick={() => setSelectedNode(null)} className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors">
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar">
                <div>
                  <h4 className="flex items-center gap-2 text-[12px] font-semibold text-slate-900 mb-3 uppercase tracking-wider">
                    <Users size={14} className="text-blue-500" /> Atanan Ekipler
                  </h4>
                  <div className="flex gap-2 flex-wrap">
                    <span className="px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-[12px] font-medium text-slate-600">{node.department_name}</span>
                  </div>
                </div>
                <div>
                  <h4 className="flex items-center gap-2 text-[12px] font-semibold text-slate-900 mb-3 uppercase tracking-wider">
                    <ListTodo size={14} className="text-amber-500" /> Etkilenen Görevler
                  </h4>
                  <div className="space-y-2">
                    {allTasks.filter((t) => t.priority === 'high' && t.column_id !== 'done').map((task) => (
                      <div key={task.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl shadow-sm">
                        <p className="text-[13px] font-medium text-slate-900 mb-1">{task.title}</p>
                        <p className="text-[11px] text-red-500 font-medium flex items-center gap-1"><AlertTriangle size={10} /> Yüksek öncelik</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="flex items-center gap-2 text-[12px] font-semibold text-slate-900 mb-3 uppercase tracking-wider">
                    <Lightbulb size={14} className="text-emerald-500" /> YZ Çözüm Önerileri
                  </h4>
                  <div className="space-y-3">
                    {aiSuggestions.map((sug, i) => (
                      <div key={sug.id} className={`p-4 ${i === 0 ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-blue-500/5 border-blue-500/20'} border rounded-xl`}>
                        <p className={`text-[12px] ${i === 0 ? 'text-emerald-300' : 'text-blue-300'} leading-relaxed mb-3`}>
                          <strong className={`font-semibold ${i === 0 ? 'text-emerald-400' : 'text-blue-400'}`}>{sug.title}:</strong> {sug.description}
                        </p>
                        {sug.recommendation && (
                          <button className={`w-full py-2 bg-slate-50 border ${i === 0 ? 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/100/10' : 'border-blue-500/30 text-blue-400 hover:bg-blue-500/100/10'} rounded-lg text-[12px] font-semibold transition-colors shadow-sm`}>
                            {sug.recommendation.startsWith('Tahmini') ? `Uygula (${sug.recommendation})` : sug.recommendation}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        );
      })()}

      {/* Zoom Controls */}
      <div className="absolute bottom-6 right-6 flex items-center gap-1 z-20 bg-slate-50 border border-slate-200 rounded-xl shadow-lg p-1">
        <button onClick={canvas.zoomOut} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors">
          <ZoomOut size={16} />
        </button>
        <span className="text-[11px] font-semibold text-slate-600 w-12 text-center tabular-nums">{canvas.zoomPercent}%</span>
        <button onClick={canvas.zoomIn} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors">
          <ZoomIn size={16} />
        </button>
        <div className="w-px h-5 bg-slate-700 mx-0.5" />
        <button onClick={canvas.resetView} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors" title="Görünümü Sıfırla">
          <Maximize size={14} />
        </button>
        <div className="w-px h-5 bg-slate-700 mx-0.5" />
        <button onClick={toggleFullscreen} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isFullscreen ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'}`} title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}>
          <Maximize2 size={14} />
        </button>
      </div>
    </div>
  );

  const renderGantt = () => {
    const sortedNodes = [...nodes].sort((a, b) => (a.phase ?? 0) - (b.phase ?? 0));
    const maxPhase = Math.max(...nodes.map(n => n.phase ?? 0), 4);
    const phaseLabels = Array.from({ length: maxPhase }, (_, i) => `Faz ${i + 1}`);

    return (
      <div className="flex-1 overflow-auto p-6 bg-slate-50">
        {/* Timeline header */}
        <div className="flex mb-1">
          <div className="w-[220px] shrink-0"></div>
          <div className="flex-1 flex">
            {phaseLabels.map((label, i) => (
              <div key={i} className="flex-1 text-center text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-700 pb-2">
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* Gantt rows */}
        <div className="space-y-2 mt-3">
          {sortedNodes.map((node) => (
            <div key={node.id} className="flex items-center group hover:bg-slate-700/50 rounded-xl p-2 transition-colors">
              {/* Node name */}
              <div className="w-[220px] shrink-0 pr-4">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${getNodeBarColor(node.status)}`}></span>
                  <span className="text-[13px] font-semibold text-slate-900 truncate">{node.name}</span>
                </div>
                <p className="text-[11px] text-slate-500 ml-4">{node.department_name}</p>
              </div>

              {/* Gantt bar area */}
              <div className="flex-1 flex relative h-10">
                {phaseLabels.map((_, i) => (
                  <div key={i} className="flex-1 border-l border-slate-200 first:border-l-0"></div>
                ))}
                {/* Bar */}
                <div
                  className={`absolute top-1 h-8 ${getNodeBarColor(node.status)} rounded-lg flex items-center px-3 shadow-sm transition-all`}
                  style={{
                    left: `${((((node.phase ?? 1) - 1) / maxPhase) * 100)}%`,
                    width: `${Math.max(((node.progress ?? 0) / 100) * (100 / maxPhase), 3)}%`,
                  }}
                >
                  <span className="text-[10px] font-bold text-white whitespace-nowrap">
                    {node.progress}%
                  </span>
                </div>
              </div>

              {/* Status badge */}
              <div className="w-[120px] shrink-0 pl-3">
                <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${getStatusBadge(node.status)}`}>
                  {getStatusLabel(node.status)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="mt-8 flex gap-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex-1">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Toplam İlerleme</p>
            <p className="text-xl font-bold text-slate-900">{nodes.length > 0 ? Math.round(nodes.reduce((s, n) => s + (n.progress ?? 0), 0) / nodes.length) : 0}%</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex-1">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Tamamlanan</p>
            <p className="text-xl font-bold text-emerald-600">{nodes.filter(n => n.status === 'completed').length} / {nodes.length}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex-1">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Engellenen</p>
            <p className="text-xl font-bold text-red-600">{nodes.filter(n => n.status === 'blocked').length}</p>
          </div>
        </div>
      </div>
    );
  };

  const renderBottleneckList = () => (
    <div className="flex-1 overflow-auto p-6 bg-slate-50">
      <div className="max-w-3xl mx-auto space-y-4">
        {bottlenecks.length === 0 ? (
          <div className="text-center py-12">
            <CheckCircle2 size={40} className="text-emerald-400 mx-auto mb-3" />
            <p className="text-slate-500 text-[14px] font-medium">Aktif darboğaz yok — harika iş!</p>
          </div>
        ) : (
          bottlenecks.map(bn => (
            <div key={bn.id} className={`bg-slate-50 border-2 ${bn.severity === 'critical' ? 'border-red-500/30' : 'border-amber-500/30'} rounded-2xl p-6 shadow-sm`}>
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bn.severity === 'critical' ? 'bg-red-500/10' : 'bg-amber-500/10'}`}>
                    <AlertTriangle size={20} className={bn.severity === 'critical' ? 'text-red-500' : 'text-amber-500'} />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold text-slate-900">{bn.name}</h3>
                    <p className="text-[12px] text-slate-500">{bn.assigned_to} Ekibi</p>
                  </div>
                </div>
                <span className={`${bn.severity === 'critical' ? 'bg-red-500/10 text-red-600 border-red-500/20' : 'bg-amber-500/10 text-amber-600 border-amber-500/20'} border text-[10px] font-bold px-2.5 py-1 rounded-lg uppercase tracking-wider`}>
                  {bn.severity === 'critical' ? 'Kritik' : 'Gecikmeli'}
                </span>
              </div>

              <p className="text-[13px] text-slate-500 leading-relaxed mb-4">{bn.description}</p>

              {/* Affected tasks */}
              <div className="mb-4">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Etkilenen Görevler</p>
                <div className="flex gap-2 flex-wrap">
                  {allTasks.filter((t) => t.priority === 'high' && t.column_id !== 'done').slice(0, 3).map((task) => (
                    <span key={task.id} className="px-2.5 py-1 bg-slate-100 border border-slate-700 rounded-lg text-[11px] font-medium text-slate-600">
                      {task.title}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <button className={`flex-1 py-2.5 ${bn.severity === 'critical' ? 'bg-violet-600 text-white hover:bg-violet-700' : 'bg-slate-50 border border-slate-700 text-slate-600 hover:bg-slate-100'} rounded-xl text-[12px] font-semibold transition-colors shadow-sm`}>
                  {bn.severity === 'critical' ? 'Kaynakları Yeniden Ata' : 'Azaltma Planını Gör'}
                </button>
                <button className="px-4 py-2.5 bg-slate-50 border border-slate-700 rounded-xl text-[12px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors shadow-sm">
                  Detaylar
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const renderAiInsights = () => (
    <div className="flex-1 overflow-auto p-6 bg-slate-50">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* AI Insights */}
        <div>
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 mb-4">
            <BrainCircuit size={16} className="text-blue-500" /> Yapay Zeka İçgörüleri
          </h3>
          <div className="space-y-3">
            {aiInsights.length === 0 ? (
              <div className="text-center py-8">
                <Sparkles size={32} className="text-slate-500 mx-auto mb-2" />
                <p className="text-slate-500 text-[13px]">Henüz YZ içgörüsü yok</p>
              </div>
            ) : (
              aiInsights.map(insight => (
                <div key={insight.id} className="bg-blue-500/10 border border-blue-500/20 p-5 rounded-2xl">
                  <div className="flex items-center gap-2 text-blue-600 mb-2">
                    <BrainCircuit size={14} strokeWidth={2} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">YZ İçgörüsü</span>
                    <span className="text-[10px] text-blue-400 ml-auto">{insight.created_at ? new Date(insight.created_at).toLocaleDateString('tr-TR') : ''}</span>
                  </div>
                  {insight.title && (
                    <h4 className="text-[14px] font-semibold text-blue-400 mb-1">{insight.title}</h4>
                  )}
                  <p className="text-[12px] text-blue-700/80 leading-relaxed">{insight.description}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* AI Suggestions */}
        <div>
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 mb-4">
            <Lightbulb size={16} className="text-emerald-500" /> YZ Çözüm Önerileri
          </h3>
          <div className="space-y-3">
            {aiSuggestions.length === 0 ? (
              <div className="text-center py-8">
                <Lightbulb size={32} className="text-slate-500 mx-auto mb-2" />
                <p className="text-slate-500 text-[13px]">Henüz öneri yok</p>
              </div>
            ) : (
              aiSuggestions.map((sug, i) => (
                <div key={sug.id} className={`p-5 border rounded-2xl ${i % 2 === 0 ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-blue-500/5 border-blue-500/20'}`}>
                  <div className="flex items-start justify-between mb-2">
                    <h4 className={`text-[14px] font-semibold ${i % 2 === 0 ? 'text-emerald-400' : 'text-blue-400'}`}>{sug.title}</h4>
                    {sug.impact && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${sug.impact.includes('Yüksek') ? 'bg-red-500/10 text-red-600 border-red-500/20' : 'bg-amber-500/10 text-amber-600 border-amber-500/20'}`}>
                        {sug.impact}
                      </span>
                    )}
                  </div>
                  <p className={`text-[12px] ${i % 2 === 0 ? 'text-emerald-400' : 'text-blue-400'} leading-relaxed mb-3`}>{sug.description}</p>
                  {sug.recommendation && (
                    <button className={`w-full py-2.5 bg-slate-50 border ${i % 2 === 0 ? 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/100/10' : 'border-blue-500/30 text-blue-400 hover:bg-blue-500/100/10'} rounded-xl text-[12px] font-semibold transition-colors shadow-sm flex items-center justify-center gap-2`}>
                      <Zap size={12} /> {sug.recommendation}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500 p-6">
      {/* Header — activeTab seçilince yukarı kaybolur */}
      <AnimatePresence initial={false}>
        {headerVisible && (
          <motion.div
            key="workflow-header"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-5 shrink-0 overflow-hidden"
          >
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 mb-1">Gelişmiş İş Akışı ve Bağımlılık Zekası</h1>
              <p className="text-slate-500 dark:text-slate-400 text-[13px]">Departmanlar arası gerçek zamanlı darboğaz analizi ve YZ destekli risk azaltımı</p>
            </div>
            <div className="flex gap-4 items-center">
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Global Sağlık Skoru</p>
                <div className="flex items-baseline gap-1.5 justify-end">
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{dashboardData.summary?.global?.healthScore ?? '—'}</span>
                  <span className="text-[11px] font-medium text-emerald-500 flex items-center gap-0.5"><ArrowRight size={10} className="-rotate-45" /> {dashboardData.summary?.global?.healthTrend ?? '—'}</span>
                </div>
              </div>
              <div className="h-10 w-px bg-slate-200 dark:bg-slate-700 mx-2"></div>
              <button className="flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-all shadow-sm">
                <Download size={14} strokeWidth={2} /> Raporu Dışa Aktar
              </button>
              {/* ^ butonu — header'ı yukarı kapatır */}
              <button
                onClick={() => setHeaderVisible(false)}
                className="w-8 h-8 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-500 transition-all shadow-sm"
                title="Başlığı Gizle"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path d="M2 8l4-4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex gap-6 min-h-0">

        {/* Left Sidebar */}
        <div
          className="flex flex-col shrink-0 relative transition-all duration-300 ease-in-out"
          style={{ width: sidebarCollapsed ? '32px' : '260px' }}
        >
          {/* Collapse toggle button */}
          <button
            onClick={() => setSidebarCollapsed(c => !c)}
            className="absolute -right-3 top-4 z-10 w-6 h-6 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:border-slate-300 transition-all shadow-sm"
            title={sidebarCollapsed ? 'Genişlet' : 'Daralt'}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d={sidebarCollapsed ? 'M3 2l4 3-4 3' : 'M7 2L3 5l4 3'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          {/* Sidebar content — hidden when collapsed */}
          <div
            className="flex flex-col gap-6 overflow-y-auto pr-2 custom-scrollbar transition-all duration-300 ease-in-out"
            style={{ opacity: sidebarCollapsed ? 0 : 1, pointerEvents: sidebarCollapsed ? 'none' : 'auto', width: '260px' }}
          >
          <div>
            <h2 className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-4">Akıllı Risk Değerlendirmesi</h2>

            {mainInsight && (
              <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-2xl mb-6">
                <div className="flex items-center gap-2 text-blue-600 mb-3">
                  <BrainCircuit size={16} strokeWidth={2} />
                  <span className="text-[11px] font-bold uppercase tracking-widest">YZ İçgörüleri</span>
                </div>
                <h3 className="text-[14px] font-semibold text-blue-400 mb-2 leading-snug">{mainInsight.title}</h3>
                <p className="text-[12px] text-blue-700/80 leading-relaxed">{mainInsight.description}</p>
              </div>
            )}

            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 mb-3">
              <AlertTriangle size={16} className="text-amber-500" /> Kritik Darboğazlar
            </h3>

            <div className="space-y-3 mb-6">
              {bottlenecks.map(bn => (
                <div key={bn.id} className={`bg-slate-50 border ${bn.severity === 'critical' ? 'border-red-500/30' : 'border-slate-200'} p-4 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.02)]`}>
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="text-[13px] font-semibold text-slate-900">{bn.name}</h4>
                    <span className={`${bn.severity === 'critical' ? 'bg-red-500/10 text-red-600 border-red-500/20' : 'bg-amber-500/10 text-amber-600 border-amber-500/20'} border text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider`}>
                      {bn.severity === 'critical' ? 'Kritik' : 'Gecikmeli'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mb-4">{bn.assigned_to}'a Atandı</p>
                  <button
                    onClick={() => setActiveTab('bottleneck-list')}
                    className={`w-full py-2 ${bn.severity === 'critical' ? 'bg-violet-600 text-white hover:bg-violet-700' : 'bg-slate-50 border border-slate-700 text-slate-600 hover:bg-slate-100'} rounded-lg text-[12px] font-semibold transition-colors shadow-sm`}
                  >
                    {bn.severity === 'critical' ? 'Kaynakları Yeniden Ata' : 'Azaltma Planını Gör'}
                  </button>
                </div>
              ))}
            </div>

            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 mb-4">
              <Activity size={16} className="text-blue-500" /> Proje Hızı
            </h3>
            <div className="h-24 flex items-end gap-2 mb-6">
              {velocity.map((v, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full bg-blue-500/100 rounded-t-sm opacity-80 hover:opacity-100 transition-opacity" style={{ height: `${v.value}%` }}></div>
                  <span className="text-[9px] font-medium text-slate-500">{v.period}</span>
                </div>
              ))}
            </div>

            <button
              onClick={runSimulation}
              disabled={simulationRunning}
              className="w-full flex items-center justify-center gap-2 py-3 bg-violet-600 text-white rounded-xl text-[13px] font-semibold hover:bg-violet-700 transition-all shadow-sm shadow-violet-600/20 disabled:opacity-60"
            >
              {simulationRunning ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Play size={14} fill="currentColor" />
              )}
              {simulationRunning ? 'Simülasyon Çalışıyor...' : 'Simülasyonu Çalıştır'}
            </button>

            {simulationResult && (
              <div className="mt-3 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <p className="text-[11px] text-emerald-300 leading-relaxed">{simulationResult}</p>
              </div>
            )}
          </div>
          </div>
        </div>

        {/* Content + Right Panel */}
        <div className="flex-1 flex min-h-0 gap-3">

          {/* Main content area */}
          <div className="flex-1 flex flex-col min-h-0">
            <AnimatePresence mode="wait">
              {activeTab ? (
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 20, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.98 }}
                  transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                  className="flex-1 flex flex-col min-h-0 bg-slate-50 border border-slate-200 rounded-2xl shadow-lg shadow-black/10 overflow-hidden"
                >
                  {activeTab === 'dependency-map' && renderDependencyMap()}
                  {activeTab === 'gantt' && renderGantt()}
                  {activeTab === 'bottleneck-list' && renderBottleneckList()}
                  {activeTab === 'ai-insights' && renderAiInsights()}

                  {/* Alt istatistikler */}
                  {(activeTab === 'dependency-map' || activeTab === 'gantt') && (
                    <div className="border-t border-slate-200 bg-slate-50 shrink-0">
                      <button
                        onClick={() => setStatsCollapsed(c => !c)}
                        className="w-full flex items-center justify-between px-6 py-1.5 hover:bg-black/5 transition-colors group"
                      >
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Proje İstatistikleri</span>
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
                          className="text-slate-400 group-hover:text-slate-600 transition-transform duration-300"
                          style={{ transform: statsCollapsed ? 'rotate(0deg)' : 'rotate(180deg)' }}
                        >
                          <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </button>
                      <div
                        className="overflow-hidden transition-all duration-300 ease-in-out"
                        style={{ maxHeight: statsCollapsed ? '0px' : '120px', opacity: statsCollapsed ? 0 : 1 }}
                      >
                        <div className="grid grid-cols-4 gap-4 px-6 pb-5 pt-2">
                          {stats.map(stat => (
                            <div key={stat.key}>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{stat.label}</p>
                              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-0.5">{stat.value}</div>
                              <p className={`text-[11px] font-medium ${stat.sub_color || 'text-slate-500'}`}>{stat.sub_text}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex items-center justify-center"
                >
                  <div className="text-center text-slate-400 dark:text-slate-500">
                    <Map size={36} className="mx-auto mb-3 opacity-30" />
                    <p className="text-sm font-medium">Bir görünüm seçin</p>
                    <p className="text-xs mt-1 opacity-70">Sağdaki sekmelerden birini tıklayın</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Panel — dikey tab seçici */}
          <div
            className="flex flex-col shrink-0 relative transition-all duration-300 ease-in-out"
            style={{ width: rightCollapsed ? '40px' : '156px' }}
          >
            {/* Collapse toggle */}
            <button
              onClick={() => setRightCollapsed(c => !c)}
              className="absolute -left-3 top-4 z-10 w-6 h-6 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:border-slate-300 transition-all shadow-sm"
              title={rightCollapsed ? 'Paneli Aç' : 'Paneli Kapat'}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d={rightCollapsed ? 'M7 2L3 5l4 3' : 'M3 2l4 3-4 3'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>

            {/* Panel content */}
            <div className="flex flex-col h-full pt-10 overflow-hidden">
              {/* Header restore button */}
              {!headerVisible && (
                <button
                  onClick={() => setHeaderVisible(true)}
                  title="Başlığı Göster"
                  className="mb-2 mx-auto w-8 h-8 bg-white border border-slate-200 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:border-slate-300 transition-all shadow-sm"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              )}

              {/* Vertical tabs */}
              <div className="flex flex-col gap-1.5">
                {TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(isActive ? null : tab.id)}
                      title={rightCollapsed ? tab.label : undefined}
                      className={`flex items-center gap-2 px-2.5 py-2.5 rounded-xl text-[12px] font-semibold border transition-all ${
                        isActive
                          ? 'bg-violet-600 text-white border-violet-600 shadow-md shadow-violet-500/20'
                          : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                      } ${rightCollapsed ? 'justify-center' : ''}`}
                    >
                      <Icon size={14} className="shrink-0" />
                      {!rightCollapsed && (
                        <span className="truncate leading-tight text-left">{tab.label}</span>
                      )}
                      {!rightCollapsed && tab.badge && (
                        <span className={`text-[9px] font-bold px-1 py-0.5 rounded shrink-0 ${isActive ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-500'}`}>
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Harita Lejantı — bottom */}
              {!rightCollapsed && (
                <div className="mt-auto pt-4">
                  <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                    <h5 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Harita Lejantı</h5>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600"><span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" /> Tamamlandı</div>
                      <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600"><span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" /> Devam Ediyor</div>
                      <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600"><span className="w-2 h-2 rounded-full bg-red-500 shrink-0" /> Engellendi</div>
                      <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600"><span className="w-4 h-px bg-slate-500 shrink-0" /> Bağımlılık</div>
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-200">
                      <p className="text-[10px] text-slate-400 leading-relaxed">Çift tık: Düzenle<br />Sağ tık: Sil</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}



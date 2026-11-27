"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection as RFConnection,
  type Viewport,
} from "@xyflow/react";
import {
  Compass,
  Filter,
  GitBranch,
  Layers,
  Loader2,
  Route,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import type {
  Connection,
  GraphResponse,
  Network,
  NetworkSettings,
  NetworkStatistics,
  NodeStyle,
  PathResponse,
  Person,
} from "@/types";
import { AddPersonDialog } from "./AddPersonDialog";
import { ConnectionDialog } from "./ConnectionDialog";
import { ConnectionEdge, type ConnectionFlowEdge } from "./ConnectionEdge";
import { ExistingContactPickerModal } from "./ExistingContactPickerModal";
import { GraphToolbar } from "./GraphToolbar";
import { ImportExportModal } from "./ImportExportModal";
import { PersonDetailsPanel } from "./PersonDetailsPanel";
import { PersonNode, type PersonFlowNode } from "./PersonNode";
import { SearchPanel } from "./SearchPanel";

const nodeTypes = { personNode: PersonNode };
const edgeTypes = { connectionEdge: ConnectionEdge };

interface HistorySnapshot {
  positions: Record<string, { x: number; y: number }>;
  styles: Record<string, NodeStyle>;
}

interface GraphCanvasInnerProps {
  initialNetworkId?: string | null;
  initialGroupId?: string | null;
  focusPersonId?: string | null;
}

function GraphCanvasInner({
  initialNetworkId,
  initialGroupId,
  focusPersonId,
}: GraphCanvasInnerProps) {
  const {
    networks,
    groups,
    activeNetworkId,
    saveStatus,
    fetchNetworks,
    fetchGroups,
    setActiveNetworkId,
    setSaveStatus,
  } = useAppStore();

  const router = useRouter();
  const rf = useReactFlow<PersonFlowNode, ConnectionFlowEdge>();
  const rfRef = useRef(rf);
  useEffect(() => {
    rfRef.current = rf;
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);

  const [network, setNetwork] = useState<Network | null>(null);
  const [peopleMap, setPeopleMap] = useState<Record<string, Person>>({});
  const [connections, setConnections] = useState<Connection[]>([]);
  const [nodeStyles, setNodeStyles] = useState<Record<string, NodeStyle>>({});
  const [stats, setStats] = useState<NetworkStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [networksReady, setNetworksReady] = useState(false);

  const [nodes, setNodes, onNodesChange] = useNodesState<PersonFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<ConnectionFlowEdge>([]);

  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [collapsedRoots, setCollapsedRoots] = useState<Set<string>>(new Set());

  // Analysis & Filter UI
  const [analysisOpen, setAnalysisOpen] = useState(true);
  const [filterGroupId, setFilterGroupId] = useState<string>(initialGroupId || "");
  const [filterRelType, setFilterRelType] = useState<string>("");
  const [highlightMode, setHighlightMode] = useState<
    "none" | "direct" | "second-degree" | "isolated" | "hubs"
  >("none");
  const [pathFromId, setPathFromId] = useState<string>("");
  const [pathToId, setPathToId] = useState<string>("");
  const [pathResult, setPathResult] = useState<PathResponse | null>(null);

  // Modals
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [editPerson, setEditPerson] = useState<Person | null>(null);
  const [existingPickerOpen, setExistingPickerOpen] = useState(false);
  const [connDialogOpen, setConnDialogOpen] = useState(false);
  const [connSrcId, setConnSrcId] = useState<string | null>(null);
  const [connTgtId, setConnTgtId] = useState<string | null>(null);
  const [editConn, setEditConn] = useState<Connection | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Clipboard & Undo/Redo
  const [copiedPersonIds, setCopiedPersonIds] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingViewport = useRef<Viewport | null>(null);

  const targetNetworkId = initialNetworkId || activeNetworkId || networks[0]?.id || null;

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await Promise.all([fetchNetworks(), fetchGroups()]);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setLoadError(err instanceof Error ? err.message : "Failed to load networks");
      } finally {
        if (active) setNetworksReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchNetworks, fetchGroups, router]);

  useEffect(() => {
    if (initialNetworkId) {
      setActiveNetworkId(initialNetworkId);
    }
  }, [initialNetworkId, setActiveNetworkId]);

  const loadGraph = useCallback(
    async (netId: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const [graphRes, statsRes] = await Promise.all([
          apiFetch<GraphResponse>(`/api/networks/${netId}/graph`),
          apiFetch<NetworkStatistics>(`/api/networks/${netId}/statistics`),
        ]);

        setNetwork(graphRes.network);
        setStats(statsRes);
        setConnections(graphRes.edges);

        const pMap: Record<string, Person> = {};
        const sMap: Record<string, NodeStyle> = {};
        const flowNodes: PersonFlowNode[] = graphRes.nodes.map((gn) => {
          pMap[gn.person_id] = gn.person;
          const style: NodeStyle = {
            shape: graphRes.network.settings?.defaultNodeShape || "rounded",
            ...gn.node_style,
          };
          sMap[gn.person_id] = style;
          return {
            id: gn.person_id,
            type: "personNode",
            position: { x: gn.node_position_x, y: gn.node_position_y },
            data: {
              person: gn.person,
              nodeStyle: style,
              degree: statsRes.degree_by_person[gn.person_id] ?? 0,
            },
          };
        });

        setPeopleMap(pMap);
        setNodeStyles(sMap);
        setNodes(flowNodes);
        setSaveStatus("idle");

        const vp = graphRes.network.settings?.viewport;
        if (vp && typeof vp.zoom === "number") {
          setTimeout(() => {
            void rfRef.current.setViewport({ x: vp.x || 0, y: vp.y || 0, zoom: vp.zoom || 1 });
          }, 50);
        } else {
          setTimeout(() => void rfRef.current.fitView({ padding: 0.2 }), 50);
        }

        if (focusPersonId && pMap[focusPersonId]) {
          setSelectedPersonId(focusPersonId);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setLoadError(err instanceof Error ? err.message : "Failed to load relationship graph");
      } finally {
        setLoading(false);
      }
    },
    [focusPersonId, router, setNodes, setSaveStatus]
  );

  useEffect(() => {
    if (!targetNetworkId) {
      if (networksReady) {
        void Promise.resolve().then(() => setLoading(false));
      }
      return;
    }
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadGraph(targetNetworkId);
    });
    return () => {
      active = false;
    };
  }, [targetNetworkId, networksReady, loadGraph]);

  // Compute adjacency & highlight sets
  const { adjacency, degreeMap } = useMemo(() => {
    const adj: Record<string, Set<string>> = {};
    const deg: Record<string, number> = {};
    Object.keys(peopleMap).forEach((pid) => {
      adj[pid] = new Set();
      deg[pid] = 0;
    });
    connections.forEach((c) => {
      if (adj[c.source_person_id] && adj[c.target_person_id]) {
        adj[c.source_person_id].add(c.target_person_id);
        adj[c.target_person_id].add(c.source_person_id);
        deg[c.source_person_id] = (deg[c.source_person_id] || 0) + 1;
        deg[c.target_person_id] = (deg[c.target_person_id] || 0) + 1;
      }
    });
    return { adjacency: adj, degreeMap: deg };
  }, [peopleMap, connections]);

  // Hidden nodes via cluster collapse
  const hiddenByCollapse = useMemo(() => {
    const hidden = new Set<string>();
    collapsedRoots.forEach((rootId) => {
      const neighbors = adjacency[rootId];
      if (!neighbors) return;
      neighbors.forEach((nbId) => {
        // Hide leaf/branch neighbors that aren't the root itself
        if (nbId !== rootId) hidden.add(nbId);
      });
    });
    return hidden;
  }, [collapsedRoots, adjacency]);

  const toggleCollapse = useCallback((personId: string) => {
    setCollapsedRoots((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  }, []);

  // Compute highlight & dim state per node and edge
  const { highlightedNodes, highlightedEdges, hasActiveFilter } = useMemo(() => {
    const hNodes = new Set<string>();
    const hEdges = new Set<string>();
    let activeFilter = false;

    if (pathResult?.connected) {
      activeFilter = true;
      pathResult.person_ids.forEach((id) => hNodes.add(id));
      pathResult.connection_ids.forEach((id) => hEdges.add(id));
    } else if (filterGroupId) {
      activeFilter = true;
      Object.values(peopleMap).forEach((p) => {
        if (p.groups.some((g) => g.id === filterGroupId)) hNodes.add(p.id);
      });
    } else if (filterRelType) {
      activeFilter = true;
      connections.forEach((c) => {
        if (c.relationship_type === filterRelType) {
          hNodes.add(c.source_person_id);
          hNodes.add(c.target_person_id);
          hEdges.add(c.id);
        }
      });
    } else if (highlightMode === "isolated") {
      activeFilter = true;
      Object.keys(peopleMap).forEach((pid) => {
        if ((degreeMap[pid] || 0) === 0) hNodes.add(pid);
      });
    } else if (highlightMode === "hubs") {
      activeFilter = true;
      const maxDeg = Math.max(0, ...Object.values(degreeMap));
      if (maxDeg > 0) {
        Object.entries(degreeMap).forEach(([pid, deg]) => {
          if (deg >= Math.max(2, maxDeg - 1)) hNodes.add(pid);
        });
      }
    } else if (
      (highlightMode === "direct" || highlightMode === "second-degree") &&
      selectedPersonId
    ) {
      activeFilter = true;
      hNodes.add(selectedPersonId);
      const direct = adjacency[selectedPersonId] || new Set();
      direct.forEach((dId) => hNodes.add(dId));
      connections.forEach((c) => {
        if (
          c.source_person_id === selectedPersonId ||
          c.target_person_id === selectedPersonId
        ) {
          hEdges.add(c.id);
        }
      });
      if (highlightMode === "second-degree") {
        direct.forEach((dId) => {
          (adjacency[dId] || new Set()).forEach((fofId) => hNodes.add(fofId));
        });
        connections.forEach((c) => {
          if (hNodes.has(c.source_person_id) && hNodes.has(c.target_person_id)) {
            hEdges.add(c.id);
          }
        });
      }
    }

    return { highlightedNodes: hNodes, highlightedEdges: hEdges, hasActiveFilter: activeFilter };
  }, [
    pathResult,
    filterGroupId,
    filterRelType,
    highlightMode,
    selectedPersonId,
    peopleMap,
    connections,
    degreeMap,
    adjacency,
  ]);

  // Keep React Flow node data & edges synchronized with state
  useEffect(() => {
    setNodes((nds) =>
      nds.map((n) => {
        const person = peopleMap[n.id];
        if (!person) return n;
        const isHighlighted = highlightedNodes.has(n.id);
        const isDimmed = hasActiveFilter && !isHighlighted;
        const stepIdx = pathResult?.connected ? pathResult.person_ids.indexOf(n.id) : -1;
        return {
          ...n,
          hidden: hiddenByCollapse.has(n.id),
          data: {
            person,
            nodeStyle: nodeStyles[n.id] || {},
            degree: degreeMap[n.id] || 0,
            isHighlighted,
            isDimmed,
            highlightLabel:
              stepIdx >= 0
                ? stepIdx === 0
                  ? "Start"
                  : stepIdx === (pathResult?.person_ids.length || 0) - 1
                  ? "Target"
                  : `Step ${stepIdx}`
                : collapsedRoots.has(n.id)
                ? "Cluster Collapsed"
                : null,
            isCollapsed: collapsedRoots.has(n.id),
            onToggleCollapse: toggleCollapse,
          },
        };
      })
    );
  }, [
    peopleMap,
    nodeStyles,
    degreeMap,
    highlightedNodes,
    hasActiveFilter,
    pathResult,
    hiddenByCollapse,
    collapsedRoots,
    toggleCollapse,
    setNodes,
  ]);

  useEffect(() => {
    const flowEdges: ConnectionFlowEdge[] = connections.map((c) => ({
      id: c.id,
      source: c.source_person_id,
      target: c.target_person_id,
      type: "connectionEdge",
      hidden:
        hiddenByCollapse.has(c.source_person_id) ||
        hiddenByCollapse.has(c.target_person_id),
      markerEnd: c.is_directed
        ? {
            type: MarkerType.ArrowClosed,
            color: highlightedEdges.has(c.id) ? "#28A879" : c.color || "#635BDB",
          }
        : undefined,
      data: {
        connection: c,
        isHighlighted: highlightedEdges.has(c.id),
        isDimmed:
          hasActiveFilter &&
          !highlightedEdges.has(c.id) &&
          !(highlightedNodes.has(c.source_person_id) && highlightedNodes.has(c.target_person_id)),
        onSelectEdge: (conn) => {
          setEditConn(conn);
          setConnDialogOpen(true);
        },
      },
    }));
    setEdges(flowEdges);
  }, [
    connections,
    hiddenByCollapse,
    highlightedEdges,
    highlightedNodes,
    hasActiveFilter,
    setEdges,
  ]);

  // Snapshot helpers for Undo / Redo
  const captureSnapshot = useCallback((): HistorySnapshot => {
    const positions: Record<string, { x: number; y: number }> = {};
    rfRef.current.getNodes().forEach((n) => {
      positions[n.id] = { x: n.position.x, y: n.position.y };
    });
    return { positions, styles: { ...nodeStyles } };
  }, [nodeStyles]);

  const pushUndo = useCallback(() => {
    const snap = captureSnapshot();
    setUndoStack((prev) => [...prev.slice(-29), snap]);
    setRedoStack([]);
  }, [captureSnapshot]);

  // Debounced autosave & manual save
  const persistGraphNow = useCallback(
    async (overrideSettings?: NetworkSettings) => {
      if (!network) return;
      setSaveStatus("saving");
      try {
        const currentNodes = rfRef.current.getNodes();
        const vp = pendingViewport.current || rfRef.current.getViewport();
        const nextSettings: NetworkSettings = {
          ...(network.settings || {}),
          ...(overrideSettings || {}),
          viewport: { x: vp.x, y: vp.y, zoom: vp.zoom },
        };

        const saved = await apiFetch<GraphResponse>(`/api/networks/${network.id}/graph`, {
          method: "PUT",
          body: JSON.stringify({
            nodes: currentNodes.map((n) => ({
              person_id: n.id,
              node_position_x: n.position.x,
              node_position_y: n.position.y,
              node_style: nodeStyles[n.id] || {},
            })),
            settings: nextSettings,
          }),
        });
        setNetwork(saved.network);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("failed");
      }
    },
    [network, nodeStyles, setSaveStatus]
  );

  const scheduleAutosave = useCallback(
    (overrideSettings?: NetworkSettings) => {
      setSaveStatus("saving");
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      autosaveTimer.current = setTimeout(() => {
        void persistGraphNow(overrideSettings);
      }, 900);
    },
    [persistGraphNow, setSaveStatus]
  );

  const applySnapshot = useCallback(
    (snap: HistorySnapshot) => {
      setNodes((nds) =>
        nds.map((n) => (snap.positions[n.id] ? { ...n, position: snap.positions[n.id] } : n))
      );
      setNodeStyles(snap.styles);
      scheduleAutosave();
    },
    [setNodes, scheduleAutosave]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    const curr = captureSnapshot();
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, curr]);
    applySnapshot(prev);
  }, [undoStack, captureSnapshot, applySnapshot]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const curr = captureSnapshot();
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, curr]);
    applySnapshot(next);
  }, [redoStack, captureSnapshot, applySnapshot]);

  const handleConnect = useCallback((params: RFConnection) => {
    if (!params.source || !params.target || params.source === params.target) return;
    setEditConn(null);
    setConnSrcId(params.source);
    setConnTgtId(params.target);
    setConnDialogOpen(true);
  }, []);

  const handleDeleteSelected = useCallback(async () => {
    if (!network) return;
    const selectedNodes = rfRef.current.getNodes().filter((n) => n.selected);
    const selectedEdges = rfRef.current.getEdges().filter((e) => e.selected);

    if (selectedNodes.length === 0 && selectedEdges.length === 0) return;

    for (const edge of selectedEdges) {
      await apiFetch<void>(`/api/connections/${edge.id}`, { method: "DELETE" });
    }
    if (selectedEdges.length > 0) {
      const removedIds = new Set(selectedEdges.map((e) => e.id));
      setConnections((prev) => prev.filter((c) => !removedIds.has(c.id)));
    }

    if (selectedNodes.length > 0) {
      const pids = selectedNodes.map((n) => n.id);
      if (
        confirm(
          `Remove ${pids.length} selected ${pids.length === 1 ? "person" : "people"} from this network canvas? (Contacts remain in All Friends.)`
        )
      ) {
        setSaveStatus("saving");
        await apiFetch<GraphResponse>(`/api/networks/${network.id}/graph`, {
          method: "PUT",
          body: JSON.stringify({ remove_person_ids: pids }),
        });
        const pidSet = new Set(pids);
        setNodes((nds) => nds.filter((n) => !pidSet.has(n.id)));
        setConnections((prev) =>
          prev.filter(
            (c) => !pidSet.has(c.source_person_id) && !pidSet.has(c.target_person_id)
          )
        );
        if (selectedPersonId && pidSet.has(selectedPersonId)) {
          setSelectedPersonId(null);
        }
        setSaveStatus("saved");
      }
    }
  }, [network, selectedPersonId, setNodes, setSaveStatus]);

  // Copy & Paste selected nodes
  const handlePasteNodes = useCallback(async () => {
    if (!network || copiedPersonIds.length === 0) return;
    for (const pid of copiedPersonIds) {
      const orig = peopleMap[pid];
      const origNode = rfRef.current.getNode(pid);
      if (!orig) continue;
      const created = await apiFetch<Person>("/api/people", {
        method: "POST",
        body: JSON.stringify({
          name: `${orig.name} (Copy)`,
          nickname: orig.nickname,
          location: orig.location,
          company: orig.company,
          job_title: orig.job_title,
          relationship_category: orig.relationship_category,
          tags: orig.tags,
          notes: orig.notes,
          network_id: network.id,
          node_position_x: (origNode?.position.x ?? 160) + 60,
          node_position_y: (origNode?.position.y ?? 160) + 60,
          node_style: nodeStyles[pid] || {},
        }),
      });
      setPeopleMap((prev) => ({ ...prev, [created.id]: created }));
      setNodeStyles((prev) => ({ ...prev, [created.id]: nodeStyles[pid] || {} }));
      setNodes((nds) => [
        ...nds,
        {
          id: created.id,
          type: "personNode",
          position: {
            x: (origNode?.position.x ?? 160) + 60,
            y: (origNode?.position.y ?? 160) + 60,
          },
          data: {
            person: created,
            nodeStyle: nodeStyles[pid] || {},
            degree: 0,
          },
        },
      ]);
    }
    setSaveStatus("saved");
  }, [network, copiedPersonIds, peopleMap, nodeStyles, setNodes, setSaveStatus]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void persistGraphNow();
        return;
      }
      if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setImportExportOpen(false);
        setConnDialogOpen(false);
        setAddPersonOpen(false);
        setExistingPickerOpen(false);
        return;
      }
      if (isTyping) return;

      if (mod && e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      } else if (mod && e.key.toLowerCase() === "c") {
        const sel = rfRef.current.getNodes().filter((n) => n.selected).map((n) => n.id);
        if (sel.length > 0) setCopiedPersonIds(sel);
      } else if (mod && e.key.toLowerCase() === "v") {
        if (copiedPersonIds.length > 0) {
          e.preventDefault();
          void handlePasteNodes();
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        void handleDeleteSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    persistGraphNow,
    handleUndo,
    handleRedo,
    handleDeleteSelected,
    handlePasteNodes,
    copiedPersonIds,
  ]);

  const handleAutoLayout = async (algo: "hierarchical" | "radial" | "grid") => {
    if (!network) return;
    pushUndo();
    setSaveStatus("saving");
    try {
      const updated = await apiFetch<GraphResponse>(
        `/api/networks/${network.id}/auto-layout`,
        {
          method: "POST",
          body: JSON.stringify({
            algorithm: algo,
            center_person_id: selectedPersonId || null,
          }),
        }
      );
      setNodes((nds) =>
        nds.map((n) => {
          const match = updated.nodes.find((gn) => gn.person_id === n.id);
          return match
            ? { ...n, position: { x: match.node_position_x, y: match.node_position_y } }
            : n;
        })
      );
      setTimeout(() => void rfRef.current.fitView({ padding: 0.2 }), 60);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("failed");
    }
  };

  const handleFindPath = async () => {
    if (!network || !pathFromId || !pathToId) return;
    const res = await apiFetch<PathResponse>(
      `/api/networks/${network.id}/path?from_id=${pathFromId}&to_id=${pathToId}`
    );
    setPathResult(res);
  };

  const focusNode = useCallback(
    (personId: string) => {
      setSelectedPersonId(personId);
      const node = rfRef.current.getNode(personId);
      if (node) {
        void rfRef.current.setCenter(node.position.x + 110, node.position.y + 50, {
          zoom: 1.15,
          duration: 450,
        });
      }
    },
    []
  );

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      void document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleAddExistingToCanvas = async (person: Person) => {
    if (!network) return;
    const vp = rfRef.current.getViewport();
    const pos = {
      x: Math.round((-vp.x + 360) / (vp.zoom || 1)),
      y: Math.round((-vp.y + 240) / (vp.zoom || 1)),
    };
    setPeopleMap((prev) => ({ ...prev, [person.id]: person }));
    const style: NodeStyle = {
      shape: network.settings?.defaultNodeShape || "rounded",
    };
    setNodeStyles((prev) => ({ ...prev, [person.id]: style }));
    setNodes((nds) => [
      ...nds,
      {
        id: person.id,
        type: "personNode",
        position: pos,
        data: { person, nodeStyle: style, degree: 0 },
      },
    ]);
    await apiFetch<GraphResponse>(`/api/networks/${network.id}/graph`, {
      method: "PUT",
      body: JSON.stringify({
        nodes: [
          {
            person_id: person.id,
            node_position_x: pos.x,
            node_position_y: pos.y,
            node_style: style,
          },
        ],
      }),
    });
    setSaveStatus("saved");
    setSelectedPersonId(person.id);
  };

  const peopleList = useMemo(() => Object.values(peopleMap), [peopleMap]);
  const selectedPerson = selectedPersonId ? peopleMap[selectedPersonId] || null : null;
  const settings = network?.settings || {};
  const bgVariant =
    settings.backgroundVariant === "lines"
      ? BackgroundVariant.Lines
      : settings.backgroundVariant === "cross"
      ? BackgroundVariant.Cross
      : BackgroundVariant.Dots;

  const uniqueRelTypes = useMemo(
    () => Array.from(new Set(connections.map((c) => c.relationship_type))).sort(),
    [connections]
  );

  return (
    <div ref={containerRef} className="flex flex-col h-screen w-full bg-[var(--bg-main)] overflow-hidden">
      <GraphToolbar
        network={network}
        saveStatus={saveStatus}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        isFullscreen={isFullscreen}
        settings={settings}
        onSelectNetwork={(id) => {
          setSelectedPersonId(null);
          setPathResult(null);
          setActiveNetworkId(id);
        }}
        onAddPerson={() => {
          setEditPerson(null);
          setAddPersonOpen(true);
        }}
        onAddExisting={() => setExistingPickerOpen(true)}
        onConnect={() => {
          setEditConn(null);
          setConnSrcId(selectedPersonId);
          setConnTgtId(null);
          setConnDialogOpen(true);
        }}
        onSave={() => void persistGraphNow()}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onAutoLayout={handleAutoLayout}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenImportExport={() => setImportExportOpen(true)}
        onToggleFullscreen={handleToggleFullscreen}
        onUpdateSettings={(patch) => {
          if (!network) return;
          const nextSettings = { ...(network.settings || {}), ...patch };
          setNetwork({ ...network, settings: nextSettings });
          scheduleAutosave(nextSettings);
        }}
      />

      <div className="flex-1 flex min-h-0 relative">
        {/* Left Analysis & Filters Dock */}
        <div
          className={`bg-[var(--bg-surface)] border-r border-[var(--border)] transition-all duration-200 flex flex-col z-10 ${
            analysisOpen ? "w-72" : "w-11"
          }`}
        >
          <div className="p-2.5 border-b border-[var(--border)] flex items-center justify-between">
            {analysisOpen && (
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[var(--primary)]" /> Graph Explorer
              </span>
            )}
            <button
              onClick={() => setAnalysisOpen((o) => !o)}
              title={analysisOpen ? "Collapse explorer" : "Expand explorer"}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
            >
              {analysisOpen ? <X className="w-3.5 h-3.5" /> : <Filter className="w-4 h-4" />}
            </button>
          </div>

          {analysisOpen && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-5 text-xs">
              {/* Network Quick Stats */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border)]">
                  <p className="text-[11px] text-[var(--text-muted)]">People</p>
                  <p className="text-base font-bold text-[var(--text-main)]">{peopleList.length}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border)]">
                  <p className="text-[11px] text-[var(--text-muted)]">Connections</p>
                  <p className="text-base font-bold text-[var(--text-main)]">{connections.length}</p>
                </div>
              </div>

              {/* Highlight Modes */}
              <div className="space-y-1.5">
                <p className="font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" /> Visual Highlights
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    { id: "none", label: "Show All Nodes" },
                    { id: "direct", label: "Direct Connections (Selected)" },
                    { id: "second-degree", label: "2nd-Degree Reach (Selected)" },
                    { id: "hubs", label: "Most Connected Hubs" },
                    { id: "isolated", label: "Isolated People (No Links)" },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => {
                        setPathResult(null);
                        setHighlightMode(mode.id as typeof highlightMode);
                      }}
                      className={`text-left px-2.5 py-1.5 rounded-lg border transition-colors ${
                        highlightMode === mode.id && !pathResult
                          ? "border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] font-semibold"
                          : "border-[var(--border)] text-[var(--text-main)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter by Group */}
              <div className="space-y-1.5">
                <p className="font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[var(--primary)]" /> Filter by Group
                </p>
                <select
                  value={filterGroupId}
                  onChange={(e) => {
                    setPathResult(null);
                    setFilterGroupId(e.target.value);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-[var(--text-main)]"
                >
                  <option value="">All Groups</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter by Relationship Type */}
              <div className="space-y-1.5">
                <p className="font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-[var(--primary)]" /> Filter by Relationship
                </p>
                <select
                  value={filterRelType}
                  onChange={(e) => {
                    setPathResult(null);
                    setFilterRelType(e.target.value);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-main)] text-[var(--text-main)]"
                >
                  <option value="">All Relationship Types</option>
                  {uniqueRelTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Path Finder: How are these two people connected? */}
              <div className="space-y-2 p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border)]">
                <p className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                  <Route className="w-3.5 h-3.5 text-[var(--primary)]" />
                  How are these two connected?
                </p>
                <select
                  value={pathFromId}
                  onChange={(e) => setPathFromId(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-main)]"
                >
                  <option value="">Select Person A...</option>
                  {peopleList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={pathToId}
                  onChange={(e) => setPathToId(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-main)]"
                >
                  <option value="">Select Person B...</option>
                  {peopleList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleFindPath}
                    disabled={!pathFromId || !pathToId}
                    className="flex-1 py-1.5 rounded-lg bg-[var(--primary)] text-white font-semibold disabled:opacity-40"
                  >
                    Find Path
                  </button>
                  {pathResult && (
                    <button
                      type="button"
                      onClick={() => setPathResult(null)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)]"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {pathResult && (
                  <div className="pt-2 border-t border-[var(--border)]">
                    {pathResult.connected ? (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[var(--success)]">
                          Connected in {pathResult.distance}{" "}
                          {pathResult.distance === 1 ? "step" : "steps"}:
                        </p>
                        <div className="flex flex-wrap items-center gap-1 text-[11px] text-[var(--text-main)]">
                          {pathResult.steps.map((s, idx) => (
                            <React.Fragment key={s.person_id}>
                              {idx > 0 && (
                                <span className="text-[var(--primary)] font-medium">
                                  —({s.relationship_type})→
                                </span>
                              )}
                              <button
                                onClick={() => focusNode(s.person_id)}
                                className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border)] font-semibold hover:border-[var(--primary)]"
                              >
                                {s.name}
                              </button>
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--danger)]">
                        No connection path found between these two people.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {collapsedRoots.size > 0 && (
                <button
                  onClick={() => setCollapsedRoots(new Set())}
                  className="w-full py-1.5 rounded-lg border border-[var(--border)] text-[var(--primary)] font-medium flex items-center justify-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5" /> Expand All Clusters ({collapsedRoots.size})
                </button>
              )}

              {stats && stats.isolated_person_ids.length > 0 && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Tip: {stats.isolated_person_ids.length} isolated{" "}
                  {stats.isolated_person_ids.length === 1 ? "person has" : "people have"} no
                  connections yet.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Center React Flow Canvas */}
        <div
          ref={canvasWrapperRef}
          className="flex-1 h-full relative bg-[var(--bg-canvas)]"
        >
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--primary)]" />
              Loading relationship graph...
            </div>
          ) : loadError ? (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <div className="max-w-md text-center bg-[var(--bg-surface)] border border-red-500/30 rounded-2xl p-6 shadow-lg space-y-3">
                <p className="text-sm font-semibold text-[var(--danger)]">{loadError}</p>
                <button
                  onClick={() => targetNetworkId && void loadGraph(targetNetworkId)}
                  className="px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold"
                >
                  Retry Loading Graph
                </button>
              </div>
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={handleConnect}
              onNodeDragStart={() => pushUndo()}
              onNodeDragStop={() => scheduleAutosave()}
              onNodeClick={(_, node) => setSelectedPersonId(node.id)}
              onPaneClick={() => setSelectedPersonId(null)}
              onMoveEnd={(_, vp) => {
                pendingViewport.current = vp;
                scheduleAutosave();
              }}
              snapToGrid={settings.snapToGrid !== false}
              snapGrid={[settings.gridSize || 20, settings.gridSize || 20]}
              selectionMode={SelectionMode.Partial}
              multiSelectionKeyCode="Shift"
              deleteKeyCode={null}
              fitView
              proOptions={{ hideAttribution: true }}
            >
              <Background
                variant={bgVariant}
                gap={settings.gridSize || 20}
                size={1.2}
                color="var(--border)"
              />
              <Controls showInteractive={false} />
              {settings.showMinimap !== false && (
                <MiniMap
                  pannable
                  zoomable
                  nodeColor={(n) =>
                    ((n.data as { nodeStyle?: NodeStyle })?.nodeStyle?.color) || "#635BDB"
                  }
                />
              )}
            </ReactFlow>
          )}

          {!loading && nodes.length === 0 && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
              <div className="pointer-events-auto max-w-md text-center bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-6 shadow-lg space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-[var(--text-main)]">
                  Start Mapping Your Network
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Add your friends, family, and contacts as interactive nodes, then drag
                  connection handles between them to build your visual relationship map.
                </p>
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    onClick={() => {
                      setEditPerson(null);
                      setAddPersonOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold"
                  >
                    + Add First Person
                  </button>
                  <button
                    onClick={() => setImportExportOpen(true)}
                    className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs font-medium text-[var(--text-main)]"
                  >
                    Import CSV / JSON
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Person Details Sidebar */}
        {selectedPerson && network && (
          <PersonDetailsPanel
            person={selectedPerson}
            networkId={network.id}
            nodeStyle={nodeStyles[selectedPerson.id] || {}}
            connections={connections}
            peopleById={peopleMap}
            onClose={() => setSelectedPersonId(null)}
            onEdit={(p) => {
              setEditPerson(p);
              setAddPersonOpen(true);
            }}
            onConnect={(p) => {
              setEditConn(null);
              setConnSrcId(p.id);
              setConnTgtId(null);
              setConnDialogOpen(true);
            }}
            onToggleFavorite={async (p) => {
              if (p.is_favorite) {
                await apiFetch(`/api/people/${p.id}/favorite`, { method: "DELETE" });
              } else {
                await apiFetch(`/api/people/${p.id}/favorite`, { method: "POST" });
              }
              setPeopleMap((prev) => ({
                ...prev,
                [p.id]: { ...p, is_favorite: !p.is_favorite },
              }));
            }}
            onDelete={async (p) => {
              if (!confirm(`Move "${p.name}" to Trash?`)) return;
              await apiFetch(`/api/people/${p.id}`, { method: "DELETE" });
              setNodes((nds) => nds.filter((n) => n.id !== p.id));
              setConnections((prev) =>
                prev.filter(
                  (c) => c.source_person_id !== p.id && c.target_person_id !== p.id
                )
              );
              setPeopleMap((prev) => {
                const copy = { ...prev };
                delete copy[p.id];
                return copy;
              });
              setSelectedPersonId(null);
            }}
            onSelectPerson={(pid) => focusNode(pid)}
            onUpdateNodeStyle={(pid, nextStyle) => {
              pushUndo();
              setNodeStyles((prev) => ({ ...prev, [pid]: nextStyle }));
              scheduleAutosave();
            }}
            onEditConnection={(conn) => {
              setEditConn(conn);
              setConnDialogOpen(true);
            }}
          />
        )}
      </div>

      {/* Modals */}
      {addPersonOpen && (
        <AddPersonDialog
          key={editPerson?.id || "new"}
          open={addPersonOpen}
          onClose={() => setAddPersonOpen(false)}
          networkId={network?.id}
          editPerson={editPerson}
          initialPosition={{
            x: 140 + (peopleList.length % 5) * 260,
            y: 120 + Math.floor(peopleList.length / 5) * 180,
          }}
          onSaved={(saved) => {
            setPeopleMap((prev) => ({ ...prev, [saved.id]: saved }));
            if (!editPerson) {
              const style: NodeStyle = {
                shape: network?.settings?.defaultNodeShape || "rounded",
              };
              setNodeStyles((prev) => ({ ...prev, [saved.id]: style }));
              setNodes((nds) => [
                ...nds,
                {
                  id: saved.id,
                  type: "personNode",
                  position: {
                    x: 140 + (peopleList.length % 5) * 260,
                    y: 120 + Math.floor(peopleList.length / 5) * 180,
                  },
                  data: { person: saved, nodeStyle: style, degree: 0 },
                },
              ]);
              setSelectedPersonId(saved.id);
            }
            setSaveStatus("saved");
          }}
        />
      )}

      {network && (
        <>
          {connDialogOpen && (
            <ConnectionDialog
              key={editConn?.id || `${connSrcId || ""}-${connTgtId || ""}`}
              open={connDialogOpen}
              onClose={() => setConnDialogOpen(false)}
              networkId={network.id}
              people={peopleList}
              sourcePersonId={connSrcId}
              targetPersonId={connTgtId}
              editConnection={editConn}
              onSaved={(conn, mode) => {
                setConnections((prev) =>
                  mode === "created"
                    ? [...prev, conn]
                    : prev.map((c) => (c.id === conn.id ? conn : c))
                );
                setSaveStatus("saved");
              }}
              onDeleted={(cid) => {
                setConnections((prev) => prev.filter((c) => c.id !== cid));
                setSaveStatus("saved");
              }}
            />
          )}

          {existingPickerOpen && (
            <ExistingContactPickerModal
              open={existingPickerOpen}
              onClose={() => setExistingPickerOpen(false)}
              existingPersonIdsInNetwork={new Set(Object.keys(peopleMap))}
              onAddPersonToNetwork={handleAddExistingToCanvas}
            />
          )}

          {importExportOpen && (
            <ImportExportModal
              open={importExportOpen}
              onClose={() => setImportExportOpen(false)}
              network={network}
              people={peopleList}
              connections={connections}
              canvasRef={canvasWrapperRef}
              onImported={() => void loadGraph(network.id)}
            />
          )}
        </>
      )}

      {searchOpen && (
        <SearchPanel
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onSelectPerson={(p) => {
            if (peopleMap[p.id]) {
              focusNode(p.id);
            } else {
              void handleAddExistingToCanvas(p);
            }
          }}
        />
      )}
    </div>
  );
}

export function GraphCanvas(props: GraphCanvasInnerProps) {
  return (
    <ReactFlowProvider>
      <GraphCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

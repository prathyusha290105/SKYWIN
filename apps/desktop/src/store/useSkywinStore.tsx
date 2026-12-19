import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type {
  AgentStatusResponse,
  ChatMessage,
  ConnectionState,
  HealthResponse,
  NavSection,
} from '../types/skywin';

interface SkywinContextValue {
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  sessionId: string;
  messages: ChatMessage[];
  addMessage: (message: Omit<ChatMessage, 'id'>) => void;
  clearMessages: () => void;
  connectionState: ConnectionState;
  setConnectionState: (state: ConnectionState) => void;
  health: HealthResponse | null;
  setHealth: (health: HealthResponse | null) => void;
  agentStatus: AgentStatusResponse | null;
  setAgentStatus: (status: AgentStatusResponse | null) => void;
  lastError: string | null;
  setLastError: (error: string | null) => void;
  latencyMs: number | null;
  setLatencyMs: (latency: number | null) => void;
  lastCheckedAt: string | null;
  setLastCheckedAt: (iso: string | null) => void;
  pollIntervalMs: number;
  setPollIntervalMs: (ms: number) => void;
  showReadinessPanel: boolean;
  setShowReadinessPanel: (show: boolean) => void;
}

const SkywinContext = createContext<SkywinContextValue | null>(null);

function createSessionId(): string {
  return `session_${Math.random().toString(36).slice(2, 10)}`;
}

function createMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const SkywinProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSection, setActiveSection] = useState<NavSection>('workspace');
  const [sessionId] = useState<string>(() => createSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [agentStatus, setAgentStatus] = useState<AgentStatusResponse | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [pollIntervalMs, setPollIntervalMs] = useState<number>(4000);
  const [showReadinessPanel, setShowReadinessPanel] = useState<boolean>(true);

  const addMessage = useCallback((message: Omit<ChatMessage, 'id'>) => {
    setMessages((prev) => [...prev, { ...message, id: createMessageId() }]);
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const value = useMemo<SkywinContextValue>(
    () => ({
      activeSection,
      setActiveSection,
      sessionId,
      messages,
      addMessage,
      clearMessages,
      connectionState,
      setConnectionState,
      health,
      setHealth,
      agentStatus,
      setAgentStatus,
      lastError,
      setLastError,
      latencyMs,
      setLatencyMs,
      lastCheckedAt,
      setLastCheckedAt,
      pollIntervalMs,
      setPollIntervalMs,
      showReadinessPanel,
      setShowReadinessPanel,
    }),
    [
      activeSection,
      sessionId,
      messages,
      addMessage,
      clearMessages,
      connectionState,
      health,
      agentStatus,
      lastError,
      latencyMs,
      lastCheckedAt,
      pollIntervalMs,
      showReadinessPanel,
    ]
  );

  return <SkywinContext.Provider value={value}>{children}</SkywinContext.Provider>;
};

export function useSkywinStore(): SkywinContextValue {
  const ctx = useContext(SkywinContext);
  if (!ctx) {
    throw new Error('useSkywinStore must be used inside SkywinProvider');
  }
  return ctx;
}

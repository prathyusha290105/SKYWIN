import React, { useState } from 'react';
import { ConversationView } from '../components/ConversationView';
import { ReadinessPanel } from '../components/ReadinessPanel';
import { StatusBar } from '../components/StatusBar';
import { TaskComposer } from '../components/TaskComposer';
import { skywinApi } from '../services/api';
import { useSkywinStore } from '../store/useSkywinStore';

interface WorkspacePageProps {
  onRefresh: () => Promise<void>;
}

export const WorkspacePage: React.FC<WorkspacePageProps> = ({ onRefresh }) => {
  const {
    sessionId,
    messages,
    addMessage,
    clearMessages,
    connectionState,
    showReadinessPanel,
  } = useSkywinStore();
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);

  const isConnected = connectionState === 'connected';

  const handleSubmit = async () => {
    const prompt = draft.trim();
    if (!prompt || !isConnected || isSending) return;

    setDraft('');
    setIsSending(true);
    addMessage({
      role: 'user',
      content: prompt,
      timestamp: new Date().toISOString(),
    });

    try {
      const result = await skywinApi.submitTask(prompt, sessionId);
      if (result.ok && result.data) {
        addMessage({
          role: 'assistant',
          content: result.data.message,
          timestamp: result.data.received_at,
          taskId: result.data.task_id,
          status: result.data.status,
          isPlaceholder: result.data.is_placeholder,
        });
      } else {
        addMessage({
          role: 'error',
          content: result.error ?? 'Failed to deliver task to the local SKYWIN backend.',
          timestamp: new Date().toISOString(),
        });
      }
      await onRefresh();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0">
      <StatusBar onRefresh={onRefresh} />
      <div className="flex-1 flex min-h-0 min-w-0">
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <ConversationView
            onSelectSuggestion={(prompt) => setDraft(prompt)}
            onRetryConnection={onRefresh}
          />
          <TaskComposer
            value={draft}
            onChange={setDraft}
            onSubmit={() => void handleSubmit()}
            onClear={clearMessages}
            canClear={messages.length > 0}
            isSending={isSending}
            isConnected={isConnected}
          />
        </div>
        {showReadinessPanel && <ReadinessPanel />}
      </div>
    </div>
  );
};

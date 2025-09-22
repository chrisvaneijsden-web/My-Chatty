import { useState, useCallback, useRef, useEffect } from 'react';
import { OpenAIService } from '../services/openai';

interface Message {
  id: string;
  content: string;
  isAssistant: boolean;
  timestamp: Date;
}

export const useChat = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const threadIdRef = useRef<string | null>(null);
  const openAI = new OpenAIService();

  const initializeThread = useCallback(async () => {
    try {
      if (!threadIdRef.current) {
        threadIdRef.current = await openAI.createThread();
      }
    } catch (err) {
      console.error('Thread creation error:', err);
    }
  }, []);

  useEffect(() => {
    initializeThread();
  }, [initializeThread]);

  const sendMessage = useCallback(async (content: string) => {
    if (!threadIdRef.current) {
      await initializeThread();
      if (!threadIdRef.current) return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      content,
      isAssistant: false,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      await openAI.addMessage(threadIdRef.current, content);
      const runId = await openAI.runAssistant(threadIdRef.current);
      await openAI.waitForCompletion(threadIdRef.current, runId);
      const threadMessages = await openAI.getMessages(threadIdRef.current);

      const latestAssistantMessage = threadMessages
        .filter(msg => msg.role === 'assistant')
        .sort((a, b) => b.created_at - a.created_at)[0];

      if (latestAssistantMessage && latestAssistantMessage.content[0]?.text?.value) {
        const assistantMessage: Message = {
          id: latestAssistantMessage.id,
          content: latestAssistantMessage.content[0].text.value,
          isAssistant: true,
          timestamp: new Date(latestAssistantMessage.created_at * 1000),
        };

        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (err) {
      console.error('Message send error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [initializeThread]);

  return {
    messages,
    isLoading,
    sendMessage,
  };
};
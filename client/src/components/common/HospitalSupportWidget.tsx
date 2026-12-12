import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Headphones,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X
} from 'lucide-react';
import { axiosClient, extractApiErrorMessage } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { ApiSuccessResponse } from '@/types/api.types';
import { cn } from '@/utils/cn';

interface AssistantAction {
  label: string;
  to: string;
}

interface AssistantApiResponse {
  reply: string;
  suggestions: string[];
  actions?: AssistantAction[];
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  suggestions?: string[];
  actions?: AssistantAction[];
  timestamp: string;
}

const INITIAL_SUGGESTIONS = [
  'How to book an appointment?',
  'All specialist doctors',
  'Call center & emergency',
  'Lab test prices',
  'Pharmacy details',
  'Ward & ICU rates',
  'How to pay bills?'
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'welcome-1',
    sender: 'bot',
    text: '👋 Hi! Welcome to **MetroCare Hospital Colombo** Support.\n\nAsk me anything about **booking appointments**, **all 20 specialist doctors & LKR fees**, **pharmacy medicines**, **lab test prices**, **ICU/ward beds**, **online bill payment**, or our **24/7 call center**!',
    suggestions: INITIAL_SUGGESTIONS,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
}

/**
 * Safely renders **bold** and `code` tokens without dangerouslySetInnerHTML (XSS-safe).
 */
function renderFormattedText(text: string): React.ReactNode {
  return text.split('\n').map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <React.Fragment key={lineIdx}>
        {lineIdx > 0 && <br />}
        {tokens.map((tok, tokIdx) => {
          if (tok.startsWith('**') && tok.endsWith('**')) {
            return (
              <strong key={tokIdx} className="font-semibold text-navy-900">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (tok.startsWith('`') && tok.endsWith('`')) {
            return (
              <code
                key={tokIdx}
                className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-[11px] text-navy-900"
              >
                {tok.slice(1, -1)}
              </code>
            );
          }
          return <React.Fragment key={tokIdx}>{tok}</React.Fragment>;
        })}
      </React.Fragment>
    );
  });
}

export const HospitalSupportWidget: React.FC = () => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, messages, isSending]);

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: nowTime
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsSending(true);

    try {
      const res = await axiosClient.post<ApiSuccessResponse<AssistantApiResponse>>(
        API_ENDPOINTS.PUBLIC_ASSISTANT,
        { message: trimmed }
      );
      const data = res.data.data;
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: data.reply,
          suggestions: data.suggestions,
          actions: data.actions,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-err-${Date.now()}`,
          sender: 'bot',
          text: `Sorry, I couldn't reach the hospital server right now (${extractApiErrorMessage(err, 'connection issue')}). Please call our 24/7 hotline at **+94 11 269 1111** or try again in a moment.`,
          suggestions: INITIAL_SUGGESTIONS.slice(0, 4),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(inputValue);
  };

  const handleReset = () => {
    setMessages([createWelcomeMessage()]);
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Floating Support Chat Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="MetroCare Customer Support Assistant"
          className="mb-3 flex h-[540px] max-h-[80vh] w-[calc(100vw-2.5rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-navy-900 px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-clinical-600 text-white shadow-sm">
                <Headphones className="h-5 w-5" />
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-navy-900 bg-emerald-400" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold leading-tight text-white">
                  MetroCare Support
                </h2>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-clinical-200">
                  <Sparkles className="h-3 w-3" />
                  Live Hospital Assistant • 24/7
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Reset conversation"
                className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close chat"
                className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 space-y-3.5 overflow-y-auto bg-slate-50/70 px-4 py-4">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div key={msg.id} className={cn('flex flex-col', isUser ? 'items-end' : 'items-start')}>
                  {!isUser && (
                    <span className="mb-1 ml-1 text-[10px] font-semibold text-slate-400">
                      Customer Support • {msg.timestamp}
                    </span>
                  )}

                  <div
                    className={cn(
                      'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm',
                      isUser
                        ? 'rounded-br-sm bg-navy-900 text-white'
                        : 'rounded-bl-sm border border-slate-200/80 bg-white text-slate-700'
                    )}
                  >
                    {isUser ? msg.text : renderFormattedText(msg.text)}

                    {/* Direct Portal Action Buttons */}
                    {!isUser && msg.actions && msg.actions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
                        {msg.actions.map((act) => (
                          <button
                            key={act.label}
                            type="button"
                            onClick={() => {
                              navigate(act.to);
                              setIsOpen(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-clinical-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-clinical-700"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <span className="mt-1 mr-1 text-[10px] text-slate-400">{msg.timestamp}</span>
                  )}

                  {/* Quick-Reply Suggestion Chips */}
                  {!isUser && msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {msg.suggestions.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          disabled={isSending}
                          onClick={() => void sendQuestion(sug)}
                          className="rounded-full border border-clinical-200 bg-white px-2.5 py-1 text-[11px] font-medium text-clinical-700 transition-all hover:border-clinical-600 hover:bg-clinical-50 disabled:opacity-50"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500 shadow-sm">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-clinical-600 [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-clinical-600 [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-clinical-600" />
                  <span className="ml-1">Checking live hospital data...</span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 bg-white px-3 py-2.5"
          >
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Type your question and press Enter..."
                maxLength={500}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-clinical-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isSending}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-clinical-600 text-white shadow-sm transition-all hover:bg-clinical-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-slate-400">
              MetroCare HMS Live Assistant • 100% Free • Connected to Real-Time Hospital Data
            </p>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-label={isOpen ? 'Close customer support chat' : 'Open customer support chat'}
        className={cn(
          'group relative flex h-14 items-center gap-2.5 rounded-full bg-navy-900 text-white shadow-xl transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-clinical-600 hover:shadow-clinical-600/30 active:translate-y-0',
          isOpen ? 'w-14 justify-center px-0' : 'px-5'
        )}
      >
        {!isOpen && (
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
        )}
        {isOpen ? (
          <ChevronDown className="h-6 w-6" />
        ) : (
          <>
            <MessageCircle className="h-5 w-5" />
            <span className="text-sm font-semibold">Support</span>
          </>
        )}
      </button>
    </div>
  );
};

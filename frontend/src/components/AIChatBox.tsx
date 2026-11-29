import React, { useState, useEffect, useRef } from "react";
import { Send, Sparkles, User, HelpCircle } from "lucide-react";

export type Message = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type AIChatBoxProps = {
  messages: Message[];
  onSendMessage: (content: string) => void;
  isLoading?: boolean;
  placeholder?: string;
  className?: string;
  height?: string | number;
  emptyStateMessage?: string;
  suggestedPrompts?: string[];
};

export function AIChatBox({
  messages,
  onSendMessage,
  isLoading = false,
  placeholder = "Ask anything about practice utilization, budgets, or approvals...",
  className = "",
  height = "100%",
  emptyStateMessage = "How can I assist your consulting practice today?",
  suggestedPrompts = [
    "What is our current utilization?",
    "Are any projects exceeding their budget cap?",
    "Check timesheet approval queue",
    "Summarize unbilled billable hours",
  ],
}: AIChatBoxProps) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const displayMessages = messages.filter((msg) => msg.role !== "system");

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [displayMessages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    onSendMessage(trimmed);
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  };

  return (
    <div className={`copilot-container ${className}`} style={{ height }}>
      {/* Scrollable Messages Stream */}
      <div className="copilot-messages">
        {displayMessages.length === 0 ? (
          <div style={{ padding: "40px 20px", textAlign: "center", margin: "auto" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                background: "#ECFDF5",
                color: "#059669",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "12px",
              }}
            >
              <Sparkles size={24} />
            </div>
            <h4 style={{ margin: "0 0 6px", fontSize: "15px", color: "#0F172A", fontWeight: 700 }}>
              {emptyStateMessage}
            </h4>
            <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#64748B" }}>
              Ask questions about hours, billable rates, budget ceilings, or review queues.
            </p>

            {suggestedPrompts && suggestedPrompts.length > 0 && (
              <div className="copilot-prompt-chips" style={{ justifyContent: "center" }}>
                {suggestedPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="copilot-prompt-chip"
                    onClick={() => onSendMessage(prompt)}
                    disabled={isLoading}
                  >
                    <HelpCircle size={13} color="#059669" />
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {displayMessages.map((msg, idx) => {
              const isAssistant = msg.role === "assistant";
              const isFirstAssistantMessage = isAssistant && idx === 0;

              return (
                <div
                  key={idx}
                  className={`copilot-msg-row ${isAssistant ? "assistant" : "user"}`}
                >
                  {isAssistant && (
                    <div className="copilot-avatar assistant" title="NEXCORE Practice Copilot">
                      <Sparkles size={16} />
                    </div>
                  )}

                  <div className={`copilot-bubble ${isAssistant ? "assistant" : "user"}`}>
                    {isAssistant ? (
                      <div>
                        <FormattedAssistantMessage content={msg.content} />

                        {/* If this is the welcome message, show prompt chips inside the bubble */}
                        {isFirstAssistantMessage && suggestedPrompts && suggestedPrompts.length > 0 && (
                          <div className="copilot-chips-wrap">
                            <span className="copilot-chips-label">Suggested Queries</span>
                            <div className="copilot-prompt-chips">
                              {suggestedPrompts.map((prompt, pIdx) => (
                                <button
                                  key={pIdx}
                                  type="button"
                                  className="copilot-prompt-chip"
                                  onClick={() => onSendMessage(prompt)}
                                  disabled={isLoading}
                                >
                                  <HelpCircle size={12} color="#059669" />
                                  <span>{prompt}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <span>{msg.content}</span>
                    )}
                  </div>

                  {!isAssistant && (
                    <div className="copilot-avatar user" title="You">
                      <User size={16} />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="copilot-msg-row assistant">
                <div className="copilot-avatar assistant">
                  <Sparkles size={16} />
                </div>
                <div className="copilot-loading-row">
                  <div className="copilot-pulse-dots">
                    <span className="copilot-pulse-dot" />
                    <span className="copilot-pulse-dot" />
                    <span className="copilot-pulse-dot" />
                  </div>
                  <span style={{ fontSize: "12px", color: "#64748B", fontWeight: 550 }}>
                    Analyzing practice intelligence...
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input Form Pinned to Bottom */}
      <form onSubmit={handleSubmit} className="copilot-input-area">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleTextareaChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="copilot-textarea"
          rows={1}
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="copilot-send-btn"
          aria-label="Send message"
          title="Send query (Enter)"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

function FormattedAssistantMessage({ content }: { content: string }) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let currentList: string[] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      elements.push(
        <ul key={`ul-${elements.length}`}>
          {currentList.map((item, idx) => (
            <li key={idx}>{parseInlineFormatting(item)}</li>
          ))}
        </ul>
      );
      currentList = [];
    }
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      return;
    }

    if (trimmed.startsWith("### ")) {
      flushList();
      elements.push(<h3 key={index}>{parseInlineFormatting(trimmed.slice(4))}</h3>);
    } else if (trimmed.startsWith("## ")) {
      flushList();
      elements.push(<h3 key={index}>{parseInlineFormatting(trimmed.slice(3))}</h3>);
    } else if (trimmed.startsWith("# ")) {
      flushList();
      elements.push(<h3 key={index}>{parseInlineFormatting(trimmed.slice(2))}</h3>);
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      currentList.push(trimmed.slice(2));
    } else {
      flushList();
      elements.push(<p key={index}>{parseInlineFormatting(trimmed)}</p>);
    }
  });

  flushList();
  return <div>{elements}</div>;
}

function parseInlineFormatting(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={match.index}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(<code key={match.index}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={match.index}>{token.slice(1, -1)}</em>);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}
export default AIChatBox;

"use client";

import type { FormEvent, KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { MarkdownMessage } from "@/components/markdown-message";

type ChatRole = "user" | "assistant";

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

type ChatApiResponse =
  | {
      success: true;
      data: {
        reply: string;
      };
      error: null;
    }
  | {
      success: false;
      data: null;
      error: {
        message: string;
        type?: string;
        details?: string;
      };
    };

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    content:
      "你好，我是你的 AI 面试助手。\n\n- 你可以让我做自我介绍润色\n- 也可以让我回答八股、系统设计或项目复盘\n- 支持 `Markdown` 展示，适合做演示项目",
  },
];

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function Chatbox() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryMessages, setRetryMessages] = useState<ChatMessage[] | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading, error]);

  async function requestReply(payloadMessages: ChatMessage[]) {
    setIsLoading(true);
    setError(null);
    setRetryMessages(payloadMessages);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: payloadMessages.map(({ role, content }) => ({ role, content })),
        }),
      });

      let payload: ChatApiResponse;

      try {
        payload = (await response.json()) as ChatApiResponse;
      } catch {
        throw new Error("服务端返回了无法解析的响应。");
      }

      if (!response.ok || !payload.success) {
        throw new Error(payload.success ? "请求失败，请稍后重试。" : payload.error.message);
      }

      const reply = payload.data.reply.trim();

      if (!reply) {
        throw new Error("服务端未返回有效回复。");
      }

      setMessages([
        ...payloadMessages,
        {
          id: createId(),
          role: "assistant",
          content: reply,
        },
      ]);
      setRetryMessages(null);
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "发送失败，请稍后重试。";

      setMessages(payloadMessages);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSend() {
    const content = (textareaRef.current?.value ?? input).trim();

    if (!content || isLoading) {
      return;
    }

    const nextMessages = [
      ...messages,
      {
        id: createId(),
        role: "user" as const,
        content,
      },
    ];

    setMessages(nextMessages);
    setInput("");
    await requestReply(nextMessages);
  }

  async function handleRetry() {
    if (!retryMessages || isLoading) {
      return;
    }

    await requestReply(retryMessages);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleSend();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      !isComposing
    ) {
      event.preventDefault();
      void handleSend();
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-start justify-between gap-4 rounded-[28px] border border-white/60 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
        <div className="space-y-2">
          <span className="inline-flex rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold tracking-[0.24em] text-sky-700">
            WEB AI CHATBOX
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            面试演示版 AI 聊天助手
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            基于 Next.js App Router 构建，前端只调用本站接口，服务端读取环境变量转发模型请求。
          </p>
        </div>
        <div className="hidden rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 md:block">
          <p>输入问题后回车发送</p>
          <p>Shift + Enter 换行</p>
        </div>
      </div>

      <section className="flex min-h-0 flex-1 flex-col rounded-[32px] border border-slate-200/80 bg-white/85 shadow-[0_32px_120px_rgba(15,23,42,0.12)] backdrop-blur">
        <div className="flex min-h-[420px] flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6">
          {messages.map((message) => (
            <article
              key={message.id}
              className={`max-w-[88%] rounded-3xl px-4 py-3 sm:px-5 sm:py-4 ${
                message.role === "user"
                  ? "ml-auto bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-900"
              }`}
            >
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] opacity-70">
                {message.role === "user" ? "你" : "Assistant"}
              </div>
              {message.role === "assistant" ? (
                <MarkdownMessage content={message.content} />
              ) : (
                <p className="whitespace-pre-wrap leading-7">{message.content}</p>
              )}
            </article>
          ))}

          {isLoading ? (
            <div className="max-w-[88%] rounded-3xl bg-slate-100 px-5 py-4 text-slate-600">
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] opacity-70">
                Assistant
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-sky-500 [animation-delay:-0.3s]" />
                <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-sky-500 [animation-delay:-0.15s]" />
                <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-sky-500" />
                <span className="ml-2 text-sm">正在生成回复...</span>
              </div>
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>

        <div className="border-t border-slate-200/80 p-4 sm:p-6">
          {error ? (
            <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void handleRetry()}
                className="inline-flex items-center justify-center rounded-full bg-rose-600 px-4 py-2 font-medium text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isLoading || !retryMessages}
              >
                重试发送
              </button>
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="rounded-[28px] border border-slate-200 bg-slate-50 p-3 shadow-inner shadow-slate-200/60"
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={(event) => {
                setIsComposing(false);
                setInput(event.currentTarget.value);
              }}
              onKeyDown={handleKeyDown}
              placeholder="请输入你的问题，例如：请用 STAR 法则帮我优化项目介绍。"
              className="min-h-32 w-full resize-none border-none bg-transparent px-3 py-2 text-base leading-7 text-slate-900 outline-none placeholder:text-slate-400"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs leading-5 text-slate-500">
                服务端安全读取 `API_KEY`，前端不会暴露密钥。
              </p>
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex min-w-28 items-center justify-center rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {isLoading ? "发送中..." : "发送消息"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}

import { NextRequest, NextResponse } from "next/server";

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type UpstreamContentItem = {
  type?: string;
  text?: string | { value?: string };
};

type UpstreamChatResponse = {
  choices?: Array<{
    message?: {
      content?: string | UpstreamContentItem[];
    };
  }>;
  error?: {
    message?: string;
    type?: string;
    code?: string | number;
  };
  message?: string;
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

const VALID_ROLES = new Set<ChatMessage["role"]>([
  "system",
  "user",
  "assistant",
]);

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

function buildChatCompletionsUrl(baseUrl: string) {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);

  if (normalizedBaseUrl.endsWith("/chat/completions")) {
    return normalizedBaseUrl;
  }

  if (normalizedBaseUrl.endsWith("/v1")) {
    return `${normalizedBaseUrl}/chat/completions`;
  }

  return `${normalizedBaseUrl}/v1/chat/completions`;
}

function readRequiredEnv(name: "API_BASE_URL" | "API_KEY" | "MODEL") {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function createSuccessResponse(reply: string) {
  return NextResponse.json<ChatApiResponse>({
    success: true,
    data: { reply },
    error: null,
  });
}

function createErrorResponse(
  status: number,
  message: string,
  options: {
    type?: string;
    details?: string;
  } = {},
) {
  return NextResponse.json<ChatApiResponse>(
    {
      success: false,
      data: null,
      error: {
        message,
        ...(options.type ? { type: options.type } : {}),
        ...(options.details ? { details: options.details } : {}),
      },
    },
    { status },
  );
}

function extractTextFromItem(item: UpstreamContentItem) {
  if (typeof item.text === "string") {
    return item.text.trim();
  }

  if (
    item.text &&
    typeof item.text === "object" &&
    typeof item.text.value === "string"
  ) {
    return item.text.value.trim();
  }

  return "";
}

function extractAssistantText(payload: UpstreamChatResponse) {
  const content = payload.choices?.[0]?.message?.content;

  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    const text = content
      .filter((item) => item.type === "text")
      .map(extractTextFromItem)
      .filter(Boolean)
      .join("\n");

    return text;
  }

  return "";
}

async function readUpstreamResponse(response: Response) {
  const rawText = await response.text();

  if (!rawText.trim()) {
    return {
      payload: null as UpstreamChatResponse | null,
      rawText: "",
    };
  }

  try {
    return {
      payload: JSON.parse(rawText) as UpstreamChatResponse,
      rawText,
    };
  } catch {
    return {
      payload: null as UpstreamChatResponse | null,
      rawText,
    };
  }
}

function buildUpstreamErrorMessage(
  response: Response,
  payload: UpstreamChatResponse | null,
  rawText: string,
) {
  if (response.status === 401 || response.status === 403) {
    return "上游模型服务鉴权失败，请检查 API_KEY 是否正确。";
  }

  if (response.status === 404) {
    return "上游模型接口不存在，请检查 API_BASE_URL 是否配置正确。";
  }

  if (response.status === 429) {
    return "上游模型服务限流或额度不足，请稍后重试。";
  }

  const upstreamMessage =
    payload?.error?.message?.trim() ?? payload?.message?.trim();

  if (upstreamMessage) {
    return `上游模型服务返回错误：${upstreamMessage}`;
  }

  if (rawText.trim()) {
    return `上游模型服务返回异常：${rawText.trim().slice(0, 200)}`;
  }

  return `上游模型服务调用失败，HTTP ${response.status}。`;
}

export async function POST(request: NextRequest) {
  const apiBaseUrl = readRequiredEnv("API_BASE_URL");
  const apiKey = readRequiredEnv("API_KEY");
  const model = readRequiredEnv("MODEL");

  if (!apiBaseUrl || !apiKey || !model) {
    return createErrorResponse(
      500,
      "服务端环境变量缺失，请检查 API_BASE_URL、API_KEY、MODEL。",
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return createErrorResponse(400, "请求体不是合法的 JSON。");
  }

  if (!body || typeof body !== "object" || !("messages" in body)) {
    return createErrorResponse(400, "请求体格式错误，需要传入 messages 数组。");
  }

  const { messages: rawMessages } = body as { messages?: unknown };

  if (!Array.isArray(rawMessages)) {
    return createErrorResponse(400, "请求体格式错误，需要传入 messages 数组。");
  }

  if (rawMessages.length === 0) {
    return createErrorResponse(400, "messages 不能为空。");
  }

  const messages: ChatMessage[] = [];

  for (const [index, message] of rawMessages.entries()) {
    if (!message || typeof message !== "object") {
      return createErrorResponse(
        400,
        `第 ${index + 1} 条消息格式无效，必须包含 role 和 content。`,
      );
    }

    const role = "role" in message ? message.role : undefined;
    const content = "content" in message ? message.content : undefined;

    if (!VALID_ROLES.has(role as ChatMessage["role"])) {
      return createErrorResponse(
        400,
        `第 ${index + 1} 条消息 role 无效，只支持 system、user、assistant。`,
      );
    }

    if (typeof content !== "string" || !content.trim()) {
      return createErrorResponse(
        400,
        `第 ${index + 1} 条消息 content 不能为空字符串。`,
      );
    }

    messages.push({
      role: role as ChatMessage["role"],
      content: content.trim(),
    });
  }

  try {
    const upstreamResponse = await fetch(buildChatCompletionsUrl(apiBaseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        stream: false,
      }),
    });

    const { payload, rawText } = await readUpstreamResponse(upstreamResponse);
    const errorCode = payload?.error?.code;

    if (!upstreamResponse.ok) {
      return createErrorResponse(
        upstreamResponse.status,
        buildUpstreamErrorMessage(upstreamResponse, payload, rawText),
        {
          type: payload?.error?.type,
          details: errorCode !== undefined ? `错误码：${String(errorCode)}` : undefined,
        },
      );
    }

    const reply = payload ? extractAssistantText(payload) : "";

    if (!reply) {
      return createErrorResponse(502, "模型返回为空，暂时无法生成回复。");
    }

    return createSuccessResponse(reply);
  } catch (error) {
    console.error("[/api/chat] upstream request failed", error);

    return createErrorResponse(
      502,
      "无法连接模型服务，请检查 API_BASE_URL、网络状态或上游服务是否可用。",
    );
  }
}

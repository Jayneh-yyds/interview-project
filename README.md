# Web AI Chatbox

一个适合面试演示的单页 AI 聊天项目，基于 Next.js App Router、TypeScript 和 Tailwind CSS 实现。

## 功能说明

- 单页中文聊天界面
- 支持用户输入、发送消息、展示 assistant 回复
- 前端调用本地 `/api/chat`，由服务端读取环境变量转发请求
- `API_KEY` 只存在服务端，不暴露到浏览器
- 支持 loading、错误提示、重试发送
- assistant 消息支持基础 Markdown 渲染

## 环境要求

- Node.js 18.18+，建议 Node.js 20+
- npm 9+

## 环境变量配置

在项目根目录创建 `.env.local`：

```bash
API_BASE_URL=https://your-openai-compatible-base-url/v1
API_KEY=your_api_key
MODEL=your_model_name
```

说明：

- `API_BASE_URL`：上游模型服务基础地址，代码会请求 `${API_BASE_URL}/chat/completions`
- `API_KEY`：上游模型服务密钥，仅服务端读取
- `MODEL`：模型名称，例如 `gpt-4o-mini`、`deepseek-chat` 或你的兼容模型 ID

## 启动方式

安装依赖：

```bash
npm install
```

启动开发环境：

```bash
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。

生产构建：

```bash
npm run build
npm run start
```

## 接口说明

项目新增了服务端接口：

```txt
POST /api/chat
```

请求体格式：

```json
{
  "messages": [
    { "role": "user", "content": "你好，请介绍一下你自己。" }
  ]
}
```

返回格式：

```json
{
  "success": true,
  "data": {
    "reply": "你好，我是你的 AI 助手。"
  },
  "error": null
}
```

错误时返回：

```json
{
  "success": false,
  "data": null,
  "error": {
    "message": "错误信息"
  }
}
```

本地测试示例：

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      { "role": "user", "content": "你好，请介绍一下你自己。" }
    ]
  }'
```

## 项目结构

```txt
src/
  app/
    api/chat/route.ts   # 服务端聊天代理接口
    page.tsx            # 首页
  components/
    chatbox.tsx         # 聊天主界面
    markdown-message.tsx # 基础 Markdown 渲染
```

## 说明

- 当前实现默认对接 OpenAI 兼容的 `/chat/completions` 接口
- 如果你的上游服务响应格式不同，需要在 `src/app/api/chat/route.ts` 中调整解析逻辑

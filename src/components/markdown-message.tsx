import type { ReactNode } from "react";

type MarkdownMessageProps = {
  content: string;
};

function parseInline(text: string) {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);

  return tokens
    .filter(Boolean)
    .map((token, index): ReactNode => {
      if (token.startsWith("**") && token.endsWith("**")) {
        return <strong key={`${token}-${index}`}>{token.slice(2, -2)}</strong>;
      }

      if (token.startsWith("`") && token.endsWith("`")) {
        return (
          <code
            key={`${token}-${index}`}
            className="rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-[0.92em] text-slate-100"
          >
            {token.slice(1, -1)}
          </code>
        );
      }

      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);

      if (linkMatch) {
        return (
          <a
            key={`${token}-${index}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-sky-700 underline decoration-sky-300 underline-offset-4"
          >
            {linkMatch[1]}
          </a>
        );
      }

      return <span key={`${token}-${index}`}>{token}</span>;
    });
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  const lines = content.replaceAll("\r\n", "\n").split("\n");
  const blocks: ReactNode[] = [];

  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      index += 1;

      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index]);
        index += 1;
      }

      if (index < lines.length) {
        index += 1;
      }

      blocks.push(
        <pre
          key={`code-${index}`}
          className="overflow-x-auto rounded-2xl bg-slate-950 px-4 py-3 text-sm leading-6 text-slate-100"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    if (trimmed.startsWith("- ")) {
      const items: string[] = [];

      while (index < lines.length && lines[index].trim().startsWith("- ")) {
        items.push(lines[index].trim().slice(2));
        index += 1;
      }

      blocks.push(
        <ul key={`list-${index}`} className="list-disc space-y-2 pl-5">
          {items.map((item, itemIndex) => (
            <li key={`${item}-${itemIndex}`}>{parseInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);

    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const Tag = level === 1 ? "h1" : level === 2 ? "h2" : "h3";
      const className =
        level === 1
          ? "text-xl font-semibold"
          : level === 2
            ? "text-lg font-semibold"
            : "text-base font-semibold";

      blocks.push(
        <Tag key={`heading-${index}`} className={className}>
          {parseInline(headingText)}
        </Tag>,
      );
      index += 1;
      continue;
    }

    const paragraphLines: string[] = [];

    while (
      index < lines.length &&
      lines[index].trim() &&
      !lines[index].trim().startsWith("- ") &&
      !lines[index].trim().startsWith("```") &&
      !lines[index].trim().match(/^#{1,3}\s+/)
    ) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }

    blocks.push(
      <p key={`paragraph-${index}`} className="leading-7 text-slate-700">
        {parseInline(paragraphLines.join(" "))}
      </p>,
    );
  }

  if (blocks.length === 0) {
    return <p className="leading-7 text-slate-700">{content}</p>;
  }

  return <div className="space-y-4">{blocks}</div>;
}

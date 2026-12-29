import * as React from "react";
import { SegmentedControl } from "@/shared/SegmentedControl";

type EditorMode = "write" | "preview";

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let key = 0;
  for (const match of text.matchAll(regex)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      parts.push(text.slice(lastIndex, matchIndex));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-inkPrimary dark:text-darkInk">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[12px] text-inkPrimary dark:bg-darkSubtle dark:text-darkInk"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("[")) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (m) {
        const href = m[2].trim();
        const safe =
          href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/");
        parts.push(
          safe ? (
            <a
              key={key++}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="font-medium underline underline-offset-2 text-tealAccent"
            >
              {m[1]}
            </a>
          ) : (
            m[1]
          ),
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = matchIndex + token.length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export function MarkdownPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return (
      <p className="text-sm italic text-inkSecondary dark:text-darkSecondary">
        Belum ada isi artikel untuk dipratinjau.
      </p>
    );
  }

  const lines = content.replace(/\\n/g, "\n").split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let key = 0;

  const flushList = () => {
    if (!listItems.length) return;
    blocks.push(
      <ul
        key={key++}
        className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-inkPrimary dark:text-darkInk"
      >
        {listItems.map((it, idx) => (
          <li key={idx}>{renderInline(it)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.slice(2));
      continue;
    }
    flushList();
    if (line.startsWith("### ")) {
      blocks.push(
        <h3
          key={key++}
          className="pt-2 font-display text-base font-semibold text-inkPrimary dark:text-darkInk"
        >
          {renderInline(line.slice(4))}
        </h3>,
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2
          key={key++}
          className="pt-3 font-display text-lg font-semibold text-inkPrimary dark:text-darkInk"
        >
          {renderInline(line.slice(3))}
        </h2>,
      );
    } else if (line.startsWith("# ")) {
      blocks.push(
        <h1
          key={key++}
          className="pt-3 font-display text-xl font-bold text-inkPrimary dark:text-darkInk"
        >
          {renderInline(line.slice(2))}
        </h1>,
      );
    } else if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={key++}
          className="border-l-2 border-hairline pl-3.5 text-sm italic text-inkSecondary dark:border-darkHairline dark:text-darkSecondary"
        >
          {renderInline(line.slice(2))}
        </blockquote>,
      );
    } else {
      blocks.push(
        <p key={key++} className="text-sm leading-relaxed text-inkPrimary dark:text-darkInk">
          {renderInline(line)}
        </p>,
      );
    }
  }
  flushList();

  return <div className="space-y-3">{blocks}</div>;
}

export function MarkdownEditor({
  value,
  onChange,
  placeholder = "Tulis isi artikel di sini…",
  rows = 12,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  const [mode, setMode] = React.useState<EditorMode>("write");
  const taRef = React.useRef<HTMLTextAreaElement | null>(null);

  const applyWrap = (prefix: string, suffix = "", fallback = "teks") => {
    const el = taRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const next = `${value.slice(0, start)}${prefix}${selected}${suffix}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const caretStart = start + prefix.length;
      el.setSelectionRange(caretStart, caretStart + selected.length);
    });
  };

  const applyLinePrefix = (prefix: string, fallback = "Judul / poin") => {
    const el = taRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const lead = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
    const next = `${value.slice(0, start)}${lead}${prefix}${selected}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const caretStart = start + lead.length + prefix.length;
      el.setSelectionRange(caretStart, caretStart + selected.length);
    });
  };

  const toolbar: { label: string; title: string; onClick: () => void }[] = [
    { label: "H2", title: "Subjudul H2", onClick: () => applyLinePrefix("## ", "Subjudul") },
    { label: "H3", title: "Subjudul H3", onClick: () => applyLinePrefix("### ", "Bagian") },
    { label: "B", title: "Tebal", onClick: () => applyWrap("**", "**", "teks tebal") },
    { label: "I", title: "Miring", onClick: () => applyWrap("*", "*", "teks miring") },
    { label: "List", title: "Daftar poin", onClick: () => applyLinePrefix("- ", "Poin daftar") },
    { label: "Quote", title: "Kutipan", onClick: () => applyLinePrefix("> ", "Kutipan") },
    {
      label: "Link",
      title: "Tautan",
      onClick: () => applyWrap("[", "](https://)", "teks tautan"),
    },
    { label: "Code", title: "Kode", onClick: () => applyWrap("`", "`", "kode") },
  ];

  return (
    <div className="overflow-hidden rounded-[12px] border border-hairline bg-surface dark:border-darkHairline dark:bg-darkCard">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-canvas/50 px-2.5 py-2 dark:border-darkHairline dark:bg-darkCanvas/50">
        <div className="flex flex-wrap items-center gap-1">
          {toolbar.map((tool) => (
            <button
              key={tool.label}
              type="button"
              disabled={mode === "preview"}
              title={tool.title}
              onClick={tool.onClick}
              className="rounded-[7px] border border-transparent px-2 py-1 text-[12px] font-medium text-inkPrimary transition hover:border-hairline hover:bg-surface disabled:opacity-40 dark:text-darkInk dark:hover:border-darkHairline dark:hover:bg-darkCard"
            >
              {tool.label}
            </button>
          ))}
        </div>
        <SegmentedControl<EditorMode>
          ariaLabel="Mode editor artikel"
          value={mode}
          onChange={setMode}
          options={[
            { value: "write", label: "Tulis" },
            { value: "preview", label: "Preview" },
          ]}
        />
      </div>

      {mode === "write" ? (
        <textarea
          ref={taRef}
          rows={rows}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full resize-y bg-transparent px-3.5 py-3 text-sm leading-relaxed text-inkPrimary placeholder:text-inkSecondary/70 focus:outline-none dark:text-darkInk dark:placeholder:text-darkSecondary/70"
        />
      ) : (
        <div className="min-h-[260px] px-4 py-4">
          <MarkdownPreview content={value} />
        </div>
      )}
    </div>
  );
}

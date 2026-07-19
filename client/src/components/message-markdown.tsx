import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

/**
 * Renders AI message content (markdown) with chat-bubble-friendly typography:
 * compact spacing, no outer margins, styled code and lists.
 */
export function MessageMarkdown({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "prose prose-sm dark:prose-invert max-w-none break-words",
        "prose-p:my-1.5 prose-headings:my-2 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5",
        "prose-pre:my-2 prose-pre:rounded-md prose-pre:bg-background/60 prose-pre:p-3",
        "prose-code:before:content-none prose-code:after:content-none",
        "prose-code:rounded prose-code:bg-background/60 prose-code:px-1 prose-code:py-0.5",
        "[&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        className,
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}

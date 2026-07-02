

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import type { StreamStatus } from '@/hooks/useStreamedSummary';

const schema = {
  ...defaultSchema,
  // Explicitly drop any event-handler-style attribute across all tags,
  // on top of the default schema's already-conservative attribute list.
  attributes: {
    ...defaultSchema.attributes,
    '*': (defaultSchema.attributes?.['*'] ?? []).filter(
      (attr) => !(typeof attr === 'string' && attr.startsWith('on'))
    ),
  },
};

export function StreamedSummary({
  markdown,
  status,
}: {
  markdown: string;
  status: StreamStatus;
}) {
  return (
    <div className="prose prose-sm max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, schema]]}
      >
        {markdown}
      </ReactMarkdown>
      {status === 'streaming' && (
        <span className="inline-block animate-pulse text-gray-400" data-testid="streaming-cursor">
          ▍
        </span>
      )}
      {status === 'error' && (
        <p className="text-red-600 text-sm mt-2">Summary stream failed. Try reselecting the task.</p>
      )}
    </div>
  );
}

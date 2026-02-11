import ReactMarkdown from "react-markdown";

interface TaskContentProps {
  content: string;
}

export function TaskContent({ content }: TaskContentProps) {
  if (!content.trim()) {
    return (
      <div className="px-6 py-4 text-sm text-gray-400">
        タスク内容がありません
      </div>
    );
  }

  return (
    <div className="px-6 py-4">
      <div className="prose prose-sm max-w-none text-gray-700">
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>
    </div>
  );
}

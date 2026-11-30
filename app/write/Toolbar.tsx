// 본문 위 서식 도구 - 커서 위치의 서식이면 버튼에 불이 들어옴
import type { ReactNode } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import { TablePicker } from './Pickers';

type Tool = { id: string; label: ReactNode; title?: string; run: (e: Editor) => void; on: (e: Editor) => boolean };

const chain = (e: Editor) => e.chain().focus();
const heading = (level: 2 | 3 | 4): Tool => ({
  id: `h${level}`,
  label: `H${level}`,
  run: (e) => chain(e).toggleHeading({ level }).run(),
  on: (e) => e.isActive('heading', { level }),
});

/** null 은 구분선 */
const TOOLS: (Tool | null)[] = [
  heading(2),
  heading(3),
  heading(4),
  null,
  { id: 'bold', label: <b>B</b>, title: '굵게', run: (e) => chain(e).toggleBold().run(), on: (e) => e.isActive('bold') },
  { id: 'italic', label: <i>I</i>, title: '기울임', run: (e) => chain(e).toggleItalic().run(), on: (e) => e.isActive('italic') },
  { id: 'strike', label: <s>S</s>, title: '취소선', run: (e) => chain(e).toggleStrike().run(), on: (e) => e.isActive('strike') },
  null,
  { id: 'code', label: '코드', run: (e) => chain(e).toggleCode().run(), on: (e) => e.isActive('code') },
  { id: 'pre', label: '코드블록', run: (e) => chain(e).toggleCodeBlock().run(), on: (e) => e.isActive('codeBlock') },
  { id: 'quote', label: '인용', run: (e) => chain(e).toggleBlockquote().run(), on: (e) => e.isActive('blockquote') },
  null,
  { id: 'ul', label: '목록', run: (e) => chain(e).toggleBulletList().run(), on: (e) => e.isActive('bulletList') },
  { id: 'ol', label: '번호', run: (e) => chain(e).toggleOrderedList().run(), on: (e) => e.isActive('orderedList') },
  { id: 'task', label: '체크', run: (e) => chain(e).toggleTaskList().run(), on: (e) => e.isActive('taskList') },
  null,
];

type Props = { editor: Editor | null; onEmoji: (button: HTMLButtonElement) => void };

export function Toolbar({ editor, onEmoji }: Props) {
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => (e ? TOOLS.filter((t): t is Tool => !!t && t.on(e)).map((t) => t.id) : []),
  });

  return (
    <div
      id="tools"
      className="wr-tools"
      // 버튼을 눌러도 편집기 선택이 풀리지 않게
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) e.preventDefault();
      }}
    >
      {TOOLS.map((tool, i) =>
        tool ? (
          <button
            key={tool.id}
            type="button"
            data-md={tool.id}
            title={tool.title}
            className={active?.includes(tool.id) ? 'on' : undefined}
            onClick={() => editor && tool.run(editor)}
          >
            {tool.label}
          </button>
        ) : (
          <span key={`gap${i}`} className="wr-tools-gap" />
        ),
      )}
      <TablePicker onPick={(rows, cols) => editor?.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()} />
      <button id="emoji-open" type="button" title="이모지" onClick={(e) => onEmoji(e.currentTarget)}>
        😎
      </button>
    </div>
  );
}

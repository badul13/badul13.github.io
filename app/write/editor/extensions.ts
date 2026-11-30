// /write 본문 편집기 설정 - 보이는 그대로 쓰고 마크다운으로 저장
// 사이트와 같은 모양이 나오게 맞춘 규칙
// - Enter 는 새 문단, Shift+Enter 는 줄바꿈 하나 (사이트는 remark-breaks)
// - 빈 문단은 &nbsp; 로 남겨 빈 줄 수만큼 벌어지게
// - 연달아 친 공백은 U+00A0 로 (보통 공백은 HTML 에서 하나로 뭉침)
import { Extension, type Editor } from '@tiptap/core';
import type { EditorView } from '@tiptap/pm/view';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Paragraph from '@tiptap/extension-paragraph';
import { ListKit } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import Suggestion from '@tiptap/suggestion';
import { loadEmoji, rememberEmoji, searchEmoji } from './emoji';
import { popup, type PopupItem } from './PopupList';

const NBSP = ' ';

// 기본은 빈 문단이 두 개 이상일 때만 &nbsp; 를 남겨서, 하나만 비워도 남게
const KeepEmptyParagraph = Paragraph.extend({
  renderMarkdown: (node, helpers) => {
    const content = Array.isArray(node?.content) ? node.content : [];
    return content.length ? helpers.renderChildren(content) : '&nbsp;';
  },
});

export type Upload = (file: File) => Promise<{ src: string; alt: string } | null>;
type Options = {
  /** /이모지 명령 - 커서 자리에 이모지 판을 엶 */
  openEmoji: (at: { left: number; bottom: number }) => void;
  /** 끌어다 놓은 이미지를 올리고 주소를 돌려줌 */
  upload: Upload;
};

type Command = PopupItem & { words: string; run: (editor: Editor, options: Options) => void };

const chain = (e: Editor) => e.chain().focus();
const COMMANDS: Command[] = [
  { key: 'p', icon: '¶', label: '본문', words: 'text paragraph 본문 텍스트', run: (e) => chain(e).setParagraph().run() },
  { key: 'h2', icon: 'H2', label: '제목 2', words: 'h2 heading 제목', run: (e) => chain(e).setHeading({ level: 2 }).run() },
  { key: 'h3', icon: 'H3', label: '제목 3', words: 'h3 heading 제목', run: (e) => chain(e).setHeading({ level: 3 }).run() },
  { key: 'h4', icon: 'H4', label: '제목 4', words: 'h4 heading 제목', run: (e) => chain(e).setHeading({ level: 4 }).run() },
  { key: 'ul', icon: '•', label: '글머리 목록', words: 'ul bullet list 목록 글머리', run: (e) => chain(e).toggleBulletList().run() },
  { key: 'ol', icon: '1.', label: '번호 목록', words: 'ol number list 번호 목록', run: (e) => chain(e).toggleOrderedList().run() },
  { key: 'task', icon: '☐', label: '체크리스트', words: 'todo task check 체크 할일', run: (e) => chain(e).toggleTaskList().run() },
  { key: 'quote', icon: '❝', label: '인용', words: 'quote blockquote 인용', run: (e) => chain(e).toggleBlockquote().run() },
  { key: 'pre', icon: '{ }', label: '코드 블록', words: 'code block pre 코드', run: (e) => chain(e).toggleCodeBlock().run() },
  { key: 'hr', icon: '—', label: '구분선', words: 'hr divider line 구분선', run: (e) => chain(e).setHorizontalRule().run() },
  { key: 'table', icon: '▦', label: '표', words: 'table 표', run: (e) => chain(e).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  {
    key: 'emoji',
    icon: '😀',
    label: '이모지',
    words: 'emoji 이모지 이모티콘',
    run: (e, options) => {
      const at = e.view.coordsAtPos(e.state.selection.from);
      options.openEmoji({ left: at.left, bottom: at.bottom });
    },
  },
];

const SlashCommand = Extension.create<Options>({
  name: 'slashCommand',
  addProseMirrorPlugins() {
    const options = this.options;
    return [
      Suggestion<Command, Command>({
        editor: this.editor,
        pluginKey: new PluginKey('slashCommand'),
        char: '/',
        items: ({ query }) => {
          const q = query.toLowerCase().trim();
          return COMMANDS.filter((c) => !q || c.label.includes(q) || c.words.includes(q));
        },
        command: ({ editor, range, props }) => {
          editor.chain().focus().deleteRange(range).run();
          props.run(editor, options);
        },
        render: popup<Command>('wr-pop-cmd'),
      }),
    ];
  },
});

// :하트 처럼 입력. 10:30 같은 시간에서 뜨지 않게 한 글자 이상 쳐야 뜸
const EmojiSuggest = Extension.create({
  name: 'emojiSuggest',
  addProseMirrorPlugins() {
    return [
      Suggestion<PopupItem, PopupItem>({
        editor: this.editor,
        pluginKey: new PluginKey('emojiSuggest'),
        char: ':',
        allow: ({ state, range }) => state.doc.textBetween(range.from, range.to).length > 1,
        items: async ({ query }) => {
          if (!query.trim()) return [];
          return searchEmoji(await loadEmoji(), query)
            .slice(0, 8)
            .map((e) => ({ key: e.u, icon: e.u, label: e.l }));
        },
        command: ({ editor, range, props }) => {
          rememberEmoji(props.key);
          editor.chain().focus().deleteRange(range).insertContent(props.key).run();
        },
        render: popup<PopupItem>('wr-pop-emoji'),
      }),
    ];
  },
});

/** 공백 지키기와 이미지 놓기 */
const Input = Extension.create<Options>({
  name: 'writeInput',
  addProseMirrorPlugins() {
    const { editor, options } = this;
    return [
      new Plugin({
        props: {
          handleTextInput: keepSpaces,
          handleDrop: (view, event) => dropImages(editor, view, event, options.upload),
        },
      }),
    ];
  },
});

export const editorExtensions = (options: Options) => [
  StarterKit.configure({
    paragraph: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    listKeymap: false,
    // 마크다운에 밑줄이 없어서 저장하면 사라짐
    underline: false,
    link: { openOnClick: false },
  }),
  KeepEmptyParagraph,
  ListKit.configure({ taskItem: { nested: true } }),
  TableKit.configure({ table: { resizable: false } }),
  Image,
  Placeholder.configure({ placeholder: '/ 명령 · : 이모지 · Shift+Enter 바로 아랫줄' }),
  Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
  SlashCommand.configure(options),
  EmojiSuggest,
  Input.configure(options),
];

/** 줄 맨 앞이나 공백 뒤의 공백은 U+00A0 로 */
function keepSpaces(view: EditorView, from: number, to: number, text: string) {
  if (text !== ' ') return false;
  const $from = view.state.doc.resolve(from);
  if ($from.parent.type.spec.code) return false;
  const before = $from.parent.textBetween(Math.max(0, $from.parentOffset - 1), $from.parentOffset, '\0', '\0');
  if ($from.parentOffset > 0 && before !== ' ' && before !== NBSP) return false;
  view.dispatch(view.state.tr.insertText(NBSP, from, to));
  return true;
}

/** 끌어다 놓은 이미지 파일 - 올린 뒤 놓은 자리에 넣음 */
function dropImages(editor: Editor, view: EditorView, event: DragEvent, upload: Upload) {
  const files = [...(event.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return false;
  event.preventDefault();
  const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
  (async () => {
    for (const file of files) {
      const image = await upload(file);
      if (!image) return;
      const c = editor.chain().focus();
      (at !== undefined ? c.setTextSelection(at) : c).setImage(image).run();
    }
  })();
  return true;
}

export function setMarkdown(editor: Editor, markdown: string) {
  editor.commands.setContent(markdown.replace(/^\s+/, ''), { contentType: 'markdown' });
}

/** 끝에 남은 빈 문단은 저장하지 않음 */
export function getMarkdown(editor: Editor) {
  return (
    editor
      .getMarkdown()
      .replace(/(\s*&nbsp;)+\s*$/, '')
      .replace(/\s+$/, '') + '\n'
  );
}

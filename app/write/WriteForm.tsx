// 작성·수정 화면 본체 - 로그인이 확인된 뒤에만 그려짐
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { COLLECTIONS, isCollection, templateOf, type CollectionId } from './config';
import { editorExtensions, getMarkdown, setMarkdown } from './editor/extensions';
import { EmojiPicker, type EmojiAnchor } from './editor/EmojiPicker';
import { api, clearSession, postJson } from './session';
import { baseName, dayKey, freeName, parseDay, parsePost, parseTags, readTarget, unquote } from './post';
import { DatePicker } from './Pickers';
import { Toolbar } from './Toolbar';

type Status = { text: string; bad?: boolean; commit?: string };

// 공백만 다르면 안 쓴 글로 봄
const bare = (text: string) => text.replace(/\s+/g, ' ').trim();

export function WriteForm({ login }: { login: string }) {
  const [target] = useState(() => readTarget(location.search));
  const [collection, setCollection] = useState<CollectionId>(target?.collection ?? COLLECTIONS[0].id);
  const [date, setDate] = useState(() => (target?.kind === 'new' && target.date) || new Date());
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [tags, setTags] = useState('');
  const [message, setMessage] = useState<string | null>(null); // null 이면 자동 메시지
  const [editing, setEditing] = useState<{ collection: CollectionId; slug: string } | null>(null);
  const [sha, setSha] = useState<string | null>(null);
  const [taken, setTaken] = useState(new Set<string>());
  const [status, setStatus] = useState<Status>({ text: '' });
  const [saving, setSaving] = useState(false);
  const [emoji, setEmoji] = useState<EmojiAnchor | null>(null);
  // 편집기를 거치면 마크다운이 조금 바뀌어서, 깔아 둔 뼈대를 편집기 출력으로 기억
  const untouched = useRef('');

  const name = editing ? editing.slug : freeName(baseName(collection, date, title), taken);
  const autoMessage = `${editing ? 'Update' : 'Add'} ${collection}: ${name}`;

  /** 비었거나 뼈대 그대로일 때만 새 뼈대로 바꿈 */
  function fillTemplate(e: Editor, id: CollectionId) {
    const current = getMarkdown(e);
    if (bare(current) !== '' && current !== untouched.current) return;
    setMarkdown(e, templateOf(id));
    untouched.current = getMarkdown(e);
  }

  /** 새 글 이름이 겹치지 않게 기존 이름을 받아 둠 */
  async function loadTaken(id: CollectionId) {
    setTaken(new Set());
    const response = await api('/api/list?collection=' + id);
    if (!response.ok) return;
    const { entries } = await response.json();
    setTaken(new Set(entries.map((e: { slug: string }) => e.slug)));
  }

  async function openForEdit(e: Editor, id: CollectionId, slug: string) {
    const response = await api('/api/file?path=' + encodeURIComponent(`src/content/${id}/${slug}.md`));
    if (!response.ok) return setStatus({ text: '불러오기 실패 · 주소 확인 필요', bad: true });

    const file = await response.json();
    const { data, body: text } = parsePost(file.text);
    setEditing({ collection: id, slug });
    setSha(file.sha);
    setTitle(unquote(data.title));
    setSummary(unquote(data.summary ?? ''));
    setTags(parseTags(data.tags));
    setMarkdown(e, text);
    untouched.current = '';
    const day = parseDay(data.date ?? '');
    if (day) setDate(day);
  }

  async function uploadImage(file: File) {
    setStatus({ text: `${file.name} 올리는 중…` });
    const data = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.readAsDataURL(file);
    });
    const response = await postJson('/api/upload', { name: file.name, type: file.type, data });
    const result = await response.json();
    if (!response.ok) {
      setStatus({ text: result.error ?? '이미지 업로드 실패', bad: true });
      return null;
    }
    setStatus({ text: `${file.name} 업로드 완료` });
    return { src: result.url as string, alt: file.name.replace(/\.[^.]+$/, '') };
  }

  const editor = useEditor({
    extensions: editorExtensions({ openEmoji: (at) => setEmoji({ ...at, opener: null }), upload: uploadImage }),
    immediatelyRender: false,
    editorProps: { attributes: { class: 'prose wr-doc', spellcheck: 'false' } },
    // 편집기가 생기면 한 번 - 고칠 글을 불러오거나 새 글 뼈대를 깖
    onCreate: ({ editor: e }) => {
      if (target?.kind === 'edit') return void openForEdit(e, target.collection, target.slug);
      fillTemplate(e, collection);
      loadTaken(collection);
    },
  });

  function toggleEmoji(button: HTMLButtonElement) {
    if (emoji) return setEmoji(null);
    const rect = button.getBoundingClientRect();
    setEmoji({ left: rect.left, bottom: rect.bottom, opener: button });
  }

  async function changeCollection(value: string) {
    if (!isCollection(value) || !editor) return;
    let stillEditing = editing;
    // 수정 중에 위치를 바꾸면 쓰던 내용 그대로 새 글이 됨
    if (editing && editing.collection !== value) {
      setEditing(null);
      setSha(null);
      stillEditing = null;
    }
    setCollection(value);
    if (!stillEditing) fillTemplate(editor, value);
    await loadTaken(value);
  }

  async function save() {
    if (!editor || saving) return;
    // 일기는 하루에 하나
    if (!editing && collection === 'diary' && taken.has(dayKey(date))) {
      return setStatus({ text: '그 날짜 일기 존재 · 해당 일기의 수정 버튼 사용', bad: true });
    }

    setSaving(true);
    setStatus({ text: '저장 중…' });
    const response = await postJson('/api/save', {
      collection,
      slug: name,
      title,
      date: dayKey(date),
      summary,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      body: getMarkdown(editor),
      message: message ?? autoMessage,
      sha,
    });
    const result = await response.json();
    setSaving(false);
    if (!response.ok) return setStatus({ text: result.error ?? '저장 실패', bad: true });

    // 저장한 뒤로는 그 글을 수정하는 상태
    setEditing({ collection, slug: name });
    setSha(result.sha);
    setMessage(null);
    setStatus({ text: '', commit: result.commit });
  }

  // Ctrl+S - 리스너는 한 번만 달고 그때그때 최신 save 를 부름
  const saveNow = useEffectEvent(() => save());
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveNow();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.title = editing ? 'Edit' : 'Write';
  }, [editing]);

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    clearSession();
    location.href = '/write/';
  }

  const postsOnly = collection !== 'posts';

  return (
    <div id="editor">
      <div className="wr-top">
        <h1 id="heading">{editing ? 'Edit' : 'Write'}</h1>
        <span className="muted small">
          <span id="who">{login}</span>
          <button id="logout" className="wr-link" type="button" onClick={logout}>
            로그아웃
          </button>
        </span>
      </div>

      <div className="wr-row wr-lead">
        <label className="wr-field">
          <span>작성 위치</span>
          <select id="collection" value={collection} onChange={(e) => changeCollection(e.target.value)}>
            {COLLECTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="wr-field wr-title">
          <span>제목</span>
          <input id="title" type="text" autoComplete="off" placeholder="제목" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
      </div>

      <Toolbar editor={editor} onEmoji={toggleEmoji} />
      <EditorContent editor={editor} id="body" className="wr-editor" />
      {emoji && editor && (
        <EmojiPicker at={emoji} onPick={(u) => editor.chain().focus().insertContent(u).run()} onClose={() => setEmoji(null)} />
      )}

      <details className="wr-more">
        <summary>발행 설정</summary>
        <div className="wr-more-in">
          <div className="wr-row">
            <div className="wr-field">
              <span>날짜</span>
              <DatePicker value={date} onChange={setDate} />
            </div>
            <label className="wr-field" id="tags-field" hidden={postsOnly}>
              <span>태그</span>
              <input id="tags" type="text" autoComplete="off" placeholder="astro, blog" value={tags} onChange={(e) => setTags(e.target.value)} />
            </label>
          </div>

          <label className="wr-field" id="summary-field" hidden={postsOnly}>
            <span>요약</span>
            <input id="summary" type="text" autoComplete="off" placeholder="한 줄 요약" value={summary} onChange={(e) => setSummary(e.target.value)} />
          </label>

          <label className="wr-field">
            <span>커밋 메시지</span>
            <input id="message" type="text" autoComplete="off" spellCheck={false} value={message ?? autoMessage} onChange={(e) => setMessage(e.target.value)} />
          </label>
        </div>
      </details>

      <div className="wr-actions">
        <button id="save" className="wr-btn" type="button" disabled={saving} onClick={save}>
          {editing ? '수정 내용 저장' : '저장하고 푸시'}
        </button>
      </div>
      <p id="status" className={status.bad ? 'wr-status bad' : 'wr-status'}>
        {status.commit ? (
          <>
            커밋 완료 · <a href={status.commit} target="_blank" rel="noreferrer">커밋 보기</a> · 배포 후(1분쯤) 사이트에 반영
          </>
        ) : (
          status.text
        )}
      </p>
    </div>
  );
}

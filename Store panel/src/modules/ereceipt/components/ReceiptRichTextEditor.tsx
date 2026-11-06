import { useEffect } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import Underline from '@tiptap/extension-underline'
import Placeholder from '@tiptap/extension-placeholder'
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Underline as UnderlineIcon } from 'lucide-react'

type Align = 'left' | 'center' | 'right'

type Props = {
  value: string
  align?: Align
  bold?: boolean
  onChange: (next: { content: string; align: Align; bold: boolean }) => void
  placeholder?: string
}

function plainToHtml(text: string, align: Align, bold: boolean) {
  const esc = (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  const withBr = esc.replace(/\n/g, '<br>') || '<br>'
  const inner = bold ? `<strong>${withBr}</strong>` : withBr
  return `<p style="text-align:${align}">${inner}</p>`
}

export function ReceiptRichTextEditor({
  value,
  align = 'left',
  bold = false,
  onChange,
  placeholder = 'Chek matnini yozing… Word kabi formatlang',
}: Props) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
      }),
      Underline,
      TextAlign.configure({ types: ['paragraph'] }),
      Placeholder.configure({ placeholder }),
    ],
    content: plainToHtml(value, align, bold),
    editorProps: {
      attributes: {
        class:
          'min-h-[120px] max-h-[220px] overflow-y-auto px-3 py-2 text-sm outline-none',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText({ blockSeparator: '\n' })
      let nextAlign: Align = 'left'
      if (ed.isActive({ textAlign: 'center' })) nextAlign = 'center'
      else if (ed.isActive({ textAlign: 'right' })) nextAlign = 'right'
      onChange({
        content: text,
        align: nextAlign,
        bold: ed.isActive('bold'),
      })
    },
  })

  useEffect(() => {
    if (!editor) return
    const current = editor.getText({ blockSeparator: '\n' })
    if (current === (value || '')) return
    editor.commands.setContent(plainToHtml(value, align, bold), {
      emitUpdate: false,
    })
  }, [value, align, bold, editor])

  if (!editor) return null

  const btn = (active: boolean) =>
    `rounded-lg p-1.5 ${active ? 'bg-emerald-100 text-emerald-800' : 'text-slate-600 hover:bg-slate-100'}`

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-100 bg-slate-50 px-2 py-1.5">
        <span className="mr-2 hidden text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:inline">
          Format
        </span>
        <button
          type="button"
          className={btn(editor.isActive('bold'))}
          title="Qalin (Ctrl+B)"
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className={btn(editor.isActive('italic'))}
          title="Kursiv"
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className={btn(editor.isActive('underline'))}
          title="Tag chiziq"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon size={15} />
        </button>
        <span className="mx-1 h-4 w-px bg-slate-200" />
        <button
          type="button"
          className={btn(editor.isActive({ textAlign: 'left' }))}
          title="Chap"
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
        >
          <AlignLeft size={15} />
        </button>
        <button
          type="button"
          className={btn(editor.isActive({ textAlign: 'center' }))}
          title="Markaz"
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
        >
          <AlignCenter size={15} />
        </button>
        <button
          type="button"
          className={btn(editor.isActive({ textAlign: 'right' }))}
          title="O‘ng"
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
        >
          <AlignRight size={15} />
        </button>
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}

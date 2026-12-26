import {useEditor, EditorContent} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from "@tiptap/extension-highlight";
import {SlashCommand} from "../../utils/slashCommand.js";
import {BubbleToolbar} from "./BubbleToolbar.jsx";
import {TableContextMenu} from "./TableContextMenu.jsx";
import {Markdown} from "@tiptap/markdown";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import {TableKit} from "@tiptap/extension-table";
import { HocuspocusProvider } from '@hocuspocus/provider'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCaret from '@tiptap/extension-collaboration-caret'
import {useCallback, useEffect, useRef, useState} from 'react'
import { getFreshAccessToken } from '../../utils/client.js'
import { importUnsplash } from '../../utils/images.js'
import UnsplashDialog from './UnsplashDialog.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { renderCaret } from '../../utils/collabCaret.js'
import {NoteImage} from "../../utils/noteImage.js"
import { TableMinWidth } from '../../utils/tableMinWidth.js'
import { covers, currentVector, vectorFromBase64 } from '../../utils/savedState.js'
import { EmptyPlaceholder } from '../../utils/emptyPlaceholder.js'
import BlockHandle from './BlockHandle.jsx'
import { useI18n } from '../../i18n/useI18n.js'

const OFFLINE_DELAY_MS = 4000

function LiveEditor({provider, ydoc, noteId, content, status, readOnly, focusEditor, onContentChange, onUnsplash}) {
    const {user} = useAuth()
    const {t} = useI18n()
    const seeded = useRef(false)
    const editor = useEditor({
        extensions: [
            StarterKit.configure({undoRedo: false}),
            Highlight,
            SlashCommand,
            Markdown,
            TaskList,
            TaskItem,
            TableKit.configure({table: {resizable: true}}),
            TableMinWidth,
            NoteImage.configure({noteId, onUnsplash}),
            EmptyPlaceholder.configure({text: t("Escribí / para ver los comandos…")}),
            Collaboration.configure({document: ydoc}),
            CollaborationCaret.configure({provider, render: renderCaret, user: {name: user.name, avatar_id: user.avatar_id, clientId: provider.awareness.clientID}}),
        ],
        editable: !readOnly,
        onUpdate: ({editor}) => onContentChange(editor.getMarkdown()),
    }, [])
    useEffect(() => {
        if (status !== "live" || !editor || seeded.current) return
        seeded.current = true
        if (editor.isEmpty && content) {
            editor.commands.setContent(content, {contentType: 'markdown'})
        }
    }, [status, editor, content])
    useEffect(() => {
        if (focusEditor && status === "live" && editor && !readOnly) editor.commands.focus("end")
    }, [focusEditor, status, editor, readOnly])
    if (!editor) return null

    const live = status === "live"

    return (
        <>
            <div className={live ? "" : "hidden"}>
                <EditorContent editor={editor}/>
            </div>
            {live && (
                <>
                    <BubbleToolbar editor={editor}/>
                    <TableContextMenu editor={editor}/>
                    {!readOnly && <BlockHandle editor={editor}/>}
                </>
            )}
        </>
    )
}

export const Tiptap = ({ydoc, content, onContentChange, noteId, readOnly, status, focusEditor, onStatusChange, onPersistedChange}) => {
    const [provider, setProvider] = useState(null)
    const [unsplashEditor, setUnsplashEditor] = useState(null)
    const openUnsplash = useCallback((editor) => setUnsplashEditor(editor), [])
    const insertPhoto = async (photo) => {
        const image = await importUnsplash(noteId, photo.id)
        if (unsplashEditor.isDestroyed) return
        unsplashEditor.chain().focus().insertContent({type: 'image', attrs: {src: `/images/${image.id}`, width: image.width, height: image.height}}).run()
    }
    useEffect(() => {
        const offlineTimer = setTimeout(() => onStatusChange("offline"), OFFLINE_DELAY_MS)
        let savedVector = null
        const refreshPersisted = () => {
            if (savedVector) onPersistedChange(covers(savedVector, currentVector(ydoc)))
        }
        ydoc.on('update', refreshPersisted)
        const next = new HocuspocusProvider({
            url: import.meta.env.VITE_HOCUSPOCUS_URL,
            name: noteId,
            document: ydoc,
            token: () => getFreshAccessToken(),
            onSynced() {
                clearTimeout(offlineTimer)
                onStatusChange("live")
                savedVector = currentVector(ydoc)
                refreshPersisted()
            },
            onStateless({payload}) {
                const message = JSON.parse(payload)
                if (message.type !== 'saved') return
                savedVector = vectorFromBase64(message.stateVector)
                refreshPersisted()
            },
        })
        setProvider(next)

        return () => {
            clearTimeout(offlineTimer)
            ydoc.off('update', refreshPersisted)
            next.destroy()
            onPersistedChange(true)
            setProvider(null)
        }
    }, [noteId, ydoc])
    const local = useEditor({
        extensions: [StarterKit, Highlight, SlashCommand, Markdown, TaskList, TaskItem, TableKit.configure({table: {resizable: true}}), NoteImage.configure({noteId, onUnsplash: openUnsplash})],
        content: content ?? '',
        contentType: 'markdown',
        editable: false,
        onUpdate: ({editor}) => onContentChange(editor.getMarkdown()),
    })
    useEffect(() => {
        local?.setEditable(status === "offline" && !readOnly, false)
    }, [local, status, readOnly])
    if (!local) return null

    const live = status === "live"

    return (
        <>
            {!live && (
                <>
                    <EditorContent editor={local}/>
                    <BubbleToolbar editor={local}/>
                    <TableContextMenu editor={local}/>
                </>
            )}
            {provider && (
                <LiveEditor
                    provider={provider}
                    ydoc={ydoc}
                    noteId={noteId}
                    content={content}
                    status={status}
                    readOnly={readOnly}
                    focusEditor={focusEditor}
                    onContentChange={onContentChange}
                    onUnsplash={openUnsplash}
                />
            )}
            {unsplashEditor && <UnsplashDialog onPick={insertPhoto} onClose={() => setUnsplashEditor(null)}/>}
        </>
    )
}

export default Tiptap

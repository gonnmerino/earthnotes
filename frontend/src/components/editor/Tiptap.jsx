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
import {useEffect, useRef, useState} from 'react'
import { getFreshAccessToken } from '../../utils/client.js'
import { useAuth } from '../../auth/AuthContext.jsx'
import { colorFor } from '../../utils/userColor.js'
import { TableMinWidth } from '../../utils/tableMinWidth.js'
import { covers, currentVector, vectorFromBase64 } from '../../utils/savedState.js'

const OFFLINE_DELAY_MS = 4000

export const Tiptap = ({ydoc, content, onContentChange, noteId, readOnly, status, focusEditor, onStatusChange, onPersistedChange}) => {
    const {user} = useAuth()
    const seeded = useRef(false)
    const [provider, setProvider] = useState(null)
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
            Collaboration.configure({document: ydoc}),
            ...(provider ? [CollaborationCaret.configure({provider, user: {name: user.name, color: colorFor(user.id)}})] : []),
        ],
        editable: !readOnly,
        onUpdate: ({editor}) => onContentChange(editor.getMarkdown()),
    }, [provider])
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
    const local = useEditor({
        extensions: [StarterKit, Highlight, SlashCommand, Markdown, TaskList, TaskItem, TableKit.configure({table: {resizable: true}})],
        content: content ?? '',
        contentType: 'markdown',
        editable: false,
        onUpdate: ({editor}) => onContentChange(editor.getMarkdown()),
    })
    useEffect(() => {
        local?.setEditable(status === "offline" && !readOnly, false)
    }, [local, status, readOnly])
    if (!editor || !local) return null

    const live = status === "live"
    const active = live ? editor : local

    return (
        <>
            {!live && <EditorContent editor={local}/>}
            <div className={live ? "" : "hidden"}>
                <EditorContent editor={editor}/>
            </div>
            <BubbleToolbar editor={active}/>
            <TableContextMenu editor={active}/>
        </>
    )
}

export default Tiptap

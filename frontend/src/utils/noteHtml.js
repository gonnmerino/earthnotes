import {generateHTML} from "@tiptap/core";
import {MarkdownManager} from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import {TaskItem} from "@tiptap/extension-task-item";
import {TaskList} from "@tiptap/extension-task-list";
import {TableKit} from "@tiptap/extension-table";
import {NoteImage} from "./noteImage.js";

const extensions = [StarterKit, Highlight, TaskList, TaskItem, TableKit, NoteImage];
const manager = new MarkdownManager({extensions});
const cache = new Map();

function render(markdown) {
  try {
    return generateHTML(manager.parse(markdown), extensions);
  } catch {
    return "";
  }
}

export function htmlOf(noteId, markdown) {
  const cached = cache.get(noteId);
  if (cached?.markdown === markdown) return cached.html;
  const html = render(markdown);
  cache.set(noteId, {markdown, html});
  return html;
}

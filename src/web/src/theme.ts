import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';

export const shiroHighlightStyle = HighlightStyle.define([
  { tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment], class: 'tok-comment' },
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword, tags.operatorKeyword, tags.modifier], class: 'tok-keyword' },
  { tag: [tags.string, tags.character, tags.docString, tags.attributeValue, tags.regexp], class: 'tok-string' },
  { tag: tags.escape, class: 'tok-escape' },
  { tag: [tags.number], class: 'tok-number' },
  { tag: [tags.bool, tags.null, tags.atom], class: 'tok-constant' },
  { tag: tags.self, class: 'tok-self' },
  { tag: tags.operator, class: 'tok-operator' },
  { tag: [tags.punctuation, tags.separator], class: 'tok-punctuation' },
  { tag: tags.bracket, class: 'tok-bracket' },
  { tag: tags.variableName, class: 'tok-variable' },
  { tag: tags.definition(tags.variableName), class: 'tok-definition' },
  { tag: [tags.function(tags.variableName), tags.standard(tags.variableName), tags.special(tags.variableName)], class: 'tok-function' },
  { tag: tags.constant(tags.variableName), class: 'tok-constant' },
  { tag: [tags.propertyName, tags.definition(tags.propertyName), tags.constant(tags.propertyName)], class: 'tok-property' },
  { tag: [tags.typeName, tags.className, tags.namespace], class: 'tok-type' },
  { tag: [tags.tagName, tags.angleBracket], class: 'tok-tag' },
  { tag: [tags.attributeName], class: 'tok-attribute' },
  { tag: [tags.meta, tags.annotation, tags.processingInstruction, tags.documentMeta, tags.macroName], class: 'tok-meta' },
  { tag: [tags.heading, tags.heading1, tags.heading2, tags.heading3, tags.heading4, tags.heading5, tags.heading6], class: 'tok-heading' },
  { tag: tags.emphasis, class: 'tok-emphasis' },
  { tag: tags.strong, class: 'tok-strong' },
  { tag: tags.strikethrough, class: 'tok-strikethrough' },
  { tag: [tags.link, tags.url], class: 'tok-link' },
  { tag: tags.quote, class: 'tok-quote' },
  { tag: tags.monospace, class: 'tok-monospace' },
  { tag: tags.invalid, class: 'tok-invalid' },
  { tag: tags.inserted, class: 'tok-inserted' },
  { tag: tags.deleted, class: 'tok-deleted' },
  { tag: tags.labelName, class: 'tok-label' },
]);

export const shiroHighlighting = syntaxHighlighting(shiroHighlightStyle);

export const shiroEditorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: 'var(--editor-bg)',
      color: 'var(--text)',
      fontSize: 'var(--editor-font-size)',
    },
    '&.cm-focused': {
      outline: 'none',
    },
    '.cm-scroller': {
      fontFamily: 'var(--font-mono)',
      fontSize: 'var(--editor-font-size)',
      lineHeight: '1.65',
      overflow: 'auto',
      backgroundColor: 'var(--editor-bg)',
    },
    '.cm-content': {
      caretColor: 'var(--cursor)',
      padding: '14px 0 90px',
    },
    '.cm-line': {
      padding: '0 14px 0 8px',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: 'var(--cursor)',
      borderLeftWidth: '2px',
    },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'var(--selection)',
    },
    '.cm-selectionMatch': {
      backgroundColor: 'var(--selection-match)',
    },
    '.cm-searchMatch': {
      backgroundColor: 'var(--search-match)',
      outline: '1px solid var(--search-match-border)',
      borderRadius: '2px',
    },
    '.cm-searchMatch.cm-searchMatch-selected': {
      backgroundColor: 'var(--search-match-selected)',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'var(--bracket-match)',
      outline: '1px solid var(--bracket-match-border)',
    },
    '.cm-nonmatchingBracket': {
      color: 'var(--danger)',
    },
    '.cm-gutters': {
      backgroundColor: 'var(--editor-bg)',
      color: 'var(--line-number)',
      border: 'none',
      borderRight: '1px solid var(--border-soft)',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 14px 0 18px',
      minWidth: '54px',
    },
    '.cm-foldGutter .cm-gutterElement': {
      padding: '0 4px 0 0',
      color: 'var(--muted)',
    },
    '.cm-foldGutter .cm-gutterElement:hover': {
      color: 'var(--text)',
    },
    '.cm-activeLine': {
      backgroundColor: 'var(--active-line)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'transparent',
      color: 'var(--text)',
    },
    '.cm-foldPlaceholder': {
      backgroundColor: 'var(--panel-bg)',
      color: 'var(--muted)',
      border: '1px solid var(--border)',
      borderRadius: '4px',
      padding: '0 6px',
      margin: '0 4px',
    },
    '.cm-panels': {
      backgroundColor: 'var(--panel-bg)',
      color: 'var(--text)',
    },
    '.cm-panels.cm-panels-top': {
      borderBottom: '1px solid var(--border)',
    },
    '.cm-panels.cm-panels-bottom': {
      borderTop: '1px solid var(--border)',
    },
    '.cm-tooltip': {
      backgroundColor: 'var(--panel-bg)',
      color: 'var(--text)',
      border: '1px solid var(--border)',
      borderRadius: '6px',
      boxShadow: 'var(--shadow)',
    },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: 'var(--accent-soft)',
      color: 'var(--text)',
    },
    '.cm-completionIcon': {
      opacity: '0.7',
    },
    '.cm-completionDetail': {
      color: 'var(--muted)',
      fontStyle: 'normal',
    },
  },
  { dark: true },
);

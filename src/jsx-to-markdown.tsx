// NOTE: This is mostly AI generated. Couldn't do it myself with a ton of effort. But I knew it was possible.
//
// JSX-to-Markdown renderer using mdast AST library
// This provides a custom JSX factory that creates mdast nodes instead of React elements

import type { Root, Content, PhrasingContent } from 'mdast';
import { toMarkdown } from 'mdast-util-to-markdown';
import { gfmTableToMarkdown } from 'mdast-util-gfm-table';

// Fragment symbol - allows grouping JSX elements without a wrapper: <>...</>
export const Fragment = Symbol('Fragment');

// Convert primitives (strings, numbers, booleans) to mdast text nodes
// Pass through any existing mdast nodes unchanged
function toText(child: any) {
  if (typeof child === 'string' || typeof child === 'number' || typeof child === 'boolean') {
    return { type: 'text', value: String(child) };
  }

  return child;
}

// Flatten nested arrays, filter out null/undefined, and convert primitives to text nodes
function processChildren(children: any[]): any[] {
  return children.flat(Infinity).filter(c => c != null).map(toText);
}

// Extract text content from children for inline code
function extractText(children: any[]): string {
  return children.map(child => {
    if (typeof child === 'string') return child;
    if (child?.value) return child.value;
    if (child?.children) return extractText(child.children);
    return '';
  }).join('');
}

// JSX factory function called for every element in the code transformed from the original JSX.
//
// For example: <element>children</element> is transformed into md('element', props, ...children) and this is the 'md'
// function.
export function md(type: string | symbol, props: any, ...children: any[]) {
  // Fragments just return their children without a wrapper
  if (type === Fragment || type === 'fragment') return processChildren(children);

  const kids = processChildren(children);

  // <document title="..."> creates a mdast Root node with optional title as H1
  if (type === 'document') {
    return {
      type: 'root',
      children: props?.title
        ? [{ type: 'heading', depth: 1, children: [{ type: 'text', value: props.title }] }, ...kids]
        : kids
    };
  }

  // <h1> through <h6> become mdast heading nodes with depth 1-6
  if (typeof type === 'string' && type.match(/^h[1-6]$/)) {
    return { type: 'heading', depth: parseInt(type[1]), children: kids };
  }

  // Map JSX elements to their mdast equivalents
  if (type === 'p') return { type: 'paragraph', children: kids };
  if (type === 'ul') return { type: 'list', ordered: false, children: kids };
  if (type === 'ol') return { type: 'list', ordered: true, children: kids };
  if (type === 'li') return { type: 'listItem', children: kids };
  if (type === 'strong') return { type: 'strong', children: kids };
  if (type === 'em') return { type: 'emphasis', children: kids };
  if (type === 'hr') return { type: 'thematicBreak' };

  // Links: <a href="url">text</a>
  if (type === 'a') {
    return { type: 'link', url: props?.href || '', children: kids };
  }

  // Inline code: <code>text</code>
  if (type === 'code') {
    return { type: 'inlineCode', value: extractText(kids) };
  }

  // Blockquotes: <blockquote>content</blockquote>
  if (type === 'blockquote') {
    return { type: 'blockquote', children: kids };
  }

  // GFM Table support
  if (type === 'table') {
    return { type: 'table', children: kids };
  }

  if (type === 'thead') {
    // For simple tables without thead, we'll handle this in tbody
    return kids;
  }

  if (type === 'tbody') {
    return kids;
  }

  if (type === 'tr') {
    return { type: 'tableRow', children: kids };
  }

  if (type === 'td' || type === 'th') {
    return { type: 'tableCell', children: kids };
  }

  // Unknown elements just return their children
  return kids;
}

// Serialize mdast AST to markdown string using mdast-util-to-markdown
// This library handles all the complexity of proper markdown formatting and escaping
export function renderToMarkdown(element: any): string {
  // Root nodes can be serialized directly
  if (element?.type === 'root') {
    return toMarkdown(element as Root, {
      extensions: [gfmTableToMarkdown()]
    });
  }

  // Other mdast nodes need to be wrapped in a Root first
  if (element?.type) {
    return toMarkdown({ type: 'root', children: [element] } as Root, {
      extensions: [gfmTableToMarkdown()]
    });
  }

  // Arrays of nodes also get wrapped in a Root
  if (Array.isArray(element)) {
    return toMarkdown({ type: 'root', children: element.filter(e => e?.type) } as Root, {
      extensions: [gfmTableToMarkdown()]
    });
  }

  // Fallback for primitives
  return String(element || '');
}

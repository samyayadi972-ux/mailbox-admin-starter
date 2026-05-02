import DOMPurify from "isomorphic-dompurify";

const SANITIZE_OPTS = {
  ALLOWED_TAGS: [
    "a", "abbr", "address", "area", "b", "bdi", "bdo", "blockquote", "br",
    "caption", "cite", "code", "col", "colgroup", "dd", "del", "details",
    "dfn", "div", "dl", "dt", "em", "figcaption", "figure", "footer", "h1",
    "h2", "h3", "h4", "h5", "h6", "header", "hr", "i", "img", "ins", "kbd",
    "li", "main", "mark", "nav", "ol", "p", "pre", "q", "s", "samp",
    "section", "small", "span", "strong", "sub", "summary", "sup", "table",
    "tbody", "td", "tfoot", "th", "thead", "time", "tr", "u", "ul", "var",
    "wbr",
  ],
  ALLOWED_ATTR: [
    "href", "title", "alt", "src", "srcset", "loading", "width", "height",
    "id", "name", "class", "style", "rel", "target", "colspan", "rowspan",
    "type", "start", "value", "datetime", "cite",
  ],
  ALLOWED_URI_REGEXP: /^(https?:|mailto:|tel:|cid:|data:image\/(?:png|jpe?g|gif|webp|svg\+xml);base64,)/i,
  FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "button", "link", "meta"],
  FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover"],
};

export function sanitizeMailHtml(html: string): string {
  return DOMPurify.sanitize(html, SANITIZE_OPTS);
}

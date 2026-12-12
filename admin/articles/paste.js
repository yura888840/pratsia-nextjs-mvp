import DOMPurify from "dompurify";

// Word uses styled paragraphs with a separate marker span for many lists.
export function pasteWord(event) {
  event.preventDefault();
  const html = event.clipboardData.getData("text/html");
  if (!html) {
    document.execCommand(
      "insertText",
      false,
      event.clipboardData.getData("text/plain"),
    );
    return;
  }
  const fragment = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS:
      "p div br h1 h2 h3 h4 h5 h6 blockquote strong b em i u s strike sub sup span ul ol li a table thead tbody tfoot tr td th hr pre code".split(
        " ",
      ),
    ALLOWED_ATTR: [
      "class",
      "style",
      "href",
      "title",
      "colspan",
      "rowspan",
      "start",
    ],
  });
  const container = document.createElement("div");
  container.append(fragment);
  for (const p of container.querySelectorAll("p")) {
    if (
      !/MsoListParagraph/i.test(p.className) &&
      !/mso-list:/i.test(p.getAttribute("style"))
    )
      continue;
    const marker = p.querySelector('span[style*="mso-list:Ignore" i]');
    if (!marker) continue;
    const type = /^(\d+|[a-z])[.)]/i.test(marker.textContent.trim())
      ? "OL"
      : "UL";
    marker.remove();
    let list = p.previousElementSibling;
    if (list?.tagName !== type) {
      list = document.createElement(type);
      p.before(list);
    }
    const item = document.createElement("li");
    item.append(...p.childNodes);
    list.append(item);
    p.remove();
  }
  for (const node of container.querySelectorAll("*")) {
    node.removeAttribute("class");
    const style = node.style;
    const keep = [
      "fontWeight",
      "fontStyle",
      "textDecoration",
      "textAlign",
      "color",
    ].map((key) => [key, style[key]]);
    node.removeAttribute("style");
    for (const [key, value] of keep) if (value) node.style[key] = value;
  }
  document.execCommand("insertHTML", false, container.innerHTML);
}

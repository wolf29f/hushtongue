// The styles that decide where the text of a field wraps
const layoutStyles = [
  "boxSizing",
  "width",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "letterSpacing",
  "lineHeight",
  "tabSize",
  "textIndent",
  "textTransform",
  "wordSpacing",
] as const;

/** CaretPosition is where a character is drawn in a field, in pixels from its top left corner. */
export type CaretPosition = { top: number; left: number; height: number };

/**
 * caretPosition returns where the character at index of the field is drawn. It lays the text out
 * again in a hidden copy of the field, the only way to measure it.
 */
export function caretPosition(field: HTMLTextAreaElement, index: number): CaretPosition {
  const style = getComputedStyle(field);
  const copy = document.createElement("div");
  for (const property of layoutStyles) {
    copy.style[property] = style[property];
  }
  copy.style.position = "absolute";
  copy.style.visibility = "hidden";
  copy.style.whiteSpace = "pre-wrap";
  copy.style.overflowWrap = "break-word";
  copy.textContent = field.value.slice(0, index);
  // The rest of the text wraps the word under the caret as in the field
  const marker = document.createElement("span");
  marker.textContent = field.value.slice(index) || ".";
  copy.append(marker);
  document.body.append(copy);
  const position = {
    top: marker.offsetTop + parseFloat(style.borderTopWidth) - field.scrollTop,
    left: marker.offsetLeft + parseFloat(style.borderLeftWidth) - field.scrollLeft,
    height: parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2,
  };
  copy.remove();
  return position;
}

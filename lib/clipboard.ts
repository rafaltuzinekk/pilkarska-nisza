/**
 * Kopiowanie tekstu do schowka. Nigdy nie rzuca — zwraca, czy się udało.
 *
 * `navigator.clipboard` działa tylko w bezpiecznym kontekście (https, localhost), więc np. przy
 * podglądzie na telefonie przez http://192.168… używamy starszego `execCommand("copy")`.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithTextarea(text);
  }
}

function copyWithTextarea(text: string): boolean {
  const previousFocus = document.activeElement;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.readOnly = true; // bez wysuwania klawiatury na telefonie
  textarea.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(textarea);
  try {
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    textarea.remove();
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
  }
}

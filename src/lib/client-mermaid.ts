export async function renderMermaidDiagrams(
  container: HTMLElement,
  signal?: AbortSignal
): Promise<void> {
  const diagrams: Array<{ el: HTMLElement; source: string }> = [];

  for (const el of container.querySelectorAll('.mermaid-diagram[data-mermaid-source]')) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.querySelector('svg.pele')) continue;
    const source = el.getAttribute('data-mermaid-source')?.trim();
    if (!source) continue;
    diagrams.push({ el, source });
  }

  if (diagrams.length === 0) return;

  const { render } = await import('pele');
  if (signal?.aborted) return;

  const template = document.createElement('template');
  let diagramIndex = 0;

  for (const { el, source } of diagrams) {
    if (!el.isConnected) continue;
    try {
      const { svg } = render(source, { idPrefix: `pele-d${++diagramIndex}-` });
      template.innerHTML = svg;
      const svgEl = template.content.firstElementChild;
      if (!svgEl) continue;

      el.querySelector('.mermaid-fallback')?.remove();
      el.insertBefore(svgEl, el.firstChild);
    } catch {
      // Keep fallback code block visible when Mermaid syntax is invalid
    }
  }
}

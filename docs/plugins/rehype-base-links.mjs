// The site is served from a subpath (GitHub Pages: /input-actions/), but the
// docs link to each other root-relative (`/concepts/data-flow/`). Astro only
// prefixes `base` onto links it generates, so this adds it to the rest:
// markdown links and the `href` prop of components such as LinkCard.
// Writing links root-relative keeps working if the site moves to a domain root.
export default function rehypeBaseLinks({ base }) {
  const prefix = base.replace(/\/$/, '');
  const fix = (href) =>
    typeof href === 'string' &&
    href.startsWith('/') &&
    !href.startsWith('//') &&
    href !== prefix &&
    !href.startsWith(`${prefix}/`)
      ? prefix + href
      : href;

  const visit = (node) => {
    if (node.type === 'element' && node.tagName === 'a') {
      node.properties.href = fix(node.properties.href);
    }
    if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
      for (const attr of node.attributes ?? []) {
        if (attr.type === 'mdxJsxAttribute' && attr.name === 'href') {
          attr.value = fix(attr.value);
        }
      }
    }
    node.children?.forEach(visit);
  };

  return prefix ? (tree) => visit(tree) : () => {};
}

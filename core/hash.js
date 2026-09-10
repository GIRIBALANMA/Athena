const crypto = require('crypto');

/**
 * Builds a structural signature of the DOM: tag + role + id + class path,
 * ignoring text content and dynamic attributes (so unrelated text changes
 * don't invalidate the cache, but layout/structure changes do).
 */
function structuralSignature(node, depth = 0, out = []) {
  if (!node || node.nodeType !== 1) return out; // element nodes only
  const tag = node.tagName ? node.tagName.toLowerCase() : '';
  const role = node.getAttribute && node.getAttribute('role') || '';
  const id = node.id || '';
  const cls = node.className && typeof node.className === 'string' ? node.className : '';
  out.push(`${depth}:${tag}#${id}.${cls}[${role}]`);
  const children = node.children || [];
  for (let i = 0; i < children.length; i++) {
    structuralSignature(children[i], depth + 1, out);
  }
  return out;
}

function domHash(rootElement) {
  const sig = structuralSignature(rootElement).join('|');
  return 'sha256:' + crypto.createHash('sha256').update(sig).digest('hex').slice(0, 16);
}

module.exports = { domHash, structuralSignature };

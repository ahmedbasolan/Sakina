/**
 * Test helper: every library element in the tree a widget component returns,
 * depth first. Our own function components are called until a library
 * primitive (which carries `__name__`) is reached, as the library does.
 * Lives outside `__tests__` so jest does not take it for a test file.
 */
import React from 'react';

export type El = React.ReactElement<Record<string, unknown>>;

export function walk(node: unknown, out: El[] = []): El[] {
  if (Array.isArray(node)) {
    node.forEach((n) => walk(n, out));
  } else if (React.isValidElement(node)) {
    const el = node as El;
    const type = el.type as unknown;
    if (type === React.Fragment) {
      walk(el.props.children, out);
    } else if (typeof type === 'function' && !(type as { __name__?: string }).__name__) {
      walk((type as (p: unknown) => unknown)(el.props), out);
    } else {
      out.push(el);
      walk(el.props.children, out);
    }
  }
  return out;
}

/** The library's own name for a primitive (FlexWidget is `LinearLayoutWidget` inside it). */
export const typeName = (el: El): string | undefined =>
  (el.type as { __name__?: string; name?: string }).__name__ ?? (el.type as { name?: string }).name;

/** An element's direct children as library primitives, our own components called. */
export function children(el: El): El[] {
  const kids = (el.props.children === undefined ? [] : [el.props.children]).flat(Infinity) as unknown[];
  return kids.filter(React.isValidElement).map((k) => walk(k)[0]);
}

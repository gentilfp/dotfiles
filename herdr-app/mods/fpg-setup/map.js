// The layout as a small map: the same rows and columns as the window, with the mod in each block.

import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";

/** The mods a block shows: its own, or the pane header's for the block with the terminals. */
export function modsIn(node) {
  const content = node.content ?? {};
  return [content.mod, content.pane?.header?.content?.mod].filter(Boolean);
}

/** Every block with content, with whether it or something around it is hidden. */
export function blocks(node, hidden = false) {
  if (!node) return [];
  const off = hidden || Boolean(node.hidden);
  return [
    ...(node.content ? [{ id: node.id, mods: modsIn(node), hidden: off }] : []),
    ...(node.children ?? []).flatMap((c) => blocks(c, off)),
  ];
}

const isSpacer = (node) => !node.content && !(node.children ?? []).some((c) => !isSpacer(c));

// Fixed sizes are drawn smaller than in the window, but never too small to read.
function sized(el, node, inRow) {
  const px = node.size?.px;
  if (px === undefined) return el.flex_grow(node.size?.weight ?? 1).flex_shrink(1).flex_basis(0);
  return inRow ? el.flex_none().w(Math.max(112, Math.min(230, px * 0.7))) : el.flex_none().h(Math.max(46, px * 0.5));
}

function block(node, t, off, pick, installed) {
  const mods = modsIn(node);
  const missing = mods.length > 0 && installed && !installed.has(mods[0]);
  const terminals = Boolean(node.content.tab);
  return v_flex().id(`map-${node.id}`).size_full().min_w(0).min_h(0).overflow_hidden().px(9).py(5).gap(1)
    .rounded(6).border_1().border_color(t.border).bg(off ? t.popover : t.raised)
    .when(off, (el) => el.border_dashed().opacity(0.65))
    .when(mods.length > 0 && !missing, (el) => el.cursor_pointer().hover((s) => s.border_color(t.accent)).on_click((_e, cx) => pick(mods[0], cx)))
    .child(div().w_full().truncate().text_size(12).font_medium().text_color(t.foreground).child(node.id + (off ? " (hidden)" : "")))
    .child(div().w_full().truncate().text_size(11).text_color(t.accent).child(terminals ? "terminals and chats" : (mods[0] ?? "terminal") + (missing ? " (not installed)" : "")))
    .when(terminals && mods.length > 0, (el) => el.child(div().w_full().truncate().text_size(11).text_color(t.dim).child(`pane header: ${mods[0]}`)));
}

/** `installed`: the names of the mods here, or null while they load. */
export function map(node, t, pick, installed, hidden = false) {
  const off = hidden || Boolean(node.hidden);
  if (node.content) return block(node, t, off, pick, installed);
  const inRow = node.type === "row";
  return (inRow ? h_flex().items_stretch() : v_flex()).size_full().min_w(0).min_h(0).gap(6)
    .children((node.children ?? []).filter((c) => !isSpacer(c)).map((c) =>
      sized(div().min_w(0).min_h(0), c, inRow).child(map(c, t, pick, installed, off))));
}

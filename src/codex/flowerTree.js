/**
 * 花系杂交树布局（参考 MaaPetit 的 FlowerBreedingChart）
 * - 父本在左、子代在右；同一次杂交的两个亲本放在结果左侧同一列
 * - 同一朵花只展开一次，重复出现时用虚线 stub 表示
 * - 返回的节点带 col/row，渲染层再换算成像素坐标
 */

export function buildFlowerTree(recipes = []) {
  const list = (recipes || []).filter((r) => r && r.parent1 && r.parent2 && r.result)
  if (!list.length) return { nodes: [], edges: [] }

  const byResult = new Map()
  for (const r of list) {
    if (!byResult.has(r.result)) byResult.set(r.result, r)
  }

  const genMemo = new Map()
  const gen = (name) => {
    if (genMemo.has(name)) return genMemo.get(name)
    const recipe = byResult.get(name)
    if (!recipe) {
      genMemo.set(name, 0)
      return 0
    }
    genMemo.set(name, 0) // 防环占位
    const g = Math.max(gen(recipe.parent1), gen(recipe.parent2)) + 1
    genMemo.set(name, g)
    return g
  }

  const parentColors = new Set()
  const allColors = new Set()
  for (const r of list) {
    parentColors.add(r.parent1)
    parentColors.add(r.parent2)
    allColors.add(r.parent1)
    allColors.add(r.parent2)
    allColors.add(r.result)
  }

  const nodes = []
  let seq = 0
  const addNode = (color, col, kind) => {
    const node = { key: `${col}::${color}::${(seq += 1)}`, color, col, row: 0, kind }
    nodes.push(node)
    return node
  }
  const expanded = new Map()

  function buildParent(color, childCol) {
    const recipe = byResult.get(color)
    if (!recipe) return addNode(color, Math.max(0, childCol - 1), "base")
    if (expanded.has(color)) {
      const stub = addNode(color, gen(color), "stub")
      stub.recipe = recipe
      return stub
    }
    return buildSourced(color)
  }

  function buildSourced(color) {
    const recipe = byResult.get(color)
    if (!recipe) return addNode(color, gen(color), "base")
    if (expanded.has(color)) {
      const stub = addNode(color, gen(color), "stub")
      stub.recipe = recipe
      return stub
    }
    const node = addNode(color, gen(color), "expanded")
    expanded.set(color, node)
    const a = buildParent(recipe.parent1, node.col)
    const b = buildParent(recipe.parent2, node.col)
    node.parents = [a, b]
    node.recipe = recipe
    return node
  }

  const roots = [...allColors]
    .filter((c) => !parentColors.has(c))
    .sort((a, b) => gen(b) - gen(a) || String(a).localeCompare(String(b), "zh-CN"))
  const rootColors = roots.length ? roots : list.map((r) => r.result)
  const rootNodes = [...new Set(rootColors)].map((c) => buildSourced(c))
  for (const r of list) {
    if (!expanded.has(r.result)) buildSourced(r.result)
  }

  // 普通（基础）亲本若与更高代的花杂交，把这一次出现挪到那个杂交亲本所在列。
  for (const n of nodes) {
    if (n.kind !== "base") n.col = gen(n.color)
  }
  for (const n of nodes) {
    if (!n.parents) continue
    const [a, b] = n.parents
    const aBase = a.kind === "base"
    const bBase = b.kind === "base"
    const leftCol = Math.max(0, n.col - 1)
    if (aBase && bBase) {
      a.col = leftCol
      b.col = leftCol
    } else if (aBase) {
      a.col = b.col
    } else if (bBase) {
      b.col = a.col
    }
  }

  let cursor = 0
  const nextLeaf = () => {
    const row = cursor
    cursor += 1
    return row
  }
  const layoutBelow = (node) => {
    if (node.laid) return
    if (!node.parents) {
      node.row = nextLeaf()
      node.laid = true
      return
    }
    const [a, b] = node.parents
    layoutBelow(a)
    if (b.kind === "stub" && b.color === a.color) {
      b.row = a.row + 1
      b.laid = true
      cursor = Math.max(cursor, b.row + 1)
    } else {
      layoutBelow(b)
    }
    node.row = (a.row + b.row) / 2
    node.laid = true
  }
  for (const root of rootNodes) {
    layoutBelow(root)
    cursor += 0.2
  }
  for (const n of nodes) {
    if (!n.laid) layoutBelow(n)
  }

  const edges = []
  for (const n of nodes) {
    if (!n.parents || !n.recipe) continue
    edges.push({ from: n.parents[0], to: n, recipe: n.recipe }, { from: n.parents[1], to: n, recipe: n.recipe })
  }

  if (nodes.length) {
    const minRow = Math.min(...nodes.map((n) => n.row))
    for (const n of nodes) n.row -= minRow
    const usedCols = [...new Set(nodes.map((n) => n.col))].sort((a, b) => a - b)
    const remap = new Map(usedCols.map((c, i) => [c, i]))
    for (const n of nodes) n.col = remap.get(n.col) ?? 0
  }

  return { nodes, edges }
}

/** 该花系中所有参与杂交的花名 */
export function treeFlowerNames(tree) {
  return [...new Set((tree?.nodes || []).map((n) => n.color))]
}

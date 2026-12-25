/*
 * @Author: 渔火Arcadia  https://github.com/yhArcadia
 * @Date: 2026-12-25 21:18:27
 * @LastEditors: 渔火Arcadia
 * @LastEditTime: 2026-12-25 22:22:39
 * @FilePath: /planet-plugin/src/render/footer.js
 * @Description: 
 * 
 * Copyright (c) 2026 by 渔火Arcadia 1761869682@qq.com, All Rights Reserved. 
 */
import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"

let cachedFooter = null

function readPkg(filePath, fallback) {
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"))
    return {
      name: raw?.name || fallback.name,
      version: raw?.version || fallback.version
    }
  } catch {
    return fallback
  }
}

/**
 * 统一出图底部署名
 */
export function pluginFooter() {
  if (cachedFooter) return cachedFooter
  const hostPkg = readPkg(path.resolve(pluginRoot, "..", "..", "package.json"), {
    name: "Yunzai",
    version: ""
  })
  const pluginPkg = readPkg(path.join(pluginRoot, "package.json"), {
    name: "planet-plugin",
    version: ""
  })
  const hostPart = hostPkg.version ? `${hostPkg.name} v${hostPkg.version}` : hostPkg.name
  const pluginPart = pluginPkg.version ? `${pluginPkg.name} v${pluginPkg.version}` : pluginPkg.name
  cachedFooter = `Created By ${hostPart} & ${pluginPart}`
  return cachedFooter
}

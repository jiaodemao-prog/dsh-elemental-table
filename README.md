# 元素周期表 · DSH 插件

把 DSH 的模型目录映射成一张元素周期表，并接管对话输入框右下角的模型胶囊：点开就是周期表，点元素看杂化、点杂化直接切换模型与推理等级。

![对话里的元素周期表](assets/screenshot.png)

## 功能

- **对话内的元素周期表**：侧栏入口里有一个开关（默认开启）。开启后，**任意对话**输入框右下角的模型胶囊点开就是 118 元素周期表；关闭则恢复 DSH 原生的模型菜单。
- **左侧栏入口页**：开关、当前选择、会话真实在用的模型、16 个模型的能力顺序清单，以及「打开元素周期表」「应用到当前会话」两个动作。
- **元素 ↔ 模型 ↔ 推理等级**：能力最弱的模型从氢开始落位，按能力递增与原子序数顺延；杂化越复杂对应的推理等级越高（sp → sp³ → sp³d → sp³d²）。元素装不下某模型的档位数时自动跳到下一个元素。
- **化合物真实外观**：点元素可看它的化合物卡片，点一下整页染成该物质的真实颜色（如硫黄=黄），无色物正确回到默认白。
- **键盘**：`Esc` 收起周期表，方向键移动，`Enter` 选择。

## 安装

从 [Releases](https://github.com/jiaodemao-prog/dsh-elemental-table/releases) 下载最新的 `.tgz`，然后任选一种：

**方式一：插件面板（推荐）**
DSH 左侧栏 → 插件 → 添加插件 → 选择下载好的 `dsh-elemental-table-x.y.z.tgz`。

**方式二：命令行**
```powershell
dsh plugin add .\dsh-elemental-table-x.y.z.tgz
```

**方式三：直接给仓库地址**
```powershell
dsh plugin add https://github.com/jiaodemao-prog/dsh-elemental-table
```

安装后**重启 DSH**，左侧栏会出现「元素周期表」。

## 使用

1. 左侧栏点「元素周期表」，确认顶部开关是开的。
2. 回到任意对话，点输入框右下角的模型胶囊 → 弹出周期表。
3. 点元素看杂化，点某个杂化即切换模型与推理等级（等同 `/model`，下一次请求生效）。
4. 想把选择写回会话而不在对话里操作：在侧栏页面选好后按「应用到当前会话」。

## 环境要求

- DSH `>=0.2.2-rc.5 <0.3.0`（`engines.dsh` 会被安装器强制校验）
- 依赖 DSH 内置的 `modelDirectories` 服务（model-selection 提供）。服务不可用时页面自动退回「独立目录」模式，只能浏览、不会写回。

## 从源码构建

```powershell
node tools/build.mjs   # 由 src/page.template.js + src/core.js + src/*.json 生成 client.js
node tools/smoke.cjs   # 离线冒烟：侧栏入口 / 主面板 / 对话胶囊三个注册点
```

`src/core.js` 是周期表引擎模板，含 `__ELEMENTS__` / `__COMPOUNDS__` / `__CATALOG__` 三个构建占位符，必须由构建脚本填充；`client.js` 里的模块 id 自动取自 `package.json.name`。

## 限制

- **元素与模型的对应关系是固定的**（构建时内联的 16 个模型与目录顺序），不随宿主目录变化。写回时使用该模型真实的 `providerId / modelId / reasoningLevel`；宿主目录里没有完全同名的模型时会失败并显示原因，不会静默换成别的模型。
- 模型清单目前是 v9 目录的 16 个模型；增减模型需要修改 `src/catalog.json` 后重新构建。
- 周期表面板以悬浮层形式覆盖在主区域之上，不是内嵌在页面流里。
- 化合物配色与数据整理自公开化学资料（CRC Handbook / PubChem 等），仅作可视化参考。

## License

[MIT](LICENSE)

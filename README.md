# 一眼识骗 · 帮爸妈看一眼

> Hack4Good 方案二 —— 把可疑短信/微信文字粘进去，一键出**红黄绿结论 + 逐句标红话术 + 大白话解释**，可生成「给子女看看」卡片转发。
> 面向 60+ 老人：看不清、不敢问；子女不在身边，远程帮爸妈把关。
> **全程本地检测，消息内容零上传，断网也能用。**

**在线演示（评委点开即用）**：<https://yiyanshipian-kqnwk5p977n.qoder.zone>

## 快速开始

- 直接双击 `index.html` 即可使用（纯静态、零依赖、零网络请求）。
- 或起本地服务：`python -m http.server 8000` 后访问 `http://localhost:8000`。
- 修改 B 部分内容后必须重新构建：`node part-a/tools/build-data.mjs`（校验 + 生成 `js/data.js`）。

## 仓库结构

```
├── index.html              页面骨架（A 维护）
├── js/data.js              ⚙ 构建产物：由 part-b/*.json 生成，勿手改
├── part-a/                 【A · 工程主力】
│   ├── engine.js           detect / highlight 全部逻辑 + 红黄绿分级
│   ├── app.js              结果页交互、朗读、拨号、Canvas 分享卡、历史
│   ├── schema/rules.schema.json   规则库 schema（A 提供，B 按此写内容）
│   ├── tools/build-data.mjs       内容校验 + 构建工具
│   ├── tools/build-dist.mjs       打包 dist/ 用于 Qoder Sites 上线
│   └── tests/regression.mjs       28 条边界回归用例（A 维护）
├── part-b/                 【B · 产品与内容】
│   ├── rules.json          100 条规则（六大类，含区块链资金盘/虚拟币特色类），每条配大白话 explain
│   ├── scenes.json         5 张骗局情景卡
│   ├── samples.json        3 条示例短信（稳定命中 红/黄/绿）
│   └── theme.css           适老化主题：字号/对比度/按钮尺寸/配色/滚动条
└── docs/
    ├── forum-post.md       论坛帖草稿（B）
    └── screenshots/        演示截图（B）
```

## 分工表（与方案文档一致）

| 模块 | A（工程主力 · 我） | B（产品与内容 · 队友） |
| --- | --- | --- |
| 引擎 | `part-a/engine.js`：detect / highlight 全部逻辑 + 边界用例测试 | — |
| 规则库 | 提供 `part-a/schema/rules.schema.json`；构建校验；与 B 共同评审 | `part-b/rules.json` 100 条（六大类，含资金盘/虚拟币特色类），每条配大白话 `e` |
| 内容 | — | `part-b/scenes.json` 5 张情景卡、`part-b/samples.json` 3 条示例短信 |
| UI | `part-a/app.js`：结果页交互逻辑、Canvas 分享卡绘制 | `part-b/theme.css`：适老化主题（字号/对比度/按钮尺寸）、朗读按钮与拨号入口的外观 |
| 部署 | Qoder Sites 上线、真机回归 | 论坛帖 `docs/forum-post.md`（含"为什么是我们做"+5 步用法+Qoder 过程）、演示截图 |
| 共同 | 用"老人视角"互测：字号够不够大、流程会不会卡；交叉验收 | 同左 |

### 协作流程

1. **B 改内容**：编辑 `part-b/*.json`（规则字段含义见 schema；`w` 1/2/3 为弱/中/强信号，`k` 关键词与 `pattern` 正则二选一或并存）。
2. **构建校验**：`node part-a/tools/build-data.mjs` —— 不通过会指出具体哪条规则有问题。
3. **本地验收**：`node part-a/tests/regression.mjs`（28 条回归用例）+ 双击 `index.html` 点三条示例确认红/黄/绿稳定。
4. **提交**：A、B 各自提交自己目录；`js/data.js` 随内容变更一起提交（保证仓库开箱即用）。
5. **改主题**：B 只改 `part-b/theme.css`（顶部 `:root` 变量集中管理字号、按钮高度、配色），不碰 A 的 JS。

## 验收标准（方案文档）

- [x] 评委点示例短信 → 10 秒内看到红黄绿结论和标红解释，全程无需说明（实测 ≈0.7 秒）
- [x] 3 条示例分别稳定命中红/黄/绿，演示路径可复现
- [x] 正文 ≥20px（实测 22px，特大字 26px）、按钮 ≥48px（实测最小 52px）、朗读可用
- [x] 断网状态下检测功能完全正常（本地引擎自证，零网络请求）
- [x] 加分项：规则 100 条、检测历史记录（localStorage）

## 隐私与安全

- 检测、朗读、分享卡生成全部在设备本地完成；不发起任何网络请求。
- 子女号码、检测历史仅存本机 localStorage，可随时清空。
- 结果仅供参考；遇到诈骗请拨打 **96110 / 110**。
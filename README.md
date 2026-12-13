# Silk Scroll

> 流式回复的平滑跟随插件 —— 让 DeepSeek Harness 的回答在生成时**滑**进视野，而不是每帧硬贴底边。

**Silk Scroll**（前身 `dsh-smooth-scroll`）是一个纯客户端插件：只在浏览器/渲染进程里跑，不改宿主逻辑、不发送任何网络请求、不采集任何数据。

![Native 硬贴 vs Silk Scroll 阻尼跟随](https://raw.githubusercontent.com/philmingdao/dsh-silk-scroll/main/docs/demo.gif)

*左：默认行为，每帧硬贴底边；右：Silk Scroll，落后几像素后以阻尼追上。*

## 它解决什么

默认情况下，聊天区在跟随底部时是逐帧硬贴的：每来一批 token，视口瞬间跳到新的底部。视觉上表现为「文字在跳」，长时间盯着阅读容易疲劳。

Silk Scroll 把「新增高度」换算成一个少量偏移，逐帧用阻尼把它吃掉：

- 内容仍然是实时跟随的，只是最后几像素有一点点惯性；
- 上滚一格或按下指针，立即接管并把当前画面交接给原生滚动条；
- 系统开启「减少动态效果」（`prefers-reduced-motion: reduce`）时完全走原生行为。

## 安装

```sh
dsh plugin --profile web add dsh-silk-scroll
```

桌面版把 profile 换成 `desktop`：

```sh
dsh plugin --profile desktop add dsh-silk-scroll
```

本地目录方式（开发调试）：

```sh
dsh plugin --profile desktop add ./dsh-silk-scroll
```

刷新页面即可生效，多数情况无需重启。

## 兼容性

- 适配 DSH Desktop **2.0.4** / `dsh` **0.1.2-alpha.1** 所带的聊天组件；
- 依赖聊天区的两个挂载属性：`[data-conversation-scroll]` 与 `[data-chat-flow]`；
- 升级宿主后如果元素改名，插件会静默不动（内部有连通性检查，不会报错也不会误伤滚动）。

## 设计取舍

| 场景 | 行为 |
| --- | --- |
| 正在跟随底部、内容增长 | 阻尼滑入 |
| 用户上滚 / 滚轮 / 按键 | 立刻接管，位移交还给原生 `scrollTop` |
| 指针按下（选中文字） | 暂停跟随 |
| 用户离开底部后 | 不抢回控制权 |
| `prefers-reduced-motion` | 完全原生 |
| 切换会话 | 重置状态 |

## 隐私

零网络请求、零遥测、零存储。插件只读 DOM 尺寸与滚动位置。

## 许可

MIT

---

# Silk Scroll (English)

Silky-smooth streaming replies for DeepSeek Harness. While the assistant streams and the transcript is following the bottom, Silk Scroll converts the newly added height into a small offset and decays it frame by frame, so the last line *eases* into place instead of snapping.

Scrolling up, wheeling, or pressing the pointer hands control back to the native scrollport immediately; leaving the bottom is never overridden. `prefers-reduced-motion: reduce` falls back to native scrolling entirely.

```sh
dsh plugin --profile web add dsh-silk-scroll
```

Zero network requests, zero telemetry, zero storage — it only reads DOM sizes and scroll offsets.

MIT licensed.

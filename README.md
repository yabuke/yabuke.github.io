# Jiabao Wang — Personal Homepage

个人学术主页，纯 HTML / CSS / JavaScript，无需编译、无任何第三方依赖（字体用系统字体，图标内联），
推送即可上线。

## 目录结构

```
.
├── index.html          # 全部内容都在这里
├── favicon.svg
├── .nojekyll           # 让 GitHub Pages 按原样发布文件
└── assets/
    ├── css/style.css   # 屏幕显示：颜色、字体等在文件顶部的 :root 里
    ├── css/print.css   # 打印 / 导出 PDF 时的版式（A4，共 3 页）
    ├── js/main.js      # 深色模式、目录高亮、背景动画
    └── img/avatar.jpg  # 头像
```

## 发布到 GitHub Pages

用户名是 `yabuke`，所以仓库要叫 `yabuke.github.io`，发布后地址是 <https://yabuke.github.io>。

1. 在 GitHub 上新建一个 **Public** 仓库，名为 `yabuke.github.io`（不要勾选初始化 README）。
2. 在本目录执行：

   ```bash
   git init
   git add .
   git commit -m "Personal homepage"
   git branch -M main
   git remote add origin https://github.com/yabuke/yabuke.github.io.git
   git push -u origin main
   ```

3. 打开仓库的 Settings → Pages，确认 Source 为 *Deploy from a branch*、分支为 `main` / `(root)`。
4. 等一两分钟后访问 <https://yabuke.github.io>。之后每次 `git push` 会自动更新。

> 换了域名或想用 `username.github.io/仓库名` 这种形式：`index.html` 里 `og:url`、`og:image`
> 和 JSON-LD 里的绝对地址要同步修改（其余引用都是相对路径，不用动）。

## 本地预览

直接双击 `index.html` 即可。

## 导出 PDF

页面自带打印样式（`assets/css/print.css`）：固定 A4 和浅色主题，去掉按钮、背景动画等只对屏幕有意义的元素，
并把论文 DOI 以纯文本印出来。当前内容正好排成 3 页。

- **手动**：用 Chrome 打开 `index.html`，按 `Ctrl+P`，目标选“另存为 PDF”，纸张 A4、边距“默认”。
- **命令行**（把路径换成你的 Chrome 和本仓库的位置）：

  ```powershell
  & "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --no-pdf-header-footer `
    "--print-to-pdf=Jiabao-Wang.pdf" "file:///C:/path/to/index.html"
  ```

改了内容或样式之后重新导出一次即可；`Jiabao-Wang.pdf` 只是某一时点的快照，不会自动更新。

## 日常修改

| 想改什么        | 改哪里                                                                  |
| --------------- | ----------------------------------------------------------------------- |
| 简介、论文、经历 | `index.html` 里对应的 `<section>`（带 `<!-- 01 About -->` 这类注释） |
| 头像            | 替换 `assets/img/avatar.jpg`（建议 3:4 竖版，宽 640px 左右）            |
| 配色 / 字体     | `assets/css/style.css` 顶部的 `:root`（深色模式在 `[data-theme="dark"]`） |
| 加 Google Scholar / LinkedIn | 复制 `hero__links` 里的一个 `<li>`，换图标和链接即可       |

## 隐私提醒

`index.html` 里的 CV 按钮默认是注释掉的。要挂 CV 的话，请放一份去掉了手机号、生日、
住址的公开版到 `assets/Jiabao-Wang-CV.pdf`，再取消那一行的注释。

## 致谢

页面图标来自 [Lucide](https://lucide.dev)（ISC License），版权归其作者所有。

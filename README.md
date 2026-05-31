<div align="center">

# 🎨 Font Awesome 多图层 SVG 图标生成器

**在浏览器里自由叠加图标、调色、变形，一键导出 SVG 与网站 Favicon**

[![在线体验](https://img.shields.io/badge/在线体验-icon--generator.c01dkit.com-4361ee?style=for-the-badge)](https://icon-generator.c01dkit.com)
[![Font Awesome](https://img.shields.io/badge/Font%20Awesome-7.0.1-538DD7?style=for-the-badge&logo=fontawesome&logoColor=white)](https://fontawesome.com/)
[![纯静态](https://img.shields.io/badge/纯静态-无需后端-22c55e?style=for-the-badge)](#)

<br>

<img src="hero.png" alt="Font Awesome 多图层 SVG 图标生成器预览" width="860">

</div>

---

## ✨ 这是什么

一个**纯前端、零依赖、可离线使用**的图标生成工具。它把 [Font Awesome](https://fontawesome.com/) 数千枚矢量图标搬进浏览器，让你像在设计软件里一样**用多个图层叠加、变形、调色**，最终合成一张干净的 SVG —— 适合制作网站 Logo、应用图标、Favicon、社交头像等。

> 👉 **在线使用：[https://icon-generator.c01dkit.com](https://icon-generator.c01dkit.com)**

整个应用就是几个静态文件，**直接双击 `index.html` 即可打开**，也可部署到任意静态托管（GitHub Pages / Vercel / Nginx…）。

---

## 🚀 核心功能

### 🧩 多图层自由叠加
- 自由添加任意数量的 Font Awesome 图标，**每个图层独立编辑**：颜色、大小、水平/垂直位置。
- 图层面板支持**选中、显示/隐藏、上移/下移调整叠放顺序、删除**。
- 列表顶部即画面最上层，所见即所得地组合出复合图标。

### 🔄 旋转与翻转
- 每个图层可单独设置**任意角度旋转**（0–360° 滑块 + ±90° 快捷按钮）。
- 一键**水平翻转 / 垂直翻转**，并可随时重置变形。
- 变形始终绕图标自身中心进行，缩放/翻转/旋转叠加也不会跑位。

### 🖼️ 画布即图层
- 画布被设计成一个**固定置顶、不可删除的「背景图层」**。
- 选中它即可设置**背景形状**（无背景 / 圆形 / 方形 / 圆角方形）、**背景颜色**与**画布尺寸**。
- 背景配色同样享有下面的中国传统色与配色方案能力。

### 🏮 中国传统色 · 取色与配色
集成 [中国色 zhongguose.com](https://zhongguose.com) 的 **526 种传统色**，让你的图标更有东方韵味：
- **快捷色卡**：按色名 / 拼音 / 十六进制搜索（如「乳白 / 藤黄 / rubai / #ffd111」），点击即应用。
- **🎲 随机取色**：一键随机一枚传统色。
- **配色方案生成器**（参考中国色调色板）：
  - **单色渐变** —— 同色相、明度递进
  - **中间色法** —— 基准色到互补色的过渡
  - **三角配色** —— 色环上相隔 120° 的协调三色
- 也保留标准的**自由取色器**，随心所欲。

### 🔍 海量图标 · 中文分类筛选
- 覆盖 Font Awesome 的**实心 / 空心 / 品牌**全部样式族。
- 按官方 **68 个主题分类**筛选，并已**全部汉化**（无障碍、箭头、商务、编程、医疗健康、交通运输、天气…）。
- 现代化的搜索式下拉 + 关键词即时检索，快速定位想要的图标。

### ↩️ 撤销 / 重做
- 完整的操作历史，支持 **Ctrl + Z 撤销 / Ctrl + Y 重做**，最多 **1000 步**。

### 📤 多种导出方式
- **复制 SVG 源码**，直接粘贴进项目。
- **复制 Favicon 链接**（`data:image/svg+xml` 内联），一行接入网站标签页图标。
- **下载 SVG 文件**。
- **更新页面图标**：实时把当前作品设为本页 Favicon，所见即所得。

---

## 🖥️ 本地运行

无需任何构建工具或依赖：

```bash
# 克隆仓库（含子模块——原始参考项目）
git clone --recursive https://github.com/c01dkit/IconGenerator.git
cd IconGenerator

# 方式一：直接双击 index.html 用浏览器打开即可

# 方式二：起一个本地静态服务器（可选）
python -m http.server 8000
# 然后访问 http://localhost:8000
```

> 💡 图标分类与中国传统色数据均以 JS 文件（`fa-categories.js`、`zhongguose.js`）随仓库打包，**离线即可使用**；仅 Font Awesome 图标本体通过 CDN 加载，联网时自动获取。

---

## 🌐 部署到 GitHub Pages

本项目是纯静态站点，部署非常简单：

1. 将仓库推送到 GitHub（仓库名建议为 `IconGenerator`）。
2. 进入仓库 **Settings → Pages**。
3. **Source** 选择 `Deploy from a branch`，分支选 `main`、目录选 `/ (root)`，保存。
4. 稍候即可通过 `https://<用户名>.github.io/IconGenerator/` 访问。

**绑定自定义子域名（本项目即采用此方式，独占 [icon-generator.c01dkit.com](https://icon-generator.c01dkit.com)）：**

1. 在 DNS 服务商处为子域名（如 `icon-generator.c01dkit.com`）添加一条 **CNAME 记录，指向 `<用户名>.github.io`**。
2. 在仓库根目录放置一个 **`CNAME` 文件**，内容为该子域名（本仓库已包含）。
3. 在仓库 **Settings → Pages → Custom domain** 确认填入该子域名，等待 DNS 校验通过后勾选 **Enforce HTTPS**。

> ℹ️ 子域名（`icon-generator.c01dkit.com`）与「主域名子路径」（`c01dkit.com/IconGenerator`）是两种不同方案：前者让本项目独占一个站点根路径，需要本仓库自带 `CNAME`；后者依附于用户主页站点，则本仓库**不能**有 `CNAME`。本项目采用前者。

---

## 📁 项目结构

```
IconGenerator/
├── index.html          # 页面结构
├── style.css           # 样式
├── script.js           # 全部交互逻辑（多图层 / 变形 / 取色 / 导出 …）
├── fa-categories.js    # Font Awesome 官方分类数据（68 类，已汉化映射）
├── zhongguose.js       # 中国传统色数据（526 色）
├── CNAME               # GitHub Pages 自定义域名（icon-generator.c01dkit.com）
├── hero.png            # 预览图
└── Font-Awesome-Icon-Generator-HTML/   # 原始参考项目（git 子模块）
```

---

## 🙏 致谢

本项目站在前人的肩膀上，特此致谢：

- **[HaujetZhao/Font-Awesome-Icon-Generator-HTML](https://github.com/HaujetZhao/Font-Awesome-Icon-Generator-HTML)** —— 本项目在其基础上扩展而来，感谢原作者提供的图标提取与 SVG 生成思路。
- **[中国色 · zhongguose.com](https://zhongguose.com)** —— 优雅的中国传统色数据来源，为图标注入东方美学。
- **[Font Awesome](https://fontawesome.com/)** —— 提供海量高质量矢量图标。

---

## 📄 许可

本仓库的扩展代码以 MIT 许可发布；图标、配色等第三方资源版权归各自所有者所有，使用时请遵循其原始授权条款。

<div align="center">

<sub>用 ❤️ 与 [Font Awesome](https://fontawesome.com/)、[中国色](https://zhongguose.com) 打造</sub>

</div>

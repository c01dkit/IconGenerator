// Font Awesome 多图层 SVG 图标生成器
// 在 HaujetZhao/Font-Awesome-Icon-Generator-HTML 基础上扩展：
//   1) 多图层：自由叠加多个图标，每个图层单独编辑
//   2) 每个图层支持旋转、水平翻转、垂直翻转
//   3) Ctrl+Z 撤销 / Ctrl+Y 重做（最多 1000 步）
//   4) 按 Font Awesome 官方分类筛选（现代化自定义下拉 + 中文标签）
//   5) 中国传统色（zhongguose.com）快捷取色 + 随机 + 配色方案生成
//   6) 画布作为「特殊图层」固定置顶、不可删除：选中后可编辑背景色/形状/画布尺寸

class MultiLayerIconGenerator {
    constructor() {
        // 画布即「背景图层」（特殊图层，始终存在，置于列表顶部，不可删除）
        this.CANVAS_ID = 'canvas';
        this.canvas = {
            size: 100,
            bgType: 'circle',
            bgColor: '#4361ee'
        };
        this.bgTypeLabels = { none: '无背景', circle: '圆形', square: '方形', rounded: '圆角方形' };

        // 图标图层数组：索引越大 = 越靠上层（后绘制）
        this.layers = [];
        this.activeLayerId = null;
        this.layerSeq = 0; // 自增 ID

        // 最近一次在网格中选择的图标（用于"添加图层"的默认图标）
        this.lastPickedIcon = { name: 'star', style: 'solid' };

        // 撤销 / 重做历史（快照式）
        this.history = [];
        this.historyIndex = -1;
        this.HISTORY_LIMIT = 1000; // 最多 1000 步撤销
        this.isRestoring = false;

        // Font Awesome 官方主题分类（运行时加载）
        this.iconCategories = {};  // { key: { label, icons:[], set:Set } }
        this.catEntries = [];      // [{ key, label, count }]
        this.currentThematic = 'all';

        // 中国传统色 + 配色方案
        this.cnColors = [];        // [{ name, pinyin, hex }]
        this.paletteMode = 'mono'; // mono / middle / triad

        // 图标浏览状态
        this.browse = {
            currentStyle: 'all',   // all / solid / regular / brands （Font Awesome 样式族）
            searchQuery: '',
            currentPage: 1,
            iconsPerPage: 100,
            allIcons: [],
            filteredIcons: []
        };

        this.categories = {
            'all':     { name: '全部', color: '#667eea' },
            'solid':   { name: '实心', color: '#2565f5' },
            'regular': { name: '空心', color: '#f59e0b' },
            'brands':  { name: '品牌', color: '#dc2626' }
        };

        this.prefixToCategory = {
            'fas': 'solid', 'fa': 'solid', 'fa-solid': 'solid',
            'far': 'regular', 'fa-regular': 'regular',
            'fab': 'brands', 'fa-brands': 'brands'
        };

        // Font Awesome 官方分类的中文译名
        this.categoryLabelsZh = {
            accessibility: '无障碍', alert: '提醒警示', alphabet: '字母', animals: '动物',
            arrows: '箭头', astronomy: '天文', automotive: '汽车', buildings: '建筑',
            business: '商务', camping: '露营', charity: '慈善', 'charts-diagrams': '图表',
            childhood: '儿童', 'clothing-fashion': '服饰', coding: '编程', communication: '通讯',
            connectivity: '网络连接', construction: '施工', design: '设计', 'devices-hardware': '设备硬件',
            disaster: '灾害危机', editing: '编辑', education: '教育', emoji: '表情',
            energy: '能源', files: '文件', 'film-video': '影视', 'food-beverage': '餐饮',
            'fruits-vegetables': '果蔬', gaming: '游戏', gender: '性别', halloween: '万圣节',
            hands: '手势', holidays: '节日', household: '家居', humanitarian: '人道救援',
            logistics: '物流', maps: '地图', maritime: '航海', marketing: '营销',
            mathematics: '数学', 'media-playback': '媒体播放', 'medical-health': '医疗健康', money: '金融货币',
            moving: '搬家', 'music-audio': '音乐音频', nature: '自然', numbers: '数字',
            'photos-images': '图片影像', political: '政治', 'punctuation-symbols': '标点符号', religion: '宗教',
            science: '科学', 'science-fiction': '科幻', security: '安全', shapes: '形状',
            shopping: '购物', social: '社交', spinners: '加载动画', 'sports-fitness': '运动健身',
            'text-formatting': '文本格式', time: '时间', toggle: '开关', transportation: '交通运输',
            'travel-hotel': '旅行住宿', 'users-people': '用户人物', weather: '天气', writing: '书写'
        };

        this.init();
    }

    init() {
        this.getDOMElements();
        this.setupEventListeners();
        this.loadIcons();

        // 初始默认图标图层（会写入第一条历史，作为撤销基线）
        this.addLayer({ name: 'heart', style: 'solid' }, true);

        this.syncCanvasControls();
        this.generateSVG();
        this.updateHistoryButtons();
        this.renderPalette();

        // 异步加载分类元数据 + 中国传统色
        this.loadCategoryMetadata();
        this.loadChineseColors();
    }

    // ---------------------------------------------------------------- DOM
    getDOMElements() {
        // 搜索 / 样式 / 网格 / 分页
        this.iconSearch = document.getElementById('iconSearch');
        this.clearSearch = document.getElementById('clearSearch');
        this.categoryBtns = document.querySelectorAll('.category-btn');
        this.iconsGrid = document.getElementById('iconsGrid');
        this.searchCount = document.getElementById('searchCount');
        this.pageInfo = document.getElementById('pageInfo');
        this.prevBtns = document.querySelectorAll('.prev-btn');
        this.nextBtns = document.querySelectorAll('.next-btn');

        // 分类自定义下拉
        this.categoryDropdown = document.getElementById('categoryDropdown');
        this.categoryTrigger = document.getElementById('categoryTrigger');
        this.categoryLabel = document.getElementById('categoryLabel');
        this.categoryPanel = document.getElementById('categoryPanel');
        this.categorySearch = document.getElementById('categorySearch');
        this.categoryOptions = document.getElementById('categoryOptions');

        // 撤销 / 重做（HTML 中可能被注释掉，做存在性判断）
        this.undoBtn = document.getElementById('undoBtn');
        this.redoBtn = document.getElementById('redoBtn');

        // 图层
        this.layersList = document.getElementById('layersList');
        this.addLayerBtn = document.getElementById('addLayerBtn');
        this.layerEditor = document.getElementById('layerEditor');
        this.editorLayerName = document.getElementById('editorLayerName');

        // 编辑分组（按图层类型切换显示）
        this.iconSizeGroup = document.getElementById('iconSizeGroup');
        this.iconTransformGroup = document.getElementById('iconTransformGroup');
        this.canvasGroup = document.getElementById('canvasGroup');

        // 图层编辑控件（颜色对图标图层=图标色，对画布图层=背景色）
        this.iconColor = document.getElementById('iconColor');
        this.iconColorValue = document.getElementById('iconColorValue');
        this.iconColorLabel = document.querySelector('label[for="iconColor"]');
        this.iconSize = document.getElementById('iconSize');
        this.iconSizeValue = document.getElementById('iconSizeValue');
        this.horizontalOffset = document.getElementById('horizontalOffset');
        this.horizontalOffsetValue = document.getElementById('horizontalOffsetValue');
        this.verticalOffset = document.getElementById('verticalOffset');
        this.verticalOffsetValue = document.getElementById('verticalOffsetValue');
        this.rotation = document.getElementById('rotation');
        this.rotationValue = document.getElementById('rotationValue');
        this.rotateLeftBtn = document.getElementById('rotateLeftBtn');
        this.rotateRightBtn = document.getElementById('rotateRightBtn');
        this.flipHBtn = document.getElementById('flipHBtn');
        this.flipVBtn = document.getElementById('flipVBtn');
        this.resetTransformBtn = document.getElementById('resetTransformBtn');

        // 中国传统色
        this.cnRandomBtn = document.getElementById('cnRandomBtn');
        this.cnToggleBtn = document.getElementById('cnToggleBtn');
        this.cnColorPanel = document.getElementById('cnColorPanel');
        this.cnColorSearch = document.getElementById('cnColorSearch');
        this.cnColorGrid = document.getElementById('cnColorGrid');
        this.cnColorCount = document.getElementById('cnColorCount');

        // 配色方案
        this.paletteModeBtns = document.querySelectorAll('.palette-mode-btn');
        this.paletteSwatches = document.getElementById('paletteSwatches');

        // 画布设置（自定义下拉 + 画布尺寸）
        this.bgTypeDropdown = document.getElementById('bgTypeDropdown');
        this.bgTypeTrigger = document.getElementById('bgTypeTrigger');
        this.bgTypeLabel = document.getElementById('bgTypeLabel');
        this.bgTypePanel = document.getElementById('bgTypePanel');
        this.bgTypeOptions = document.getElementById('bgTypeOptions');
        this.canvasSize = document.getElementById('canvasSize');
        this.canvasSizeValue = document.getElementById('canvasSizeValue');

        // 输出
        this.previewSvg = document.getElementById('previewSvg');
        this.svgCode = document.getElementById('svgCode');
        this.copySvgBtn = document.getElementById('copySvgBtn');
        this.copyEncodedSvgBtn = document.getElementById('copyEncodedSvgBtn');
        this.downloadSvgBtn = document.getElementById('downloadSvg');
        this.updateFaviconBtn = document.getElementById('updateFavicon');

        this.toast = document.getElementById('toast');
        this.toastMessage = document.getElementById('toastMessage');
    }

    // ------------------------------------------------------- 图标数据加载
    loadIcons() {
        try {
            const namespace = window.___FONT_AWESOME___;
            if (!namespace || !namespace.styles) throw new Error('Font Awesome 未正确加载');

            const extracted = [];
            Object.keys(namespace.styles).forEach(prefix => {
                if (!this.prefixToCategory[prefix]) return;
                const styleIcons = namespace.styles[prefix];
                const category = this.prefixToCategory[prefix];
                Object.keys(styleIcons).forEach(iconName => {
                    const iconData = styleIcons[iconName];
                    extracted.push({
                        name: iconName,
                        prefix: prefix,
                        category: category,
                        unicode: iconData[3] || '',
                        displayClass: (prefix === 'fa' || prefix === 'fa-solid')
                            ? `fas fa-${iconName}` : `${prefix} fa-${iconName}`
                    });
                });
            });
            this.processIconsFast(extracted);
        } catch (error) {
            console.error('加载图标数据时出错:', error);
            this.searchCount.textContent = '加载失败';
        }
    }

    processIconsFast(icons) {
        const map = new Map();
        const priority = {
            'solid': ['fas', 'fa', 'fa-solid'],
            'regular': ['far', 'fa-regular'],
            'brands': ['fab', 'fa-brands']
        };
        icons.forEach(icon => {
            const key = `${icon.name}-${icon.category}`;
            if (!map.has(key)) { map.set(key, icon); return; }
            const existing = map.get(key);
            const ep = priority[icon.category]?.indexOf(existing.prefix) ?? 999;
            const np = priority[icon.category]?.indexOf(icon.prefix) ?? 999;
            if (np < ep) map.set(key, icon);
        });

        this.browse.allIcons = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
        this.browse.filteredIcons = [...this.browse.allIcons];
        this.updateIconCount();
        this.renderIconsGrid();
    }

    // ------------------------------------------- 官方主题分类元数据
    async loadCategoryMetadata() {
        // 首选：fa-categories.js 注入的全局对象（file:// 下也可用）
        if (window.FA_CATEGORIES && Object.keys(window.FA_CATEGORIES).length) {
            this.iconCategories = window.FA_CATEGORIES;
            this.buildCategoryOptions();
            return;
        }
        // 回退：从 CDN 拉取官方 yml（需联网 / 本地服务器）
        const sources = [
            { url: 'https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@7.0.1/metadata/categories.yml', type: 'yaml' },
            { url: 'https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.7.2/metadata/categories.yml', type: 'yaml' }
        ];
        for (const src of sources) {
            try {
                const res = await fetch(src.url);
                if (!res.ok) continue;
                const text = await res.text();
                const cats = this.parseCategoriesYaml(text);
                if (cats && Object.keys(cats).length) {
                    this.iconCategories = cats;
                    this.buildCategoryOptions();
                    return;
                }
            } catch (e) { /* 尝试下一个数据源 */ }
        }
        if (this.categoryLabel) this.categoryLabel.textContent = '分类不可用';
        if (this.categoryTrigger) this.categoryTrigger.disabled = true;
    }

    // 解析 Font Awesome categories.yml（块状结构）
    parseCategoriesYaml(text) {
        const cats = {};
        let cur = null, inIcons = false;
        text.split(/\r?\n/).forEach(line => {
            let m;
            if ((m = line.match(/^([A-Za-z0-9_-]+):\s*$/))) { cur = m[1]; cats[cur] = { label: cur, icons: [] }; inIcons = false; return; }
            if (!cur) return;
            if ((m = line.match(/^\s+label:\s*(.+?)\s*$/))) { cats[cur].label = m[1].replace(/^["']|["']$/g, ''); inIcons = false; return; }
            if (/^\s+icons:\s*$/.test(line)) { inIcons = true; return; }
            if (/^\s+\w[\w-]*:\s*/.test(line)) { inIcons = false; return; }
            if (inIcons && (m = line.match(/^\s+-\s+(.+?)\s*$/))) { cats[cur].icons.push(m[1].replace(/^["']|["']$/g, '')); }
        });
        return cats;
    }

    catLabel(key) {
        const en = this.iconCategories[key]?.label || key;
        return this.categoryLabelsZh[key] || en;
    }

    buildCategoryOptions() {
        const available = new Set(this.browse.allIcons.map(i => i.name));
        this.catEntries = [];
        Object.keys(this.iconCategories).forEach(key => {
            const cat = this.iconCategories[key];
            cat.set = new Set(cat.icons || []);
            const count = (cat.icons || []).filter(n => available.has(n)).length;
            if (count > 0) this.catEntries.push({ key, label: this.catLabel(key), count });
        });
        this.catEntries.sort((a, b) => a.label.localeCompare(b.label, 'zh-Hans-CN'));
        this.renderCategoryTrigger();
        this.renderCategoryOptions('');
    }

    renderCategoryTrigger() {
        if (!this.categoryLabel) return;
        if (this.currentThematic === 'all') {
            this.categoryLabel.textContent = `全部分类 (${this.browse.allIcons.length})`;
        } else {
            const e = this.catEntries.find(x => x.key === this.currentThematic);
            this.categoryLabel.textContent = e ? `${e.label} (${e.count})` : '全部分类';
        }
    }

    renderCategoryOptions(filter) {
        if (!this.categoryOptions) return;
        const f = (filter || '').trim().toLowerCase();
        const matches = e =>
            !f ||
            e.label.toLowerCase().includes(f) ||
            e.key.toLowerCase().includes(f) ||
            (this.iconCategories[e.key]?.label || '').toLowerCase().includes(f);

        const all = [{ key: 'all', label: '全部分类', count: this.browse.allIcons.length }];
        const list = all.concat(this.catEntries).filter(matches);

        this.categoryOptions.innerHTML = '';
        if (list.length === 0) {
            this.categoryOptions.innerHTML = `<div class="cs-empty">没有匹配的分类</div>`;
            return;
        }
        list.forEach(e => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `cs-option${e.key === this.currentThematic ? ' active' : ''}`;
            btn.dataset.key = e.key;
            btn.innerHTML = `<span>${e.label}</span><span class="cs-opt-count">${e.count}</span>`;
            btn.addEventListener('click', () => this.selectThematic(e.key));
            this.categoryOptions.appendChild(btn);
        });
    }

    selectThematic(key) {
        this.currentThematic = key;
        this.renderCategoryTrigger();
        this.closeCategoryDropdown();
        this.filterIcons();
    }

    openCategoryDropdown() {
        if (!this.categoryDropdown) return;
        this.categoryDropdown.classList.add('open');
        this.categoryTrigger.setAttribute('aria-expanded', 'true');
        this.categoryPanel.hidden = false;
        this.renderCategoryOptions('');
        this.categorySearch.value = '';
        setTimeout(() => this.categorySearch.focus(), 0);
    }

    closeCategoryDropdown() {
        if (!this.categoryDropdown) return;
        this.categoryDropdown.classList.remove('open');
        this.categoryTrigger.setAttribute('aria-expanded', 'false');
        this.categoryPanel.hidden = true;
    }

    // ------------------------------------------------------- 网格 / 分页
    updateIconCount() {
        const total = this.browse.filteredIcons.length;
        const start = total === 0 ? 0 : (this.browse.currentPage - 1) * this.browse.iconsPerPage + 1;
        const end = Math.min(start + this.browse.iconsPerPage - 1, total);
        this.searchCount.textContent = `${start}-${end}/${total}`;
        this.pageInfo.textContent = `第 ${this.browse.currentPage} 页`;
    }

    renderIconsGrid() {
        const { currentPage, iconsPerPage, filteredIcons } = this.browse;
        const startIndex = (currentPage - 1) * iconsPerPage;
        const currentIcons = filteredIcons.slice(startIndex, startIndex + iconsPerPage);

        this.iconsGrid.innerHTML = '';
        if (currentIcons.length === 0) {
            this.iconsGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-search"></i>
                    <h3>未找到匹配的图标</h3>
                    <p>尝试其他搜索关键词、样式或分类</p>
                </div>`;
            this.updatePaginationButtons();
            return;
        }
        currentIcons.forEach(icon => this.iconsGrid.appendChild(this.createIconElement(icon)));
        this.updatePaginationButtons();
        this.updateGridSelection();
    }

    createIconElement(icon) {
        const categoryColor = this.categories[icon.category].color;
        const el = document.createElement('div');
        el.className = 'icon-item';
        el.dataset.name = icon.name;
        el.dataset.style = icon.category;
        el.title = `${icon.name} (${icon.category})`;
        el.innerHTML = `
            <div class="icon-display" style="color:${categoryColor}">
                <i class="${icon.displayClass}"></i>
            </div>
            <div class="icon-item-name">${icon.name}</div>`;
        el.addEventListener('click', () => this.applyIconToActiveLayer(icon));
        return el;
    }

    updateGridSelection() {
        const active = this.getActiveLayer();
        document.querySelectorAll('.icon-item').forEach(item => {
            const match = active && item.dataset.name === active.name && item.dataset.style === active.style;
            item.classList.toggle('selected', !!match);
        });
    }

    updatePaginationButtons() {
        const totalPages = Math.max(1, Math.ceil(this.browse.filteredIcons.length / this.browse.iconsPerPage));
        const prevDisabled = this.browse.currentPage <= 1;
        const nextDisabled = this.browse.currentPage >= totalPages;
        this.prevBtns.forEach(b => { b.disabled = prevDisabled; b.classList.toggle('disabled', prevDisabled); });
        this.nextBtns.forEach(b => { b.disabled = nextDisabled; b.classList.toggle('disabled', nextDisabled); });
    }

    navigateToPage(page) {
        const totalPages = Math.max(1, Math.ceil(this.browse.filteredIcons.length / this.browse.iconsPerPage));
        page = Math.min(Math.max(page, 1), totalPages);
        if (page !== this.browse.currentPage) {
            this.browse.currentPage = page;
            this.renderIconsGrid();
            this.updateIconCount();
        }
    }

    filterIcons() {
        const { allIcons, currentStyle, searchQuery } = this.browse;
        let list = currentStyle === 'all'
            ? [...allIcons]
            : allIcons.filter(i => i.category === currentStyle);

        if (this.currentThematic !== 'all') {
            const set = this.iconCategories[this.currentThematic]?.set;
            if (set) list = list.filter(i => set.has(i.name));
        }

        const q = searchQuery.trim().toLowerCase();
        if (q) list = list.filter(i => i.name.toLowerCase().includes(q));

        this.browse.filteredIcons = list;
        this.browse.currentPage = 1;
        this.renderIconsGrid();
        this.updateIconCount();
    }

    // -------------------------------------------------------------- 图层
    isCanvasActive() { return this.activeLayerId === this.CANVAS_ID; }

    createDefaultLayer(icon) {
        return {
            id: ++this.layerSeq,
            name: icon.name,
            style: icon.style || icon.category || 'solid',
            color: '#ffffff',
            size: 60,            // 占画布尺寸的百分比
            offsetX: 0,
            offsetY: 0,
            rotation: 0,
            flipH: false,
            flipV: false,
            visible: true
        };
    }

    addLayer(icon, asActive = true) {
        const seed = icon || this.lastPickedIcon;
        const layer = this.createDefaultLayer(seed);
        this.layers.push(layer); // push 到末尾 = 最上层
        if (asActive) this.activeLayerId = layer.id;
        this.renderLayersList();
        this.syncLayerEditor();
        this.updateGridSelection();
        this.generateSVG();
        this.commit();
        return layer;
    }

    deleteLayer(id) {
        if (id === this.CANVAS_ID) return; // 画布图层不可删除
        const idx = this.layers.findIndex(l => l.id === id);
        if (idx === -1) return;
        this.layers.splice(idx, 1);
        if (this.activeLayerId === id) {
            const fallback = this.layers[idx] || this.layers[idx - 1] || this.layers[this.layers.length - 1];
            this.activeLayerId = fallback ? fallback.id : this.CANVAS_ID;
        }
        this.renderLayersList();
        this.syncLayerEditor();
        this.updateGridSelection();
        this.generateSVG();
        this.commit();
    }

    selectLayer(id) {
        if (this.activeLayerId === id) return;
        this.activeLayerId = id;
        this.renderLayersList();
        this.syncLayerEditor();
        this.updateGridSelection();
        // 选中图层本身不计入撤销历史
    }

    // dir = +1 上移（更靠上层 / 列表更靠前），-1 下移
    moveLayer(id, dir) {
        const idx = this.layers.findIndex(l => l.id === id);
        if (idx === -1) return;
        const target = idx + dir; // 注意：数组末尾=最上层
        if (target < 0 || target >= this.layers.length) return;
        [this.layers[idx], this.layers[target]] = [this.layers[target], this.layers[idx]];
        this.renderLayersList();
        this.generateSVG();
        this.commit();
    }

    toggleVisibility(id) {
        const layer = this.layers.find(l => l.id === id);
        if (!layer) return;
        layer.visible = !layer.visible;
        this.renderLayersList();
        this.generateSVG();
        this.commit();
    }

    getActiveLayer() {
        // 画布图层返回 null（它不在 this.layers 中），调用方需用 isCanvasActive() 区分
        return this.layers.find(l => l.id === this.activeLayerId) || null;
    }

    applyIconToActiveLayer(icon) {
        this.lastPickedIcon = { name: icon.name, style: icon.category };
        const layer = this.getActiveLayer();
        // 没有选中图标图层（或当前选中的是画布）→ 新建一个图标图层
        if (!layer) { this.addLayer(this.lastPickedIcon, true); return; }
        layer.name = icon.name;
        layer.style = icon.category;
        this.renderLayersList();
        this.syncLayerEditor();
        this.updateGridSelection();
        this.generateSVG();
        this.commit();
    }

    renderLayersList() {
        this.layersList.innerHTML = '';

        // 1) 画布特殊图层固定置顶
        this.layersList.appendChild(this.createCanvasLayerItem());

        // 2) 图标图层：顶部 = 最上层 → 逆序渲染
        for (let i = this.layers.length - 1; i >= 0; i--) {
            const layer = this.layers[i];
            const isActive = layer.id === this.activeLayerId;
            const item = document.createElement('div');
            item.className = `layer-item${isActive ? ' active' : ''}${layer.visible ? '' : ' hidden-layer'}`;

            const canUp = i < this.layers.length - 1;   // 还能更靠上
            const canDown = i > 0;                       // 还能更靠下

            item.innerHTML = `
                <div class="layer-thumb"><i class="${this.styleToDisplayClass(layer.style, layer.name)}"></i></div>
                <div class="layer-meta">
                    <div class="layer-name">${layer.name}</div>
                    <div class="layer-sub">${layer.style} · ${Math.round(layer.size)}%${layer.rotation ? ' · ' + layer.rotation + '°' : ''}${layer.flipH ? ' · ↔' : ''}${layer.flipV ? ' · ↕' : ''}</div>
                </div>
                <div class="layer-actions">
                    <button class="layer-vis${layer.visible ? '' : ' off'}" title="显示/隐藏">
                        <i class="fas ${layer.visible ? 'fa-eye' : 'fa-eye-slash'}"></i>
                    </button>
                    <button class="layer-up" title="上移一层" ${canUp ? '' : 'disabled'}><i class="fas fa-chevron-up"></i></button>
                    <button class="layer-down" title="下移一层" ${canDown ? '' : 'disabled'}><i class="fas fa-chevron-down"></i></button>
                    <button class="layer-del" title="删除图层"><i class="fas fa-trash"></i></button>
                </div>`;

            item.addEventListener('click', () => this.selectLayer(layer.id));
            item.querySelector('.layer-vis').addEventListener('click', (e) => { e.stopPropagation(); this.toggleVisibility(layer.id); });
            item.querySelector('.layer-up').addEventListener('click', (e) => { e.stopPropagation(); this.moveLayer(layer.id, +1); });
            item.querySelector('.layer-down').addEventListener('click', (e) => { e.stopPropagation(); this.moveLayer(layer.id, -1); });
            item.querySelector('.layer-del').addEventListener('click', (e) => { e.stopPropagation(); this.deleteLayer(layer.id); });

            this.layersList.appendChild(item);
        }

        // 3) 无图标图层时的提示
        if (this.layers.length === 0) {
            const hint = document.createElement('p');
            hint.className = 'editor-empty';
            hint.textContent = '还没有图标图层，点击「添加图层」或左侧图标开始创作。';
            this.layersList.appendChild(hint);
        }
    }

    createCanvasLayerItem() {
        const isActive = this.isCanvasActive();
        const isNone = this.canvas.bgType === 'none';
        const item = document.createElement('div');
        item.className = `layer-item canvas-layer${isActive ? ' active' : ''}`;
        item.innerHTML = `
            <div class="layer-thumb canvas-thumb" style="background:${isNone ? '#eef2ff' : this.canvas.bgColor}">
                <i class="fas fa-image" style="color:${isNone ? 'var(--secondary-color)' : '#fff'}"></i>
            </div>
            <div class="layer-meta">
                <div class="layer-name">画布 <span class="pin-badge" title="固定在顶部"><i class="fas fa-thumbtack"></i></span></div>
                <div class="layer-sub">${this.bgTypeLabels[this.canvas.bgType]} · ${this.canvas.size}px · 背景</div>
            </div>
            <div class="layer-actions">
                <span class="canvas-lock" title="背景图层不可删除"><i class="fas fa-lock"></i></span>
            </div>`;
        item.addEventListener('click', () => this.selectLayer(this.CANVAS_ID));
        return item;
    }

    // 把编辑器控件同步为当前激活图层的值
    syncLayerEditor() {
        // —— 画布图层 ——
        if (this.isCanvasActive()) {
            this.layerEditor.classList.remove('disabled');
            this.editorLayerName.textContent = '画布';
            if (this.iconColorLabel) this.iconColorLabel.textContent = '背景颜色:';
            this.iconColor.value = this.canvas.bgColor;
            this.iconColorValue.textContent = this.canvas.bgColor;
            // 切换分组：隐藏图标专属，显示画布
            if (this.iconSizeGroup) this.iconSizeGroup.hidden = true;
            if (this.iconTransformGroup) this.iconTransformGroup.hidden = true;
            if (this.canvasGroup) this.canvasGroup.hidden = false;
            this.syncCanvasControls();
            this.renderPalette();
            return;
        }

        // —— 图标图层 ——
        const layer = this.getActiveLayer();
        if (this.iconColorLabel) this.iconColorLabel.textContent = '自由取色:';
        if (this.iconSizeGroup) this.iconSizeGroup.hidden = false;
        if (this.iconTransformGroup) this.iconTransformGroup.hidden = false;
        if (this.canvasGroup) this.canvasGroup.hidden = true;

        if (!layer) {
            this.layerEditor.classList.add('disabled');
            this.editorLayerName.textContent = '无图层';
            return;
        }
        this.layerEditor.classList.remove('disabled');
        this.editorLayerName.textContent = layer.name;

        this.iconColor.value = layer.color;
        this.iconColorValue.textContent = layer.color;
        this.iconSize.value = layer.size;
        this.iconSizeValue.textContent = `${layer.size}%`;
        this.horizontalOffset.value = layer.offsetX;
        this.horizontalOffsetValue.textContent = layer.offsetX;
        this.verticalOffset.value = layer.offsetY;
        this.verticalOffsetValue.textContent = layer.offsetY;
        this.rotation.value = layer.rotation;
        this.rotationValue.textContent = `${layer.rotation}°`;
        this.flipHBtn.classList.toggle('active', layer.flipH);
        this.flipVBtn.classList.toggle('active', layer.flipV);

        this.renderPalette();
    }

    // 修改当前图标图层某个属性（用于滑块拖动时的实时预览，不写历史）
    updateActiveLayer(patch, { rerenderList = false } = {}) {
        const layer = this.getActiveLayer();
        if (!layer) return;
        Object.assign(layer, patch);
        if (rerenderList) this.renderLayersList();
        this.generateSVG();
    }

    // ------------------------------------------------- 撤销 / 重做
    snapshot() {
        return JSON.parse(JSON.stringify({
            canvas: this.canvas,
            layers: this.layers,
            activeLayerId: this.activeLayerId,
            layerSeq: this.layerSeq
        }));
    }

    commit() {
        if (this.isRestoring) return;
        if (this.historyIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.historyIndex + 1);
        }
        this.history.push(this.snapshot());
        if (this.history.length > this.HISTORY_LIMIT + 1) this.history.shift();
        this.historyIndex = this.history.length - 1;
        this.updateHistoryButtons();
    }

    restore(snap) {
        this.isRestoring = true;
        const s = JSON.parse(JSON.stringify(snap));
        this.canvas = s.canvas;
        this.layers = s.layers;
        this.activeLayerId = s.activeLayerId;
        this.layerSeq = s.layerSeq;
        this.renderLayersList();
        this.syncLayerEditor();
        this.syncCanvasControls();
        this.updateGridSelection();
        this.generateSVG();
        this.isRestoring = false;
        this.updateHistoryButtons();
    }

    undo() {
        if (this.historyIndex <= 0) { this.showToast('没有可撤销的操作'); return; }
        this.historyIndex--;
        this.restore(this.history[this.historyIndex]);
        this.showToast('已撤销');
    }

    redo() {
        if (this.historyIndex >= this.history.length - 1) { this.showToast('没有可重做的操作'); return; }
        this.historyIndex++;
        this.restore(this.history[this.historyIndex]);
        this.showToast('已重做');
    }

    updateHistoryButtons() {
        if (this.undoBtn) this.undoBtn.disabled = this.historyIndex <= 0;
        if (this.redoBtn) this.redoBtn.disabled = this.historyIndex >= this.history.length - 1;
    }

    // ============================================================
    //  颜色工具 / 中国传统色 / 配色方案
    // ============================================================
    hexToRgb(hex) {
        const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
        if (!m) return null;
        const n = parseInt(m[1], 16);
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }

    rgbToHex(r, g, b) {
        const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
        return `#${c(r)}${c(g)}${c(b)}`;
    }

    hexToHsl(hex) {
        const rgb = this.hexToRgb(hex) || { r: 255, g: 255, b: 255 };
        let { r, g, b } = rgb;
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0; const l = (max + min) / 2;
        const d = max - min;
        if (d !== 0) {
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                default: h = (r - g) / d + 4; break;
            }
            h *= 60;
        }
        return { h, s, l };
    }

    hslToHex(h, s, l) {
        h = ((h % 360) + 360) % 360;
        s = Math.max(0, Math.min(1, s));
        l = Math.max(0, Math.min(1, l));
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = l - c / 2;
        let r = 0, g = 0, b = 0;
        if (h < 60) { r = c; g = x; }
        else if (h < 120) { r = x; g = c; }
        else if (h < 180) { g = c; b = x; }
        else if (h < 240) { g = x; b = c; }
        else if (h < 300) { r = x; b = c; }
        else { r = c; b = x; }
        return this.rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
    }

    nearestCnColor(hex) {
        if (!this.cnColors.length) return null;
        const t = this.hexToRgb(hex);
        if (!t) return null;
        let best = null, bestD = Infinity;
        for (const c of this.cnColors) {
            const rgb = this.hexToRgb(c.hex);
            if (!rgb) continue;
            const d = (rgb.r - t.r) ** 2 + (rgb.g - t.g) ** 2 + (rgb.b - t.b) ** 2;
            if (d < bestD) { bestD = d; best = c; }
        }
        return best;
    }

    async loadChineseColors() {
        const normalize = data => (Array.isArray(data) ? data : [])
            .map(c => ({ name: c.name, pinyin: c.pinyin || '', hex: (c.hex || '').toLowerCase() }))
            .filter(c => /^#[0-9a-f]{6}$/.test(c.hex));

        if (Array.isArray(window.ZHONGGUOSE_COLORS) && window.ZHONGGUOSE_COLORS.length) {
            const norm = normalize(window.ZHONGGUOSE_COLORS);
            if (norm.length) {
                this.cnColors = norm;
                this.renderCnColorGrid('');
                this.renderPalette();
                return;
            }
        }
        try {
            const res = await fetch('https://zhongguose.com/colors.json');
            if (res.ok) {
                const norm = normalize(await res.json());
                if (norm.length) {
                    this.cnColors = norm;
                    this.renderCnColorGrid('');
                    this.renderPalette();
                    return;
                }
            }
        } catch (e) { /* 忽略 */ }

        if (this.cnColorGrid) this.cnColorGrid.innerHTML = `<div class="cn-empty">中国色数据加载失败</div>`;
        if (this.cnRandomBtn) this.cnRandomBtn.disabled = true;
    }

    renderCnColorGrid(filter) {
        if (!this.cnColorGrid) return;
        if (!this.cnColors.length) {
            this.cnColorGrid.innerHTML = `<div class="cn-empty">中国色加载中…</div>`;
            return;
        }
        const f = (filter || '').trim().toLowerCase();
        const list = this.cnColors.filter(c =>
            !f || c.name.toLowerCase().includes(f) || c.pinyin.toLowerCase().includes(f) || c.hex.includes(f)
        );
        if (this.cnColorCount) this.cnColorCount.textContent = `${list.length}/${this.cnColors.length}`;

        this.cnColorGrid.innerHTML = '';
        if (list.length === 0) {
            this.cnColorGrid.innerHTML = `<div class="cn-empty">没有匹配的颜色</div>`;
            return;
        }
        const frag = document.createDocumentFragment();
        list.forEach(c => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cn-swatch';
            btn.title = `${c.name} ${c.hex}${c.pinyin ? ' (' + c.pinyin + ')' : ''}`;
            btn.innerHTML = `<span class="cn-chip" style="background:${c.hex}"></span><span class="cn-name">${c.name}</span>`;
            btn.addEventListener('click', () => {
                this.applyColorToActiveLayer(c.hex, true);
                this.showToast(`已选取 ${c.name} ${c.hex}`);
            });
            frag.appendChild(btn);
        });
        this.cnColorGrid.appendChild(frag);
    }

    pickRandomCnColor() {
        if (!this.cnColors.length) { this.showToast('中国色尚未加载完成'); return; }
        const idx = Math.floor(Math.random() * this.cnColors.length);
        const c = this.cnColors[idx];
        this.applyColorToActiveLayer(c.hex, true);
        this.showToast(`随机：${c.name} ${c.hex}`);
    }

    // 将颜色应用到当前图层（图标图层=图标色；画布图层=背景色）
    applyColorToActiveLayer(hex, doCommit = true) {
        hex = (hex || '').toLowerCase();
        if (this.isCanvasActive()) {
            this.canvas.bgColor = hex;
            this.iconColor.value = hex;
            this.iconColorValue.textContent = hex;
            this.renderLayersList();   // 更新画布缩略图颜色
            this.generateSVG();
            this.renderPalette();
            if (doCommit) this.commit();
            return;
        }
        const layer = this.getActiveLayer();
        if (!layer) { this.showToast('请先选择或添加一个图层'); return; }
        layer.color = hex;
        this.iconColor.value = hex;
        this.iconColorValue.textContent = hex;
        this.generateSVG();
        this.renderPalette();
        if (doCommit) this.commit();
    }

    // 自由取色滑块拖动时的实时预览（不写历史）
    liveColor(hex) {
        this.iconColorValue.textContent = hex;
        if (this.isCanvasActive()) {
            this.canvas.bgColor = hex;
            this.generateSVG();
            // 拖动时不整表重渲染列表，仅更新画布缩略图
            const thumb = this.layersList.querySelector('.canvas-thumb');
            if (thumb) thumb.style.background = hex;
        } else {
            this.updateActiveLayer({ color: hex });
        }
        this.renderPalette();
    }

    buildPalette(baseHex, mode) {
        const { h, s, l } = this.hexToHsl(baseHex);
        const cols = [];
        if (mode === 'mono') {
            [0.9, 0.76, 0.62, 0.48, 0.34, 0.2].forEach(L => cols.push(this.hslToHex(h, s, L)));
        } else if (mode === 'middle') {
            const steps = 5;
            for (let i = 0; i < steps; i++) cols.push(this.hslToHex(h + (180 * i) / (steps - 1), s, l));
        } else if (mode === 'triad') {
            [0, 120, 240].forEach(d => {
                cols.push(this.hslToHex(h + d, s, l));
                cols.push(this.hslToHex(h + d, Math.min(1, s), Math.min(0.86, l + 0.2)));
            });
        }
        return cols;
    }

    renderPalette() {
        if (!this.paletteSwatches) return;
        const base = (this.iconColor && this.iconColor.value) || '#ffffff';
        const cols = this.buildPalette(base, this.paletteMode);
        this.paletteSwatches.innerHTML = '';
        cols.forEach(hex => {
            const near = this.nearestCnColor(hex);
            const div = document.createElement('div');
            div.className = 'palette-swatch';
            div.style.background = hex;
            div.dataset.hex = near ? `${near.name} ${hex}` : hex;
            div.title = near ? `${near.name} ${hex}` : hex;
            div.addEventListener('click', () => {
                this.applyColorToActiveLayer(hex, true);
                this.showToast(`已应用 ${near ? near.name + ' ' : ''}${hex}`);
            });
            this.paletteSwatches.appendChild(div);
        });
    }

    // ----------------------------------------- 画布背景形状 自定义下拉
    openBgTypeDropdown() {
        if (!this.bgTypeDropdown) return;
        this.bgTypeDropdown.classList.add('open');
        this.bgTypeTrigger.setAttribute('aria-expanded', 'true');
        this.bgTypePanel.hidden = false;
    }

    closeBgTypeDropdown() {
        if (!this.bgTypeDropdown) return;
        this.bgTypeDropdown.classList.remove('open');
        this.bgTypeTrigger.setAttribute('aria-expanded', 'false');
        this.bgTypePanel.hidden = true;
    }

    setBgType(value) {
        this.canvas.bgType = value;
        this.bgTypeLabel.textContent = this.bgTypeLabels[value] || value;
        this.bgTypeOptions.querySelectorAll('.cs-option').forEach(o =>
            o.classList.toggle('active', o.dataset.value === value));
        this.closeBgTypeDropdown();
        this.renderLayersList(); // 更新画布缩略图（形状文字）
        this.generateSVG();
        this.commit();
    }

    // ----------------------------------------------------- 事件监听
    setupEventListeners() {
        // 搜索
        this.iconSearch.addEventListener('input', (e) => {
            this.browse.searchQuery = e.target.value;
            this.clearSearch.classList.toggle('visible', !!e.target.value);
            this.filterIcons();
        });
        this.clearSearch.addEventListener('click', () => {
            this.iconSearch.value = '';
            this.browse.searchQuery = '';
            this.clearSearch.classList.remove('visible');
            this.filterIcons();
        });

        // 样式族（实心/空心/品牌）
        this.categoryBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.categoryBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.browse.currentStyle = btn.dataset.category;
                this.filterIcons();
            });
        });

        // 分类自定义下拉
        if (this.categoryTrigger) {
            this.categoryTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.categoryDropdown.classList.contains('open')) this.closeCategoryDropdown();
                else this.openCategoryDropdown();
            });
            this.categorySearch.addEventListener('input', () => this.renderCategoryOptions(this.categorySearch.value));
            this.categorySearch.addEventListener('click', (e) => e.stopPropagation());
            this.categoryPanel.addEventListener('click', (e) => e.stopPropagation());
        }

        // 画布背景形状 自定义下拉
        if (this.bgTypeTrigger) {
            this.bgTypeTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.bgTypeDropdown.classList.contains('open')) this.closeBgTypeDropdown();
                else this.openBgTypeDropdown();
            });
            this.bgTypeOptions.querySelectorAll('.cs-option').forEach(opt => {
                opt.addEventListener('click', (e) => { e.stopPropagation(); this.setBgType(opt.dataset.value); });
            });
            this.bgTypePanel.addEventListener('click', (e) => e.stopPropagation());
        }

        // 分页
        this.prevBtns.forEach(b => b.addEventListener('click', () => this.navigateToPage(this.browse.currentPage - 1)));
        this.nextBtns.forEach(b => b.addEventListener('click', () => this.navigateToPage(this.browse.currentPage + 1)));

        // 撤销 / 重做按钮
        if (this.undoBtn) this.undoBtn.addEventListener('click', () => this.undo());
        if (this.redoBtn) this.redoBtn.addEventListener('click', () => this.redo());

        // 全局键盘
        document.addEventListener('keydown', (e) => {
            const tag = e.target.tagName;
            const isText = (tag === 'INPUT' && e.target.type === 'text') || tag === 'TEXTAREA';

            if (e.key === 'Escape') { this.closeCategoryDropdown(); this.closeBgTypeDropdown(); return; }

            if ((e.ctrlKey || e.metaKey) && !isText) {
                const key = e.key.toLowerCase();
                if (key === 'z' && !e.shiftKey) { e.preventDefault(); this.undo(); return; }
                if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); this.redo(); return; }
            }

            const dropdownOpen =
                (this.categoryDropdown && this.categoryDropdown.classList.contains('open')) ||
                (this.bgTypeDropdown && this.bgTypeDropdown.classList.contains('open'));
            if (!isText && tag !== 'SELECT' && !dropdownOpen && !(e.ctrlKey || e.metaKey)) {
                if (e.key === 'ArrowLeft') { e.preventDefault(); this.navigateToPage(this.browse.currentPage - 1); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); this.navigateToPage(this.browse.currentPage + 1); }
            }
        });

        // 点击空白处关闭下拉
        document.addEventListener('click', (e) => {
            if (this.categoryDropdown && !this.categoryDropdown.contains(e.target)) this.closeCategoryDropdown();
            if (this.bgTypeDropdown && !this.bgTypeDropdown.contains(e.target)) this.closeBgTypeDropdown();
        });

        // 添加图层
        this.addLayerBtn.addEventListener('click', () => this.addLayer(this.lastPickedIcon, true));

        // 颜色：input = 实时预览（不写历史），change = 提交一次历史
        this.iconColor.addEventListener('input', () => this.liveColor(this.iconColor.value));
        this.iconColor.addEventListener('change', () => this.commit());

        this.iconSize.addEventListener('input', () => {
            const v = parseInt(this.iconSize.value, 10);
            this.iconSizeValue.textContent = `${v}%`;
            this.updateActiveLayer({ size: v }, { rerenderList: true });
        });
        this.iconSize.addEventListener('change', () => this.commit());

        this.horizontalOffset.addEventListener('input', () => {
            const v = parseInt(this.horizontalOffset.value, 10);
            this.horizontalOffsetValue.textContent = v;
            this.updateActiveLayer({ offsetX: v });
        });
        this.horizontalOffset.addEventListener('change', () => this.commit());

        this.verticalOffset.addEventListener('input', () => {
            const v = parseInt(this.verticalOffset.value, 10);
            this.verticalOffsetValue.textContent = v;
            this.updateActiveLayer({ offsetY: v });
        });
        this.verticalOffset.addEventListener('change', () => this.commit());

        this.rotation.addEventListener('input', () => {
            const v = parseInt(this.rotation.value, 10);
            this.rotationValue.textContent = `${v}°`;
            this.updateActiveLayer({ rotation: v }, { rerenderList: true });
        });
        this.rotation.addEventListener('change', () => this.commit());

        // 旋转 / 翻转按钮（立即提交历史）
        this.rotateLeftBtn.addEventListener('click', () => this.nudgeRotation(-90));
        this.rotateRightBtn.addEventListener('click', () => this.nudgeRotation(+90));
        this.flipHBtn.addEventListener('click', () => {
            const layer = this.getActiveLayer(); if (!layer) return;
            this.updateActiveLayer({ flipH: !layer.flipH }, { rerenderList: true });
            this.flipHBtn.classList.toggle('active', layer.flipH);
            this.commit();
        });
        this.flipVBtn.addEventListener('click', () => {
            const layer = this.getActiveLayer(); if (!layer) return;
            this.updateActiveLayer({ flipV: !layer.flipV }, { rerenderList: true });
            this.flipVBtn.classList.toggle('active', layer.flipV);
            this.commit();
        });
        this.resetTransformBtn.addEventListener('click', () => {
            if (!this.getActiveLayer()) return;
            this.updateActiveLayer({ rotation: 0, flipH: false, flipV: false }, { rerenderList: true });
            this.syncLayerEditor();
            this.commit();
        });

        // 中国传统色
        if (this.cnToggleBtn) {
            this.cnToggleBtn.addEventListener('click', () => {
                const hidden = this.cnColorPanel.hidden;
                this.cnColorPanel.hidden = !hidden;
                this.cnToggleBtn.classList.toggle('active', hidden);
                if (hidden) {
                    this.renderCnColorGrid(this.cnColorSearch.value);
                    setTimeout(() => this.cnColorSearch.focus(), 0);
                }
            });
        }
        if (this.cnRandomBtn) this.cnRandomBtn.addEventListener('click', () => this.pickRandomCnColor());
        if (this.cnColorSearch) this.cnColorSearch.addEventListener('input', () => this.renderCnColorGrid(this.cnColorSearch.value));

        // 配色方案
        this.paletteModeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.paletteModeBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.paletteMode = btn.dataset.mode;
                this.renderPalette();
            });
        });

        // 画布尺寸
        this.canvasSize.addEventListener('input', () => {
            const v = parseInt(this.canvasSize.value, 10);
            this.canvas.size = v;
            this.canvasSizeValue.textContent = `${v}×${v}`;
            this.generateSVG();
            // 同步画布缩略图副标题
            const sub = this.layersList.querySelector('.canvas-layer .layer-sub');
            if (sub) sub.textContent = `${this.bgTypeLabels[this.canvas.bgType]} · ${v}px · 背景`;
        });
        this.canvasSize.addEventListener('change', () => this.commit());

        // 输出动作
        this.copySvgBtn.addEventListener('click', () => this.copyToClipboard(this.svgCode.value, 'SVG代码'));
        this.copyEncodedSvgBtn.addEventListener('click', () => {
            const svg = this.svgCode.value;
            if (!svg || svg.includes('出错')) { this.showToast('SVG尚未生成完成，无法复制'); return; }
            const encoded = this.encodeSvg(svg);
            this.copyToClipboard(`<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encoded}">`, 'Favicon链接');
        });
        this.downloadSvgBtn.addEventListener('click', () => this.downloadSVG());
        this.updateFaviconBtn.addEventListener('click', () => this.updatePageFavicon());
    }

    nudgeRotation(delta) {
        const layer = this.getActiveLayer(); if (!layer) return;
        let r = (layer.rotation + delta) % 360;
        if (r < 0) r += 360;
        this.updateActiveLayer({ rotation: r }, { rerenderList: true });
        this.rotation.value = r;
        this.rotationValue.textContent = `${r}°`;
        this.commit();
    }

    syncCanvasControls() {
        if (this.bgTypeLabel) this.bgTypeLabel.textContent = this.bgTypeLabels[this.canvas.bgType] || '圆形';
        if (this.bgTypeOptions) this.bgTypeOptions.querySelectorAll('.cs-option').forEach(o =>
            o.classList.toggle('active', o.dataset.value === this.canvas.bgType));
        this.canvasSize.value = this.canvas.size;
        this.canvasSizeValue.textContent = `${this.canvas.size}×${this.canvas.size}`;
    }

    // -------------------------------------------------- 图标路径数据
    styleToPrefix(style) {
        switch (style) {
            case 'regular': return 'far';
            case 'brands': return 'fab';
            default: return 'fas';
        }
    }

    styleToDisplayClass(style, name) {
        return `${this.styleToPrefix(style)} fa-${name}`;
    }

    // 返回 { width, height, path }
    getIconData(name, style) {
        const ns = window.___FONT_AWESOME___;
        const prefix = this.styleToPrefix(style);
        if (ns && ns.styles && ns.styles[prefix] && ns.styles[prefix][name]) {
            const d = ns.styles[prefix][name];
            let path = d[4];
            if (Array.isArray(path)) path = path[path.length - 1]; // 兼容多路径
            return { width: d[0] || 512, height: d[1] || 512, path };
        }
        const fb = this.getFallbackPath(name);
        return fb ? { width: 512, height: 512, path: fb } : null;
    }

    getFallbackPath(name) {
        const fallback = {
            'heart': 'M47.6 300.4L228.3 469.1c7.5 7 17.4 10.9 27.7 10.9s20.2-3.9 27.7-10.9L464.4 300.4c30.4-28.3 47.6-68 47.6-109.5v-5.8c0-69.9-50.5-129.5-119.4-141C347 36.5 300.6 51.4 268 84L256 96 244 84c-32.6-32.6-79-47.5-124.6-39.9C50.5 55.6 0 115.2 0 185.1v5.8c0 41.5 17.2 81.2 47.6 109.5z',
            'star': 'M316.9 18C311.6 7 300.4 0 288.1 0s-23.4 7-28.8 18L195 150.3 51.4 171.5c-12 1.8-22 10.2-25.7 21.7s-.7 24.2 7.9 32.7L137.8 329 113.2 474.7c-2 12 3 24.2 12.9 31.3s23 8 33.8 2.3l128.3-68.5 128.3 68.5c10.8 5.7 23.9 4.9 33.8-2.3s14.9-19.3 12.9-31.3L438.5 329 542.7 225.9c8.6-8.5 11.7-21.2 7.9-32.7s-13.7-19.9-25.7-21.7L381.2 150.3 316.9 18z'
        };
        return fallback[name] || 'M256 512c141.4 0 256-114.6 256-256S397.4 0 256 0S0 114.6 0 256S114.6 512 256 512z';
    }

    // -------------------------------------------------- 生成合成 SVG
    round(n) { return Math.round(n * 100) / 100; }

    buildBackgroundSVG() {
        const cs = this.canvas.size;
        if (this.canvas.bgType === 'none') return '';
        const center = cs / 2;
        const size = cs * 0.98;
        const x = (cs - size) / 2;
        switch (this.canvas.bgType) {
            case 'circle':
                return `  <circle cx="${center}" cy="${center}" r="${this.round(size / 2)}" fill="${this.canvas.bgColor}"/>\n`;
            case 'square':
                return `  <rect x="${this.round(x)}" y="${this.round(x)}" width="${this.round(size)}" height="${this.round(size)}" fill="${this.canvas.bgColor}"/>\n`;
            case 'rounded': {
                const r = size * 0.18;
                return `  <rect x="${this.round(x)}" y="${this.round(x)}" width="${this.round(size)}" height="${this.round(size)}" rx="${this.round(r)}" ry="${this.round(r)}" fill="${this.canvas.bgColor}"/>\n`;
            }
            default: return '';
        }
    }

    // 单个图层 → <g> 字符串
    buildLayerSVG(layer) {
        const data = this.getIconData(layer.name, layer.style);
        if (!data || !data.path) return '';
        const cs = this.canvas.size;
        const { width: w, height: h, path } = data;

        const box = cs * (layer.size / 100);
        const scale = box / Math.max(w, h);
        const sx = this.round(scale * (layer.flipH ? -1 : 1));
        const sy = this.round(scale * (layer.flipV ? -1 : 1));
        const cx = this.round(cs / 2 + layer.offsetX);
        const cy = this.round(cs / 2 + layer.offsetY);

        // 变换顺序（作用于点为从右到左）：
        // 1. translate(-w/2,-h/2) 把图标中心移到原点
        // 2. scale(sx,sy)         缩放 + 水平/垂直翻转
        // 3. rotate(deg)          绕中心旋转
        // 4. translate(cx,cy)     移动到画布目标位置
        const transform =
            `translate(${cx} ${cy}) rotate(${layer.rotation}) scale(${sx} ${sy}) translate(${this.round(-w / 2)} ${this.round(-h / 2)})`;

        return `  <g transform="${transform}"><path d="${path}" fill="${layer.color}"/></g>\n`;
    }

    generateSVG() {
        try {
            const cs = this.canvas.size;
            const bg = this.buildBackgroundSVG();
            const body = this.layers.filter(l => l.visible).map(l => this.buildLayerSVG(l)).join('');

            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cs} ${cs}" width="${cs}" height="${cs}">\n${bg}${body}</svg>`;
            this.svgCode.value = svg;
            this.previewSvg.setAttribute('viewBox', `0 0 ${cs} ${cs}`);
            this.previewSvg.innerHTML = bg + body;
        } catch (error) {
            console.error('生成SVG失败:', error);
            this.svgCode.value = `// 生成SVG时出错: ${error.message}`;
        }
    }

    // -------------------------------------------------- 复制 / 下载 / favicon
    encodeSvg(svg) {
        return encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22');
    }

    copyToClipboard(text, label) {
        const done = () => this.showToast(`${label}已复制到剪贴板！`);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => this.fallbackCopy(text, done));
        } else {
            this.fallbackCopy(text, done);
        }
    }

    fallbackCopy(text, done) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); }
        catch (e) { this.showToast('复制失败，请手动复制'); }
        document.body.removeChild(ta);
    }

    downloadSVG() {
        const svg = this.svgCode.value;
        if (!svg || svg.includes('出错')) { this.showToast('SVG尚未生成完成，无法下载'); return; }
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const base = this.layers.length === 1 ? this.layers[0].name : `${this.layers.length}-layers`;
        a.href = url;
        a.download = `icon-${base}.svg`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
        this.showToast(`已下载: ${a.download}`);
    }

    updatePageFavicon() {
        const svg = this.svgCode.value;
        if (!svg || svg.includes('出错')) { this.showToast('SVG尚未生成完成，无法更新图标'); return; }
        const fav = document.createElement('link');
        fav.rel = 'icon';
        fav.type = 'image/svg+xml';
        fav.href = `data:image/svg+xml,${this.encodeSvg(svg)}`;
        document.querySelectorAll('link[rel="icon"]').forEach(l => {
            if (!l.href.includes('cdnjs.cloudflare.com')) l.remove();
        });
        document.head.appendChild(fav);
        this.showToast('页面图标已更新！查看浏览器标签页');
    }

    showToast(message) {
        this.toastMessage.textContent = message;
        this.toast.classList.add('show');
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => this.toast.classList.remove('show'), 2200);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.iconGenerator = new MultiLayerIconGenerator();
});

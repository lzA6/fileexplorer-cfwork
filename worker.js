// =================================================================================
//  项目: 文件夹结构树生成器 (Cloudflare Worker 单文件版)
//  功能: 本地文件夹结构树生成，支持内容打印和结构导出
//  作者: AI Assistant
//  日期: 2025-01-20
//  版本: 2.0.0 (优化版)
//
//  描述:
//  本应用完全在浏览器端运行，支持大文件夹处理，实时预览结构树，
//  可选择是否打印文件内容，支持一键复制和导出。
//  新增：文件大小显示、Token统计、性能优化、响应式布局
//
// =================================================================================

const CONFIG = {
  PROJECT_NAME: "文件夹结构树生成器 v2.0",
  PROJECT_VERSION: "2.0.0",
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB 单个文件最大大小
  CHUNK_SIZE: 100, // 每次处理的文件数量，避免阻塞
  DEFAULT_SETTINGS: {
    includeContent: false,
    includeHidden: false,
    maxDepth: 10,
    rememberPreferences: true
  }
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    if (url.pathname === '/') {
      return handleUI(request);
    } else {
      return new Response('Not Found', { status: 404 });
    }
  }
};

function handleUI(request) {
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${CONFIG.PROJECT_NAME}</title>
    <style>
        :root {
            --primary-color: #3b82f6;
            --primary-hover: #2563eb;
            --bg-color: #f8fafc;
            --sidebar-bg: #ffffff;
            --main-bg: #ffffff;
            --border-color: #e2e8f0;
            --text-color: #334155;
            --text-secondary: #64748b;
            --success-color: #10b981;
            --error-color: #ef4444;
            --warning-color: #f59e0b;
            --info-color: #06b6d4;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background-color: var(--bg-color);
            color: var(--text-color);
            line-height: 1.6;
            overflow-x: hidden;
        }

        .app-container {
            display: flex;
            min-height: 100vh;
            gap: 16px;
            padding: 16px;
        }

        /* 左侧边栏 */
        .sidebar {
            width: 320px;
            background: var(--sidebar-bg);
            border-radius: 12px;
            padding: 20px;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
            display: flex;
            flex-direction: column;
            gap: 16px;
            height: fit-content;
            max-height: calc(100vh - 32px);
            overflow-y: auto;
        }

        .section {
            background: white;
            padding: 16px;
            border-radius: 8px;
            border: 1px solid var(--border-color);
        }

        .section h3 {
            margin-bottom: 12px;
            color: var(--text-color);
            font-size: 14px;
            font-weight: 600;
            display: flex;
            align-items: center;
            gap: 6px;
        }

        .checkbox-group {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }

        .checkbox-item {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 14px;
            cursor: pointer;
            padding: 4px 0;
        }

        .checkbox-item input[type="checkbox"] {
            width: 16px;
            height: 16px;
            cursor: pointer;
        }

        .button-group {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }

        .btn {
            padding: 10px 16px;
            border: none;
            border-radius: 6px;
            cursor: pointer;
            font-size: 14px;
            font-weight: 500;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }

        .btn-primary {
            background: var(--primary-color);
            color: white;
        }

        .btn-primary:hover {
            background: var(--primary-hover);
            transform: translateY(-1px);
            box-shadow: 0 4px 8px rgba(59, 130, 246, 0.3);
        }

        .btn-secondary {
            background: #f1f5f9;
            color: var(--text-color);
            border: 1px solid var(--border-color);
        }

        .btn-secondary:hover {
            background: #e2e8f0;
            transform: translateY(-1px);
        }

        .btn-success {
            background: var(--success-color);
            color: white;
        }

        .btn-success:hover {
            background: #059669;
            transform: translateY(-1px);
            box-shadow: 0 4px 8px rgba(16, 185, 129, 0.3);
        }

        .btn-warning {
            background: var(--warning-color);
            color: white;
        }

        .btn-warning:hover {
            background: #d97706;
            transform: translateY(-1px);
        }

        .btn:disabled {
            opacity: 0.6;
            cursor: not-allowed;
            transform: none !important;
            box-shadow: none !important;
        }

        /* 主内容区 */
        .main-content {
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 16px;
            min-width: 0;
        }

        /* 统计信息面板 */
        .stats-panel {
            background: var(--main-bg);
            border-radius: 12px;
            padding: 16px 20px;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
            border: 1px solid var(--border-color);
            display: none;
        }

        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 12px;
        }

        .stat-item {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 12px;
            background: #f8fafc;
            border-radius: 8px;
            border: 1px solid #e2e8f0;
        }

        .stat-value {
            font-size: 18px;
            font-weight: 700;
            color: var(--primary-color);
        }

        .stat-label {
            font-size: 12px;
            color: var(--text-secondary);
            margin-top: 4px;
        }

        /* 上传区域 */
        .upload-area {
            background: var(--main-bg);
            border: 2px dashed var(--border-color);
            border-radius: 12px;
            padding: 30px 20px;
            text-align: center;
            transition: all 0.3s ease;
            cursor: pointer;
            min-height: 140px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
        }

        .upload-area:hover {
            border-color: var(--primary-color);
            background: #f8fafc;
            transform: translateY(-2px);
            box-shadow: 0 8px 16px rgba(0, 0, 0, 0.1);
        }

        .upload-area.dragover {
            border-color: var(--primary-color);
            background: #eff6ff;
            transform: scale(1.02);
        }

        .upload-icon {
            font-size: 36px;
            color: var(--text-secondary);
            margin-bottom: 12px;
        }

        .upload-text {
            color: var(--text-secondary);
            margin-bottom: 6px;
            font-size: 14px;
        }

        .upload-text.main {
            font-size: 16px;
            font-weight: 600;
            color: var(--text-color);
        }

        .browse-link {
            color: var(--primary-color);
            text-decoration: underline;
            cursor: pointer;
            font-weight: 500;
        }

        .progress-container {
            margin-top: 16px;
            width: 100%;
            max-width: 300px;
            display: none;
        }

        .progress-bar {
            width: 100%;
            height: 6px;
            background: #e2e8f0;
            border-radius: 3px;
            overflow: hidden;
        }

        .progress-fill {
            height: 100%;
            background: linear-gradient(90deg, var(--primary-color), var(--info-color));
            width: 0%;
            transition: width 0.3s ease;
        }

        .progress-text {
            font-size: 12px;
            color: var(--text-secondary);
            margin-top: 6px;
            text-align: center;
        }

        /* 结果区域 */
        .result-area {
            flex: 1;
            display: flex;
            flex-direction: column;
            background: var(--main-bg);
            border-radius: 12px;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
            overflow: hidden;
            min-height: 400px;
        }

        .result-header {
            padding: 16px 20px;
            border-bottom: 1px solid var(--border-color);
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #f8fafc;
        }

        .result-actions {
            display: flex;
            gap: 8px;
        }

        .result-content {
            flex: 1;
            padding: 16px;
            overflow: auto;
            font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
            font-size: 13px;
            line-height: 1.5;
            white-space: pre-wrap;
            background: #ffffff;
            min-height: 300px;
        }

        .tree-structure {
            color: #334155;
        }

        .tree-folder {
            color: #dc2626;
            font-weight: 600;
        }

        .tree-file {
            color: #059669;
        }

        .tree-size {
            color: #6b7280;
            font-size: 11px;
            margin-left: 8px;
            background: #f3f4f6;
            padding: 1px 4px;
            border-radius: 3px;
        }

        .tree-content {
            color: #6b7280;
            margin-left: 20px;
            font-style: italic;
            background: #f9fafb;
            padding: 2px 6px;
            border-radius: 4px;
            border-left: 2px solid #d1d5db;
        }

        /* 文件树面板 */
        .file-tree-panel {
            background: var(--sidebar-bg);
            border-radius: 12px;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
            overflow: hidden;
            display: none;
            max-height: 400px;
        }

        .file-tree-header {
            padding: 16px 20px;
            border-bottom: 1px solid var(--border-color);
            font-weight: 600;
            background: #f8fafc;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .file-tree-content {
            max-height: 300px;
            overflow-y: auto;
            padding: 12px;
        }

        .tree-node {
            margin-left: 16px;
        }

        .tree-item {
            padding: 6px 8px;
            border-radius: 6px;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 13px;
            transition: background-color 0.2s;
            margin: 2px 0;
        }

        .tree-item:hover {
            background: #f1f5f9;
        }

        .tree-item.selected {
            background: #dbeafe;
        }

        .tree-checkbox {
            width: 14px;
            height: 14px;
            cursor: pointer;
        }

        /* 状态消息 */
        .status-message {
            padding: 12px 16px;
            border-radius: 8px;
            margin-top: 10px;
            font-size: 14px;
            display: none;
            animation: slideIn 0.3s ease;
        }

        @keyframes slideIn {
            from { opacity: 0; transform: translateY(-10px); }
            to { opacity: 1; transform: translateY(0); }
        }

        .status-success {
            background: #d1fae5;
            color: #065f46;
            border: 1px solid #a7f3d0;
        }

        .status-error {
            background: #fee2e2;
            color: #991b1b;
            border: 1px solid #fecaca;
        }

        .status-info {
            background: #dbeafe;
            color: #1e40af;
            border: 1px solid #93c5fd;
        }

        /* 响应式设计 */
        @media (max-width: 1024px) {
            .app-container {
                flex-direction: column;
            }
            
            .sidebar {
                width: 100%;
                max-height: none;
            }
            
            .stats-grid {
                grid-template-columns: repeat(2, 1fr);
            }
        }

        @media (max-width: 640px) {
            .app-container {
                padding: 12px;
                gap: 12px;
            }
            
            .stats-grid {
                grid-template-columns: 1fr;
            }
            
            .result-actions {
                flex-direction: column;
            }
        }

        /* 加载动画 */
        .loading {
            display: inline-block;
            width: 16px;
            height: 16px;
            border: 2px solid #f3f3f3;
            border-top: 2px solid var(--primary-color);
            border-radius: 50%;
            animation: spin 1s linear infinite;
        }

        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        .hidden {
            display: none !important;
        }

        /* 滚动条样式 */
        ::-webkit-scrollbar {
            width: 6px;
            height: 6px;
        }

        ::-webkit-scrollbar-track {
            background: #f1f1f1;
            border-radius: 3px;
        }

        ::-webkit-scrollbar-thumb {
            background: #c1c1c1;
            border-radius: 3px;
        }

        ::-webkit-scrollbar-thumb:hover {
            background: #a8a8a8;
        }

        /* 文件夹信息 */
        .folder-info {
            background: #f0f9ff;
            border: 1px solid #bae6fd;
            border-radius: 8px;
            padding: 12px 16px;
            margin-top: 8px;
        }

        .folder-name {
            font-weight: 600;
            color: #0369a1;
            display: flex;
            align-items: center;
            gap: 6px;
        }
    </style>
</head>
<body>
    <div class="app-container">
        <!-- 左侧设置面板 -->
        <div class="sidebar">
            <div class="section">
                <h3>📁 文件夹选择</h3>
                <div class="button-group">
                    <button class="btn btn-primary" onclick="selectFolder()" id="selectFolderBtn">
                        <span>选择文件夹</span>
                    </button>
                    <div class="folder-info" id="folderInfo" style="display: none;">
                        <div class="folder-name" id="folderName">文件夹名称</div>
                        <div class="progress-container" id="progressContainer">
                            <div class="progress-bar">
                                <div class="progress-fill" id="progressFill"></div>
                            </div>
                            <div class="progress-text" id="progressText">正在扫描文件夹...</div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="section">
                <h3>⚙️ 生成选项</h3>
                <div class="checkbox-group">
                    <label class="checkbox-item">
                        <input type="checkbox" id="includeContent" onchange="updatePreview()">
                        <span>包含文件内容</span>
                    </label>
                    <label class="checkbox-item">
                        <input type="checkbox" id="includeHidden" onchange="updatePreview()">
                        <span>包含隐藏文件</span>
                    </label>
                    <label class="checkbox-item">
                        <input type="checkbox" id="rememberPreferences" checked>
                        <span>记住我的偏好</span>
                    </label>
                </div>
            </div>

            <div class="section">
                <h3>📊 统计信息</h3>
                <div class="stats-panel" id="statsPanel">
                    <div class="stats-grid">
                        <div class="stat-item">
                            <div class="stat-value" id="statFolders">0</div>
                            <div class="stat-label">文件夹</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-value" id="statFiles">0</div>
                            <div class="stat-label">文件</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-value" id="statTotalSize">0 B</div>
                            <div class="stat-label">总大小</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-value" id="statTokens">0</div>
                            <div class="stat-label">总Token</div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="section">
                <h3>📋 输出操作</h3>
                <div class="button-group">
                    <button class="btn btn-success" onclick="copyToClipboard()" id="copyBtn" disabled>
                        <span>📋 一键复制</span>
                    </button>
                    <button class="btn btn-secondary" onclick="exportToFile()" id="exportBtn" disabled>
                        <span>💾 导出为文件</span>
                    </button>
                    <button class="btn btn-warning" onclick="clearAll()">
                        <span>🗑️ 一键清空</span>
                    </button>
                </div>
            </div>

            <div class="status-message" id="statusMessage"></div>
        </div>

        <!-- 主内容区域 -->
        <div class="main-content">
            <!-- 上传区域 -->
            <div class="upload-area" id="uploadArea" onclick="selectFolder()">
                <div class="upload-icon">📁</div>
                <h3 class="upload-text main">点击选择文件夹或拖拽文件夹到这里</h3>
                <p class="upload-text">支持大文件夹处理，完全在本地运行，保护隐私</p>
                <p class="upload-text">自动统计文件数量、大小和Token信息</p>
            </div>

            <!-- 文件树结构面板 -->
            <div class="file-tree-panel" id="fileTreePanel">
                <div class="file-tree-header">
                    <span>🌲 文件结构树</span>
                    <div>
                        <button class="btn btn-secondary btn-sm" onclick="selectAllItems()" style="padding: 4px 8px; font-size: 12px;">全选</button>
                        <button class="btn btn-secondary btn-sm" onclick="deselectAllItems()" style="padding: 4px 8px; font-size: 12px;">全不选</button>
                    </div>
                </div>
                <div class="file-tree-content" id="fileTreeContent">
                    <!-- 动态生成的文件树 -->
                </div>
            </div>

            <!-- 结果预览区域 -->
            <div class="result-area">
                <div class="result-header">
                    <h3>📄 结构预览</h3>
                    <div class="result-actions">
                        <button class="btn btn-secondary" onclick="toggleTreeView()" id="toggleTreeBtn">
                            <span>🌲 显示文件树</span>
                        </button>
                    </div>
                </div>
                <div class="result-content" id="resultContent">
                    选择文件夹后，这里将显示文件夹结构树和统计信息...
                </div>
            </div>
        </div>
    </div>

    <script>
        // 全局状态
        const state = {
            folderHandle: null,
            fileTree: [],
            selectedItems: new Set(),
            stats: {
                folders: 0,
                files: 0,
                totalSize: 0,
                totalTokens: 0
            },
            settings: {
                includeContent: false,
                includeHidden: false,
                rememberPreferences: true
            },
            isProcessing: false
        };

        // DOM 元素
        const elements = {
            uploadArea: document.getElementById('uploadArea'),
            progressContainer: document.getElementById('progressContainer'),
            progressFill: document.getElementById('progressFill'),
            progressText: document.getElementById('progressText'),
            resultContent: document.getElementById('resultContent'),
            fileTreePanel: document.getElementById('fileTreePanel'),
            fileTreeContent: document.getElementById('fileTreeContent'),
            statusMessage: document.getElementById('statusMessage'),
            folderInfo: document.getElementById('folderInfo'),
            folderName: document.getElementById('folderName'),
            statsPanel: document.getElementById('statsPanel'),
            statFolders: document.getElementById('statFolders'),
            statFiles: document.getElementById('statFiles'),
            statTotalSize: document.getElementById('statTotalSize'),
            statTokens: document.getElementById('statTokens'),
            copyBtn: document.getElementById('copyBtn'),
            exportBtn: document.getElementById('exportBtn'),
            toggleTreeBtn: document.getElementById('toggleTreeBtn'),
            selectFolderBtn: document.getElementById('selectFolderBtn')
        };

        // 初始化
        document.addEventListener('DOMContentLoaded', function() {
            loadPreferences();
            setupDragAndDrop();
        });

        // 设置拖放功能
        function setupDragAndDrop() {
            elements.uploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                elements.uploadArea.classList.add('dragover');
            });

            elements.uploadArea.addEventListener('dragleave', () => {
                elements.uploadArea.classList.remove('dragover');
            });

            elements.uploadArea.addEventListener('drop', async (e) => {
                e.preventDefault();
                elements.uploadArea.classList.remove('dragover');
                
                const items = Array.from(e.dataTransfer.items);
                const folderItem = items.find(item => item.kind === 'file' && item.webkitGetAsEntry()?.isDirectory);
                
                if (folderItem) {
                    const entry = folderItem.webkitGetAsEntry();
                    await processFolderEntry(entry);
                } else {
                    showStatus('请拖放一个文件夹', 'error');
                }
            });
        }

        // 选择文件夹
        async function selectFolder() {
            if (!window.showDirectoryPicker) {
                showStatus('您的浏览器不支持文件夹选择API，请使用Chrome或Edge浏览器', 'error');
                return;
            }

            try {
                // 禁用按钮防止重复点击
                elements.selectFolderBtn.disabled = true;
                elements.selectFolderBtn.innerHTML = '<span class="loading"></span> 选择中...';
                
                state.folderHandle = await window.showDirectoryPicker();
                await processFolder();
            } catch (error) {
                if (error.name !== 'AbortError') {
                    showStatus('文件夹选择取消或失败: ' + error.message, 'error');
                }
            } finally {
                elements.selectFolderBtn.disabled = false;
                elements.selectFolderBtn.innerHTML = '<span>选择文件夹</span>';
            }
        }

        // 处理文件夹
        async function processFolder() {
            if (!state.folderHandle) return;

            // 重置状态
            resetStats();
            
            // 显示进度
            elements.folderInfo.style.display = 'block';
            elements.progressContainer.style.display = 'block';
            elements.progressFill.style.width = '0%';
            elements.progressText.textContent = '正在扫描文件夹结构...';
            state.isProcessing = true;

            try {
                const folderName = state.folderHandle.name;
                elements.folderName.textContent = \`📁 \${folderName}\`;
                
                // 构建文件树
                state.fileTree = await buildFileTree(state.folderHandle);
                
                // 默认选择所有项目
                selectAllItems();
                
                // 更新统计信息
                updateStats();
                
                // 更新预览
                updatePreview();
                
                // 显示文件树面板和统计面板
                elements.fileTreePanel.style.display = 'block';
                elements.statsPanel.style.display = 'block';
                renderFileTree();
                
                showStatus(\`✅ 成功加载文件夹: \${folderName}，共 \${state.stats.folders} 个文件夹，\${state.stats.files} 个文件\`, 'success');
                
            } catch (error) {
                console.error('处理文件夹时出错:', error);
                showStatus('❌ 处理文件夹时出错: ' + error.message, 'error');
            } finally {
                elements.progressContainer.style.display = 'none';
                state.isProcessing = false;
            }
        }

        // 构建文件树结构
        async function buildFileTree(dirHandle, depth = 0, path = '') {
            if (depth > 10) return []; // 限制深度防止无限递归
            
            const items = [];
            
            try {
                for await (const entry of dirHandle.values()) {
                    // 跳过隐藏文件（以.开头）
                    if (!state.settings.includeHidden && entry.name.startsWith('.')) {
                        continue;
                    }
                    
                    const itemPath = path ? \`\${path}/\${entry.name}\` : entry.name;
                    const item = {
                        name: entry.name,
                        kind: entry.kind,
                        handle: entry,
                        path: itemPath,
                        selected: true,
                        size: 0,
                        children: []
                    };
                    
                    if (entry.kind === 'directory') {
                        state.stats.folders++;
                        item.children = await buildFileTree(entry, depth + 1, itemPath);
                    } else {
                        state.stats.files++;
                        try {
                            const file = await entry.getFile();
                            item.size = file.size;
                            state.stats.totalSize += file.size;
                        } catch (e) {
                            console.warn('无法获取文件大小:', entry.name, e);
                        }
                    }
                    
                    items.push(item);
                    
                    // 更新进度
                    if (state.stats.files % 10 === 0) {
                        const progress = Math.min(95, (state.stats.files + state.stats.folders) / 1000 * 100);
                        elements.progressFill.style.width = \`\${progress}%\`;
                        elements.progressText.textContent = \`已扫描 \${state.stats.folders} 个文件夹，\${state.stats.files} 个文件...\`;
                        await new Promise(resolve => setTimeout(resolve, 0)); // 让UI更新
                    }
                }
            } catch (error) {
                console.warn('读取文件夹内容时出错:', error);
            }
            
            return items;
        }

        // 重置统计信息
        function resetStats() {
            state.stats = {
                folders: 0,
                files: 0,
                totalSize: 0,
                totalTokens: 0
            };
        }

        // 更新统计信息显示
        function updateStats() {
            elements.statFolders.textContent = state.stats.folders;
            elements.statFiles.textContent = state.stats.files;
            elements.statTotalSize.textContent = formatFileSize(state.stats.totalSize);
            elements.statTokens.textContent = state.stats.totalTokens.toLocaleString();
        }

        // 格式化文件大小
        function formatFileSize(bytes) {
            if (bytes === 0) return '0 B';
            const k = 1024;
            const sizes = ['B', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
        }

        // 计算Token数量（简单估算：1 token ≈ 4个字符）
        function calculateTokens(text) {
            return Math.ceil(text.length / 4);
        }

        // 渲染文件树
        function renderFileTree() {
            elements.fileTreeContent.innerHTML = '';
            renderTreeNodes(state.fileTree, elements.fileTreeContent);
        }

        // 递归渲染树节点
        function renderTreeNodes(nodes, container, level = 0) {
            nodes.forEach(node => {
                const nodeElement = document.createElement('div');
                nodeElement.className = 'tree-node';
                nodeElement.style.marginLeft = level * 16 + 'px';
                
                const itemElement = document.createElement('div');
                itemElement.className = \`tree-item \${node.selected ? 'selected' : ''}\`;
                itemElement.onclick = (e) => {
                    e.stopPropagation();
                    toggleItemSelection(node);
                };
                
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.className = 'tree-checkbox';
                checkbox.checked = node.selected;
                checkbox.onclick = (e) => {
                    e.stopPropagation();
                    toggleItemSelection(node);
                };
                
                const icon = node.kind === 'directory' ? '📁' : '📄';
                const nameSpan = document.createElement('span');
                nameSpan.innerHTML = \`\${icon} \${node.name}\`;
                
                // 添加文件大小
                if (node.kind === 'file' && node.size > 0) {
                    const sizeSpan = document.createElement('span');
                    sizeSpan.className = 'tree-size';
                    sizeSpan.textContent = formatFileSize(node.size);
                    nameSpan.appendChild(sizeSpan);
                }
                
                itemElement.appendChild(checkbox);
                itemElement.appendChild(nameSpan);
                nodeElement.appendChild(itemElement);
                container.appendChild(nodeElement);
                
                if (node.kind === 'directory' && node.children.length > 0) {
                    renderTreeNodes(node.children, nodeElement, level + 1);
                }
            });
        }

        // 切换项目选择状态
        function toggleItemSelection(node) {
            node.selected = !node.selected;
            setSelectionRecursive(node, node.selected);
            renderFileTree();
            updatePreview();
        }

        // 递归设置选择状态
        function setSelectionRecursive(node, selected) {
            node.selected = selected;
            if (node.children) {
                node.children.forEach(child => setSelectionRecursive(child, selected));
            }
        }

        // 选择所有项目
        function selectAllItems() {
            state.fileTree.forEach(node => setSelectionRecursive(node, true));
            renderFileTree();
            updatePreview();
        }

        // 取消选择所有项目
        function deselectAllItems() {
            state.fileTree.forEach(node => setSelectionRecursive(node, false));
            renderFileTree();
            updatePreview();
        }

        // 更新预览
        async function updatePreview() {
            if (!state.folderHandle || state.isProcessing) return;
            
            // 更新设置
            state.settings.includeContent = document.getElementById('includeContent').checked;
            state.settings.includeHidden = document.getElementById('includeHidden').checked;
            
            try {
                const structure = await generateStructureText();
                elements.resultContent.innerHTML = structure;
                
                // 启用操作按钮
                elements.copyBtn.disabled = false;
                elements.exportBtn.disabled = false;
                
            } catch (error) {
                console.error('生成结构时出错:', error);
                showStatus('生成结构时出错: ' + error.message, 'error');
            }
        }

        // 生成结构文本
        async function generateStructureText() {
            let result = \`📁 \${state.folderHandle.name}\\n\`;
            result += \`生成时间: \${new Date().toLocaleString()}\\n\`;
            result += \`包含内容: \${state.settings.includeContent ? '是' : '否'}\\n\`;
            result += \`文件夹数: \${state.stats.folders} | 文件数: \${state.stats.files} | 总大小: \${formatFileSize(state.stats.totalSize)} | 总Token: \${state.stats.totalTokens.toLocaleString()}\\n\`;
            result += '='.repeat(60) + '\\n\\n';
            
            // 重置Token计数
            state.stats.totalTokens = 0;
            
            for (const node of state.fileTree) {
                if (node.selected) {
                    result += await generateNodeText(node, '');
                }
            }
            
            // 更新统计信息中的Token计数
            updateStats();
            
            return result;
        }

        // 递归生成节点文本
        async function generateNodeText(node, indent) {
            let result = '';
            
            if (!node.selected) return result;
            
            const icon = node.kind === 'directory' ? '📁' : '📄';
            let line = \`\${indent}\${icon} \${node.name}\`;
            
            // 添加文件大小
            if (node.kind === 'file' && node.size > 0) {
                line += \` <span class="tree-size">\${formatFileSize(node.size)}</span>\`;
            }
            
            result += line + '\\n';
            
            if (node.kind === 'directory') {
                for (const child of node.children) {
                    if (child.selected) {
                        result += await generateNodeText(child, indent + '  ');
                    }
                }
            } else if (state.settings.includeContent) {
                try {
                    const file = await node.handle.getFile();
                    if (file.size <= ${CONFIG.MAX_FILE_SIZE}) {
                        const content = await file.text();
                        if (content.trim()) {
                            const tokenCount = calculateTokens(content);
                            state.stats.totalTokens += tokenCount;
                            result += \`\${indent}  └── 内容: "\${content.substring(0, 150)}\${content.length > 150 ? '...' : ''}" <span class="tree-size">\${tokenCount} tokens</span>\\n\`;
                        }
                    } else {
                        result += \`\${indent}  └── [文件过大，跳过内容]\${node.size > 0 ? \` <span class="tree-size">\${formatFileSize(node.size)}</span>\` : ''}\\n\`;
                    }
                } catch (error) {
                    result += \`\${indent}  └── [无法读取文件内容]\\n\`;
                }
            }
            
            return result;
        }

        // 复制到剪贴板
        async function copyToClipboard() {
            try {
                const text = elements.resultContent.textContent;
                await navigator.clipboard.writeText(text);
                showStatus('✅ 已复制到剪贴板!', 'success');
            } catch (error) {
                showStatus('❌ 复制失败: ' + error.message, 'error');
            }
        }

        // 导出为文件
        function exportToFile() {
            const text = elements.resultContent.textContent;
            const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = \`\${state.folderHandle?.name || 'folder'}_structure_\${new Date().toISOString().slice(0, 10)}.txt\`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            showStatus('✅ 文件已导出!', 'success');
        }

        // 清空所有
        function clearAll() {
            state.folderHandle = null;
            state.fileTree = [];
            state.selectedItems.clear();
            resetStats();
            
            elements.resultContent.textContent = '选择文件夹后，这里将显示文件夹结构树和统计信息...';
            elements.fileTreePanel.style.display = 'none';
            elements.statsPanel.style.display = 'none';
            elements.folderInfo.style.display = 'none';
            elements.copyBtn.disabled = true;
            elements.exportBtn.disabled = true;
            
            showStatus('🗑️ 已清空所有内容', 'info');
        }

        // 切换文件树视图
        function toggleTreeView() {
            const isVisible = elements.fileTreePanel.style.display === 'block';
            elements.fileTreePanel.style.display = isVisible ? 'none' : 'block';
            elements.toggleTreeBtn.innerHTML = isVisible ? 
                '<span>🌲 显示文件树</span>' : 
                '<span>📋 隐藏文件树</span>';
        }

        // 显示状态消息
        function showStatus(message, type = 'info') {
            elements.statusMessage.textContent = message;
            elements.statusMessage.className = \`status-message status-\${type}\`;
            elements.statusMessage.style.display = 'block';
            
            setTimeout(() => {
                elements.statusMessage.style.display = 'none';
            }, 4000);
        }

        // 加载用户偏好
        function loadPreferences() {
            try {
                const saved = localStorage.getItem('folderTreeGenerator_preferences');
                if (saved) {
                    const preferences = JSON.parse(saved);
                    document.getElementById('includeContent').checked = preferences.includeContent || false;
                    document.getElementById('includeHidden').checked = preferences.includeHidden || false;
                    document.getElementById('rememberPreferences').checked = preferences.rememberPreferences !== false;
                    
                    state.settings = { ...state.settings, ...preferences };
                }
            } catch (error) {
                console.warn('加载偏好设置失败:', error);
            }
        }

        // 保存用户偏好
        function savePreferences() {
            if (document.getElementById('rememberPreferences').checked) {
                try {
                    localStorage.setItem('folderTreeGenerator_preferences', JSON.stringify(state.settings));
                } catch (error) {
                    console.warn('保存偏好设置失败:', error);
                }
            }
        }

        // 在页面卸载前保存偏好
        window.addEventListener('beforeunload', savePreferences);
    </script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
    },
  });
}

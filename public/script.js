// public/script.js

// ====== الإعدادات الثابتة ======
const GITHUB_USERNAME = "abnmelo72-wq";

// ====== المتغيرات العامة ======
let scene, camera, renderer, controls;
let nodes = [];
let connections = [];
let selectedNode = null;
let treeData = null;
let githubToken = "";
let currentRepo = "";
let socket = null;
let syncInterval = null;

// ====== تهيئة النظام ======
async function init() {
    // تهيئة Three.js
    initThreeJS();
    
    // إعداد مستمعي الأحداث
    setupEventListeners();
    
    // محاولة تحميل التوكن المحفوظ
    loadSavedToken();
    
    // تحديث حالة الاتصال
    updateConnectionStatus(false, "جاهز للاتصال");
}

// ====== إدارة التوكنات ======
function loadSavedToken() {
    const encryptedToken = localStorage.getItem('github_token');
    if (encryptedToken) {
        try {
            githubToken = CryptoJS.AES.decrypt(encryptedToken, 'secret-key').toString(CryptoJS.enc.Utf8);
            document.getElementById('github-token').value = "••••••••••";
            loadRepositories();
        } catch (e) {
            console.error("فك التشفير فشل:", e);
            showNotification("فشل تحميل التوكن المحفوظ", "error");
        }
    }
}

function saveToken(token) {
    try {
        const encrypted = CryptoJS.AES.encrypt(token, 'secret-key').toString();
        localStorage.setItem('github_token', encrypted);
        githubToken = token;
        return true;
    } catch (e) {
        console.error("فشل تشفير التوكن:", e);
        showNotification("فشل في حفظ التوكن", "error");
        return false;
    }
}

// ====== GitHub API Integration ======
async function loadRepositories() {
    try {
        updateConnectionStatus(false, "جاري تحميل المستودعات...");
        
        const response = await fetch(`https://api.github.com/users/${GITHUB_USERNAME}/repos`, {
            headers: {
                Authorization: `Bearer ${githubToken}`
            }
        });
        
        if (!response.ok) {
            if (response.status === 401) {
                throw new Error("التوكن غير صالح أو منتهي الصلاحية");
            }
            throw new Error(`خطأ GitHub: ${response.status}`);
        }
        
        const repos = await response.json();
        const selector = document.getElementById('repo-selector');
        selector.innerHTML = '<option value="">اختر مستودعاً</option>';
        
        repos.forEach(repo => {
            const option = document.createElement('option');
            option.value = repo.name;
            option.textContent = repo.name;
            selector.appendChild(option);
        });
        
        showNotification("تم تحميل المستودعات بنجاح!");
        updateConnectionStatus(true, "متصل بـ GitHub");
        return true;
    } catch (error) {
        console.error('فشل جلب المستودعات:', error);
        showNotification(`فشل جلب المستودعات: ${error.message}`, "error");
        updateConnectionStatus(false, "فشل الاتصال: " + error.message);
        return false;
    }
}

async function fetchRepoStructure(repoName) {
    try {
        showLoader();
        updateConnectionStatus(false, "جاري تحميل هيكل المستودع...");
        
        const response = await fetch(
            `https://api.github.com/repos/${GITHUB_USERNAME}/${repoName}/git/trees/main?recursive=1`,
            {
                headers: {
                    Authorization: `Bearer ${githubToken}`,
                    Accept: 'application/vnd.github.v3+json'
                }
            }
        );
        
        if (!response.ok) throw new Error(`خطأ GitHub: ${response.status}`);
        
        const data = await response.json();
        return data.tree;
    } catch (error) {
        console.error('فشل جلب هيكل المستودع:', error);
        showNotification(`فشل جلب الهيكل: ${error.message}`, "error");
        return null;
    } finally {
        hideLoader();
    }
}

async function fetchFileContent(fileUrl) {
    try {
        const response = await fetch(fileUrl, {
            headers: {
                Authorization: `Bearer ${githubToken}`,
                Accept: 'application/vnd.github.v3.raw'
            }
        });
        
        if (!response.ok) throw new Error(`خطأ GitHub: ${response.status}`);
        
        return await response.text();
    } catch (error) {
        console.error('فشل جلب محتوى الملف:', error);
        return null;
    }
}

function buildTreeFromGitHubData(items) {
    const root = {
        name: 'المستودع الرئيسي',
        type: 'folder',
        children: [],
        path: '/'
    };
    
    const pathMap = { '/': root };
    
    items.forEach(item => {
        const pathParts = item.path.split('/');
        let currentPath = '/';
        
        pathParts.forEach((part, index) => {
            const isFile = index === pathParts.length - 1 && item.type === 'blob';
            const newPath = `${currentPath}${part}/`;
            
            if (!pathMap[newPath]) {
                const parent = pathMap[currentPath];
                const newNode = {
                    name: part,
                    type: isFile ? 'file' : 'folder',
                    path: newPath,
                    size: item.size ? `${Math.round(item.size / 1024 * 100) / 100} KB` : '0 KB',
                    sha: item.sha,
                    url: item.url,
                    children: isFile ? undefined : []
                };
                
                parent.children.push(newNode);
                pathMap[newPath] = newNode;
            }
            
            currentPath = newPath;
        });
    });
    
    return root;
}

// ====== Three.js Functions ======
function initThreeJS() {
    // إنشاء المشهد
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a2a);
    scene.fog = new THREE.Fog(0x0a0a2a, 20, 100);
    
    // الكاميرا
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 50;
    
    // العارض
    const container = document.getElementById('tree-3d');
    renderer = new THREE.WebGLRenderer({ 
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
    });
    renderer.setSize(container.offsetWidth, container.offsetHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.appendChild(renderer.domElement);
    
    // عناصر تحكم الكاميرا
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.screenSpacePanning = false;
    controls.minDistance = 10;
    controls.maxDistance = 100;
    controls.enablePan = true;
    
    // إضاءة
    const ambientLight = new THREE.AmbientLight(0x404040, 2.5);
    scene.add(ambientLight);
    
    const directionalLight1 = new THREE.DirectionalLight(0xffffff, 1.2);
    directionalLight1.position.set(1, 1, 1);
    scene.add(directionalLight1);
    
    const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight2.position.set(-1, -1, -1);
    scene.add(directionalLight2);
    
    // بدء العرض
    animate();
}

// ====== وظائف الشجرة ======
function renderTree(data) {
    // مسح المشهد الحالي
    clearScene();
    
    if (!data) {
        showNotification("لا توجد بيانات لعرضها", "error");
        return;
    }
    
    // بناء الشجرة
    buildTreeFromData(data);
    
    // تحديث الإحصائيات
    updateTreeStats();
}

function buildTreeFromData(data) {
    // إنشاء العقدة الجذرية
    const rootNode = createNode(data.name, 0, 30, 0);
    scene.add(rootNode);
    
    // إنشاء العقد الفرعية
    data.children.forEach((child, index) => {
        const angle = (index / data.children.length) * Math.PI * 2;
        const radius = 15;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        
        const childNode = createNode(child.name, x, 20, z);
        scene.add(childNode);
        
        // إنشاء اتصال بين العقد
        const connection = createConnection(rootNode.position, childNode.position);
        scene.add(connection);
    });
}

function createNode(name, x, y, z) {
    const geometry = new THREE.SphereGeometry(1.5, 16, 16);
    const material = new THREE.MeshPhongMaterial({ color: 0x3498db });
    const node = new THREE.Mesh(geometry, material);
    node.position.set(x, y, z);
    
    // إضافة نص
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.font = 'Bold 20px Arial';
    context.fillText(name, 0, 30);
    
    const texture = new THREE.CanvasTexture(canvas);
    const labelMaterial = new THREE.SpriteMaterial({ map: texture });
    const label = new THREE.Sprite(labelMaterial);
    label.position.set(x, y + 2, z);
    scene.add(label);
    
    return node;
}

function createConnection(start, end) {
    const curve = new THREE.LineCurve3(start, end);
    const geometry = new THREE.TubeGeometry(curve, 64, 0.2, 8, false);
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
    return new THREE.Mesh(geometry, material);
}

function clearScene() {
    while(scene.children.length > 0) { 
        scene.remove(scene.children[0]); 
    }
}

// ====== OpenAI Integration ======
async function analyzeCodeWithAI(content) {
    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content })
        });
        
        if (!response.ok) throw new Error('فشل في تحليل الكود');
        
        const result = await response.json();
        return result.analysis;
    } catch (error) {
        console.error('فشل في استدعاء الذكاء الاصطناعي:', error);
        return "فشل في الحصول على التحليل. الرجاء المحاولة لاحقاً.";
    }
}

// ====== Real-time Sync System ======
function setupRealtimeSync(repoName) {
    // ... (كود المزامنة) ...
}

// ====== Utilities ======
function showLoader() {
    const container = document.getElementById('tree-3d');
    container.innerHTML = '<div class="loader"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</div>';
}

function hideLoader() {
    const loader = document.querySelector('#tree-3d .loader');
    if (loader) loader.remove();
}

function showNotification(message, type = "success") {
    const notification = document.createElement('div');
    notification.className = `notification ${type === 'error' ? 'error' : ''}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

function updateConnectionStatus(connected = false, message = "") {
    const indicator = document.getElementById('status-indicator');
    const text = document.getElementById('status-text');
    const syncStatus = document.getElementById('sync-status');
    
    if (connected) {
        indicator.className = 'status-indicator connected';
        text.textContent = message || "متصل بـ GitHub";
        text.style.color = "#2ecc71";
        syncStatus.textContent = "متصل";
        syncStatus.className = 'sync-badge';
    } else {
        indicator.className = 'status-indicator';
        text.textContent = message || "غير متصل";
        text.style.color = "#e74c3c";
        syncStatus.textContent = "غير متصل";
        syncStatus.className = 'sync-badge error';
    }
}

function updateTreeStats() {
    // ... (كود تحديث الإحصائيات) ...
}

function updateNodeDetails(node) {
    document.getElementById('node-name').textContent = node.name;
    document.getElementById('node-type').textContent = node.type === 'folder' ? 'مجلد' : 'ملف';
    document.getElementById('node-type-display').className = `node-type ${node.type}`;
    document.getElementById('node-size').textContent = node.size || '0 KB';
    document.getElementById('node-path').textContent = node.path || '/';
    document.getElementById('node-created').textContent = node.created || '-';
    document.getElementById('node-modified').textContent = node.modified || '-';
}

// ====== Event Listeners ======
function setupEventListeners() {
    // زر الاتصال
    document.getElementById('connect-btn').addEventListener('click', async () => {
        // الحصول على التوكن من الحقل
        githubToken = document.getElementById('github-token').value.trim();
        
        if (!githubToken) {
            showNotification("الرجاء إدخال GitHub Token", "error");
            return;
        }
        
        // حفظ التوكن
        if (!saveToken(githubToken)) return;
        
        // تحديث حالة الاتصال
        updateConnectionStatus(false, "جاري الاتصال...");
        
        // تحميل المستودعات
        if (await loadRepositories()) {
            document.getElementById('auth-panel').style.display = 'none';
            showNotification("تم الاتصال بـ GitHub بنجاح!");
        }
    });
    
    // اختيار المستودع
    document.getElementById('repo-selector').addEventListener('change', async (e) => {
        currentRepo = e.target.value;
        if (!currentRepo) return;
        
        // تحميل هيكل المستودع
        const items = await fetchRepoStructure(currentRepo);
        if (!items) return;
        
        // بناء الشجرة
        treeData = buildTreeFromGitHubData(items);
        renderTree(treeData);
        
        // بدء المزامنة
        setupRealtimeSync(currentRepo);
    });
    
    // تحديث الشجرة
    document.getElementById('refresh-btn').addEventListener('click', () => {
        if (currentRepo) {
            setupRealtimeSync(currentRepo);
        } else {
            showNotification("الرجاء اختيار مستودع أولاً", "error");
        }
    });
    
    // ... (بقية مستمعي الأحداث) ...
}

// ====== دورة التصيير ======
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

// ====== Initialize System ======
document.addEventListener('DOMContentLoaded', init);

// معالجة تغيير حجم النافذة
window.addEventListener('resize', () => {
    if (camera && renderer) {
        camera.aspect = document.getElementById('tree-3d').offsetWidth / 
                        document.getElementById('tree-3d').offsetHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(
            document.getElementById('tree-3d').offsetWidth, 
            document.getElementById('tree-3d').offsetHeight
        );
    }
});

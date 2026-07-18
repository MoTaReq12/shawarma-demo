const URL = "https://script.google.com/macros/s/AKfycbz7PiPqHGmUafstKW4bvVSklLn5gKjP1_3cC4Wg6u6AUqNMXlgRY4Va97RzbhzL34kwBQ/exec";

/* أيقونة افتراضية لكل قسم (تُستخدم لو مفيش صورة في عمود Image بالشيت) */
const CATEGORY_ICONS = {
    "شاورما": "🌯",
    "سندوتشات": "🥪",
    "كريب": "🌮",
    "فتات ووجبات": "🍚"
};
const DEFAULT_ICON = "🍽️";

let cafeConfig = {};
let menuItems = [];
let cart = {};              // id -> qty
let activeCategory = 'all';

/* ==================== الثيم ==================== */
function initTheme() {
    const savedTheme = localStorage.getItem('shawarma_theme') || 'light';
    applyTheme(savedTheme);
    document.getElementById('themeToggle').addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        applyTheme(current === 'dark' ? 'light' : 'dark');
    });
}
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.getElementById('themeToggle').innerText = theme === 'dark' ? '☀️' : '🌙';
    localStorage.setItem('shawarma_theme', theme);
}

/* ==================== بيانات المطعم ==================== */
function renderRestaurantInfo() {
    const cafeInfo = document.querySelector('.cafe-info');

    // إضافة/تحديث اللوجو
    let logoImg = cafeInfo.querySelector('.cafe-logo');
    if (!logoImg) {
        logoImg = document.createElement('img');
        logoImg.className = 'cafe-logo';
        cafeInfo.insertBefore(logoImg, cafeInfo.firstChild);
    }
    if (cafeConfig.LogoURL) {
        logoImg.src = cafeConfig.LogoURL;
        logoImg.alt = cafeConfig.CafeName || 'Logo';
        logoImg.style.display = 'block';
    } else {
        logoImg.style.display = 'none';
    }

    document.querySelector('.cafe-info h1').innerText = cafeConfig.CafeName || 'بيت الشاورما';
    document.querySelector('.cafe-tagline').innerText = cafeConfig.Tagline || '';
}

/* ==================== التصنيفات ==================== */
function getCategories() {
    return Array.from(new Set(menuItems.map(i => i.category).filter(Boolean)));
}
function renderCategoryTabs() {
    const wrap = document.getElementById('categoryTabs');
    const categories = getCategories();

    let html = `<button class="cat-tab ${activeCategory === 'all' ? 'active' : ''}" data-cat="all">الكل</button>`;
    html += categories.map(cat =>
        `<button class="cat-tab ${activeCategory === cat ? 'active' : ''}" data-cat="${cat}">${cat}</button>`
    ).join('');
    wrap.innerHTML = html;

    wrap.querySelectorAll('.cat-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            activeCategory = tab.dataset.cat;
            renderCategoryTabs();
            renderMenuList();
        });
    });
}

/* ==================== قائمة الأصناف ==================== */
function renderMenuList() {
    const wrap = document.getElementById('menu-list');
    const filtered = activeCategory === 'all'
        ? menuItems
        : menuItems.filter(i => i.category === activeCategory);

    const groups = {};
    filtered.forEach(item => {
        const cat = item.category || '';
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(item);
    });

    let html = '';
    Object.keys(groups).forEach(cat => {
        if (activeCategory === 'all') html += `<div class="menu-category-title">${cat}</div>`;
        groups[cat].forEach(item => {
            const qty = cart[item.id] || 0;
            const icon = CATEGORY_ICONS[item.category] || DEFAULT_ICON;
            const visual = item.image
                ? `<div class="menu-item-icon" style="padding:0;overflow:hidden;">
                       <img src="${item.image}" alt="${item.nameAR}" style="width:100%;height:100%;object-fit:cover;border-radius:14px;"
                            onerror="this.parentElement.style.padding='';this.remove();this.parentElement.innerText='${icon}';">
                   </div>`
                : `<div class="menu-item-icon">${icon}</div>`;

            html += `
                <div class="menu-item" data-id="${item.id}">
                    ${visual}
                    <div class="menu-item-info">
                        <h4>${item.nameAR}</h4>
                        <div class="menu-item-price">${item.price} ج.م</div>
                    </div>
                    <div class="qty-stepper">
                        <button class="qty-btn minus" data-id="${item.id}">−</button>
                        <span class="qty-value" id="qty-${item.id}">${qty}</span>
                        <button class="qty-btn plus" data-id="${item.id}">+</button>
                    </div>
                </div>`;
        });
    });
    wrap.innerHTML = html;

    wrap.querySelectorAll('.qty-btn.plus').forEach(btn => {
        btn.addEventListener('click', () => changeQty(btn.dataset.id, 1));
    });
    wrap.querySelectorAll('.qty-btn.minus').forEach(btn => {
        btn.addEventListener('click', () => changeQty(btn.dataset.id, -1));
    });
}

/* ==================== إدارة العربة ==================== */
function changeQty(id, delta) {
    const current = cart[id] || 0;
    const next = Math.max(0, current + delta);
    if (next === 0) delete cart[id]; else cart[id] = next;

    const qtyEl = document.getElementById(`qty-${id}`);
    if (qtyEl) qtyEl.innerText = next;

    updateCartBar();
}

function getCartEntries() {
    return Object.keys(cart).map(id => {
        const item = menuItems.find(i => String(i.id) === String(id));
        const qty = cart[id];
        return item ? { item, qty } : null;
    }).filter(Boolean);
}

function updateCartBar() {
    const entries = getCartEntries();
    const count = entries.reduce((sum, e) => sum + e.qty, 0);
    const total = entries.reduce((sum, e) => sum + (Number(e.item.price) * e.qty), 0);

    document.getElementById('cartCount').innerText = count;
    document.getElementById('cartTotal').innerText = `${total} ج.م`;

    const cartBar = document.getElementById('cartBar');
    if (count > 0) cartBar.classList.add('visible');
    else cartBar.classList.remove('visible');
}

/* ==================== المودال ==================== */
const modalOverlay    = document.getElementById('modalOverlay');
const cartStep         = document.getElementById('cartStep');
const modalSuccessStep = document.getElementById('modalSuccessStep');

function openCartModal() {
    const entries = getCartEntries();
    if (entries.length === 0) {
        alert("اختار صنف واحد على الأقل قبل الطلب!");
        return;
    }

    const tableNum = document.getElementById('tableNumber').value.trim();
    document.getElementById('cartTableSummary').innerText = 'ترابيزة رقم ' + (tableNum || '—');

    renderCartItemsList(entries);

    cartStep.hidden = false;
    modalSuccessStep.hidden = true;
    modalOverlay.classList.add('open');
}

function renderCartItemsList(entries) {
    const wrap = document.getElementById('cartItemsList');
    let total = 0;
    wrap.innerHTML = entries.map(e => {
        const lineTotal = Number(e.item.price) * e.qty;
        total += lineTotal;
        return `
            <div class="cart-item-row">
                <span class="cart-item-name">${e.item.nameAR} × ${e.qty}</span>
                <span class="cart-item-line-total">${lineTotal} ج.م</span>
            </div>`;
    }).join('');
    document.getElementById('cartSubtotal').innerText = `${total} ج.م`;
}

function closeModal() {
    modalOverlay.classList.remove('open');
}

document.getElementById('openCartBtn').addEventListener('click', openCartModal);
document.getElementById('modalCancel').addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });

/* ==================== تأكيد الطلب ==================== */
let lastOrderMsg = '';

document.getElementById('modalConfirm').addEventListener('click', async () => {
    const tableNum = document.getElementById('tableNumber').value.trim();
    if (!tableNum) {
        alert("من فضلك اكتب رقم الترابيزة!");
        return;
    }

    const entries = getCartEntries();
    if (entries.length === 0) {
        alert("اختار صنف واحد على الأقل قبل الطلب!");
        return;
    }

    const notes = document.getElementById('orderNotes').value.trim();
    const total = entries.reduce((sum, e) => sum + (Number(e.item.price) * e.qty), 0);
    const itemsText = entries.map(e => `${e.item.nameAR} x${e.qty}`).join(', ');

    await fetch(URL, {
        method: 'POST',
        body: JSON.stringify({
            table: tableNum,
            items: itemsText,
            total: total,
            notes: notes
        })
    });

    lastOrderMsg = `طلب جديد - ترابيزة ${tableNum}\n${itemsText}\nالإجمالي: ${total} ج.م${notes ? '\nملاحظات: ' + notes : ''}`;

    document.getElementById('successSummary').innerText = `ترابيزة ${tableNum} • ${total} ج.م`;

    cartStep.hidden = true;
    modalSuccessStep.hidden = false;

    cart = {};
    updateCartBar();
    renderMenuList();
});

document.getElementById('sendWhatsappBtn').addEventListener('click', () => {
    const phone = cafeConfig.WhatsAppPhone || '';
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(lastOrderMsg)}`);
});

document.getElementById('modalDoneBtn').addEventListener('click', closeModal);

/* ==================== التحميل الأساسي ==================== */
const introScreen = document.getElementById('introScreen');

async function init() {
    initTheme();

    const minDelay = new Promise(resolve => setTimeout(resolve, 1200));
    const fetchData = fetch(`${URL}?t=${new Date().getTime()}`)
        .then(res => res.json())
        .catch(e => { console.error(e); return null; });

    const [, data] = await Promise.all([minDelay, fetchData]);
    if (data) {
        cafeConfig = data.dashboard || {};
        menuItems  = data.items || [];
        renderRestaurantInfo();
        renderCategoryTabs();
        renderMenuList();
    }

    introScreen.classList.add('hide');
    setTimeout(() => introScreen.remove(), 700);
}

init();
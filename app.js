// Category key => icon and label. Wishes without a known category fall under "other".
const CATEGORIES = {
    devices:  { icon: '🔌', label: 'Девайси' },
    vitamins: { icon: '💊', label: 'Вітаміни' },
    clothes:  { icon: '👗', label: 'Одяг' },
    beauty:   { icon: '💄', label: 'Краса' },
    home:     { icon: '🏠', label: 'Для дому' },
    other:    { icon: '🎁', label: 'Інше' },
};

// Price ranges: min is exclusive, max is inclusive.
const FILTERS = {
    all:  { label: 'Усі' },
    low:  { label: 'до 100 zł', min: 0, max: 100 },
    mid:  { label: '100–500 zł', min: 100, max: 500 },
    high: { label: 'понад 500 zł', min: 500, max: Infinity },
};

// Splits at the first separator only; the second part is '' if there is none.
function splitOnce(text, separator) {
    const at = text.indexOf(separator);

    return at === -1 ? [text, ''] : [text.slice(0, at), text.slice(at + separator.length)];
}

function shopName(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
}

function parseWish(line) {
    let category = 'other';
    const tag = line.match(/^\[([\p{L}\p{N}_-]+)\]\s*/u);

    if (tag) {
        const key = tag[1].toLowerCase();
        category = Object.hasOwn(CATEGORIES, key) ? key : 'other';
        line = line.slice(tag[0].length);
    }

    const [rest, price] = splitOnce(line, ' | ').map((part) => part.trim());
    const [title, details] = splitOnce(rest, ' - ').map((part) => part.trim());
    const isLink = /^https?:\/\/\S+$/i.test(details);

    return {
        category,
        title,
        price,
        url: isLink ? details : null,
        meta: isLink ? shopName(details) : details,
    };
}

// Numeric value of a price like "≈ 1 087,50 zł", or null if there is none.
function priceValue(price) {
    const match = price.match(/\d+(?:[  ]\d{3})*(?:[.,]\d+)?/);

    return match ? Number(match[0].replace(/[  ]/g, '').replace(',', '.')) : null;
}

function filterUrl(price, cat) {
    return '?' + new URLSearchParams({ price, cat });
}

// Creates an element. Text is always inserted as text, never as HTML.
function el(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);

    for (const [name, value] of Object.entries(attributes)) {
        node.setAttribute(name, value);
    }

    node.append(...children);

    return node;
}

function filterLink(text, href, isActive) {
    return el('a', isActive ? { href, 'aria-current': 'true' } : { href }, text);
}

function externalIcon() {
    const template = document.createElement('template');
    template.innerHTML = `
        <svg class="external" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
        </svg>`;

    return template.content.firstElementChild;
}

function wishItem(wish) {
    const { icon, label } = CATEGORIES[wish.category];

    const title = wish.url
        ? el('a', {
            class: 'title',
            href: wish.url,
            target: '_blank',
            rel: 'noopener noreferrer',
            title: 'Відкрити на сайті магазину',
        }, wish.title, ' ', externalIcon())
        : wish.title;

    const info = el('div', { class: 'info' }, el('h2', {}, title));

    if (wish.meta) {
        info.append(el('p', { class: 'meta' }, wish.meta));
    }

    const item = el('li', {}, el('span', { class: 'category', title: label, 'aria-label': label }, icon), info);

    if (wish.price) {
        item.append(el('span', { class: 'price' }, wish.price));
    }

    return item;
}

function render() {
    let wishes = WISHES.split('\n').map((line) => line.trim()).filter(Boolean).map(parseWish);

    const params = new URLSearchParams(location.search);
    const price = params.get('price');
    const cat = params.get('cat');
    const active = Object.hasOwn(FILTERS, price) ? price : 'all';
    const activeCat = Object.hasOwn(CATEGORIES, cat) ? cat : 'all';

    // Only offer categories that have at least one wish.
    const usedCats = new Set(wishes.map((wish) => wish.category));

    document.getElementById('category-filters').append(
        filterLink('Усі', filterUrl(active, 'all'), activeCat === 'all'),
        ...Object.entries(CATEGORIES)
            .filter(([key]) => usedCats.has(key))
            .map(([key, { icon, label }]) => filterLink(`${icon} ${label}`, filterUrl(active, key), key === activeCat)),
    );

    document.getElementById('price-filters').append(
        ...Object.entries(FILTERS)
            .map(([key, { label }]) => filterLink(label, filterUrl(key, activeCat), key === active)),
    );

    if (activeCat !== 'all') {
        wishes = wishes.filter((wish) => wish.category === activeCat);
    }

    if (active !== 'all') {
        const { min, max } = FILTERS[active];

        // Soft filter: wishes without a price are never hidden.
        wishes = wishes.filter((wish) => {
            const value = priceValue(wish.price);

            return value === null || (value > min && value <= max);
        });
    }

    const emptyText = active === 'all' && activeCat === 'all'
        ? 'Список поки порожній.'
        : 'За цими фільтрами нічого немає.';

    document.querySelector('main').append(
        wishes.length
            ? el('ul', {}, ...wishes.map(wishItem))
            : el('p', { class: 'meta' }, emptyText),
    );
}

render();

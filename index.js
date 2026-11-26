const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

class Question {
    constructor(id, type, prompt, data) {
        this.id = id;
        this.type = type;
        this.prompt = prompt;
        this.data = data;
        this.points = ['dragdrop', 'debug', 'code'].includes(type) ? 2 : 1;
    }

    static typeName(t) {
        return {
            radio: 'Одна відповідь',
            checkbox: 'Кілька відповідей',
            select: 'Вибір зі списку',
            dragdrop: 'Drag & Drop',
            fill: 'Пропуск у коді',
            debug: 'Виправлення помилки',
            code: 'Написання коду'
        }[t];
    }

    render(num) {
        const codeBlock = this.data.code ? `<pre class="code-block"><code>${esc(this.data.code)}</code></pre>` : '';
        let body = '';

        if (this.type === 'radio' || this.type === 'checkbox') {
            const opts = shuffle(this.data.options);
            body = `<div class="options-list">` + opts.map((o) => `
        <label class="option-item">
          <input type="${this.type}" name="q_${this.id}" value="${esc(o)}">
          <code>${esc(o)}</code>
        </label>`).join('') + `</div>`;
        } else if (this.type === 'select') {
            const opts = shuffle(this.data.options);
            body = `<div class="form-group"><select id="in_${this.id}"><option value="">-- Оберіть --</option>` +
                opts.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('') + `</select></div>`;
        } else if (this.type === 'dragdrop') {
            const chips = shuffle(this.data.pairs.map((p) => p[1]))
                .map((v) => `<div class="draggable-chip" draggable="true" data-qid="${this.id}" data-val="${esc(v)}">${esc(v)}</div>`).join('');
            const rows = this.data.pairs
                .map(([t]) => `<div class="drop-row"><strong>${esc(t)}</strong><div class="drop-zone" data-qid="${this.id}" data-target="${esc(t)}"></div></div>`).join('');
            body = `<div class="dd-wrapper"><div class="dd-pool">${chips}</div><div class="dd-targets">${rows}</div></div>`;
        } else if (this.type === 'fill') {
            body = `<pre class="code-block"><code>${esc(this.data.tpl).replace('___', `<input type="text" class="blank-input" id="in_${this.id}">`)}</code></pre>`;
        } else if (this.type === 'debug') {
            body = `<textarea class="code-editor" id="in_${this.id}">${esc(this.data.start)}</textarea>`;
        } else if (this.type === 'code') {
            const st = this.evalCode(this.data.start);
            body = `<textarea class="code-editor live-code" data-qid="${this.id}" id="in_${this.id}">${esc(this.data.start)}</textarea>
              <div id="st_${this.id}" class="live-feedback ${st.ok ? 'ok' : 'err'}">${st.msg}</div>`;
        }

        return `
      <div class="question-block" id="block_${this.id}">
        <span class="question-badge">Питання ${num} • ${Question.typeName(this.type)} (${this.points} б.)</span>
        <div class="question-title">${this.prompt}</div>
        ${codeBlock}
        ${body}
      </div>`;
    }

    evalCode(code) {
        try {
            return this.data.test(code)
                ? { ok: true, msg: 'Перевірка пройдена!' }
                : { ok: false, msg: 'Умова ще не виконана...' };
        } catch (e) {
            return { ok: false, msg: `Помилка: ${e.message}` };
        }
    }

    check() {
        if (this.type === 'radio') {
            const val = document.querySelector(`input[name="q_${this.id}"]:checked`)?.value || '';
            return val === this.data.correct ? this.points : 0;
        }
        if (this.type === 'checkbox') {
            const vals = [...document.querySelectorAll(`input[name="q_${this.id}"]:checked`)].map((c) => c.value);
            return vals.length === this.data.correct.length && this.data.correct.every((c) => vals.includes(c)) ? this.points : 0;
        }
        if (this.type === 'select') {
            return document.getElementById(`in_${this.id}`)?.value === this.data.correct ? this.points : 0;
        }
        if (this.type === 'dragdrop') {
            const zones = [...document.querySelectorAll(`#block_${this.id} .drop-zone`)];
            const ok = zones.every((z) => {
                const expected = this.data.pairs.find((p) => p[0] === z.dataset.target)[1];
                return z.querySelector('.draggable-chip')?.dataset.val === expected;
            });
            return ok ? this.points : 0;
        }
        if (this.type === 'fill') {
            const val = (document.getElementById(`in_${this.id}`)?.value || '').replace(/\s+/g, '');
            return val === this.data.correct.replace(/\s+/g, '') ? this.points : 0;
        }
        const code = document.getElementById(`in_${this.id}`)?.value || '';
        return this.evalCode(code).ok ? this.points : 0;
    }
}

const q = (id, type, prompt, data) => new Question(id, type, prompt, data);

const BANK = {
    beginner: [
        q('b1', 'radio', 'Як створити порожній об’єкт?', { options: ['const o = {};', 'const o = [];', 'const o = ();'], correct: 'const o = {};' }),
        q('b2', 'radio', 'Доступ до властивості через змінну const k = "age":', { options: ['user[k]', 'user.k', 'user->k'], correct: 'user[k]' }),
        q('b3', 'checkbox', 'Як видалити властивість age з obj?', { options: ['delete obj.age', 'delete obj["age"]', 'obj.remove("age")'], correct: ['delete obj.age', 'delete obj["age"]'] }),
        q('b4', 'select', 'Оператор перевірки наявності ключа в об’єкті:', { options: ['in', 'has', 'exists'], correct: 'in' }),
        q('b5', 'fill', 'Додайте властивість role = "admin":', { tpl: 'const u = {};\nu.___ = "admin";', correct: 'role' }),
        q('b6', 'radio', 'Що поверне звернення до неіснуючої властивості?', { options: ['undefined', 'null', 'Error'], correct: 'undefined' }),
        q('b7', 'radio', 'Цикл для перебору ключів об’єкта:', { options: ['for (let k in obj)', 'for (let k of obj)', 'obj.map()'], correct: 'for (let k in obj)' }),
        q('b8', 'dragdrop', 'Співставте дію з кодом:', { pairs: [['Літерал об’єкта', 'const a = { x: 1 };'], ['Перевірка ключа', '"x" in a'], ['Видалення ключа', 'delete a.x']] }),
        q('b9', 'debug', 'Виправте доступ до ключа з пробілом:', { start: 'const b = { "my title": "JS" };\nconst res = b.my title;', test: (c) => new Function(`${c}; return res;`)() === 'JS' }),
        q('b10', 'code', 'Створіть об’єкт car з brand = "BMW" та year = 2024:', { start: 'const car = {\n  \n};', test: (c) => { const r = new Function(`${c}; return car;`)(); return r?.brand === 'BMW' && r?.year === 2024; } }),
        q('b11', 'radio', 'Що виведе код?', { code: 'const a = { x: 10 }; const b = a; b.x = 20;\nconsole.log(a.x);', options: ['20', '10', 'undefined'], correct: '20' }),
        q('b12', 'checkbox', 'Що може зберігати властивість об’єкта?', { options: ['Примітиви', 'Функції (методи)', 'Інші об’єкти'], correct: ['Примітиви', 'Функції (методи)', 'Інші об’єкти'] }),
        q('b13', 'select', 'Оператор опціонального ланцюжка:', { options: ['?.', '??', '&&'], correct: '?.' }),
        q('b14', 'fill', 'Скорочений запис властивості (shorthand):', { tpl: 'const name = "ТР-52";\nconst g = { ___ };', correct: 'name' }),
        q('b15', 'radio', 'Як називається функція всередині об’єкта?', { options: ['Метод', 'Конструктор', 'Прототип'], correct: 'Метод' })
    ],
    intermediate: [
        q('m1', 'radio', 'Чому дорівнює this у методі при виклику obj.fn()?', { options: ['obj', 'window', 'undefined'], correct: 'obj' }),
        q('m2', 'radio', 'Що виведе стрілковий метод?', { code: 'const u = { name: "Захар", hi: () => console.log(this.name) };\nu.hi();', options: ['undefined', '"Захар"', 'Error'], correct: 'undefined' }),
        q('m3', 'checkbox', 'Методи Object, що повертають масив:', { options: ['Object.keys()', 'Object.values()', 'Object.entries()'], correct: ['Object.keys()', 'Object.values()', 'Object.entries()'] }),
        q('m4', 'select', 'Метод повної заморозки об’єкта:', { options: ['Object.freeze()', 'Object.seal()', 'Object.lock()'], correct: 'Object.freeze()' }),
        q('m5', 'dragdrop', 'Результат для { a: 1, b: 2 }:', { pairs: [['Object.keys(o)', '["a", "b"]'], ['Object.values(o)', '[1, 2]'], ['Object.entries(o)', '[["a", 1], ["b", 2]]']] }),
        q('m6', 'fill', 'Поверніть balance поточного об’єкта:', { tpl: 'const acc = { balance: 100, get() { return ___.balance; } };', correct: 'this' }),
        q('m7', 'debug', 'Виправте втрату this у лічильнику:', { start: 'const c = {\n  n: 0,\n  inc: () => { this.n++; }\n};', test: (c) => new Function(`${c}; c.inc(); return c.n;`)() === 1 }),
        q('m8', 'code', 'Створіть rect з w = 5, h = 4 та методом area(), що повертає площу через this:', { start: 'const rect = {\n  w: 5, h: 4,\n  \n};', test: (c) => new Function(`${c}; return rect.area();`)() === 20 }),
        q('m9', 'radio', 'Що робить const { name: n } = user;?', { options: ['Записує user.name у змінну n', 'Змінює ключ в об’єкті', 'Викликає помилку'], correct: 'Записує user.name у змінну n' }),
        q('m10', 'radio', 'Звідки стрілкова функція бере this?', { options: ['Із зовнішнього лексичного оточення', 'Створює свій', 'Завжди null'], correct: 'Із зовнішнього лексичного оточення' }),
        q('m11', 'checkbox', 'Способи поверхневого копіювання об’єкта u:', { options: ['{ ...u }', 'Object.assign({}, u)', 'u'], correct: ['{ ...u }', 'Object.assign({}, u)'] }),
        q('m12', 'select', 'Перевірка власної (не прототипної) властивості:', { options: ['obj.hasOwnProperty("k")', '"k" in obj', 'obj.isOwn("k")'], correct: 'obj.hasOwnProperty("k")' }),
        q('m13', 'fill', 'Деструктуризація властивості group:', { tpl: 'const st = { group: "ТР-52" };\nconst { ___ } = st;', correct: 'group' }),
        q('m14', 'radio', 'Результат Object.assign({ a: 1 }, { a: 2, b: 3 }):', { options: ['{ a: 2, b: 3 }', '{ a: 1, b: 3 }', 'Error'], correct: '{ a: 2, b: 3 }' }),
        q('m15', 'radio', 'Як задати обчислюваний ключ об’єкта?', { options: ['{ [key]: val }', '{ (key): val }', '{ $key: val }'], correct: '{ [key]: val }' })
    ],
    advanced: [
        q('a1', 'radio', 'Що буде при передачі методу як колбеку setTimeout(u.hi, 100)?', { options: ['Втрата контексту this', 'this збережеться', 'Помилка компіляції'], correct: 'Втрата контексту this' }),
        q('a2', 'dragdrop', 'Явна прив’язка контексту:', { pairs: [['Виклик, аргументи через кому', 'fn.call(ctx, a, b)'], ['Виклик, аргументи масивом', 'fn.apply(ctx, [a, b])'], ['Нова функція з прив’язаним this', 'fn.bind(ctx)']] }),
        q('a3', 'radio', 'Значення this у звичайній функції в "use strict":', { options: ['undefined', 'window', '{}'], correct: 'undefined' }),
        q('a4', 'checkbox', 'Атрибути дескриптора даних (defineProperty):', { options: ['value', 'writable', 'enumerable', 'configurable'], correct: ['value', 'writable', 'enumerable', 'configurable'] }),
        q('a5', 'select', 'Перетворення масиву пар [k, v] назад у об’єкт:', { options: ['Object.fromEntries()', 'Object.toObject()', 'Object.create()'], correct: 'Object.fromEntries()' }),
        q('a6', 'fill', 'Прив’яжіть контекст person до greet:', { tpl: 'const fn = greet.___(person);', correct: 'bind' }),
        q('a7', 'debug', 'Прив’яжіть fn до obj через bind:', { start: 'const obj = { v: 42 };\nfunction getV() { return this.v; }\nconst fn = getV;', test: (c) => new Function(`"use strict"; ${c}; return fn();`)() === 42 }),
        q('a8', 'code', 'Викличте show у контексті dev = { name: "Захар" } з аргументом "JS" через call:', { start: 'const dev = { name: "Захар" };\nfunction show(l) { return `${this.name}: ${l}`; }\nconst res = ', test: (c) => new Function(`${c}; return res;`)() === 'Захар: JS' }),
        q('a9', 'radio', 'Чи можна переприв’язати this після .bind()?', { options: ['Ні', 'Так, через .call()', 'Так, через .apply()'], correct: 'Ні' }),
        q('a10', 'radio', 'Що має вищий пріоритет при визначенні this?', { options: ['Виклик через new', 'Неявна прив’язка obj.fn()', 'Глобальний контекст'], correct: 'Виклик через new' }),
        q('a11', 'checkbox', 'Ключові слова для аксесорів об’єкта:', { options: ['get', 'set', 'prop'], correct: ['get', 'set'] }),
        q('a12', 'select', 'Створення об’єкта із заданим прототипом proto:', { options: ['Object.create(proto)', 'Object.new(proto)', 'Object.proto(proto)'], correct: 'Object.create(proto)' }),
        q('a13', 'fill', 'Передайте масив nums у sum через apply:', { tpl: 'const total = sum.___(null, nums);', correct: 'apply' }),
        q('a14', 'radio', 'Особливість Object.seal(obj):', { options: ['Дозволяє змінювати існуючі поля, але не додавати/видаляти', 'Повністю заморожує', 'Видаляє прототип'], correct: 'Дозволяє змінювати існуючі поля, але не додавати/видаляти' }),
        q('a15', 'radio', 'Вбудована функція глибокого клонування об’єктів:', { options: ['structuredClone(obj)', 'Object.clone(obj)', '{ ...obj }'], correct: 'structuredClone(obj)' })
    ]
};

class Quiz {
    constructor() {
        this.qs = [];
        this.key = 'lab4_v5';
        this.$ = (id) => document.getElementById(id);
        this.bindEvents();
        this.renderHistory();
    }

    bindEvents() {
        this.$('user-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const [name, group, diff] = [this.$('userName'), this.$('userGroup'), this.$('difficulty')];
            const ok = [
                this.validate(name, 'nameError', 'Мінімум 2 символи'),
                this.validate(group, 'groupError', 'Формат: ТР-52'),
                this.validate(diff, 'diffError', 'Оберіть рівень')
            ].every(Boolean);

            if (ok) {
                this.start(name.value.trim(), group.value.trim().toUpperCase(), diff.value);
            }
        });

        this.$('quiz-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.finish();
        });

        this.$('restart-btn').addEventListener('click', () => {
            this.$('result-screen').classList.add('hidden');
            this.$('start-screen').classList.remove('hidden');
            this.renderHistory();
        });

        this.$('clear-history-btn').addEventListener('click', () => {
            localStorage.removeItem(this.key);
            this.renderHistory();
        });

        let dragged = null;
        const list = this.$('questions-list');

        list.addEventListener('input', (e) => {
            if (e.target.classList.contains('live-code')) {
                const item = this.qs.find((x) => x.id === e.target.dataset.qid);
                const st = item.evalCode(e.target.value);
                const el = this.$(`st_${item.id}`);
                el.textContent = st.msg;
                el.className = `live-feedback ${st.ok ? 'ok' : 'err'}`;
            }
        });

        list.addEventListener('dragstart', (e) => {
            if (e.target.classList.contains('draggable-chip')) dragged = e.target;
        });

        list.addEventListener('dragover', (e) => {
            if (e.target.closest('.drop-zone, .dd-pool')) e.preventDefault();
        });

        list.addEventListener('drop', (e) => {
            const zone = e.target.closest('.drop-zone, .dd-pool');
            if (zone && dragged && zone.closest('.dd-wrapper').contains(dragged)) {
                e.preventDefault();
                if (zone.classList.contains('drop-zone') && zone.firstElementChild) {
                    zone.closest('.dd-wrapper').querySelector('.dd-pool').appendChild(zone.firstElementChild);
                }
                zone.appendChild(dragged);
                dragged = null;
            }
        });
    }

    validate(el, errId, msg) {
        const ok = el.checkValidity();
        el.classList.toggle('invalid', !ok);
        this.$(errId).textContent = ok ? '' : msg;
        return ok;
    }

    start(name, group, diff) {
        this.user = { name, group, diff };
        this.qs = shuffle(BANK[diff]).slice(0, 10);
        this.$('active-user-info').innerHTML = `<strong>${name}</strong> (${group})`;
        this.$('questions-list').innerHTML = this.qs.map((item, i) => item.render(i + 1)).join('');
        this.$('start-screen').classList.add('hidden');
        this.$('quiz-screen').classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    finish() {
        const max = this.qs.reduce((s, item) => s + item.points, 0);
        let score = 0;

        this.$('detailed-review').innerHTML = this.qs.map((item, i) => {
            const pts = item.check();
            score += pts;
            return `<div class="review-item ${pts ? 'correct' : 'incorrect'}"><strong>${i + 1}. ${item.prompt}</strong> — ${pts ? `+${pts} б.` : '0 б.'}</div>`;
        }).join('');

        const pct = Math.round((score / max) * 100);
        this.$('result-summary').innerHTML = `<strong>${this.user.name}</strong> (${this.user.group}) • Результат: <strong>${score}/${max} (${pct}%)</strong>`;

        const hist = JSON.parse(localStorage.getItem(this.key) || '[]');
        hist.unshift({ ...this.user, score: `${score}/${max} (${pct}%)`, date: new Date().toLocaleTimeString('uk-UA') });
        localStorage.setItem(this.key, JSON.stringify(hist.slice(0, 5)));

        this.$('quiz-screen').classList.add('hidden');
        this.$('result-screen').classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    renderHistory() {
        const hist = JSON.parse(localStorage.getItem(this.key) || '[]');
        this.$('history-section').classList.toggle('hidden', !hist.length);
        this.$('history-list').innerHTML = hist
            .map((h) => `<li><strong>${h.name}</strong> (${h.group}) [${h.diff}] — <strong>${h.score}</strong> (${h.date})</li>`)
            .join('');
    }
}

document.addEventListener('DOMContentLoaded', () => new Quiz());
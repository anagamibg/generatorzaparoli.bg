(function () {
    'use strict';

    // ============================================
    // CONSTANTS
    // ============================================
    const THEME_KEY = 'gzp_theme';
    const RATING_API = '/api/rating.php';
    const VOTED_KEY = 'gzp_voted';

    const CHAR_SETS = {
        upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        lower: 'abcdefghijklmnopqrstuvwxyz',
        digits: '0123456789',
        symbols: '!@#$%^&*()-_=+[]{}|;:,.<>?'
    };

    const SIMILAR_CHARS = 'il1IoO0';
    const AMBIGUOUS_CHARS = '{}[]()/<>\\\'"`~;:,.';

    const STRENGTH_LABELS = [
        { text: 'Много слаба', color: '#ef4444' },
        { text: 'Слаба', color: '#f97316' },
        { text: 'Средна', color: '#eab308' },
        { text: 'Силна', color: '#22c55e' },
        { text: 'Много силна', color: '#059669' }
    ];

    const STRENGTH_LABELS_DARK = [
        { text: 'Много слаба', color: '#ef4444' },
        { text: 'Слаба', color: '#f97316' },
        { text: 'Средна', color: '#eab308' },
        { text: 'Силна', color: '#4ade80' },
        { text: 'Много силна', color: '#34d399' }
    ];

    // ============================================
    // DOM REFERENCES
    // ============================================
    const $lengthSlider = document.getElementById('lengthSlider');
    const $lengthNumber = document.getElementById('lengthNumber');
    const $optUpper = document.getElementById('optUpper');
    const $optLower = document.getElementById('optLower');
    const $optDigits = document.getElementById('optDigits');
    const $optSymbols = document.getElementById('optSymbols');
    const $optExcludeSimilar = document.getElementById('optExcludeSimilar');
    const $optExcludeAmbiguous = document.getElementById('optExcludeAmbiguous');
    const $passwordCount = document.getElementById('passwordCount');
    const $generateBtn = document.getElementById('generateBtn');
    const $passwordList = document.getElementById('passwordList');
    const $copyAllBtn = document.getElementById('copyAllBtn');
    const $entropyInfo = document.getElementById('entropyInfo');
    const $entropyBits = document.getElementById('entropyBits');
    const $entropyPool = document.getElementById('entropyPool');
    const $strengthInput = document.getElementById('strengthInput');
    const $strengthResult = document.getElementById('strengthResult');
    const $strengthLabel = document.getElementById('strengthLabel');
    const $strengthTime = document.getElementById('strengthTime');
    const $strengthTips = document.getElementById('strengthTips');
    const $strengthToggleVis = document.getElementById('strengthToggleVis');

    let generatedPasswords = [];

    // ============================================
    // CRYPTO-SECURE RANDOM
    // ============================================
    function secureRandom(max) {
        const array = new Uint32Array(1);
        crypto.getRandomValues(array);
        return array[0] % max;
    }

    function shuffleArray(arr) {
        // Fisher-Yates shuffle with crypto random
        for (let i = arr.length - 1; i > 0; i--) {
            const j = secureRandom(i + 1);
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    // ============================================
    // PASSWORD GENERATION
    // ============================================
    function buildCharPool() {
        let pool = '';
        const activeSets = [];

        if ($optUpper.checked) {
            activeSets.push('upper');
            pool += CHAR_SETS.upper;
        }
        if ($optLower.checked) {
            activeSets.push('lower');
            pool += CHAR_SETS.lower;
        }
        if ($optDigits.checked) {
            activeSets.push('digits');
            pool += CHAR_SETS.digits;
        }
        if ($optSymbols.checked) {
            activeSets.push('symbols');
            pool += CHAR_SETS.symbols;
        }

        // Remove similar characters if option is checked
        if ($optExcludeSimilar.checked) {
            pool = pool.split('').filter(c => !SIMILAR_CHARS.includes(c)).join('');
        }

        // Remove ambiguous characters if option is checked
        if ($optExcludeAmbiguous.checked) {
            pool = pool.split('').filter(c => !AMBIGUOUS_CHARS.includes(c)).join('');
        }

        return { pool, activeSets };
    }

    function generatePassword(length, pool, activeSets) {
        if (!pool || pool.length === 0) return '';

        const chars = [];

        // Guarantee at least one character from each active set
        for (const setName of activeSets) {
            let setChars = CHAR_SETS[setName];
            if ($optExcludeSimilar.checked) {
                setChars = setChars.split('').filter(c => !SIMILAR_CHARS.includes(c)).join('');
            }
            if ($optExcludeAmbiguous.checked) {
                setChars = setChars.split('').filter(c => !AMBIGUOUS_CHARS.includes(c)).join('');
            }
            if (setChars.length > 0) {
                chars.push(setChars[secureRandom(setChars.length)]);
            }
        }

        // Fill the rest randomly from the full pool
        while (chars.length < length) {
            chars.push(pool[secureRandom(pool.length)]);
        }

        // Shuffle to avoid predictable positions
        return shuffleArray(chars).join('');
    }

    function generatePasswords() {
        const length = parseInt($lengthSlider.value) || 16;
        const count = parseInt($passwordCount.value) || 5;
        const { pool, activeSets } = buildCharPool();

        if (pool.length === 0) {
            alert('Моля, изберете поне един тип символи.');
            return [];
        }

        const passwords = [];
        for (let i = 0; i < count; i++) {
            passwords.push(generatePassword(length, pool, activeSets));
        }

        return passwords;
    }

    // ============================================
    // ENTROPY CALCULATION
    // ============================================
    function calculateEntropy(poolSize, length) {
        if (poolSize <= 0) return 0;
        return Math.floor(length * Math.log2(poolSize));
    }

    function updateEntropyInfo() {
        const { pool } = buildCharPool();
        const length = parseInt($lengthSlider.value) || 16;
        const bits = calculateEntropy(pool.length, length);

        if (pool.length > 0) {
            $entropyBits.textContent = bits;
            $entropyPool.textContent = pool.length;
            $entropyInfo.classList.remove('hidden');
        } else {
            $entropyInfo.classList.add('hidden');
        }
    }

    // ============================================
    // PASSWORD STRENGTH (zxcvbn)
    // ============================================
    function getStrengthScore(password) {
        if (typeof zxcvbn === 'function') {
            return zxcvbn(password);
        }
        // Fallback: simple length-based scoring
        const len = password.length;
        if (len < 6) return { score: 0, crack_times_display: { offline_slow_hashing_1e4_per_second: 'мигновено' } };
        if (len < 10) return { score: 1, crack_times_display: { offline_slow_hashing_1e4_per_second: 'минути' } };
        if (len < 14) return { score: 2, crack_times_display: { offline_slow_hashing_1e4_per_second: 'часове' } };
        if (len < 18) return { score: 3, crack_times_display: { offline_slow_hashing_1e4_per_second: 'години' } };
        return { score: 4, crack_times_display: { offline_slow_hashing_1e4_per_second: 'столетия' } };
    }

    // Translate zxcvbn crack time strings to Bulgarian
    function translateCrackTime(timeStr) {
        if (!timeStr) return '—';
        return timeStr
            .replace(/less than a second/gi, 'по-малко от секунда')
            .replace(/(\d+)\s+seconds?/gi, '$1 секунди')
            .replace(/(\d+)\s+minutes?/gi, '$1 минути')
            .replace(/(\d+)\s+hours?/gi, '$1 часа')
            .replace(/(\d+)\s+days?/gi, '$1 дни')
            .replace(/(\d+)\s+months?/gi, '$1 месеца')
            .replace(/(\d+)\s+years?/gi, '$1 години')
            .replace(/1 секунди/g, '1 секунда')
            .replace(/1 минути/g, '1 минута')
            .replace(/1 часа/g, '1 час')
            .replace(/1 дни/g, '1 ден')
            .replace(/1 месеца/g, '1 месец')
            .replace(/1 години/g, '1 година')
            .replace(/centuries/gi, 'столетия')
            .replace(/century/gi, 'столетие')
            .replace(/instant/gi, 'мигновено');
    }

    // Translate zxcvbn feedback strings to Bulgarian
    var FEEDBACK_TRANSLATIONS = {
        // Warnings
        'Straight rows of keys are easy to guess': 'Последователни клавиши са лесни за отгатване',
        'Short keyboard patterns are easy to guess': 'Кратки клавишни комбинации са лесни за отгатване',
        'Repeats like "aaa" are easy to guess': 'Повторения като "aaa" са лесни за отгатване',
        'Repeats like "abcabcabc" are only slightly harder to guess than "abc"': 'Повторения като "abcabc" са само малко по-трудни за отгатване',
        'Sequences like abc or 6543 are easy to guess': 'Последователности като abc или 6543 са лесни за отгатване',
        'Recent years are easy to guess': 'Скорошни години са лесни за отгатване',
        'Dates are often easy to guess': 'Датите често са лесни за отгатване',
        'This is a top-10 common password': 'Това е една от 10-те най-чести пароли',
        'This is a top-100 common password': 'Това е една от 100-те най-чести пароли',
        'This is a very common password': 'Това е много често срещана парола',
        'This is similar to a commonly used password': 'Това е подобна на често използвана парола',
        'A word by itself is easy to guess': 'Една дума сама по себе си е лесна за отгатване',
        'Names and surnames by themselves are easy to guess': 'Имена и фамилии сами по себе си са лесни за отгатване',
        'Common names and surnames are easy to guess': 'Често срещани имена и фамилии са лесни за отгатване',
        // Suggestions
        'Use a few words, avoid common phrases': 'Използвайте няколко думи, избягвайте чести фрази',
        'No need for symbols, digits, or uppercase letters': 'Не е нужно да добавяте символи, цифри или главни букви',
        'Add another word or two. Uncommon words are better.': 'Добавете още една или две думи. Необичайните думи са по-добри.',
        'Use a longer keyboard pattern with more turns': 'Използвайте по-дълга клавишна комбинация с повече обрати',
        'Avoid repeated words and characters': 'Избягвайте повтарящи се думи и символи',
        'Avoid sequences': 'Избягвайте последователности',
        'Avoid recent years': 'Избягвайте скорошни години',
        'Avoid years that are associated with you': 'Избягвайте години, свързани с вас',
        'Avoid dates and years that are associated with you': 'Избягвайте дати и години, свързани с вас',
        'Capitalization doesn\'t help very much': 'Главните букви не помагат много',
        'All-uppercase is almost as easy to guess as all-lowercase': 'Само главни букви е почти толкова лесно за отгатване, колкото само малки',
        'Reversed words aren\'t much harder to guess': 'Обърнатите думи не са много по-трудни за отгатване',
        'Predictable substitutions like \'@\' instead of \'a\' don\'t help very much': 'Предвидими замени като „@" вместо „a" не помагат много'
    };

    function translateFeedback(text) {
        return FEEDBACK_TRANSLATIONS[text] || text;
    }

    function getStrengthColor(score) {
        const labels = isDark() ? STRENGTH_LABELS_DARK : STRENGTH_LABELS;
        return labels[score] || labels[0];
    }

    // ============================================
    // RENDER PASSWORD LIST
    // ============================================
    function colorizePassword(password) {
        return password.split('').map(ch => {
            if (/[0-9]/.test(ch)) return '<span class="pw-char-digit">' + escapeHtml(ch) + '</span>';
            if (/[a-zA-Z]/.test(ch)) return '<span class="pw-char-letter">' + escapeHtml(ch) + '</span>';
            return '<span class="pw-char-symbol">' + escapeHtml(ch) + '</span>';
        }).join('');
    }

    function escapeHtml(str) {
        var map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
        return str.replace(/[&<>"']/g, function(c) { return map[c]; });
    }

    function renderPasswordList(passwords, animate) {
        generatedPasswords = passwords;
        $passwordList.innerHTML = '';

        if (passwords.length === 0) return;

        $copyAllBtn.classList.remove('hidden');

        passwords.forEach(function(pw, idx) {
            var result = getStrengthScore(pw);
            var score = result.score;
            var strengthInfo = getStrengthColor(score);
            var fillWidth = ((score + 1) / 5) * 100;

            var item = document.createElement('div');
            item.className = 'pw-item';
            if (animate) {
                item.style.animationDelay = (idx * 0.05) + 's';
            }

            item.innerHTML =
                '<div class="pw-text">' + colorizePassword(pw) + '</div>' +
                '<div class="pw-strength-mini" title="' + strengthInfo.text + '">' +
                    '<div class="pw-strength-mini-fill" style="width:' + fillWidth + '%;background:' + strengthInfo.color + '"></div>' +
                '</div>' +
                '<button class="pw-copy-btn" data-index="' + idx + '" aria-label="Копирай парола" title="Копирай">' +
                    '<svg class="w-4 h-4 copy-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>' +
                    '<svg class="w-4 h-4 check-icon hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' +
                '</button>';

            $passwordList.appendChild(item);
        });

        // Attach copy handlers
        $passwordList.querySelectorAll('.pw-copy-btn').forEach(function(btn) {
            btn.addEventListener('click', function () {
                var idx = parseInt(this.dataset.index);
                copyToClipboard(generatedPasswords[idx], this);
            });
        });
    }

    // ============================================
    // SLOT MACHINE ANIMATION
    // ============================================
    function slotMachineAnimation(callback) {
        var count = parseInt($passwordCount.value) || 5;
        var length = parseInt($lengthSlider.value) || 16;
        var poolResult = buildCharPool();
        var pool = poolResult.pool;

        if (pool.length === 0) {
            callback();
            return;
        }

        // Create placeholder items
        $passwordList.innerHTML = '';
        $copyAllBtn.classList.add('hidden');

        var placeholders = [];
        for (var i = 0; i < count; i++) {
            var item = document.createElement('div');
            item.className = 'pw-item pw-spinning';
            item.style.animationDelay = (i * 0.05) + 's';
            item.style.opacity = '1';
            item.innerHTML =
                '<div class="pw-text">' + colorizePassword(randomPlaceholder(length, pool)) + '</div>' +
                '<div class="pw-strength-mini"><div class="pw-strength-mini-fill" style="width:0%"></div></div>' +
                '<div style="width:36px;height:36px"></div>';
            $passwordList.appendChild(item);
            placeholders.push(item);
        }

        var spins = 0;
        var maxSpins = 8;
        var interval = setInterval(function() {
            placeholders.forEach(function(item) {
                var textEl = item.querySelector('.pw-text');
                textEl.innerHTML = colorizePassword(randomPlaceholder(length, pool));
            });
            spins++;
            if (spins >= maxSpins) {
                clearInterval(interval);
                callback();
            }
        }, 50);
    }

    function randomPlaceholder(length, pool) {
        var result = '';
        for (var i = 0; i < length; i++) {
            result += pool[secureRandom(pool.length)];
        }
        return result;
    }

    // ============================================
    // COPY TO CLIPBOARD
    // ============================================
    function copyToClipboard(text, btnEl) {
        navigator.clipboard.writeText(text).then(function() {
            showCopied(btnEl);
        }).catch(function() {
            // Fallback
            var textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            showCopied(btnEl);
        });
    }

    function showCopied(btnEl) {
        if (!btnEl) return;
        btnEl.classList.add('copied');
        var copyIcon = btnEl.querySelector('.copy-icon');
        var checkIcon = btnEl.querySelector('.check-icon');
        if (copyIcon) copyIcon.classList.add('hidden');
        if (checkIcon) checkIcon.classList.remove('hidden');

        setTimeout(function() {
            btnEl.classList.remove('copied');
            if (copyIcon) copyIcon.classList.remove('hidden');
            if (checkIcon) checkIcon.classList.add('hidden');
        }, 2000);
    }

    function copyAllPasswords() {
        var text = generatedPasswords.join('\n');
        var $textEl = $copyAllBtn.querySelector('.copy-all-text');
        var origText = $textEl.textContent;

        navigator.clipboard.writeText(text).then(function() {
            $copyAllBtn.classList.add('copied');
            $textEl.textContent = 'Копирано!';
            setTimeout(function() {
                $copyAllBtn.classList.remove('copied');
                $textEl.textContent = origText;
            }, 2000);
        });
    }

    // ============================================
    // GENERATE BUTTON HANDLER
    // ============================================
    function handleGenerate(e) {
        // Ripple effect
        if (e) {
            var rect = $generateBtn.getBoundingClientRect();
            var x = ((e.clientX - rect.left) / rect.width) * 100;
            var y = ((e.clientY - rect.top) / rect.height) * 100;
            $generateBtn.style.setProperty('--ripple-x', x + '%');
            $generateBtn.style.setProperty('--ripple-y', y + '%');
            $generateBtn.classList.remove('ripple');
            void $generateBtn.offsetWidth;
            $generateBtn.classList.add('ripple');
            setTimeout(function() { $generateBtn.classList.remove('ripple'); }, 600);
        }

        slotMachineAnimation(function() {
            var passwords = generatePasswords();
            if (passwords.length > 0) {
                renderPasswordList(passwords, true);
                updateEntropyInfo();
            }
        });
    }

    // ============================================
    // SLIDER SYNC
    // ============================================
    function syncSlider() {
        var val = parseInt($lengthSlider.value);
        var min = parseInt($lengthSlider.min);
        var max = parseInt($lengthSlider.max);
        var pct = ((val - min) / (max - min)) * 100;
        $lengthSlider.style.setProperty('--slider-pct', pct + '%');
        $lengthNumber.value = val;
    }

    function syncNumber() {
        var val = parseInt($lengthNumber.value);
        if (isNaN(val) || val < 4) val = 4;
        if (val > 128) val = 128;
        $lengthSlider.value = val;
        $lengthNumber.value = val;
        syncSlider();
    }

    // ============================================
    // CHECKBOX ACTIVE STATE
    // ============================================
    function updateCheckboxStates() {
        document.querySelectorAll('.pw-checkbox').forEach(function(label) {
            var checkbox = label.querySelector('input[type="checkbox"]');
            if (checkbox && checkbox.checked) {
                label.classList.add('active');
            } else {
                label.classList.remove('active');
            }
        });
        updateEntropyInfo();
    }

    // ============================================
    // STRENGTH CHECKER
    // ============================================
    function handleStrengthCheck() {
        var pw = $strengthInput.value;
        if (!pw) {
            $strengthResult.classList.add('hidden');
            return;
        }

        $strengthResult.classList.remove('hidden');
        var result = getStrengthScore(pw);
        var score = result.score;
        var labels = isDark() ? STRENGTH_LABELS_DARK : STRENGTH_LABELS;

        // Update segments
        var segments = document.querySelectorAll('.strength-segment');
        segments.forEach(function(seg, i) {
            seg.className = 'strength-segment h-2 flex-1 rounded-full bg-slate-200 dark:bg-slate-700 transition-all duration-500';
            if (i <= score) {
                seg.classList.add('active-' + score);
            }
        });

        // Label
        $strengthLabel.textContent = labels[score].text;
        $strengthLabel.style.color = labels[score].color;

        // Crack time
        var crackTimeRaw = result.crack_times_display
            ? result.crack_times_display.offline_slow_hashing_1e4_per_second
            : '—';
        $strengthTime.textContent = 'Време за разбиване: ' + translateCrackTime(crackTimeRaw);

        // Tips
        $strengthTips.innerHTML = '';
        if (result.feedback) {
            var tips = [];
            if (result.feedback.warning) tips.push(translateFeedback(result.feedback.warning));
            if (result.feedback.suggestions) tips = tips.concat(result.feedback.suggestions.map(translateFeedback));

            tips.forEach(function(tip) {
                var el = document.createElement('div');
                el.className = 'flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400';
                el.innerHTML = '<svg class="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg><span>' + escapeHtml(tip) + '</span>';
                $strengthTips.appendChild(el);
            });
        }
    }

    function toggleStrengthVisibility() {
        var type = $strengthInput.type;
        $strengthInput.type = type === 'password' ? 'text' : 'password';
    }

    // ============================================
    // THEME
    // ============================================
    function isDark() {
        return document.documentElement.classList.contains('dark');
    }

    function getEffectiveTheme() {
        var stored = localStorage.getItem(THEME_KEY);
        if (stored === 'dark' || stored === 'light') return stored;
        return 'light';
    }

    function applyTheme(theme) {
        document.documentElement.classList.add('theme-transition');
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        setTimeout(function() {
            document.documentElement.classList.remove('theme-transition');
        }, 350);

        // Re-render password list with correct colors
        if (generatedPasswords.length > 0) {
            renderPasswordList(generatedPasswords, false);
        }
        // Re-check strength
        handleStrengthCheck();
    }

    function initTheme() {
        var $toggle = document.getElementById('themeToggle');
        if ($toggle) {
            $toggle.addEventListener('click', function() {
                var current = getEffectiveTheme();
                var next = current === 'dark' ? 'light' : 'dark';
                localStorage.setItem(THEME_KEY, next);
                applyTheme(next);
            });
        }
    }

    // ============================================
    // FAQ ACCORDION
    // ============================================
    function initFaq() {
        var items = document.querySelectorAll('.faq-item');
        items.forEach(function(item) {
            var toggle = item.querySelector('.faq-toggle');
            toggle.addEventListener('click', function() {
                var isOpen = item.classList.contains('open');
                // Close all
                items.forEach(function(i) {
                    i.classList.remove('open');
                    var btn = i.querySelector('.faq-toggle');
                    if (btn) btn.setAttribute('aria-expanded', 'false');
                });
                // Open clicked if wasn't open
                if (!isOpen) {
                    item.classList.add('open');
                    toggle.setAttribute('aria-expanded', 'true');
                }
            });
        });
    }

    // ============================================
    // RATING SYSTEM
    // ============================================
    function initRating() {
        var stars = document.querySelectorAll('.stars__star');
        var $info = document.getElementById('ratingInfo');
        var $thank = document.getElementById('ratingThank');
        var $schema = document.getElementById('ratingSchema');
        var hasVoted = localStorage.getItem(VOTED_KEY) === '1';

        // Fetch initial rating
        fetch(RATING_API)
            .then(function(r) { return r.json(); })
            .then(function(data) {
                if (data && data.avg !== undefined) {
                    $info.textContent = data.avg.toFixed(1) + ' / 5 (' + data.count + (data.count === 1 ? ' глас' : ' гласа') + ')';
                    var avg = Math.round(data.avg);
                    stars.forEach(function(s, i) {
                        if (i < avg) s.classList.add('active');
                    });

                    if ($schema && data.count > 0) {
                        $schema.textContent = JSON.stringify({
                            "@context": "https://schema.org",
                            "@type": "WebApplication",
                            "name": "GeneratorZaParoli.bg",
                            "aggregateRating": {
                                "@type": "AggregateRating",
                                "ratingValue": data.avg.toFixed(1),
                                "bestRating": "5",
                                "worstRating": "1",
                                "ratingCount": String(data.count)
                            }
                        });
                    }
                }
            })
            .catch(function() {
                $info.textContent = 'Все още няма оценки';
            });

        stars.forEach(function(star, i) {
            star.addEventListener('mouseenter', function() {
                if (hasVoted) return;
                stars.forEach(function(s, j) {
                    s.classList.toggle('hovered', j <= i);
                });
            });

            star.addEventListener('mouseleave', function() {
                if (hasVoted) return;
                stars.forEach(function(s) { s.classList.remove('hovered'); });
            });

            star.addEventListener('click', function() {
                if (hasVoted) return;
                var score = i + 1;

                fetch(RATING_API, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ score: score })
                })
                    .then(function(r) { return r.json(); })
                    .then(function(data) {
                        hasVoted = true;
                        localStorage.setItem(VOTED_KEY, '1');
                        stars.forEach(function(s, j) {
                            s.classList.remove('hovered');
                            s.classList.toggle('active', j < score);
                            s.style.cursor = 'default';
                        });
                        $info.classList.add('hidden');
                        $thank.classList.remove('hidden');

                        if (data && data.avg !== undefined) {
                            setTimeout(function() {
                                $thank.textContent = 'Благодарим! ' + data.avg.toFixed(1) + ' / 5 (' + data.count + ' гласа)';
                            }, 1500);
                        }
                    })
                    .catch(function() {
                        hasVoted = true;
                        localStorage.setItem(VOTED_KEY, '1');
                        stars.forEach(function(s, j) {
                            s.classList.toggle('active', j < score);
                            s.style.cursor = 'default';
                        });
                        $info.classList.add('hidden');
                        $thank.classList.remove('hidden');
                    });
            });
        });
    }

    // ============================================
    // INTERSECTION OBSERVER (entry animations)
    // ============================================
    function initScrollAnimations() {
        var observer = new IntersectionObserver(
            function(entries) {
                entries.forEach(function(entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('visible');
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
        );

        document.querySelectorAll('.section-animate').forEach(function(el) {
            observer.observe(el);
        });
    }

    // ============================================
    // SMOOTH SCROLL FOR NAV LINKS
    // ============================================
    function initSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
            anchor.addEventListener('click', function (e) {
                var targetId = this.getAttribute('href');
                if (targetId === '#') return;
                var target = document.querySelector(targetId);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });
    }

    // ============================================
    // INITIALIZE
    // ============================================
    function init() {
        // Theme
        initTheme();

        // Slider sync
        $lengthSlider.addEventListener('input', function() {
            syncSlider();
            updateEntropyInfo();
        });
        $lengthNumber.addEventListener('change', function() {
            syncNumber();
            updateEntropyInfo();
        });
        $lengthNumber.addEventListener('input', function() {
            syncNumber();
            updateEntropyInfo();
        });
        syncSlider();

        // Checkbox states
        document.querySelectorAll('.pw-check').forEach(function(cb) {
            cb.addEventListener('change', updateCheckboxStates);
        });
        updateCheckboxStates();

        // Generate
        $generateBtn.addEventListener('click', handleGenerate);

        // Copy all
        $copyAllBtn.addEventListener('click', copyAllPasswords);

        // Strength checker
        var strengthDebounce;
        $strengthInput.addEventListener('input', function() {
            clearTimeout(strengthDebounce);
            strengthDebounce = setTimeout(handleStrengthCheck, 150);
        });

        // Strength visibility toggle
        if ($strengthToggleVis) {
            $strengthToggleVis.addEventListener('click', toggleStrengthVisibility);
        }

        // FAQ
        initFaq();

        // Rating
        initRating();

        // Scroll animations
        initScrollAnimations();

        // Smooth scroll
        initSmoothScroll();

        // Initial entropy
        updateEntropyInfo();

        // Auto-generate on load
        var passwords = generatePasswords();
        if (passwords.length > 0) {
            renderPasswordList(passwords, true);
        }
    }

    // Run when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
